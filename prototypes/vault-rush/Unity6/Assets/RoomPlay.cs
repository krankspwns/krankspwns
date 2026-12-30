using System;
using System.Collections.Generic;

using UnityEngine;
using Newtonsoft.Json.Linq;
using static UnityEngine.Mathf;

public partial class Encounter {
    static string Flag(string name,string fallback=""){
        var args=Environment.GetCommandLineArgs();
        int i=Array.IndexOf(args,name);
        return i>=0&&i+1<args.Length?args[i+1]:fallback;
    }
    static int Setting(string name,int max)=>int.TryParse(Flag(name),out int n)?Clamp(n,0,max):0;
    static readonly string automation=Flag("-pilot");
    bool Online=>inRoom;
    bool inRoom;
    string guest="Pilot",joinCode="";
    readonly Dictionary<string,VaultModel> actors=new();
    readonly Dictionary<string,Rig> poses=new();
    readonly Dictionary<string,float> strides=new();
    readonly Dictionary<string,long> strikes=new();
    readonly VaultModel[] guardians=new VaultModel[2];
    bool roomStarted,firstPerson,pausedControls;
    float lookPitch=-.14f,sensitivity=1;
    int visibleFrames;
    void InitializeRoom(){
        roomStarted=true;
        Application.runInBackground=true;
        foreach(var m in party)m.root.gameObject.SetActive(false);
        boss.root.gameObject.SetActive(false);ring.enabled=false;fx.Clear();
        guardians[0]=boss;
        guardians[1]=new VaultModel("golden");
        guardians[1].root.gameObject.SetActive(false);
        view.fieldOfView=56;
        view.transform.position=new Vector3(0,4,-10);
        view.transform.LookAt(Vector3.up);
        if(automation!=""){
            guest=automation;joinCode=Flag("-join");
            ConnectRoom();
        }
    }
    // Authenticated launchers may supply their own authorized HTTP session.
    public void ConnectRoom(VaultLink authorized=null){
        if(!Online||!roomStarted||link!=null)return;
        link=authorized??new VaultLink();
        link.delay=Setting("-delayMs",400);link.jitter=Setting("-jitterMs",200);link.loss=Setting("-lossPct",80);
        _=link.Enter(joinCode,guest);
    }
    void ExitRoom(){
        link?.Dispose();link=null;
        Cursor.lockState=CursorLockMode.None;
    }
    void RoomFrame(){
        if(!roomStarted||link==null)return;
        if(Input.GetKeyDown(KeyCode.F2))Configure(!high);
        bool fresh=false;
        while(link.frames.TryDequeue(out var data)){Accept(data);fresh=true;}
        if(lobby==null)return;
        if((string)lobby["phase"]=="lobby"){
            if(automation!=""&&link.id==(string)lobby["hostId"]){
                if(!announced){Debug.Log("Pilot code "+link.code);announced=true;}
                if(((JArray)lobby["players"]).Count>=Max(2,Setting("-seats",12)))link.launch=true;
            }
            return;
        }
        if((string)lobby["phase"]=="results"){Cursor.lockState=CursorLockMode.None;return;}
        if(localRunner==null)return;
        long now=link.Clock;
        float dt=Min(.1f,Time.unscaledDeltaTime);
        var stick=automation==""?Controls(dt):Scripted(now);
        var mine=DriveRoom(stick,dt,fresh);
        sceneTime+=dt;
        fx.Begin();
        foreach(var p in snapshot["players"]){
            string id=(string)p["id"];
            bool self=id==link.id;
            if(!actors.TryGetValue(id,out var avatar)){
                avatar=actors[id]=new VaultModel(Equipment.Body((string)p["av"],(string)p["acc"]));
                poses[id]=new Rig(avatar);strides[id]=0;strikes[id]=0;
            }
            Transform root=avatar.root;
            bool gone=p.Value<bool>("departed")||p.Value<bool>("out");
            root.gameObject.SetActive(!gone&&!(self&&firstPerson));
            if(gone)continue;
            Vector3 pos=self?mine:SamplePeer(p);
            float dist=Vector2.Distance(new Vector2(pos.x,pos.z),new Vector2(root.position.x,root.position.z));
            var pose=poses[id];
            strides[id]+=Min(.25f,dist)*4.65f;
            float lift=pos.y-ClassicFootY(pos);
            float weight=Clamp01(dist/Max(.001f,dt*2))*(1-Ease(.04f,.42f,lift));
            float stride=Sin(strides[id])*45*weight;
            float age=(now-p.Value<long>("swing"))*.001f;
            float punch=Ease(0,.08f,age)*(1-Ease(.1f,.33f,age));
            bool sliding=now-p.Value<long>("slide")<620;
            float hurt=1-Ease(0,330,now-p.Value<long>("hit"));
            root.position=pos;
            var yaw=self? -Heading*Rad2Deg:-p.Value<float>("angle")*Rad2Deg;
            root.rotation=Quaternion.Euler(0,yaw,0);
            Pose(avatar,stride,punch);
            pose.Face(sceneTime+strides[id]*.01f,Max(hurt,punch));
            pose.hips.localPosition=pose.hipRest+Vector3.up*(sliding?-.26f:.025f*weight*Abs(Sin(strides[id])));
            pose.torso.localRotation*=Quaternion.Euler((sliding?36:0)+hurt*22,0,p.Value<long>("wall")>0?18*p.Value<int>("wallSide"):0);
            if(lift>.1f||sliding)pose.leg[0].localRotation=Quaternion.Euler(sliding?78:41,0,0);
            if(p.Value<long>("charge")>now-3000)pose.right.localRotation=Quaternion.Euler(-39,0,-26);
            if(p.Value<long>("hit")>strikes[id]){
                strikes[id]=p.Value<long>("hit");var from=p.Value<float>("from");
                fx.Burst(pos+Vector3.up,hurt==0?0:16,3,Spark,new Vector3(-Sin(from),.3f,Cos(from)));
            }
            fx.Contact(new Vector3(pos.x,ClassicFootY(pos)+.02f,pos.z),.62f,.48f/(1+Max(0,lift)));
        }
        var guards=snapshot["world"]?["guards"] as JArray;
        for(int i=0;i<2;i++){
            var guard=guardians[i].root;
            bool show=guards!=null&&guards.Count>i&&guards[i].Value<int>("hp")>0;
            guard.gameObject.SetActive(show);
            if(!show)continue;
            var g=guards[i];var pos=World(g);pos.y=ClassicFootY(pos);
            guard.SetPositionAndRotation(pos,Quaternion.Euler(0,-g.Value<float>("angle")*Rad2Deg,0));
            fx.Contact(pos+Vector3.up*.032f,1.9f,.61f);
        }
        if(snapshot["loot"] is JArray coins)foreach(var item in coins){
            if(item.Value<long>("wait")>now||item.Value<long>("taken")>0)continue;
            Vector3 spot=World(item);
            spot.y=ClassicFootY(spot)+.42f+.09f*Sin(sceneTime*3+spot.x);
            if((mine-spot).sqrMagnitude<576)fx.Treasure(spot,view.transform,item.Value<int>("value"));
        }
        var focus=mine+Vector3.up*1.19f;
        var aim=Quaternion.Euler(-lookPitch*Rad2Deg,orbit,0);
        var offset=aim*Vector3.back*5+Vector3.up*.73f;
        float distance=offset.magnitude;
        if(Physics.SphereCast(focus,.21f,offset.normalized,out var hit,distance,1<<8,QueryTriggerInteraction.Ignore))
            distance=Max(.34f,hit.distance-.18f);
        cameraRange=Min(distance,Lerp(cameraRange,distance,1-Exp(-9*dt)));
        view.transform.SetPositionAndRotation(firstPerson?focus:focus+offset.normalized*cameraRange,aim);
        view.fieldOfView=firstPerson?77:64;
        Shader.SetGlobalVector("_SightTarget",firstPerson?Vector4.zero:new Vector4(mine.x,mine.y+.82f,mine.z,1));
        Shader.SetGlobalVector("_Runner",mine);Shader.SetGlobalFloat("_RushTime",sceneTime);
        fx.Finish(view,dt,sceneTime,high);
        if(automation!="")MeasurePilot(now);
    }
    bool announced,forced;
    int lastEdge=-1;
    Vector2 Scripted(long now){
        float t=Max(0,(now-roundStart)*.001f);
        orbit=90+Sin(t)*25;
        int edge=(int)(t*1.33f);
        if(edge!=lastEdge&&t>0){Edge(edge%4==2?"jump":edge%4==3?"slide":"punch");lastEdge=edge;}
        if(!forced&&t>4&&Arg("-drop")){forced=true;link.disconnect=true;}
        return new Vector2(Cos(t*2),Sin(t*2));
    }
    readonly List<string> intervals=new();
    bool gotPeer;
    void MeasurePilot(long now){
        if(now<roundStart)return;
        if(!gotPeer)foreach(var p in snapshot["players"])if((string)p["id"]!=link.id&&p.Value<long>("seq")>0)gotPeer=true;
        if(++visibleFrames%60==0)intervals.Add(FormattableString.Invariant($"{now},{link.packets},{link.ping},{variance:F2},{correction:F4},{link.retries}"));
        if(now-roundStart<11000)return;
        bool ok=gotPeer&&link.packets>120&&localRunner.Value<long>("seq")>0&&(!forced||link.retries>0)&&link.status=="Live";
        System.IO.File.WriteAllLines(Flag("-metrics","pilot.csv"),intervals);
        Debug.Log(ok?"Native peer passed":"Native peer failed");
        Application.Quit(ok?0:1);
    }
}
