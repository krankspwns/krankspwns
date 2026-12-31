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
 static async Task Main(string[] args){
    VaultWire.Check(File.ReadAllText("Unity6/Assets/Resources/Wire.json"));
    RunnerPhysics.Verify(File.ReadAllText("Unity6/Assets/Resources/Steps.json"));
    if(args.Contains("seeded"))RunnerPhysics.Verify(Console.In.ReadToEnd());
    Console.WriteLine("C# fixtures OK");
    if(args.Contains("lobby")){await LobbyCheck();return;}
    if(args.Contains("account")){await AccountCheck();return;}
    if(!args.Contains("local"))return;
    var faults=new Faults();
    using var a=new VaultLink(new Uri(VaultLink.Loopback),faults,u=>u.AbsoluteUri=="ws://127.0.0.1:3194/play");
    using var b=new VaultLink{delay=50,jitter=20,loss=10};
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
