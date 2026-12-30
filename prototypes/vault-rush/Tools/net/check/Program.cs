using System;
using System.Threading.Tasks;
using Newtonsoft.Json.Linq;
using System.IO;
using System.Linq;
using System.Collections.Generic;
class Check{
 static async Task Until(Func<bool> f){
    for(int i=0;i<1800;i++){if(f())return;await Task.Delay(10);}
    throw new Exception("timeout");
 }
 static async Task Main(string[] args){
    VaultWire.Check(File.ReadAllText("Unity6/Assets/Resources/Wire.json"));
    RunnerPhysics.Verify(File.ReadAllText("Unity6/Assets/Resources/Steps.json"));
    Console.WriteLine("C# fixtures OK");
    if(!args.Contains("local"))return;
    using var a=new VaultLink();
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
    await Task.Delay(3500);
    b.disconnect=true;
    await Until(()=>b.retries>0&&b.status=="Live");
    await Task.Delay(1100);
    foreach(var link in new[]{a,b}){
      var frame=link.frames.Last();
      if(!frame["players"].All(p=>p.Value<long>("seq")>0))throw new Exception("No ack");
      Console.WriteLine($"C# two peers OK frames={link.packets} reconnects={link.retries} ping={link.ping}");
    }
 }
}
