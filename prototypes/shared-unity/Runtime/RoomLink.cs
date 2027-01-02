using System;
using System.Collections.Concurrent;
using System.Collections.Generic;

// One seat in a web room, speaking the same HTTP protocol as table-kit.js.
// The server stays authoritative. A lost action reply is retried once with
// the same request ID, which the room's receipts make idempotent. Replies are
// queued and applied only from Pump on the caller's thread.
public interface IRoomTransport {
    // status 0 means no reply (timeout or connection failure).
    void Send(string method,string url,string body,string token,Action<int,string> done);
}

public sealed partial class RoomLink {
    public sealed class Seat {public string code,pid,tok;}
    public const int Timeout=8000;
    readonly string endpoint;
    readonly IRoomTransport transport;
    readonly Func<long> clock;
    readonly ConcurrentQueue<Action> replies=new();
    readonly Random ids=new();
    public Seat seat {get;private set;}
    public Dictionary<string,object> state {get;private set;}
    public string error {get;private set;}="";
    public bool busy {get;private set;}
    public bool connected {get;private set;}
    // Set once after a lost reply. The table reminds the player to check it.
    public bool interrupted {get;private set;}
    public int version=>state.Int("version",-1);
    // Seat storage across launches (PlayerPrefs in Unity, a field in tests).
    public Action<Seat> remember;
    public bool hidden;
    long nextPoll,receivedAt;
    bool polling;
    int quietPolls,quietVersion=-1;
    // State fields copied into every action, as each web table does. The card
    // games send match, board and deal step. Crown Clash and Last Train also
    // send version, round, step and turn.
    public string[] echo={"match","board","dealStep"};
    public readonly Dictionary<string,object> fixedFields=new();
    public string pollQuery="";
    // Room-api tables wear a character with the equip action. Crown Clash and
    // Last Train take the character with create and join instead.
    public bool wearByEquip=true;
    public RoomLink(string baseUrl,string game,IRoomTransport transport,Func<long> clock){
        endpoint=baseUrl.TrimEnd('/')+"/api/"+game;
        this.transport=transport;this.clock=clock;
    }
    public void Resume(Seat saved){
        if(saved==null||string.IsNullOrEmpty(saved.code))return;
        seat=saved;nextPoll=0;
    }
    string RequestId(){
        var b=new char[32];const string a="abcdefghijklmnopqrstuvwxyz0123456789";
        lock(ids)for(int i=0;i<b.Length;i++)b[i]=a[ids.Next(a.Length)];
        return new string(b);
    }
    // The room only accepts a version that is at least as new as the current one.
    void Adopt(Dictionary<string,object> data){
        // The player is ahead of this answer: keep it until their last move is confirmed.
        if(ahead&&state!=null&&state.Text("code")==data.Text("code")){
            if(settled==null||data.Int("version")>=settled.Int("version")){settled=data;settledAt=clock();}
            return;
        }
        if(state==null||state.Text("code")!=data.Text("code")||data.Int("version")>=version){state=data;receivedAt=clock();}
    }
    static string Message(int status,string body){
        try{var parsed=RoomJson.Parse(body);var text=parsed.Text("error");if(!string.IsNullOrEmpty(text))return text;}catch(FormatException){}
        return status==0?"No reply from the game. Check your internet and try again.":"Please retry.";
    }
    void Post(Dictionary<string,object> payload,bool retry,Action<int,string> done){
        string body=RoomJson.Write(payload);
        void Attempt(int n){
            transport.Send("POST",endpoint,body,null,(status,text)=>{
                if(retry&&n==0&&(status==0||status==503)){Attempt(1);return;}
                done(status,text);
            });
        }
        Attempt(0);
    }
    // For one entry only. A new room with a password is a private room.
    public static string Password="";
    public static string Base(RoomLink link)=>link.endpoint.Substring(0,link.endpoint.IndexOf("/api/",StringComparison.Ordinal));
    public sealed class Waiting{public string code,host,avatar;public int count;public bool locked;}
    // Rooms that are still waiting for players, as the web entrance lists them. Null when they cannot be read.
    public void Rooms(Action<List<Waiting>> done){
        transport.Send("GET",endpoint+"?rooms=1",null,null,(status,text)=>{
            List<Waiting> list=null;
            try{
                if(status==200){
                    list=new List<Waiting>();
                    foreach(var r in (RoomJson.Parse(text) as Dictionary<string,object>).List("rooms")??new List<object>())
                        list.Add(new Waiting{code=r.Text("code"),host=r.Map("host").Text("name"),avatar=r.Map("host").Text("av"),count=r.Int("count"),locked=r.Flag("locked")});
                }
            }catch(FormatException){list=null;}
            replies.Enqueue(()=>done(list));
        });
    }
    public bool Enter(string action,string name,string code=null,string recovery=null,string avatar=null){
        string password=Password;Password="";
        if(busy)return false;
        busy=true;error="";
        var payload=new Dictionary<string,object>{
            ["action"]=action,["name"]=name??"",["requestId"]=RequestId()};
        if(code!=null)payload["code"]=code.Trim().ToUpperInvariant();
        if(!string.IsNullOrEmpty(recovery))payload["recoveryCode"]=recovery.Trim();
        if(avatar!=null)payload["avatar"]=avatar;
        if(!string.IsNullOrEmpty(password)){payload["password"]=password;if(action=="create")payload["privateRoom"]=true;}
        foreach(var kv in fixedFields)payload[kv.Key]=kv.Value;
        Post(payload,false,(status,text)=>replies.Enqueue(()=>{
            busy=false;
            if(status!=200){error=Message(status,text);return;}
            var data=RoomJson.Parse(text) as Dictionary<string,object>;
            seat=new Seat{code=data.Text("code"),pid=data.Text("meId"),tok=data.Text("tok")};
            remember?.Invoke(seat);
            line.Clear();settled=null;ahead=false;
            state=null;Adopt(data);connected=true;nextPoll=clock()+1100;
            // Wear the character chosen in this player, as the web table's
            // equip control does. Every catalog character is free to wear.
            if(wearByEquip&&avatar!=null&&KnownCharacter(avatar)&&state.Map("social").Map("cos").Map(seat.pid).Text("av")!=avatar)wear=avatar;
        }));
        return true;
    }
    // Game actions carry the room's match, board and deal step, as the web
    // table does, so a stale press is refused instead of applied to a new deal.
    // Ask the room for its latest state at once.
    public void Refresh()=>nextPoll=0;
    // Something arrived and waits for Pump, so the table can show it on its next frame.
    public bool news=>!replies.IsEmpty;
    // Moves the player may make faster than the network answers, as the web's act(): shown at once from
    // `foreseen` (null when only the server knows the outcome), then sent one at a time, in order.
    readonly List<(string action,Dictionary<string,object> extra)> line=new();
    Dictionary<string,object> settled;
    bool ahead;
    long settledAt;
    public void Queue(string action,Dictionary<string,object> extra,Dictionary<string,object> foreseen){
        if(seat==null)return;
        if(foreseen!=null){state=foreseen;ahead=true;}
        line.Add((action,extra));
        SendNext();
    }
    // A finished hand goes out in one message instead of its unsent moves.
    public void DropUnsent(Predicate<string> which)=>line.RemoveAll(x=>which(x.action));
    void SendNext(){
        if(busy||seat==null||line.Count==0)return;
        var (action,extra)=line[0];line.RemoveAt(0);
        Act(action,extra);
    }
    void Settle(){
        if(busy||line.Count>0)return;
        ahead=false;
        var latest=settled;settled=null;
        if(latest!=null){Adopt(latest);if(state==latest)receivedAt=settledAt;}
    }
    public bool Act(string action,Dictionary<string,object> extra=null){
        if(busy||seat==null)return false;
        busy=true;error="";
        var owner=seat;
        var payload=new Dictionary<string,object>{
            ["action"]=action,["code"]=owner.code,["pid"]=owner.pid,["tok"]=owner.tok,["requestId"]=RequestId()};
        if(state!=null)foreach(string key in echo)if(state.TryGetValue(key,out var value)&&value!=null)payload[key]=value is double d&&d==Math.Floor(d)?(object)(long)d:value;
        foreach(var kv in fixedFields)payload[kv.Key]=kv.Value;
        if(extra!=null)foreach(var kv in extra)payload[kv.Key]=kv.Value;
        Post(payload,true,(status,text)=>replies.Enqueue(()=>{
            busy=false;
            if(seat!=owner)return;
            if(status==200){
                interrupted=false;connected=true;
                if(action=="leave"){Forget();return;}
                var data=RoomJson.Parse(text) as Dictionary<string,object>;
                if(!Followed(data,owner))Adopt(data);
                return;
            }
            if(status==0){
                interrupted=true;
                error="The connection stopped. We are checking whether your choice was saved.";
            }else if(action!="roam"){ // a step sent as the page changed is nothing the player did
                error=Message(status,text);errorUntil=clock()+3500;}
            // Refused: forget the moves built on it and show the room as it really is.
            line.Clear();
            nextPoll=0;
        }));
        return true;
    }
    // The host moved the whole room to another game. The reply names the new
    // room, and the seat keeps the same player id and secret there.
    public sealed class Move{public string game;public Seat seat;}
    public Move moved {get;private set;}
    public Move TakeMove(){var move=moved;moved=null;return move;}
    bool Followed(Dictionary<string,object> data,Seat owner){
        var next=data.Map("roomSwitch");
        if(next==null)return false;
        string code=next.Text("code"),game=next.Text("game");
        bool valid=code!=null&&code.Length==4&&!string.IsNullOrEmpty(game)&&next.Text("pid")==owner.pid;
        foreach(char c in code??"")if(c<'A'||c>'Z')valid=false;
        if(!valid){error="Could not verify your new room. Ask the host for its code.";nextPoll=clock()+3000;return true;}
        moved=new Move{game=game,seat=new Seat{code=code,pid=owner.pid,tok=owner.tok}};
        Forget();
        return true;
    }
    void Forget(){line.Clear();settled=null;ahead=false;seat=null;state=null;connected=false;interrupted=false;wear=null;remember?.Invoke(null);}
    long Delay(){
        if(hidden)return 10000;
        string phase=state.Text("phase");
        bool calm=state!=null&&(phase=="lobby"||phase=="finished");
        if(calm&&version==quietVersion)quietPolls++;else{quietPolls=0;quietVersion=version;}
        return calm&&quietPolls>15?3000:1100;
    }
    // Apply replies, then start a poll when one is due. Returns true if the
    // state changed, so the caller can rebuild its view.
    string wear;
    long errorUntil;
    public bool Pump(){
        int before=version;bool hadError=error.Length>0,changed=false;
        while(replies.TryDequeue(out var apply)){apply();changed=true;}
        SendNext();Settle();
        // A refused action shows its reason briefly, as the web tables do.
        if(errorUntil>0&&clock()>=errorUntil&&!interrupted&&!busy){errorUntil=0;if(connected)error="";}
        if(wear!=null&&!busy&&seat!=null){
            var key=wear;wear=null;
            Act("equip",new Dictionary<string,object>{["kind"]="av",["key"]=key});
        }
        if(seat!=null&&!busy&&!polling&&clock()>=nextPoll){
            polling=true;var owner=seat;
            transport.Send("GET",endpoint+"?code="+Uri.EscapeDataString(owner.code)+"&pid="+Uri.EscapeDataString(owner.pid)+pollQuery,null,owner.tok,
                (status,text)=>replies.Enqueue(()=>{
                    polling=false;
                    if(seat!=owner)return;
                    if(status==200){
                        var data=RoomJson.Parse(text) as Dictionary<string,object>;
                        if(Followed(data,owner))return;
                        Adopt(data);
                        if(!connected)error="";
                        connected=true;
                        // Keep a failed move's message until the next action.
                        if(!interrupted&&error.StartsWith("No connection",StringComparison.Ordinal))error="";
                    }else if(status==401||status==404||status==410){
                        error=Message(status,text);Forget();
                    }else{
                        connected=false;
                        error=status==0?"No connection. Trying again…":Message(status,text);
                    }
                    nextPoll=clock()+(seat==null?0:Delay());
                }));
        }
        return changed||version!=before||hadError!=(error.Length>0);
    }
    // The server's clock now, estimated from the last reply.
    public long ServerNow()=>state==null?0:state.Long("now")+(clock()-receivedAt);
    // Milliseconds left before a server deadline, using the reply's clock.
    public long Remaining(long deadline){
        if(deadline<=0||state==null)return -1;
        return Math.Max(0,deadline-state.Long("now")-(clock()-receivedAt));
    }
    public void Dismiss()=>interrupted=false;
    // Set by the Unity player when a room service address is configured.
    // Null in practice-only builds and in the offline checks.
    public static Func<string,RoomLink> Open;
    public static Func<string> SavedName=()=>"Player";
    public static Action<string> SaveName;
    public static Func<string,bool> KnownCharacter=key=>!string.IsNullOrEmpty(key);
    // The room's cosmetic choice for a player, or a stable fallback for bots
    // and characters this player cannot draw.
    public string Look(string id,int seat,string[] fallback){
        string chosen=state.Map("social").Map("cos").Map(id).Text("av");
        return chosen!=null&&KnownCharacter(chosen)?chosen:fallback[seat%fallback.Length];
    }
    public string NameOf(string id){
        foreach(var p in state.List("players")??new List<object>())
            if(p.Text("id")==id)return p.Text("name")??"";
        return "";
    }
    public bool IsHost=>seat!=null&&state.Text("hostId")==seat.pid;
}
