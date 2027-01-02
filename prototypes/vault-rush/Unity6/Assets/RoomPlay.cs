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
    string guest="",joinCode="";
    readonly Dictionary<string,VaultModel> actors=new();
    readonly Dictionary<string,Rig> poses=new();
    readonly Dictionary<string,long> strikes=new();
    readonly VaultModel[] guardians=new VaultModel[2];
    bool roomStarted,pausedControls;
    // The camera and look speed are the Settings record's (VaultOptions.cs), kept on the device as the web's vr-view and
    // vr-options are. First person is the web game's normal view; changing it saves, as the web's camera button does.
    bool firstPerson{get=>!VaultOptions.Chase;set{if(VaultOptions.Chase==value){VaultOptions.Chase=!value;VaultOptions.Save();}}}
    float sensitivity=>VaultOptions.LookScale;
    const float StartPitch=-.24f; // public/vault/play.js resets this on a fresh round
    float lookPitch=StartPitch;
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
        if(carried!=null){
            // Back from a map switch: pick up the same seat and fields.
            link=carried;carried=null;guest=carriedGuest??guest;joinCode=carriedCode??"";carriedGuest=carriedCode=null;
            return;
        }
        if(carriedGuest!=null){guest=carriedGuest;joinCode=carriedCode??"";carriedGuest=carriedCode=null;}
        // A friend's invite opened from another room: join it after the leave's reload, as the web's link does.
        if(inviteRoom!=null&&automation==""){joinCode=inviteRoom;inviteRoom=null;ConnectRoom();return;}
        if(ResumeSeat())return; // a seat saved before the app closed: RoomServers.cs
        if(automation!=""){
            // hd-play-003: both windowed pilots stalled on the locked Mac waiting on vsync. Players with
            // vsync off kept going. A mitigation, as Lab does, not a proven cause.
            QualitySettings.vSyncCount=0;Application.targetFrameRate=60;
            guest=automation;joinCode=Flag("-join");
            ConnectRoom();
        }else if(joinCode=="")joinCode=Flag("-join").Trim().ToUpperInvariant(); // an invite's code, ready to join
    }
    // Authenticated launchers may supply their own authorized HTTP session.
    public void ConnectRoom(VaultLink authorized=null){
        if(!Online||!roomStarted||link!=null)return;
        link=authorized??NewLink(); // live or test servers: RoomServers.cs
        link.delay=Setting("-delayMs",400);link.jitter=Setting("-jitterMs",200);link.loss=Setting("-lossPct",80);
        roomWorker=link.Enter(joinCode,guest);
    }
    void ExitRoom(){
        link?.Dispose();link=null;
        Cursor.lockState=CursorLockMode.None;
    }
    System.Threading.Tasks.Task roomWorker;
    string pilotState;
    float reportAt;
    bool pilotEnding;
    async void FinishPilot(bool ok){
        pilotEnding=true;
        link?.Dispose(); // LateUpdate still renders the final snapshot until quit.
        if(roomWorker!=null){
            var finished=await System.Threading.Tasks.Task.WhenAny(roomWorker,System.Threading.Tasks.Task.Delay(2000));
            if(finished!=roomWorker)Debug.LogWarning("Pilot shutdown timed out");
            else if(roomWorker.IsFaulted)Debug.LogWarning("Pilot transport fault on shutdown");
        }
        Application.Quit(ok?0:1);
    }
    void RoomFrame(){
        if(pilotEnding)return;
        if(!roomStarted)return;
        FriendFrame();
        if(link==null){LobbyStage(null);return;}
        if(Input.GetKeyDown(KeyCode.F2))Configure(!high);
#if UNITY_WEBGL && !UNITY_EDITOR
        if(!VaultBrowser.Ready(link.LatestRoom))return;
#endif
        bool fresh=false;
        while(link.frames.TryDequeue(out var data)){Accept(data);fresh=true;}
        lobby=link.LatestRoom??lobby;
        if(automation!=""&&(pilotState!=link.status||Time.realtimeSinceStartup>=reportAt)){
            pilotState=link.status;reportAt=Time.realtimeSinceStartup+2;
            Debug.Log($"Pilot transport phase={lobby?["phase"]} live={pilotState=="Live"} failed={link.failed} packets={link.packets} retries={link.retries} own={localRunner?.Value<long>("seq")} peer={gotPeer}");
        }
        if(lobby==null)return;
        if(!Finished)CloseStage();
        if((string)lobby["phase"]=="lobby"){
            if(automation!=""&&link.id==(string)lobby["hostId"]){
                if(!announced){Debug.Log("Pilot code "+link.code);announced=true;}
                if(((JArray)lobby["players"]).Count>=Max(2,Setting("-seats",12)))link.launch=true;
            }
            LobbyStage((JArray)lobby["players"]);
            return;
        }
        LeaveStage();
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
                avatar.Wear((string)p["acc"]);
                poses[id]=new Rig(avatar);strikes[id]=0;
            }
            Transform root=avatar.root;
            bool gone=p.Value<bool>("departed")||p.Value<bool>("out");
            bool unseen=self&&Hands&&!Yes(p,"returnTrip")&&!Yes(p,"robot");
            if(self)Mark(unseen||gone?null:avatar);
            root.gameObject.SetActive(!gone&&!unseen);
            if(gone)continue;
            Vector3 pos=self?mine:SamplePeer(p);
            float dist=Vector2.Distance(new Vector2(pos.x,pos.z),new Vector2(poses[id].place.x,poses[id].place.z));
            var pose=poses[id];pose.place=pos;pose.online=true;
            float lift=Max(0,pos.y-ClassicFootY(pos)-.02f);
            float age=9; // blows are posed by PoseRunner
            bool sliding=now-p.Value<long>("slide")<620;
            float hurt=1-Ease(0,330,now-p.Value<long>("hit"));
            bool lying=Lies(p,now),riding=Ms(p,"rocketUntil")>now;
            root.position=Presentation!=null&&!gone?pos+Vector3.up*Max(0,SpringLift(pos.x,-pos.z)-Max(0,pos.y-.02f)):pos;
            if(!avatar.Dressed)AnimateRunner(pose,root,dist>.45f||sliding||lying||riding?0:dist,dt,lift,age,0,0,
                          ref pose.stridePhase,ref pose.walkWeight);
            PoseRunner(p,pose,root,self?Heading:p.Value<float>("angle"),pos.y-ClassicFootY(pos)-.02f,now,dt);
            if(Presentation!=null&&!gone&&!lying)root.position+=Vector3.up*Max(0,PadLift(pos.x,-pos.z)-Max(0,root.position.y-WebFloor(pos.x,-pos.z)));
            if(p.Value<long>("hit")>strikes[id]){
                strikes[id]=p.Value<long>("hit");var from=p.Value<float>("from");
                if(Presentation==null)fx.Burst(pos+Vector3.up,hurt==0?0:16,3,Spark,new Vector3(-Sin(from),.3f,Cos(from)));
            }
            fx.Contact(new Vector3(pos.x,ClassicFootY(pos)+.02f,pos.z),.62f,.48f/(1+Max(0,lift)));
        }
        int warningCount=0;
        var guards=snapshot["world"]?["guards"] as JArray;
        for(int i=0;i<2;i++){
            var guard=guardians[i].root;
            bool show=Presentation==null&&guards!=null&&guards.Count>i&&guards[i].Value<int>("hp")>0;
            guard.gameObject.SetActive(show);
            if(!show)continue;
            var g=guards[i];var pos=GuardPosition(g,i);pos.y=ClassicFootY(pos);
            guard.SetPositionAndRotation(pos,Quaternion.Euler(0,-g.Value<float>("angle")*Rad2Deg,0));
            Warn(guardians[i],g,now,ref warningCount);
            fx.Contact(pos+Vector3.up*.032f,1.9f,.61f);
        }
        for(int n=warningCount;n<warnings.Count;n++)warnings[n].enabled=false;
        if(Presentation==null&&snapshot["loot"] is JArray coins)foreach(var item in coins){
            if(item.Value<long>("wait")>now||item.Value<long>("taken")>0)continue;
            Vector3 spot=World(item);
            spot.y=ClassicFootY(spot)+.42f+.09f*Sin(sceneTime*3+spot.x);
            if((mine-spot).sqrMagnitude<576)fx.Treasure(spot,view.transform,item.Value<int>("value"));
        }
        PlaceCamera(localRunner,mine,now,dt);
        Shader.SetGlobalVector("_Runner",mine);Shader.SetGlobalFloat("_RushTime",sceneTime);
        fx.Finish(view,dt,sceneTime,high);
        if(automation!="")MeasurePilot(now);
    }
    readonly List<LineRenderer> warnings=new();
    Vector3 GuardPosition(JToken g,int slot){
        if(history.Count<2)return World(g);
        JToken Find(JObject frame)=>frame["world"]?["guards"] is JArray a&&slot<a.Count?a[slot]:null;
        var a=Find(history[0]);var b=Find(history[1]);
        if(a==null||b==null||(string)a["kind"]!=(string)b["kind"]||(World(a)-World(b)).sqrMagnitude>16)return World(g);
        long t=history[0].Value<long>("tick"),u=history[1].Value<long>("tick");
        return Vector3.Lerp(World(a),World(b),(playhead-t)/(float)Math.Max(1,u-t));
    }
    static Vector3 WarnPoint(Vector3 p)=>new(p.x,ClassicFootY(p)+.10f,p.z);
    void Warn(VaultModel model,JToken g,long now,ref int used){
        long at=g.Value<long>("at"),end=g.Value<long>("until");
        bool wind=(string)g["mode"]=="wind";
        float t=wind?Clamp01((now-at)/(float)Math.Max(1,end-at)):0;
        float hit=1-Ease(0,370,now-g.Value<long>("slam"));
        float lift=Ease(0,.72f,t)*(1-Ease(.8f,1,t));
        model.Joint("Upper arm -1").localRotation=model.Joint("Upper arm 1").localRotation=Quaternion.Euler(138*lift-24*hit,0,0);
        model.Joint("Helmet").localRotation=Quaternion.Euler(18*hit-12*lift,0,0);
        if(!(g["zones"] is JArray zones)||zones.Count==0||(!wind&&hit<=0))return;
        string skill=(string)g["skill"];
        bool lane=(skill=="rush"||skill=="beam")&&zones.Count>1;
        for(int i=0;i<(lane?1:zones.Count);i++){
            if(used==warnings.Count)warnings.Add(Instantiate(ring));
            var line=warnings[used++];line.enabled=true;
            line.startColor=line.endColor=new Color(1,wind?.52f*(1-t):.88f,.07f);
            line.widthMultiplier=.06f+.09f*(wind?t:hit);
            Vector3 a=World(zones[i]);float r=zones[i].Value<float>("r");
            line.positionCount=64;
            if(lane){
                Vector3 b=World(zones[zones.Count-1]);
                var dir=(b-a).normalized;var side=Vector3.Cross(Vector3.up,dir)*r;
                // Extend both ends by the server radius and follow stepped ground.
                for(int j=0;j<64;j++){
                    float u=j/16f;
                    float x=Clamp01(u)-Clamp01(u-2),y=Clamp01(u-1)-Clamp01(u-3);
                    line.SetPosition(j,WarnPoint(Vector3.Lerp(a-dir*r,b+dir*r,x)+side*(2*y-1)));
                }
            }else for(int j=0;j<64;j++)
                line.SetPosition(j,WarnPoint(a+Quaternion.Euler(0,j*360f/64,0)*Vector3.right*r));
        }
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
        var file=Flag("-metrics","pilot.csv");
        System.IO.File.WriteAllLines(file,intervals);
        corrections.Sort();
        float Percent(float p)=>corrections.Count==0?0:corrections[CeilToInt(corrections.Count*p)-1];
        System.IO.File.WriteAllText(System.IO.Path.ChangeExtension(file,"corrections.csv"),
            "count,median_m,p95_m,p99_m,max_m,snaps,locked_resets\n"+
            FormattableString.Invariant($"{corrections.Count},{Percent(.5f):F5},{Percent(.95f):F5},{Percent(.99f):F5},{Percent(1):F5},{snaps},{lockedResets}\n"));
        ok &= corrections.Count>0;
        if(!ok)Debug.LogWarning($"Pilot failure: guestInput={gotPeer} packets={link.packets} ownSeq={localRunner.Value<long>("seq")} forced={forced} retries={link.retries} corrections={corrections.Count} live={link.status=="Live"}");
        Debug.Log(ok?"Native peer passed":"Native peer failed");
        FinishPilot(ok);
    }
}
