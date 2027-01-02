using System;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading;
class Check{
 sealed class Faults:DelegatingHandler {
    public int injected;
    public bool armed;
    public Faults():base(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){}
    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct){
        if(armed && injected<3 && request.Content!=null &&
           (string)JObject.Parse(await request.Content.ReadAsStringAsync())["action"]=="state"){
            if(++injected==1)throw new TaskCanceledException();
            return new HttpResponseMessage((System.Net.HttpStatusCode)(injected==2?503:429));
        }
        return await base.SendAsync(request,ct);
    }
 }
 static async Task Until(Func<bool> f){
    for(int i=0;i<1800;i++){if(f())return;await Task.Delay(10);}
    throw new Exception("timeout");
 }
 // The lobby's room changes, as the Unity lobby sends them: bots, teams, moving a player, a refused
 // host-only change, an uneven start, removing players and leaving. Needs `node Tools/net/local.cjs`.
 static async Task LobbyCheck(){
    JObject Latest(VaultLink l,JObject seen){while(l.frames.TryDequeue(out var f))seen=f;return seen;}
    async Task<JObject> Settle(VaultLink l,Func<JObject,bool> ok){JObject r=null;await Until(()=>(r=Latest(l,r))!=null&&ok(r));return r;}
    int Seats(JObject r)=>((JArray)r["players"]).Count;
    JToken Named(JObject r,string name)=>r["players"].First(p=>(string)p["name"]==name);
    using var host=new VaultLink();var guest=new VaultLink();
    var entry=host.Enter("","Amber");await Until(()=>host.status=="Lobby"||entry.IsCompleted);if(!host.ready)throw new Exception(host.status);
    var join=guest.Enter(host.code,"Mint");await Until(()=>guest.status=="Lobby"||join.IsCompleted);if(!guest.ready)throw new Exception(guest.status);
    await Settle(host,r=>Seats(r)==2);
    host.orders.Enqueue(new JObject{["action"]="bot"});host.orders.Enqueue(new JObject{["action"]="bot"});
    await Settle(host,r=>Seats(r)==4&&r["players"].Count(p=>(bool?)p["bot"]==true)==2);
    host.orders.Enqueue(new JObject{["action"]="teams",["team"]=true});
    var room=await Settle(host,r=>r.Value<bool?>("team")==true);
    int side=1-(int)Named(room,"Mint")["side"];
    host.orders.Enqueue(new JObject{["action"]="assign",["target"]=Named(room,"Mint")["id"],["side"]=side});
    room=await Settle(host,r=>(int)Named(r,"Mint")["side"]==side);
    guest.orders.Enqueue(new JObject{["action"]="bot"});await Until(()=>guest.notice!=null);
    if(guest.failed)throw new Exception("A refused change closed the guest's link");
    host.orders.Enqueue(new JObject{["action"]="kick",["target"]=room["players"].Last(p=>(bool?)p["bot"]==true)["id"]});
    room=await Settle(host,r=>Seats(r)==3);
    host.notice=null;host.teamMode=true;host.launch=true;await Until(()=>host.notice!=null);
    if(host.failed||Latest(host,room)?["phase"]?.ToString()!="lobby")throw new Exception("An uneven start left the lobby");
    host.orders.Enqueue(new JObject{["action"]="kick",["target"]=Named(room,"Mint")["id"]});
    await Until(()=>guest.failed);
    room=await Settle(host,r=>Seats(r)==2);
    var visitor=new VaultLink();var visit=visitor.Enter(host.code,"Rose");await Until(()=>visitor.status=="Lobby"||visit.IsCompleted);
    await Settle(host,r=>Seats(r)==3);visitor.Farewell();
    await Settle(host,r=>Seats(r)==2);
    Console.WriteLine("C# lobby OK: bots, teams, move, refusals, remove and leave");
 }
 // App sign-in against the real account endpoint. Needs `node Tools/net/account.cjs` (fresh each run: the code is single use).
 static async Task AccountCheck(){
    using var a=new VaultAccount("http://127.0.0.1:3195");
    await a.Redeem("ZZZZZZZZZZZZZZZZ");if(a.SignedIn||a.error==null)throw new Exception("A wrong code signed in");
    await a.Redeem("ABCDEFGHijklmnop");if(!a.SignedIn||a.Nick!="TestPilot"||a.Look("av")!="panda")throw new Exception("Sign-in failed: "+a.error);
    var t=a.Totals();if(t.played!=8||t.wins!=3||t.joined!="2026-06"||a.Game("vault")!=(5,2))throw new Exception("Stats wrong");
    await a.Refresh();if(!a.SignedIn)throw new Exception("Session lost: "+a.error);
    await a.SignOut();if(a.SignedIn)throw new Exception("Still signed in");
    Console.WriteLine("C# account OK: code sign-in, stats, refresh and sign out");
 }
 static void Expect(bool ok,string what){if(!ok)throw new Exception(what);}
 // Answers health checks from a script and records what was asked, so readiness never touches a network.
 sealed class Health:HttpMessageHandler{
    public volatile string reply="{}";public volatile int status=200,wakes,checks;public volatile string cookie;
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage m,CancellationToken ct){
        if(m.RequestUri.AbsolutePath=="/health")wakes++;
        else{checks++;Expect(m.RequestUri.PathAndQuery=="/api/vault?health=1","Health path "+m.RequestUri);}
        if(m.Headers.Contains("Cookie"))cookie="sent";
        return Task.FromResult(new HttpResponseMessage((System.Net.HttpStatusCode)status){Content=new StringContent(reply)});
    }
 }
 // A latency route as the game servers answer it: pong to ping, after a delay.
 static async Task Route(System.Net.HttpListener l,int delay){
    while(l.IsListening){
        System.Net.HttpListenerContext c;try{c=await l.GetContextAsync();}catch{return;}
        _=Task.Run(async()=>{
            var ws=(await c.AcceptWebSocketAsync(null)).WebSocket;var buf=new byte[16];
            try{while(ws.State==System.Net.WebSockets.WebSocketState.Open){
                var r=await ws.ReceiveAsync(new ArraySegment<byte>(buf),CancellationToken.None);
                if(r.MessageType==System.Net.WebSockets.WebSocketMessageType.Close)break;
                await Task.Delay(delay);
                await ws.SendAsync(new ArraySegment<byte>(System.Text.Encoding.UTF8.GetBytes("pong")),System.Net.WebSockets.WebSocketMessageType.Text,true,CancellationToken.None);
            }}catch{}
        });
    }
 }
 // Server choice, the socket allowlist and readiness, all offline: nothing here connects beyond this computer.
 static async Task ServersCheck(){
    foreach(var ok in new[]{"wss://vault.krankspwns.cc.cd/play","wss://krankspwns-vault-rush.onrender.com/play","wss://VAULT.krankspwns.cc.cd:443/play"})
        Expect(VaultServers.LiveSocket(new Uri(ok)),"Refused "+ok);
    Expect(VaultServers.LiveSocket(new Uri("wss://vault.krankspwns.cc.cd/latency"),"/latency"),"Refused latency route");
    foreach(var bad in new[]{"ws://vault.krankspwns.cc.cd/play","wss://vault.krankspwns.cc.cd:8443/play","wss://evil.vault.krankspwns.cc.cd/play",
        "wss://vault.krankspwns.cc.cd.example.com/play","wss://u:p@vault.krankspwns.cc.cd/play","wss://vault.krankspwns.cc.cd/play?x=1","wss://vault.krankspwns.cc.cd/other",
        "wss://krankspwns.vercel.app/play","wss://a.livekit.cloud/play","wss://realtime.ably.io/play","ws://127.0.0.1:3194/play","wss://vault.krankspwns.cc.cd/latency"})
        Expect(!VaultServers.LiveSocket(new Uri(bad)),"Allowed "+bad);
    Expect(VaultServers.TestSocket(new Uri("ws://127.0.0.1:3194/play"))&&!VaultServers.TestSocket(new Uri("ws://127.0.0.1:3195/play")),"Test socket rule");
    (string[] a,bool live)[] picks={(new string[0],true),(new[]{"-live"},true),(new[]{"-room"},false),(new[]{"-room","-live"},true),(new[]{"-room","-local"},false),
        (new[]{"-local"},false),(new[]{"-pilot","Amber"},false),(new[]{"-pilot","Amber","-live"},false),(new[]{"-room","-screen-fullscreen","0"},false)};
    foreach(var (a,live) in picks)Expect(VaultServers.PickLive(a)==live,"Pick "+string.Join(" ",a));
    using(var signedLive=new VaultAccount())using(var signedTest=new VaultAccount("http://127.0.0.1:3193")){
        // Building a link opens nothing.
        using var l1=VaultServers.Link(true,signedLive);using var l2=VaultServers.Link(true,signedTest);using var l3=VaultServers.Link(false,signedLive);using var l4=VaultServers.Link(false,signedTest);
        Expect(l1.Site==VaultServers.Live&&VaultServers.Carries(l1,signedLive),"Live link carries the live account");
        Expect(l2.Site==VaultServers.Live&&!VaultServers.Carries(l2,signedTest),"Live link must not carry a test account");
        Expect(l3.Site==VaultLink.Loopback&&!VaultServers.Carries(l3,signedLive),"Test link must not carry the live account");
        Expect(l4.Site==VaultLink.Loopback&&VaultServers.Carries(l4,signedTest),"Test link carries a test account");
    }
    foreach(var bad in new[]{null,"","127.0.0.1","8.8.8.8","172.32.0.1","192.169.0.1","192.168.1","192.168.1.256","192.168.01.5","10.0.0.1:80","10.0.0.1.example.com"})
        Expect(!VaultServers.UseTestHost(bad)&&VaultServers.TestHost=="127.0.0.1","Accepted test host "+bad);
    Expect(VaultServers.UseTestHost("192.168.1.20\n")&&!VaultServers.PickLive(new string[0])&&!VaultServers.LiveSocket(new Uri("ws://192.168.1.20:3194/play"))&&
        VaultServers.TestSocket(new Uri("ws://192.168.1.20:3194/play"))&&!VaultServers.TestSocket(new Uri("ws://192.168.1.21:3194/play")),"Phone test server rule");
    using(var phone=VaultServers.Link(false,null))Expect(phone.Site=="http://192.168.1.20:3193","Phone test link");
    bool other=false;try{new VaultLink(new Uri("http://192.168.1.21:3193"),new HttpClientHandler(),u=>true);}catch(ArgumentException){other=true;}
    Expect(other,"Another private address was accepted");
    bool threw=false;try{new VaultLink(new Uri("http://example.com"),new HttpClientHandler(),u=>true);}catch(ArgumentException){threw=true;}
    Expect(threw,"A plain-http site was accepted");
    Expect(VaultReadiness.PreferBackup(100,50)&&!VaultReadiness.PreferBackup(80,10)&&!VaultReadiness.PreferBackup(100,70)&&
        !VaultReadiness.PreferBackup(200,160)&&!VaultReadiness.PreferBackup(200,double.PositiveInfinity),"Route preference");
    // Each gateway answer, as readiness.js reads it.
    var fake=new Health();
    using var r=new VaultReadiness(new Uri("https://example.invalid"),new Uri("https://wake.invalid/health"),null,fake);
    async Task<string> After(string reply,int status,Func<VaultReadiness,bool> done){
        fake.reply=reply;fake.status=status;r.Recheck();int seen=fake.checks;
        for(int i=0;i<300;i++){r.Seen(true);if(fake.checks>seen&&!r.Busy&&done(r))return r.Label;await Task.Delay(10);}
        throw new Exception("No answer for "+reply+" · "+r.Label);
    }
    Expect(await After("",200,x=>true)!="Server ready","Unreadable health counted as ready");
    for(int i=0;i<100&&fake.wakes==0;i++)await Task.Delay(10);
    Expect(fake.wakes==1,"A server that didn't answer was not woken");
    Expect(await After("{\"authenticated\":true,\"protocol\":1,\"map\":43}",200,x=>x.Ready)=="Server ready","Ready");
    Expect(await After("{\"authenticated\":true,\"protocol\":1,\"map\":44}",200,x=>!x.Ready)=="Update the game"&&r.serverMap==44&&!r.CanRetry,"Newer map");
    Expect(await After("{\"authenticated\":false,\"status\":\"protocol-mismatch\"}",200,x=>true)=="Server updating"&&r.CanRetry,"Server deploying");
    Expect(await After("{\"authenticated\":false,\"status\":\"unconfigured\"}",200,x=>true)=="Retry server"&&r.CanRetry,"Unconfigured");
    Expect((await After("{}",503,x=>true)).StartsWith("Reconnecting")&&!r.Ready,"Gateway 503");
    await Task.Delay(100);Expect(fake.wakes==1,"Woke twice within a minute");
    Expect(fake.cookie==null,"Health sent a cookie");
    // Route timing on loopback stand-ins: a slow primary and a fast backup prefer the backup, a fast primary does not.
    var slow=new System.Net.HttpListener();slow.Prefixes.Add("http://127.0.0.1:3198/");slow.Start();_=Route(slow,130);
    var quick=new System.Net.HttpListener();quick.Prefixes.Add("http://127.0.0.1:3199/");quick.Start();_=Route(quick,5);
    using(var t=new VaultReadiness(new Uri("https://example.invalid"),null,u=>u.Scheme=="ws"&&u.IsLoopback,fake)){
        Expect(await t.TimeRoutes("ws://127.0.0.1:3198/latency","ws://127.0.0.1:3199/latency"),"Slow primary kept");
        Expect(t.PreferRender,"Start would not ask for the backup");
        Expect(!await t.TimeRoutes("ws://127.0.0.1:3199/latency","ws://127.0.0.1:3198/latency"),"Fast primary left");
        Expect(!await t.TimeRoutes("ws://127.0.0.1:3198/latency","ws://127.0.0.1:3197/latency"),"An unreachable backup was preferred");
    }
    using(var t=new VaultReadiness(new Uri("https://example.invalid"),null,u=>false,fake))
        Expect(!await t.TimeRoutes("ws://127.0.0.1:3198/latency","ws://127.0.0.1:3199/latency"),"Timed a route outside the allowlist");
    slow.Stop();quick.Stop();
    Console.WriteLine("C# servers OK: live/test choice, socket allowlist, readiness states, wake and route choice");
 }
 // Rooms as the signed-in account, on the loopback site. Needs `node Tools/net/site.cjs`, fresh each run.
 static async Task SiteCheck(){
    JObject Latest(VaultLink l,JObject seen){while(l.frames.TryDequeue(out var f))seen=f;return seen;}
    async Task<JObject> Settle(VaultLink l,Func<JObject,bool> ok){JObject r=null;await Until(()=>(r=Latest(l,r))!=null&&ok(r));return r;}
    JToken Me(JObject r,VaultLink l)=>r["players"].First(p=>(string)p["id"]==l.id);
    async Task<JObject> Open(VaultLink l,string code,string name){
        var t=l.Enter(code,name);await Until(()=>l.status=="Lobby"||t.IsCompleted);if(!l.ready||l.failed)throw new Exception(l.status);
        return await Settle(l,r=>(string)r["phase"]=="lobby");
    }
    using var server=new VaultReadiness(new Uri(VaultLink.Loopback));
    for(int i=0;i<600&&!server.Ready;i++){server.Seen(true);await Task.Delay(10);}
    Expect(server.Ready&&server.Label=="Server ready","Loopback readiness: "+server.Label);
    using var a=new VaultAccount(VaultLink.Loopback);
    await a.Redeem("ABCDEFGHijklmnop");Expect(a.SignedIn&&a.Nick=="TestPilot","Sign-in: "+a.error);
    using var host=VaultServers.Link(false,a);Expect(VaultServers.Carries(host,a),"The link doesn't carry the account");
    var room=await Open(host,"","Typed name");
    var me=Me(room,host);
    Expect((string)me["name"]=="TestPilot"&&(string)me["av"]=="panda"&&(string)me["acc"]=="crown"&&(string)me["bd"]=="frost"&&room.Value<bool?>("guestSeat")==false,
        "Account seat: "+me.ToString(Newtonsoft.Json.Formatting.None));
    using var guest=VaultServers.Link(false,null);
    room=await Open(guest,host.code,"Mint");me=Me(room,guest);
    Expect((string)me["name"]=="Mint"&&me["bd"]==null&&room.Value<bool?>("guestSeat")==true,"Guest seat: "+me.ToString(Newtonsoft.Json.Formatting.None));
    // A guest who signs in in the lobby takes the seat with the account, as the web's Use account does.
    using var b=new VaultAccount(VaultLink.Loopback);
    using var other=VaultServers.Link(false,null);await Open(other,"","Amber");
    using var late=VaultServers.Link(false,b);
    room=await Open(late,other.code,"Rose");Expect(room.Value<bool?>("guestSeat")==true,"Rose should start as a guest");
    await b.Redeem("QRSTUVWXqrstuvwx");Expect(b.SignedIn,"Second sign-in: "+b.error);
    late.orders.Enqueue(new JObject{["action"]="linkAccount"});
    room=await Settle(late,r=>r.Value<bool?>("guestSeat")==false);me=Me(room,late);
    Expect((string)me["name"]=="TestPilot"&&(string)me["av"]=="panda","Linked seat: "+me.ToString(Newtonsoft.Json.Formatting.None));
    // The same account can't take a second seat in a room.
    using var twice=VaultServers.Link(false,b);
    room=await Open(twice,other.code,"Copy");Expect(room.Value<bool?>("guestSeat")==false&&(string)Me(room,twice)["id"]==late.id,"A second join should return the account's seat");
    // Signed out, the same link joins as a guest at once.
    await a.SignOut();Expect(!a.SignedIn,"Still signed in");
    using var after=VaultServers.Link(false,a);
    room=await Open(after,"","Pine");me=Me(room,after);
    Expect((string)me["name"]=="Pine"&&room.Value<bool?>("guestSeat")==true,"Signed out but joined as the account");
    foreach(var l in new[]{host,guest,other,late,twice,after})l.Farewell();
    Console.WriteLine("C# site OK: readiness, account seat with its look, guest seat, Use account, one seat per account, sign out");
 }
 // Friends on the loopback site, with the web's bodies: codes, a request and accept, an invite to a Vault Rush
 // lobby opened and joined, the card's friend state and saved stats, a guest, presence, and removing.
 // Needs `node Tools/net/site.cjs`, fresh each run.
 static async Task FriendsCheck(){
    JObject Latest(VaultLink l,JObject seen){while(l.frames.TryDequeue(out var f))seen=f;return seen;}
    async Task<JObject> Open(VaultLink l,string code,string name){
        var t=l.Enter(code,name);await Until(()=>l.status=="Lobby"||t.IsCompleted);if(!l.ready||l.failed)throw new Exception(l.status);
        JObject r=null;await Until(()=>(r=Latest(l,r))!=null&&(string)r["phase"]=="lobby");return r;
    }
    async Task Done(VaultAccount v,Task t,string what){await t;Expect(v.error==null,what+": "+v.error);}
    using var a=new VaultAccount(VaultLink.Loopback);using var b=new VaultAccount(VaultLink.Loopback);
    await Done(a,a.Redeem("ABCDEFGHijklmnop"),"Sign-in");await Done(b,b.Redeem("FRIENDfriend1234"),"Second sign-in");
    await Done(a,a.LoadFriends(),"List");await Done(b,b.LoadFriends(),"Second list");
    string codeA=(string)a.friends["code"],codeB=(string)b.friends["code"];
    Expect(codeA.Length==10&&codeB.Length==10&&codeA!=codeB&&a.FriendCode.Length==11,"Friend codes: "+codeA+" "+codeB);
    await b.AddFriend("ZZZZZZZZZZ");Expect(b.error!=null,"An unknown code was accepted");
    await b.AddFriend(codeB);Expect(b.error=="That’s your own friend code.","Own code: "+b.error);
    await Done(b,b.AddFriend(codeA[..5]+"-"+codeA[5..]),"Request");
    Expect(b.People("outgoing").Length==1&&b.friendNote=="Request sent","Request not shown as sent");
    await Done(a,a.LoadFriends(),"List after request");Expect(a.People("incoming").Length==1&&a.Waiting==1,"Request not received");
    await Done(a,a.AcceptFriend(codeB),"Accept");Expect(a.People("friend").Length==1&&(string)a.People("friend")[0]["name"]=="Mochi","Accept didn't apply");
    // TestPilot waits in a lobby on the account seat and invites Mochi, who opens the invite and joins it.
    using var host=VaultServers.Link(false,a);var room=await Open(host,"","Typed");
    Expect(room.Value<bool?>("guestSeat")==false,"Host should hold the account seat");
    a.Presence(host.code,host.id,host.Token);
    await Done(a,a.InviteFriend(codeB,host.code),"Invite");Expect(a.friendNote=="Invite sent · Valid for 10 minutes","Invite note: "+a.friendNote);
    await Done(b,b.LoadFriends(),"List with invite");
    var inv=b.Invites.FirstOrDefault();Expect(inv!=null&&(string)inv["invite"]["room"]==host.code&&(string)inv["invite"]["game"]=="vault"&&b.Waiting==1,"Invite not received");
    long expires=(long)inv["invite"]["expires"];
    await Done(b,b.OpenInvite(codeA,expires),"Open invite");
    Expect(b.opened is {} o&&o.game=="vault"&&o.room==host.code&&o.friend==codeA&&o.expires==expires,"Opened invite wrong");
    using var joiner=VaultServers.Link(false,b);room=await Open(joiner,host.code,"");
    Expect(room.Value<bool?>("guestSeat")==false&&((JArray)room["players"]).Count==2,"Invited join");
    await Done(b,b.DismissInvite(codeA,expires),"Dismiss");await Done(b,b.LoadFriends(),"List after dismiss");Expect(b.Invites.Length==0,"Invite still waiting");
    // The card: friend state and saved stats from the room seat, and a guest.
    await a.Seat(host.code,host.id,host.Token,joiner.id);
    a.seats.TryGetValue(joiner.id,out var s);
    Expect(s.error==null&&s.state=="friend"&&(int)s.profile["stats"]["vault"]["played"]==3&&(string)s.profile["joined"]=="2026-09","Card for a friend: "+s.state+" "+s.error+" "+s.profile);
    using var guest=VaultServers.Link(false,null);await Open(guest,host.code,"Mint");
    await a.Seat(host.code,host.id,host.Token,guest.id);a.seats.TryGetValue(guest.id,out s);
    Expect(s.error==null&&s.state=="guest","Card for a guest: "+s.state+" "+s.error);
    await a.Seat(host.code,host.id,"wrong-token",joiner.id);a.seats.TryGetValue(joiner.id,out s);Expect(s.error!=null,"A wrong seat token was accepted");
    // Removing ends the friendship on both sides; the card can then send a request again.
    await Done(a,a.RemoveFriend(codeB),"Remove");Expect(a.People("friend").Length==0,"Remove didn't apply");
    await a.Seat(host.code,host.id,host.Token,joiner.id,"trainStatus");a.seats.TryGetValue(joiner.id,out s);Expect(s.state=="none","After remove: "+s.state+" "+s.error);
    await a.Seat(host.code,host.id,host.Token,joiner.id,"trainRequest");a.seats.TryGetValue(joiner.id,out s);Expect(s.state=="outgoing","Card request: "+s.state+" "+s.error);
    await b.Seat(host.code,joiner.id,joiner.Token,host.id,"trainAccept");b.seats.TryGetValue(host.id,out s);Expect(s.state=="friend","Card accept: "+s.state+" "+s.error);
    foreach(var l in new[]{host,joiner,guest})l.Farewell();
    Console.WriteLine("C# friends OK: codes, request, accept, invite opened and joined, dismiss, card state and stats, guest, remove, card request and accept");
 }
 // The shop against the real account endpoint, with the web's bodies: buy with Crowns, equip, take off, the
 // site's refusals, a retried requestId applied once, and unlocking with Royals already in the account.
 // Needs `node Tools/net/account.cjs` (fresh each run). Never sends gemCheckout: the fixture refuses it.
 static async Task ShopCheck(){
    using var a=new VaultAccount("http://127.0.0.1:3195");
    async Task Ok(Task t,string what){await t;if(a.error!=null)throw new Exception(what+": "+a.error);}
    async Task Refused(Task t,string expect){await t;if(a.error!=expect)throw new Exception("Expected \""+expect+"\", got \""+a.error+"\"");}
    await Ok(a.Redeem("SHOPshop12345678"),"Sign-in");
    await Ok(a.LoadShop(),"Catalogue");
    if(a.Crowns!=60||a.Royals!=250)throw new Exception("Wallet wrong: "+a.Crowns+" C, "+a.Royals+" Royals");
    if(a.Prices("av").First(p=>p.key=="dragon").price!=30||a.Prices("av").First(p=>p.key=="phoenix").price!=null||a.FreeAvatars.Count()!=20||a.GiftUses!=3)throw new Exception("Catalogue wrong");
    if(a.RoyalTier("av","phoenix")!="legendary"||a.RoyalPrice("legendary","av")!=200||a.RoyalsOn||!a.Packs.SequenceEqual(new[]{100,500,1000}))throw new Exception("Royals catalogue wrong");
    var id=VaultAccount.RequestId();
    await Ok(a.Buy("av","dragon",id),"Buy");
    if(!a.Owns("av","dragon")||a.Crowns!=30)throw new Exception("Buy didn't apply: "+a.Crowns);
    await Ok(a.Buy("av","dragon",id),"Retried buy");
    if(a.Crowns!=30)throw new Exception("A retried requestId charged twice");
    await Refused(a.Buy("av","dragon"),"You already own that.");
    await Ok(a.Equip("av","dragon"),"Equip");
    if(a.Wearing("av")!="dragon"||a.Look("av")!="dragon")throw new Exception("Equip didn't apply");
    await Ok(a.Buy("bd","silver"),"Buy border");await Ok(a.Equip("bd","silver"),"Wear border");
    if(a.Crowns!=15||a.Wearing("bd")!="silver")throw new Exception("Border wrong");
    await Ok(a.Equip("bd",""),"Take off");if(a.Wearing("bd")!="")throw new Exception("Take off didn't apply");
    await Refused(a.Buy("bd","gold"),"Not enough Crowns.");
    await Refused(a.Buy("bd","ember"),"This item requires Royals.");
    await Refused(a.Equip("acc","halo"),"You do not own that yet.");
    await Ok(a.Buy("gift","rose"),"Buy gifts");if(a.GiftsLeft("rose")!=3||a.Crowns!=5)throw new Exception("Gift pack wrong");
    await Ok(a.RoyalBuy("av","phoenix"),"Unlock with Royals");
    if(!a.Owns("av","phoenix")||a.Royals!=50)throw new Exception("Royals unlock wrong: "+a.Royals);
    await Refused(a.RoyalBuy("acc","suncrest"),"Not enough Royals.");
    await Ok(a.Equip("av","phoenix"),"Equip Royals item");
    await Ok(a.LoadShop(),"Reload");if(a.Wearing("av")!="phoenix"||a.Crowns!=5||a.Royals!=50)throw new Exception("Not saved on the site");
    await Ok(a.Equip("av","panda"),"Free avatar"); // back to the seeded look, so the account check can follow on the same fixture
    await a.SignOut();if(a.SignedIn)throw new Exception("Still signed in");
    Console.WriteLine("C# shop OK: catalogue, buy with Crowns, equip, take off, refusals, retry once, Royals unlock");
 }
 static void SlowSceneLoad(){
    using var l=new VaultLink();
    l.Offer(new JObject{["phase"]="lobby"});
    l.Offer(new JObject{["phase"]="run",["start"]=42});
    for(int i=0;i<64;i++)l.Offer(new JObject{["tick"]=i});
    if(l.frames.Count!=16||l.frames.Any(x=>x["phase"]!=null)||
       (string)l.LatestRoom?["phase"]!="run"||l.LatestRoom.Value<int>("start")!=42)
        throw new Exception("Lost the room phase under snapshot pressure");
    l.Offer(new JObject{["phase"]="results"});
    if((string)l.LatestRoom["phase"]!="results")throw new Exception("Stale run phase");
    Console.WriteLine("Delayed scene load retained live phase and accepted results");
 }
 static async Task Main(string[] args){
    SlowSceneLoad();
    VaultWire.Check(File.ReadAllText("Unity6/Assets/Resources/Wire.json"));
    RunnerPhysics.Verify(File.ReadAllText("Unity6/Assets/Resources/Steps.json"));
    if(args.Contains("seeded"))RunnerPhysics.Verify(Console.In.ReadToEnd());
    Console.WriteLine("C# fixtures OK");
    if(args.Contains("lobby")){await LobbyCheck();return;}
    if(args.Contains("account")){await AccountCheck();return;}
    if(args.Contains("servers")){await ServersCheck();return;}
    if(args.Contains("site")){await SiteCheck();return;}
    if(args.Contains("friends")){await FriendsCheck();return;}
    if(args.Contains("shop")){await ShopCheck();return;}
    if(!args.Contains("local"))return;
    int wifi=Array.IndexOf(args,"--lan");
    if(wifi>=0&&!VaultServers.UseTestHost(args[wifi+1]))throw new Exception("Bad --lan");
    var faults=new Faults();
    using var a=new VaultLink(new Uri(VaultServers.Test),faults,VaultServers.TestSocket);
    using var b=VaultServers.Link(false,null);b.delay=50;b.jitter=20;b.loss=10;
    var tasks=new List<Task>{a.Enter("","Amber")};
    await Until(()=>a.status=="Lobby"||tasks[0].IsCompleted);
    if(!a.ready)throw new Exception(a.status);
    tasks.Add(b.Enter(a.code,"Mint"));
    await Until(()=>b.status=="Lobby"||tasks[1].IsCompleted);
    if(!b.ready)throw new Exception(b.status);
    a.launch=true;
    a.input="{\"seq\":1,\"x\":1,\"z\":0,\"op\":\"jump\"}";
    b.input="{\"seq\":1,\"x\":0,\"z\":-1,\"op\":\"punch\"}";
    await Until(()=>a.packets>25&&b.packets>25);
    faults.armed=true;
    await Task.Delay(3500);
    b.disconnect=true;
    await Until(()=>b.retries>0&&b.status=="Live");
    await Until(()=>faults.injected==3);
    int before=a.packets;
    await Task.Delay(1100);
    if(a.retries!=0||a.packets<=before||a.status!="Live")throw new Exception("Checkpoint interrupted live stream");
    Console.WriteLine("Timeout, 503 and 429 survived");
    foreach(var link in new[]{a,b}){
      var frame=link.frames.Last();
      if(!frame["players"].All(p=>p.Value<long>("seq")>0))throw new Exception("No ack");
      Console.WriteLine($"C# two peers OK frames={link.packets} reconnects={link.retries} ping={link.ping}");
    }
 }
}
