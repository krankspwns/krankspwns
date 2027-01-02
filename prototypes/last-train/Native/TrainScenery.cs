using System;
#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;
#endif

// Which of the web version's 3D scenes belongs behind each phase. Practice journeys, the sequential
// table and web rooms each name their phases a little differently; all of them land on one of six keys.
static class TrainScenes {
    public const string Station="station",Night="night",Lounge="lounge",Ballot="ballot",Ending="ending";
    public static string For(string phase)=>phase switch{
        "lobby" or "briefing" or "boarding" or "size" or "role" or "manifest"=>Station,
        "settling" or "night" or "moves" or "special" or "responses"=>Night,
        "gathering" or "morning" or "discussion" or "lounge" or "talk"=>Lounge,
        "voting" or "vote" or "tie" or "revoteInfo" or "voteResult" or "result"=>Ballot,
        "finished" or "end" or "awards" or "quests" or "history"=>Ending,
        _=>null
    };
    // The station only moves once boarding starts. Before that the group waits on the platform.
    public static bool Waiting(string phase)=>phase is "lobby" or "briefing" or "size" or "role" or "manifest";
}

#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        // The rules phase behind the scene, e.g. "boarding". Unset for menus and other games.
        [NonSerialized] public string trainPhase;
        [NonSerialized] public int[] platformOrder;
        // The dawn vote: where each seat stands on the hall floor (0 to 1 each way) and your own choice, or 0.
        [NonSerialized] public (float x,float y,float angle)[] trainSpots;
        [NonSerialized] public string[] trainIds;
        // Punches in the lounge: who swung, who was hit (or -1), how long ago, and which way.
        [NonSerialized] public (int from,int to,float age,float direction)[] trainHits;
        // The vote: the seat you have chosen, and who cannot be voted for in a runoff.
        [NonSerialized] public int trainPick=-1;
        // Practice: the night number, the listening coin, and searching your cabin where you stand.
        [NonSerialized] public int trainRound;
        [NonSerialized] public (int flips,int bonus,bool heads) trainCoin;
        [NonSerialized] public Func<int,bool> trainSearch,trainMaySearch;
        [NonSerialized] public Func<int,string> trainFound;
        // Who the cannon takes, for rooms whose table has no practice ballot on it.
        [NonSerialized] internal TrainBallot trainExit;
        // When an online cabin visit began, and whether it is an attack.
        [NonSerialized] public long trainCallAt;
        [NonSerialized] public bool trainRaid;
        [NonSerialized] public bool[] trainBarred;
        [NonSerialized] public int trainMinutes;
        [NonSerialized] public long trainPhaseStart;
        [NonSerialized] public float trainPhaseLength;
    }
}
#endif

#if UNITY_5_3_OR_NEWER
// One traveller in a 3D scene. Built from the same roster model as the portraits, sized to the web
// version's 1.42 standing height, and posed with the roster's Idle, Walk, Celebrate and Jump clips.
sealed class TrainActor {
    public const int Idle=0,Walk=1,Cheer=2,Jump=3;
    public readonly string id;
    public readonly AvatarRig rig;
    public readonly Transform root,body,shadow;
    float clock;
    int clip=-1;
    public TrainActor(string id,Transform parent,Mesh quad,Material shade,Shader finish=null){
        this.id=id;
        root=new GameObject("Traveller "+id).transform;
        root.SetParent(parent,false);
        rig=finish?new AvatarRig(id,finish):new AvatarRig(id);
        rig.PreparePreview(id);
        body=rig.root;
        body.SetParent(root,false);
        body.localPosition=Vector3.zero;
        body.localRotation=Quaternion.identity;
        body.localScale=Vector3.one*(1.42f/1.6f);
        foreach(var part in body.GetComponentsInChildren<Transform>(true))part.gameObject.layer=TrainLook.Cast;
        var s=new GameObject("Shadow"){layer=TrainLook.Airborne};
        s.transform.SetParent(root,false);
        s.transform.localPosition=new Vector3(0,.025f,0);
        s.transform.localRotation=Quaternion.Euler(90,0,0);
        s.transform.localScale=new Vector3(.84f,.84f,1);
        s.AddComponent<MeshFilter>().sharedMesh=quad;
        var r=s.AddComponent<MeshRenderer>();
        r.sharedMaterial=shade;
        r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        shadow=s.transform;
    }
    // x, y, z in Unity space; yaw in radians as the web version writes it (three.js rotation.y).
    public void Place(float x,float y,float z,float webYaw,float scale=1){
        root.localPosition=new Vector3(x,y,z);
        root.localRotation=Quaternion.Euler(0,-webYaw*Mathf.Rad2Deg,0);
        root.localScale=Vector3.one*scale;
    }
    public void Pose(int next,float dt,bool calm,float offset=0){
        if(next!=clip){clip=next;clock=offset;}
        clock+=calm?0:Mathf.Clamp(dt,0,.1f);
        rig.TrainPose(clip,calm?offset:clock);
    }
    public void PoseAt(int next,float seconds){
        clip=next;clock=seconds;
        rig.TrainPose(clip,seconds);
    }
    public bool Visible{get=>root.gameObject.activeSelf;set=>root.gameObject.SetActive(value);}
    public void Dispose(){rig.Dispose();UnityEngine.Object.Destroy(root.gameObject);}
}

