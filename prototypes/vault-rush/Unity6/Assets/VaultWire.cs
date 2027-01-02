#if UNITY_WEBGL && !UNITY_EDITOR
using VaultJobs=VaultBrowser;
#else
using VaultJobs=System.Threading.Tasks.Task;
#endif
using System;
using System.IO;
using System.Text;
using System.Net.Http;
using System.Net.WebSockets;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Concurrent;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

// No Unity objects on the transport thread. Only the gateway can mint a ticket.
public static class VaultWire {
    static readonly string[] Fields={"x","z","y","dx","dz","vy","angle","run","grounded","seq"};
    static void Apply(JToken node,JArray ops,int depth){
        if(depth>32)throw new InvalidDataException();
        foreach(JArray op in ops){
            object key=node is JArray?(object)int.Parse((string)op[0]):(string)op[0];
            if(op.Count==1){((JObject)node).Remove((string)key);continue;}
            if(op.Count==2){node[key]=op[1];continue;}
            var child=node[key];
            Apply(child,(JArray)op[2],depth+1);
            int mask=(int)op[1],at=3;
            for(int i=0;i<Fields.Length;i++)if((mask&(1<<i))!=0)child[Fields[i]]=op[at++];
            if(at!=op.Count||mask<0||mask>=1024)throw new InvalidDataException();
        }
    }
    public static JObject Decode(JObject previous,JObject msg){
        if(!(msg["ops"] is JArray ops))return msg;
        if(previous==null||previous.Value<long>("frameId")!=msg.Value<long>("base"))return null;
        var frame=(JObject)previous.DeepClone();
        Apply(frame,ops,0);
        frame["frameId"]=msg["frameId"];
        return frame;
    }
    public static void Check(string json){
        var test=JObject.Parse(json);
        var frames=(JArray)test["frames"];
        var first=Decode(null,(JObject)frames[0]);
        var delta=(JObject)frames[1];
        if(Decode(null,delta)!=null||!JToken.DeepEquals(Decode(first,delta),test["expected"])||
            (int)first["players"][0]["x"]!=0||!(bool)Decode(first,(JObject)frames[2])["done"])
            throw new InvalidDataException("Compact fixture mismatch");
    }
}

