// Exercise the shipping C# state machine and HTTP handlers. Only platform audio and Unity UI are stand-ins.
using System;
using System.Net.Http;
using System.IO;
using System.Linq;
using System.Text;
using System.Collections.Generic;
using J=System.Collections.Generic.Dictionary<string,object>;
namespace UnityEngine {
 static class Time {public static float realtimeSinceStartup=1;}
 static class Mathf {public static float Min(float a,float b)=>Math.Min(a,b);public static float Clamp(float v,float a,float b)=>Math.Clamp(v,a,b);}
 enum UserAuthorization {Microphone}
 static class Application { public static bool HasUserAuthorization(UserAuthorization a)=>true; public static void RequestUserAuthorization(UserAuthorization a){} public static string temporaryCachePath=>".";}
}
class RoomWeb{public static RoomLink Current;}
public sealed partial class PartyTable{
 string error,session;View state;public class View{public bool localRoom;public string detail;}
 public class Privacy{public bool Hidden;} Privacy privacy;
 partial void ResetSpeech();partial void TickSpeech();
}
static class TrainRecorder {
 public static bool replay,record;
 public static bool Record(string path){File.Copy(Environment.GetEnvironmentVariable("TEST_AAC"),path);return record=true;}
 public static bool Replay(string path)=>replay=File.ReadAllBytes(path).SequenceEqual(File.ReadAllBytes(Environment.GetEnvironmentVariable("TEST_AAC")));
 public static void Stop(){record=replay=false;}
}
class Local:IRoomTransport{
 HttpClient h=new();public bool drop;public int lost;
 public void Send(string method,string url,string body,string token,Action<int,string> done){
  var req=new HttpRequestMessage(new HttpMethod(method),url);
  if(body!=null)req.Content=new StringContent(body,Encoding.UTF8,"application/json");
  if(token!=null)req.Headers.Add("x-tok",token);
  var res=h.Send(req);var s=res.Content.ReadAsStringAsync().Result;

  if(drop&&body!=null&&body.Contains("speakVoice")){lost++;done(0,"");return;}
  done((int)res.StatusCode,s);
 }
}
public sealed partial class TrainWebRoom{
 RoomLink link;J S=>link.state;J Me=>S.Map("me");string Name(string id)=>id;
 static J D(params (string k,object v)[] pairs){var d=new J();foreach(var (k,v) in pairs)d[k]=v;return d;}
 void Add(PartyTable.View v,string label,Action a){}
 static long clock=5000;
 static void Assert(bool ok,string name){if(!ok)throw new Exception(name);Console.WriteLine(name+" passed");}
 public static void Main(){
 string url=Console.ReadLine(),code=Console.ReadLine();
 var net=new Local();
 TrainWebRoom Make(){
  var r=new TrainWebRoom{link=new RoomLink(url,"last-train",net,()=>clock)};
  r.link.echo=new[]{"version","match","round","step","lotNumber","board","dealStep","turn"};
  r.link.Resume(new RoomLink.Seat{code=code,pid=Console.ReadLine(),tok=Console.ReadLine()});
  r.link.Pump();r.link.Pump();return r;
 }
 var a=Make();var b=Make();
 RoomWeb.Current=b.link;b.Begin();Assert(active==null,"other seat blocked");
 RoomWeb.Current=a.link;
 void Start(){a.Begin();a.link.Pump();CheckAudio(false);Assert(TrainRecorder.record,"authorized recorder "+a.link.error);}
 Start();CheckAudio(true);Assert(!TrainRecorder.record&&active==null,"privacy stop");
 Start();a.S["paused"]=true;CheckAudio(false);
 Assert(active==null&&!TrainRecorder.record,"pause stop");a.S["paused"]=false;
 Start();a.link.Resume(new RoomLink.Seat{pid=a.owner.pid,code=code,tok=a.owner.tok});
 CheckAudio(false);Assert(active==null&&!TrainRecorder.record,"seat change stop");
 a.Begin();UnityEngine.Time.realtimeSinceStartup+=10;CheckAudio(false);
 Assert(active==null&&!TrainRecorder.record,"reservation timeout");
 a.link.Pump();CheckAudio(false);
 Assert(active==null&&!TrainRecorder.record,"late reservation ignored");
 Start();UnityEngine.Time.realtimeSinceStartup=a.stopAt+.01f;net.drop=true;CheckAudio(false);
 Assert(!TrainRecorder.record&&a.upload!=null,"timed send");a.link.Pump();CheckAudio(false);
 Assert(net.lost==2&&a.upload!=null&&!a.sending,"lost upload retained");
 net.drop=false;a.SendClip();a.link.Pump();CheckAudio(false);
 Assert(a.S.List("speeches")?.Count==1,"idempotent retry");
 clock+=2200;b.link.Pump();b.link.Pump();
 RoomWeb.Current=b.link;
 b.PlayClip(b.S.List("speeches")[0].Map("audio").Text("id"));
 Assert(TrainRecorder.replay,"second seat replay");
 CheckAudio(true);Assert(!TrainRecorder.replay,"replay privacy stop");
 b.PlayClip(b.S.List("speeches")[0].Map("audio").Text("id"));
 Assert(TrainRecorder.replay,"repeat replay");
 b.S["phase"]="night";CheckAudio(false);
 Assert(!TrainRecorder.replay&&active==null,"stop on phase change");
 }
}