public partial class AvatarRig {
    // The fitting room's pose without moving or resizing the model, which the scene places itself.
    internal void TrainPose(int clip,float seconds){
        if(motion==null)return;
        clip=Mathf.Clamp(clip,0,motion.clips.Length-1);
        if(lastClip!=clip)RestPose();
        lastClip=clip;
        float t=Mathf.Repeat(Mathf.Max(0,seconds),motion.duration[clip]);
        if(clip==2||clip==RosterMotion.Jump)t=Mathf.Min(Mathf.Max(0,seconds),motion.duration[clip]-.001f);
        foreach(var track in motion.clips[clip]){
            var (a,b,u)=track.Window(t);
            var v=track.keys;
            var pivot=pivots[track.node];
            pivot.localPosition=Vector3.Lerp(Position(v,a+1),Position(v,b+1),u);
            pivot.localRotation=Quaternion.Slerp(Rotation(v,a+4),Rotation(v,b+4),u);
            pivot.localScale=Vector3.Lerp(Position(v,a+8),Position(v,b+8),u);
        }
    }
    internal float TrainDuration(int clip)=>motion==null?1:motion.duration[Mathf.Clamp(clip,0,motion.duration.Length-1)];
}

// What every scene is handed each frame.
sealed class TrainFrame {
    public PartyTable.View view;
    public string phase;
    public float age;        // seconds since this scene came up
    public float phaseAge;   // seconds since the rules entered the current phase
    public float phaseLength;// the rules' own length for the phase, when it has one
    public float dt,time;
    public bool calm;        // motion off: hold still poses
    public float aspect;
    public bool landscapeTable;
    public TrainCabinWalk cabin; // your own cabin, which you walk around in an online room
    public TrainWalk walk;   // the corridor walk the night controls drive (PartyTable.hallWalk)
    public bool Waiting=>TrainScenes.Waiting(phase);
}

abstract class TrainScene {
    protected TrainWorld world;
    public void Attach(TrainWorld w){world=w;}
    public abstract void Enter(TrainFrame f);
    public abstract void Frame(TrainFrame f);
    public abstract void Exit();
    // How the scene is lit and finished this frame, in the web version's numbers.
    public abstract TrainMood Mood{get;}
}

// The 3D world behind the Last Train table. It owns a perspective camera, the shared materials,
// the travellers and whichever scene the phase calls for. The portrait table stays untouched
// underneath, so any failure here simply falls back to it.
sealed class TrainWorld {
    public readonly Transform root;
    public readonly Camera camera;
    public readonly Mesh quad;
    public readonly Texture2D soft;
    readonly Shader softShader;
    readonly List<UnityEngine.Object> owned=new();
    readonly Dictionary<string,TrainScene> scenes=new();
    readonly Dictionary<string,TrainSet> rooms=new();
    readonly List<TrainActor> actors=new();
    public readonly Material shade;
    readonly Shader surface; // the web's avatar material, when this device can draw it
    readonly TrainLook look;
    TrainScene current;
    string currentKey;
    float entered;