public sealed class VaultLink:IDisposable {
    public const string Loopback="http://127.0.0.1:3193";
    readonly HttpClient http;
    readonly CancellationTokenSource stop=new();
    readonly CancellationToken cancel;
    readonly Uri gateway;
    readonly Func<Uri,bool> trusted;
    readonly Random random=new(419);
    public volatile string status="Checking server",input;
    public volatile bool launch,again,disconnect,ready,failed;
    public volatile int ping,gap,retries,packets;
    public readonly ConcurrentQueue<JObject> frames=new();
    // Lobby changes the host or a player asked for, sent one at a time between polls.
    public readonly ConcurrentQueue<JObject> orders=new();
    public volatile string notice; // the room's last refusal, such as uneven teams, for the lobby to show
    public volatile string server; // the game server, named as live.js does for the performance monitor: Render or Mac
    public volatile bool easyBots,teamMode,preferRender; // sent with Start, as the web does
    public string id,code;
    public string Site=>gateway.GetLeftPart(UriPartial.Authority);
    string token;
    public string Token=>token; // the seat secret, for the friends service's room requests as the web sends them
    // The seat as the web keeps it in localStorage vr-seat, {"code","pid","tok"} (play.js:72-78), once this link holds one.
    public volatile string Seat;
    public volatile bool seatLost; // the room or the seat is gone (403 or 404): forget the saved seat, as the web's stop() does
    // A seat saved before the app was closed: Enter asks the room for its state with it instead of joining again,
    // so a guest can take their place in a running match again (play.js:985-986). Call before Enter.
    public void Keep(string room,string pid,string tok){
        code=room;id=pid;token=tok;
        Seat=new JObject{["code"]=room,["pid"]=pid,["tok"]=tok}.ToString(Formatting.None);
    }
    public long skew;
    long bestRtt=long.MaxValue,window;
    bool synced;
    void Align(long before,long after,long server){
        long rtt=after-before;
        if(rtt<0)return;
        if(after-window>30000){window=after;bestRtt=long.MaxValue;}
        bestRtt=Math.Min(bestRtt,rtt);
        if(rtt>bestRtt+35)return;
        long target=server-before-rtt/2;
        long old=Interlocked.Read(ref skew);
        Interlocked.Exchange(ref skew,synced?old+Math.Max(-5L,Math.Min(5L,target-old)):target);
        synced=true;
    }
    public static long Now=>DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    public long Clock=>Now+Interlocked.Read(ref skew);
    public int delay,jitter,loss;
    // Account mode injects the platform's authenticated HTTP handler. No session in PlayerPrefs.
    public VaultLink():this(new Uri(Loopback),new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false},u=>u.AbsoluteUri=="ws://127.0.0.1:3194/play"){}
    public VaultLink(Uri site,HttpMessageHandler session,Func<Uri,bool> allowSocket){
        if(site.AbsoluteUri!=Loopback+"/"&&site.AbsoluteUri!=VaultServers.Test+"/"&&site.Scheme!="https")throw new ArgumentException();
        gateway=new Uri(site,"/api/vault");trusted=allowSocket;cancel=stop.Token;
        http=new HttpClient(session){Timeout=TimeSpan.FromSeconds(7)};
    }
    public void Dispose(){stop.Cancel();http.Dispose();}
    // Gives the seat back before closing, as the web's Leave does, so the lobby doesn't keep a ghost.
    public void Farewell(){
        stop.Cancel();
        if(id==null||token==null){http.Dispose();return;}
        var data=new JObject{["action"]="leave",["code"]=code,["pid"]=id,["tok"]=token}.ToString(Formatting.None);
        VaultJobs.Run(async()=>{
#if UNITY_WEBGL && !UNITY_EDITOR
            try{using var reply=await VaultBrowser.Request(gateway,data,CancellationToken.None);}
#else
            try{using var wait=new CancellationTokenSource(2500);using var reply=await http.PostAsync(gateway,new StringContent(data,Encoding.UTF8,"application/json"),wait.Token);}
#endif
            catch(Exception){}
            finally{http.Dispose();}
        });
    }
    // The web's 'voice' action: op join, sync or leave with the call's session. The seat always comes from this link.
    // Answers the HTTP status and the reply; a lost connection throws, as a fetch does. A leave still goes out after Farewell.
    public async Task<(int status,JObject reply)> Voice(string op,string session){
        if(id==null||token==null)return (409,null);
        var data=new JObject{["action"]="voice",["code"]=code,["pid"]=id,["tok"]=token,["op"]=op,["session"]=session}.ToString(Formatting.None);
        using var response=await http.PostAsync(gateway,new StringContent(data,Encoding.UTF8,"application/json"),op=="leave"?CancellationToken.None:cancel);
        var body=await response.Content.ReadAsStringAsync();
        JObject reply=null;try{reply=JObject.Parse(body);}catch(JsonException){}
        return ((int)response.StatusCode,reply);
    }
    sealed class Denied:Exception {public readonly int code;public Denied(string reason,int status=0):base(reason){code=status;}}
    // run carries this link's own run fields, input and start, as the web's HTTP poll sends them.
    async Task<JObject> Request(string op,string name=null,JObject extra=null,JObject run=null){
        // The web's body is {...seat,...data,action} (play.js:81): no empty name or seat fields.
        var data=new JObject{["action"]=op};
        if(code!=null)data["code"]=code;
        if(name!=null)data["name"]=name;
        if(id!=null)data["pid"]=id;
        if(token!=null)data["tok"]=token;
        // Only the lobby's own fields. The seat, code and action always come from this link.
        if(extra!=null)foreach(var f in new[]{"team","easy","target","side","remove","preferRender"})if(extra[f]!=null)data[f]=extra[f];
        if(run!=null)foreach(var f in new[]{"input","start"})if(run[f]!=null)data[f]=run[f];
        long before=Now;
#if UNITY_WEBGL && !UNITY_EDITOR
        using var response=op=="health"?await VaultBrowser.Request(new Uri(gateway+"?health=1"),null,cancel):
            await VaultBrowser.Request(gateway,data.ToString(Formatting.None),cancel);
#else
        using var response=op=="health"?await http.GetAsync(gateway+"?health=1",cancel):
            await http.PostAsync(gateway,new StringContent(data.ToString(Formatting.None),Encoding.UTF8,"application/json"),cancel);
#endif
        int statusCode=(int)response.StatusCode;
        if(statusCode>=500||statusCode==408||statusCode==425||statusCode==429)throw new IOException();
        var body=await response.Content.ReadAsStringAsync();
        JObject room;
        try{room=JObject.Parse(body);}
        catch(JsonException)when(!response.IsSuccessStatusCode){throw new Denied("Entry refused",statusCode);}
        if(!response.IsSuccessStatusCode){
            if((int)response.StatusCode<500)throw new Denied((string)room["error"]??"Entry refused",statusCode);
            throw new IOException();
        }
        if(room["now"]!=null)Align(before,Now,room.Value<long>("now"));
        return room;
    }
    // A loading player can miss more than 16 frames. Snapshots omit the
    // phase, so keep the last full gateway response independently of them.
    volatile JObject latestRoom;
    public JObject LatestRoom=>latestRoom;
    internal void Offer(JObject room){
        if(room["phase"]!=null)latestRoom=room;
        while(frames.Count>=16)frames.TryDequeue(out _);
        frames.Enqueue(room);
    }
    public Task Enter(string join,string name)=>VaultJobs.Run(async()=>{
        if(token==null)code=join.Trim().ToUpperInvariant(); // a kept seat keeps its own room
        try{
            // The lobby lives on the gateway, so a sleeping or updating game server keeps no one out, as on the web:
            // VaultReadiness gates Start. Only a newer map turns this build away, since it can't play that run.
            // A cold server can hold the check for seconds, so the room opens after 3 s regardless.
            var check=Request("health");
            if(await Task.WhenAny(check,VaultJobs.Delay(3000,cancel))!=check)_=check.ContinueWith(t=>t.Exception,TaskContinuationOptions.OnlyOnFaulted);
            else{
                JObject health=null;
                try{health=await check;}catch(Exception)when(!cancel.IsCancellationRequested){}
                if(health?["authenticated"] is JValue{Value:true}&&health["protocol"] is JValue{Value:1L}&&health["map"] is JValue{Type:JTokenType.Integer} map&&(long)map>VaultReadiness.Map)
                    throw new Denied("Update the game: the server is newer");
            }
            ready=true;
            JObject room;
            if(token==null){
                room=await Request(code==""?"create":"join",name);
                id=(string)room["meId"];code=(string)room["code"];token=(string)room["tok"];room.Remove("tok");
                Seat=new JObject{["code"]=code,["pid"]=id,["tok"]=token}.ToString(Formatting.None);
            }else room=await Rejoin();
            int failures=0;
            while(!cancel.IsCancellationRequested){
                try{
                    string phase=(string)room["phase"];
                    var grant=room["live"];room.Remove("live");
                    Offer(room);
                    if(phase=="results"){
                        // Stay for the next run. Only the host can open the lobby again.
                        status="Results";for(int i=0;i<10&&!again;i++)await VaultJobs.Delay(100,cancel);
                        bool reopen=again;again=false;
                        // A lost reply can leave the lobby already open. A second reset is then refused, so just look again.
                        if(reopen)try{room=await Request("reset");failures=0;continue;}catch(Denied){}
                        room=await Request("state");failures=0;continue;
                    }
                    if(phase=="lobby"){
                        status="Lobby";
                        // Answer a press within a tenth of a second, and otherwise look every 400 ms.
                        for(int i=0;i<4&&orders.IsEmpty&&!launch;i++)await VaultJobs.Delay(100,cancel);
                        JObject order=null;bool start=false;
                        if(launch){launch=false;start=true;order=new JObject{["team"]=teamMode,["easy"]=easyBots,["preferRender"]=preferRender};}
                        else orders.TryDequeue(out order);
                        if(order!=null){
                            // A refusal such as uneven teams keeps the room open, as on the web.
                            try{room=await Request(start?"start":(string)order["action"],null,order);notice=null;}
                            catch(Denied e){notice=e.Message;room=await Request("state");}
                        }else room=await Request("state");
                        failures=0;continue;
                    }
                    if(grant!=null&&grant.Type==JTokenType.Object){
                        int before=packets;
                        try{await Stream(grant,room.Value<long>("start"));}
                        finally{if(packets-before>15)failures=0;lastMove=null;}
                        room=await Request("state");
                    }else if(phase=="run"){room=await Fallback(room);failures=0;}
                    else{await VaultJobs.Delay(160,cancel);room=await Request("state");}
                }catch(Denied){throw;}
                catch(Exception)when(!cancel.IsCancellationRequested){
                    retries++;status="Reconnecting";
                    await VaultJobs.Delay(Math.Min(4000,200<<Math.Min(5,failures++)),cancel);
                    // Invalidate the grant. A ticket can be used only once.
                    room=new JObject{["phase"]="recover"};
                }
            }
        }catch(Denied e){status=e.Message;ready=false;seatLost=e.code==403||e.code==404;failed=true;}
        catch(Exception){status="Gateway unavailable";ready=false;failed=true;}
    });
    // A kept seat's first look at its room. A lost connection retries, as the web's poll does; only the room
    // answering that the seat or room is gone ends it.
    async Task<JObject> Rejoin(){
        for(int failures=0;;failures++){
            try{return await Request("state");}
            catch(Exception e)when(!(e is Denied)&&!cancel.IsCancellationRequested){
                retries++;status="Reconnecting";
                await VaultJobs.Delay(Math.Min(4000,200<<Math.Min(5,failures)),cancel);
            }
        }
    }
    // ---- HTTP fallback, as the web's poll has it while no socket is live (play.js:129-160) ----
    // Each state poll carries the input when it changed, or every 300 ms while moving or acting, with the run's start.
    // When the gateway says retryLive, one retryLive request asks it to try the real-time server again; the next
    // state then brings its grant.
    string lastMove;long movedAt;volatile bool retrying;
    static string MoveKey(JObject move)=>move==null?null:move["x"]+"/"+move["z"]+"/"+move["seq"]; // the web's revision/seq
    static JObject ParseMove(string command){
        if(command==null)return null;
        try{return JObject.Parse(command);}catch(JsonException){return null;}
    }
    // The web's own()?.out: a seat it can't find still sends, and the gateway ignores it.
    bool Out(JObject room){
        if(room["players"] is JArray players)foreach(var p in players)if((string)p["id"]==id)return p["out"] is JValue{Value:true};
        return false;
    }
    async Task<JObject> Fallback(JObject room){
        status="HTTP";
        long began=Now,start=room.Value<long>("start");
        // A new run starts from a fresh key, as the web clears lastInput on a new phase.
        var move=ParseMove(input);string key=start+"/"+MoveKey(move);
        bool moving=move!=null&&((move.Value<double?>("x")??0)!=0||(move.Value<double?>("z")??0)!=0||(move["actions"] is JArray a&&a.Count>0));
        bool update=move!=null&&!Out(room)&&(key!=lastMove||(moving&&began-movedAt>=300));
        JObject next;
        try{next=await Request("state",null,null,update?new JObject{["input"]=move,["start"]=start}:null);}
        catch(Denied e)when(update&&e.code==400){
            // An input the gateway can't read must not end the link: drop it and look again, as the web carries on.
            lastMove=key;movedAt=began;return await Request("state");
        }
        if(update){lastMove=key;movedAt=began;}
        if(next["retryLive"] is JValue{Value:true}&&!retrying){
            retrying=true;var ask=new JObject{["start"]=next["start"]};
            // Keep input polling independent of a sleeping server's answer time.
            _=VaultJobs.Run(async()=>{try{await Request("retryLive",null,null,ask);}catch(Exception){}finally{retrying=false;}});
        }
        next.Remove("retryLive");
        // The web polls again at once when the input changed, and otherwise 165 ms after the last poll began.
        if(next["live"]==null&&(string)next["phase"]=="run"){
            long wait=Math.Max(12,165-(Now-began));
            for(long until=Now+wait;Now<until&&start+"/"+MoveKey(ParseMove(input))==key;)await VaultJobs.Delay(10,cancel);
        }
        return next;
    }
    async Task Stream(JToken grant,long start){
        var uri=new Uri((string)grant["url"]);
        if(!trusted(uri)||(uri.Scheme!="wss"&&!(uri.Scheme=="ws"&&(uri.IsLoopback||VaultServers.TestSocket(uri)))))throw new Denied("Untrusted socket");
        server=((string)grant["url"]).Contains(".onrender.com/")?"Render":"Mac";
#if UNITY_WEBGL && !UNITY_EDITOR
        using var ws=new VaultBrowser.Socket(uri);
        using var life=CancellationTokenSource.CreateLinkedTokenSource(cancel);
        var ct=life.Token;
        await ws.Connect(ct);
        Task Send(string text)=>ws.Send(text);
        await Send(new JObject{["ticket"]=grant["ticket"],["compact"]=1,["delta"]=1,["metrics"]=1}.ToString(Formatting.None));
        Task<JObject> Receive()=>ws.Read(ct);
#else
        using var ws=new ClientWebSocket();
        ws.Options.SetRequestHeader("Origin",gateway.GetLeftPart(UriPartial.Authority));
        using var life=CancellationTokenSource.CreateLinkedTokenSource(cancel);
        life.CancelAfter(3500);
        var ct=life.Token;
        await ws.ConnectAsync(uri,ct);
        Task Send(string text)=>ws.SendAsync(new ArraySegment<byte>(Encoding.UTF8.GetBytes(text)),WebSocketMessageType.Text,true,ct);
        await Send(new JObject{["ticket"]=grant["ticket"],["compact"]=1,["delta"]=1,["metrics"]=1}.ToString(Formatting.None));
        byte[] bytes=new byte[512*1024];
        async Task<JObject> Receive(){
            int offset=0;
            while(offset<bytes.Length){
                var chunk=await ws.ReceiveAsync(new ArraySegment<byte>(bytes,offset,bytes.Length-offset),ct);
                if(chunk.MessageType!=WebSocketMessageType.Text)throw new IOException();
                offset+=chunk.Count;
                if(chunk.EndOfMessage)return JObject.Parse(Encoding.UTF8.GetString(bytes,0,offset));
            }
            throw new InvalidDataException();
        }
#endif
        var read=Receive();
        long last=0,sent=0,checkpoint=Now;
        JObject previous=null;
        var pending=new System.Collections.Generic.Queue<(long due,JObject data)>();
        var timer=VaultJobs.Delay(10,ct);
        Task<JObject> poll=null;
        try{
            while(true){
                await Task.WhenAny(read,timer);
                ct.ThrowIfCancellationRequested();
                if(timer.IsCompleted)timer=VaultJobs.Delay(10,ct);
                if(disconnect){disconnect=false;throw new IOException();}
                if(read.IsCompleted){
                    var packet=await read;
                    if(packet["rtt"]!=null)ping=(int)packet["rtt"];
                    else{
                        previous=VaultWire.Decode(previous,packet);
                        if(previous==null||previous.Value<long>("start")!=start)throw new InvalidDataException();
                        if(previous.Value<bool>("done"))return;
                        if(last!=0)gap=(int)(Now-last);
                        last=Now;
#if !UNITY_WEBGL || UNITY_EDITOR
                        life.CancelAfter(Math.Max(1000,3*ping));
#endif
                        packets++;status="Live";
                        // Loss acts on decoded snapshots, like skipped presentation frames on TCP.
                        if(random.Next(100)>=loss)pending.Enqueue((Now+delay+random.Next(-jitter,jitter+1),previous));
                    }
                    read=Receive();
                }
                while(pending.Count>0&&pending.Peek().due<=Now)Offer(pending.Dequeue().data);
                string command=input;
                if(last!=0&&command!=null&&Now-sent>=20){
                    sent=Now;await Send("{\"start\":"+start+",\"input\":"+command+"}");
                }
                if(poll==null&&Now-checkpoint>3500)poll=Request("state");
                if(poll!=null&&poll.IsCompleted){
                    // Checkpoints refresh room metadata. A transient HTTP failure
                    // must not tear down the authoritative live stream.
                    var finished=poll;
                    checkpoint=Now;poll=null;
                    JObject next;
                    try{next=await finished;}
                    catch(Exception ex)when(!cancel.IsCancellationRequested &&
                        (ex is IOException || ex is HttpRequestException || ex is OperationCanceledException)){
                        continue;
                    }
                    if((string)next["phase"]!="run"||(string)next["live"]?["url"]!=uri.AbsoluteUri)return;
                }
            }
        }finally{life.Cancel();try{await read;}catch{}}
    }
}
