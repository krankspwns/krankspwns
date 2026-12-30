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
 static async Task Main(string[] args){
    VaultWire.Check(File.ReadAllText("Unity6/Assets/Resources/Wire.json"));
    RunnerPhysics.Verify(File.ReadAllText("Unity6/Assets/Resources/Steps.json"));
    if(args.Contains("seeded"))RunnerPhysics.Verify(Console.In.ReadToEnd());
    Console.WriteLine("C# fixtures OK");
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