    public TrainWorld(){
        softShader=Resources.Load<Shader>("TrainSoft");
        if(!softShader||!softShader.isSupported)throw new InvalidOperationException("TrainSoft unavailable");
        root=new GameObject("Last Train world").transform;
        root.position=new Vector3(0,0,400); // clear of the portrait table at the origin
        camera=new GameObject("Last Train camera").AddComponent<Camera>();
        camera.transform.SetParent(root,false);
        camera.clearFlags=CameraClearFlags.SolidColor;
        camera.backgroundColor=new Color(.086f,.13f,.247f);
        camera.fieldOfView=30;camera.nearClipPlane=.1f;camera.farClipPlane=120;
        camera.enabled=false;
        quad=new Mesh{name="Train quad",vertices=new[]{new Vector3(-.5f,-.5f,0),new Vector3(.5f,-.5f,0),new Vector3(.5f,.5f,0),new Vector3(-.5f,.5f,0)},
            uv=new[]{new Vector2(0,0),new Vector2(1,0),new Vector2(1,1),new Vector2(0,1)},triangles=new[]{0,2,1,0,3,2}};
        quad.RecalculateBounds();
        owned.Add(quad);
        soft=new Texture2D(64,64,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,name="Soft dot"};
        var px=new Color32[64*64];
        for(int y=0;y<64;y++)for(int x=0;x<64;x++){
            float d=Mathf.Min(1,Vector2.Distance(new Vector2(x+.5f,y+.5f),new Vector2(32,32))/32);
            // The web canvas gradient: 1 at the centre, .5 at .35, 0 at the edge.
            float a=d<.35f?Mathf.Lerp(1,.5f,d/.35f):Mathf.Lerp(.5f,0,(d-.35f)/.65f);
            px[y*64+x]=new Color32(255,255,255,(byte)Mathf.RoundToInt(a*255));
        }
        soft.SetPixels32(px);soft.Apply(false,true);
        owned.Add(soft);
        shade=Soft(new Color(.027f,.035f,.078f,.45f),false,soft);
        if(TrainLook.Supported)try{look=new TrainLook(root,quad);}
        catch(Exception e){Debug.LogWarning("Last Train finish unavailable: "+e.Message);}
        surface=look!=null?Resources.Load<Shader>("TrainTraveller"):null;
        if(surface&&!surface.isSupported)surface=null;
    }
    // Unlit transparent material. additive for light, otherwise ordinary alpha.
    public Material Soft(Color color,bool additive,Texture texture=null){
        var m=new Material(softShader){mainTexture=texture?texture:soft,color=color};
        m.SetFloat("_Add",additive?1:0);
        m.SetFloat("_Src",additive?1:5);
        m.SetFloat("_Dst",additive?1:10);
        owned.Add(m);
        return m;
    }
    // A flat quad in the world, facing the camera's side (-z) unless turned.
    public Transform Quad(Transform parent,Material m,string name="Quad"){
        var go=new GameObject(name);
        go.transform.SetParent(parent?parent:root,false);
        go.AddComponent<MeshFilter>().sharedMesh=quad;
        var r=go.AddComponent<MeshRenderer>();
        r.sharedMaterial=m;
        r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        r.receiveShadows=false;
        return go.transform;
    }
    public TrainSet Room(string name,string slot=null){
        string key=slot??name;
        if(!rooms.TryGetValue(key,out var set))rooms[key]=set=new TrainSet(name,root);
        return set;
    }
    public TrainSet NewRoom(string name){
        var set=new TrainSet(name,root);
        rooms["#"+rooms.Count+" "+name]=set;
        return set;
    }
    // The traveller in seat i, rebuilt if the seat's look changed.
    public TrainActor Actor(int seat,string id){
        while(actors.Count<=seat)actors.Add(null);
        var a=actors[seat];
        if(a!=null&&a.id==id)return a;
        a?.Dispose();
        try{a=actors[seat]=new TrainActor(id,root,quad,shade,surface);}
        catch(Exception e){Debug.LogWarning("Traveller "+id+" unavailable: "+e.Message);a=actors[seat]=new TrainActor("cat",root,quad,shade,surface);}
        return a;
    }
    // Where a traveller's feet are in the picture, from its top left, and how tall they stand in it.
    public bool Foot(int seat,out Vector2 at,out float tall){
        at=default;tall=0;
        if(current==null||seat<0||seat>=actors.Count||actors[seat]==null||!actors[seat].Visible)return false;
        var t=actors[seat].root;
        var a=camera.WorldToViewportPoint(t.position);
        if(a.z<=.1f)return false;
        var b=camera.WorldToViewportPoint(t.position+Vector3.up*1.35f*t.localScale.x);
        at=new Vector2(a.x,1-a.y);tall=b.y-a.y;
        return true;
    }
    // The floor under a point of the picture, in the web version's axes.
    public bool Floor(Vector2 at,out Vector3 web){
        var ray=camera.ViewportPointToRay(new Vector3(at.x,1-at.y,0));
        var from=root.InverseTransformPoint(ray.origin);var way=root.InverseTransformDirection(ray.direction);
        web=default;
        if(way.y>=-.001f)return false;
        var hit=from-way*(from.y/way.y);
        web=new Vector3(hit.x,0,-hit.z);
        return true;
    }
    // How much of the picture's height something this tall covers, standing at a floor point.
    public float Height(float webX,float webZ,float tall){
        var p=root.TransformPoint(new Vector3(webX,0,-webZ));
        return camera.WorldToViewportPoint(p+Vector3.up*tall).y-camera.WorldToViewportPoint(p).y;
    }
    public void HideActors(){foreach(var a in actors)if(a!=null)a.Visible=false;}
    public void Register(string key,TrainScene scene){scene.Attach(this);scenes[key]=scene;}
    public bool Has(string key)=>key!=null&&scenes.ContainsKey(key);
    // Camera placement written the way the web version does it: three.js position and target, z mirrored here.
    public void Look(Vector3 webEye,Vector3 webTarget,float fov=30){
        var eye=new Vector3(webEye.x,webEye.y,-webEye.z);
        var at=new Vector3(webTarget.x,webTarget.y,-webTarget.z);
        camera.transform.localPosition=eye;
        camera.transform.localRotation=Quaternion.LookRotation(at-eye,Vector3.up);
        camera.fieldOfView=fov;
        camera.ResetProjectionMatrix();
    }
    public void Show(string key,TrainFrame f){
        if(key!=currentKey){
            current?.Exit();
            HideActors();
            currentKey=key;current=key==null?null:scenes[key];
            entered=Time.time;
            f.age=0;
            current?.Enter(f);
        }
        camera.enabled=current!=null;
        if(current==null)return;
        f.age=Time.time-entered;
        camera.aspect=f.aspect;
        current.Frame(f);
        if(look==null)return;
        if(camera.targetTexture)look.Before(camera,current.Mood,camera.targetTexture.width,camera.targetTexture.height);
        else{look.Shine(current.Mood);look.Hide();}
    }
    // A solid thing lit like the travellers: brass, iron, painted wood.
    public Material Solid(Color color,float metal,float rough,Texture map=null,bool glow=false){
        Material m;
        if(surface){
            m=new Material(surface){color=color};
            if(map)m.mainTexture=map;
            m.SetFloat("_Metal",metal);m.SetFloat("_Rough",rough);
            if(glow){var c=color.linear;m.color=Color.black;m.SetFloat("_Rough",1);m.SetVector("_Emit",new Vector4(c.r,c.g,c.b));}
        }else{
            m=new Material(Resources.Load<Shader>("StageMetal")){color=color};
            m.SetFloat("_Polish",metal>.5f?.87f:.15f);
        }
        owned.Add(m);
        return m;
    }
    public Material Own(Material m){owned.Add(m);return m;}
    // The finished picture of the scene now showing. False when there is only the plain one.
    public bool Finish(RenderTexture into){
        if(look==null||current==null||!picture)return false;
        look.After(picture,into,camera,current.Mood,Time.time);
        return true;
    }
    public bool Active=>current!=null;
    RenderTexture picture;
    // Draw into a texture for a full-screen web layout to show, instead of straight to the band.
    public Texture Picture(int width,int height){
        width=Mathf.Clamp(width,64,4096);height=Mathf.Clamp(height,64,4096);
        if(picture&&(picture.width!=width||picture.height!=height)){camera.targetTexture=null;picture.Release();UnityEngine.Object.Destroy(picture);picture=null;}
        if(!picture){picture=new RenderTexture(width,height,24,look!=null?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear){name="Last Train scene",antiAliasing=4};}
        camera.targetTexture=picture;
        camera.rect=new Rect(0,0,1,1);
        return picture;
    }
    public void Direct(){if(camera.targetTexture)camera.targetTexture=null;}
    public Texture Texture=>current!=null&&camera.targetTexture?camera.targetTexture:null;
    public void Dispose(){
        current?.Exit();
        look?.Dispose();
        foreach(var a in actors)a?.Dispose();
        foreach(var r in rooms.Values)r.Dispose();
        foreach(var o in owned)UnityEngine.Object.Destroy(o);
        if(picture){camera.targetTexture=null;picture.Release();UnityEngine.Object.Destroy(picture);}
        UnityEngine.Object.Destroy(root.gameObject);
    }
}

public sealed partial class PartyStage {
    internal void ShowScenery(bool on){if(set.gameObject.activeSelf!=on)set.gameObject.SetActive(on);}
}

public sealed partial class PartyTable {
    TrainWorld trainWorld;
    bool trainWorldFailed;
    string trainPhaseSeen;
    float trainPhaseSince;
    partial void RegisterTrainScenes(TrainWorld world);
    internal const float TrainBandTop=63,TrainBandBottom=305;
    internal bool TrainSceneUp=>trainWorld!=null&&trainWorld.Active;
    int trainLegacyFrame=-100;
    // The live scene as a picture, while one is up and a landscape web screen asked for it last frame.
    RenderTexture displayPicture;
    int displayedFrame=-1;
    void ReleaseDisplay(){
        if(displayPicture){displayPicture.Release();Destroy(displayPicture);displayPicture=null;}
    }
    // Ask for the live picture at the shape it will be shown, so nothing is cropped away.
    Texture TrainLive(Rect area){
        trainArea=area;
        var source=trainWorld?.Texture;
        if(!source)return null;
        if(displayPicture&&(displayPicture.width!=source.width||displayPicture.height!=source.height))ReleaseDisplay();
        if(!displayPicture){
            displayPicture=new RenderTexture(source.width,source.height,0,
                SystemInfo.SupportsRenderTextureFormat(RenderTextureFormat.ARGBHalf)?RenderTextureFormat.ARGBHalf:RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
            displayedFrame=-1;
        }
        if(Event.current.type==EventType.Repaint&&displayedFrame!=Time.frameCount){
            var old=RenderTexture.active;
            try{if(!trainWorld.Finish(displayPicture))return source;displayedFrame=Time.frameCount;}
            finally{RenderTexture.active=old;}
        }
        return displayPicture;
    }
    partial void SeatPlates(ref bool show){if(TrainSceneUp)show=false;}
    // Called every frame from AnimateTrain, after the portraits have been posed.
    void UpdateTrainWorld(){
        string phase=state?.trainPhase;
        string key=trainWorldFailed||privacy.Hidden||state.fitting>0?null:TrainScenes.For(phase);
        if(phase!=trainPhaseSeen){trainPhaseSeen=phase;trainPhaseSince=Time.time;}
        if(key!=null&&trainWorld==null){
            try{trainWorld=new TrainWorld();RegisterTrainScenes(trainWorld);}
            catch(Exception e){trainWorldFailed=true;key=null;Debug.LogWarning("Last Train scenes unavailable: "+e.Message);}
        }
        if(trainWorld!=null&&!trainWorld.Has(key))key=null;
        bool on=key!=null;
        if(trainWorld!=null){
            // The scene fills the band between the header and the table panel (y 63 to 305 of the 1280 by 800 layout).
            var d=Display();
            float W=Mathf.Max(1,Screen.width),H=Mathf.Max(1,Screen.height);
            // The web-style landscape screens (TrainStation.cs) show the scene as their backdrop.
            bool legacy=Time.frameCount-trainLegacyFrame<=2;
            float aspect=1280f/(TrainBandBottom-TrainBandTop);
            if(legacy){
                float scale=Mathf.Min(W/844,H/390);
                trainWorld.Picture(Mathf.RoundToInt(trainArea.width*scale),Mathf.RoundToInt(trainArea.height*scale));
                aspect=trainArea.width/trainArea.height;
                WalkFloor(Mathf.Clamp(Time.unscaledDeltaTime,0,.1f));
            }else{
                trainWorld.Direct();
                trainWorld.camera.rect=new Rect(d.x/W,(H-d.y-TrainBandBottom*d.scale)/H,1280*d.scale/W,(TrainBandBottom-TrainBandTop)*d.scale/H);
            }
            if(cam)trainWorld.camera.depth=cam.depth+1;
            var f=new TrainFrame{view=state,phase=phase,dt=Time.deltaTime,time=reduce?0:Time.time,calm=reduce,
                aspect=aspect,landscapeTable=legacy,
                phaseAge=state.trainPhaseStart>0?Mathf.Max(0,(DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()-state.trainPhaseStart)*.001f):Time.time-trainPhaseSince,
                phaseLength=state.trainPhaseLength,walk=hallWalk,cabin=state.localRoom||PracticeCabin?cabinWalk:null};
            try{trainWorld.Show(key,f);}
            catch(Exception e){
                Debug.LogException(e);
                trainWorldFailed=true;on=false;
                try{trainWorld.Dispose();}catch(Exception){}
                trainWorld=null;
            }
        }
        // The portrait camera only clears the screen while a scene is up; its panels and portraits step aside.
        if(cam)cam.cullingMask=on?0:~0;
        stage?.ShowScenery(!on);
        // Landscape web screens still paint portraits from the seat rigs, so keep those alive there.
        bool hideSeats=on&&Time.frameCount-trainLegacyFrame>2&&!(privateOpen&&bookPage==0&&state.notebook!=null);
        if(seats!=null)foreach(var s in seats)if(s.root.gameObject.activeSelf==hideSeats)s.root.gameObject.SetActive(!hideSeats);
    }
    void DisposeTrainWorld(){ReleaseDisplay();trainWorld?.Dispose();trainWorld=null;trainPhaseSeen=null;if(cam)cam.cullingMask=~0;}
}
#endif
