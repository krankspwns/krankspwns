#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;

// The night station, after public/last-train-station.js. Travellers wait on the snowy platform through
// the lobby and briefing; at boarding the doors open, the nearest to each doorway climb in one after
// another, the doors close and the train pulls away. Written in the web version's coordinates with z
// mirrored (web z becomes -z here) and yaw negated, so numbers can be checked against the original.
sealed class TrainStation : TrainScene {
    const float BAY=15.4f,DOOR=3.2f,STEP_IN=.34f,EDGE=.32f;
    Transform train,floor;
    readonly List<(TrainSet.Part part,float side)> leaves=new();
    readonly List<Transform> spills=new(),flakes=new();
    readonly List<(Transform t,Material m,int i)> steam=new();
    readonly List<Material> spillMats=new();
    readonly List<TrainSet> sets=new();
    Transform layers;
    int n,rows=1,perRow=1;
    readonly List<Vector2> standing=new();
    static float Seed(int i,float n){float v=Mathf.Sin((i+1)*n)*43758.5453f;return v-Mathf.Floor(v);}
    static float Ease(float t,float a,float b)=>Mathf.SmoothStep(0,1,Mathf.Clamp01((t-a)/(b-a)));

    readonly TrainMood mood=TrainMood.Station();
    public override TrainMood Mood=>mood;
    void Build(){
        train=new GameObject("Station train").transform;train.SetParent(world.root,false);
        floor=new GameObject("Station platform").transform;floor.SetParent(world.root,false);
        // The train is a loop of three carriages, so its end never comes into view.
        foreach(int bay in new[]{-1,0,1}){
            var set=world.Room("station","station "+bay);
            sets.Add(set);
            set.Wet(1);
            var coach=new GameObject("Coach "+bay).transform;coach.SetParent(train,false);coach.localPosition=new Vector3(bay*BAY,0,0);
            var deck=new GameObject("Deck "+bay).transform;deck.SetParent(floor,false);deck.localPosition=new Vector3(bay*BAY,0,0);
            foreach(Transform piece in new List<Transform>(EnumerateChildren(set.root)))
                piece.SetParent(piece.name.StartsWith("deck")?deck:coach,false);
            foreach(var p in set.parts.Values)leaves.Add((p,Mathf.Sign(p.slide.x)));
        }
        // The painted sky, far peaks and pine wood from the mountain pass, far behind the platform.
        layers=new GameObject("Station sky").transform;layers.SetParent(world.root,false);
        Layer("pass-sky",2,150,40,8,-42,false);
        Layer("pass-far",2,118,14,7,-36,true);
        Layer("pass-wood",5,100,6.4f,3.4f,-20,true);
        // Warm light that falls out of the open doors.
        foreach(int side in new[]{-1,1}){
            var m=world.Soft(new Color(1,.663f,.31f,0),true);
            var q=world.Quad(floor,m,"Door light");
            q.localRotation=Quaternion.Euler(90,0,0);q.localScale=new Vector3(2.9f,4.6f,1);
            q.localPosition=new Vector3(side*DOOR,.03f,-.9f);
            spills.Add(q);spillMats.Add(m);
        }
        var snow=world.Soft(new Color(.933f,.957f,1,.85f),false);
        for(int i=0;i<130;i++){var q=world.Quad(world.root,snow,"Snow");q.gameObject.layer=TrainLook.Airborne;flakes.Add(q);}
        for(int i=0;i<24;i++){
            var m=world.Soft(new Color(.875f,.902f,.969f,0),false);
            steam.Add((world.Quad(world.root,m,"Steam"),m,i));
        }
    }
    static IEnumerable<Transform> EnumerateChildren(Transform t){foreach(Transform c in t)yield return c;}
    void Layer(string picture,float repeat,float w,float h,float y,float z,bool clear){
        var map=TrainSet.Picture(picture);
        map.wrapMode=TextureWrapMode.Repeat;
        var m=world.Soft(Color.white,false,map);
        m.mainTextureScale=new Vector2(repeat,1);
        // The sky is opaque; draw it first so the peaks and trees blend over it.
        m.renderQueue=clear?2990:2980;
        var q=world.Quad(layers,m,picture);
        q.localScale=new Vector3(w,h,1);q.localPosition=new Vector3(0,y,-z);
    }
    public override void Enter(TrainFrame f){
        if(train==null)Build();
        train.gameObject.SetActive(true);floor.gameObject.SetActive(true);layers.gameObject.SetActive(true);
        foreach(var q in flakes)q.gameObject.SetActive(true);
        foreach(var s in steam)s.t.gameObject.SetActive(true);
        world.camera.backgroundColor=new Color(.086f,.13f,.247f);
    }
    public override void Exit(){
        if(train==null)return;
        train.gameObject.SetActive(false);floor.gameObject.SetActive(false);layers.gameObject.SetActive(false);
        foreach(var q in flakes)q.gameObject.SetActive(false);
        foreach(var s in steam)s.t.gameObject.SetActive(false);
    }
    // The part of the 844 x 390 picture that no lobby panel covers.
    public const float LobbyLeft=12,LobbyRight=687,LobbyTop=78,LobbyBottom=308;
    Vector2 Spot(int i,float wide){
        bool back=rows>1&&i%2==1;
        int count=rows>1?(back?n/2:perRow):n,place=rows>1?i/2:i;
        float nudge=rows>1&&count==perRow&&n%2==0?(back?.25f:-.25f):0;
        return new Vector2((place-(count-1)*.5f+nudge)*wide,back?1.55f:2.6f);
    }
    // Everyone keeps the place they had in the lobby when the seats are dealt.
    readonly List<string> line=new();
    void Remember(PartyTable.View v,bool lobby){
        var ids=v.trainIds;
        if(ids==null||ids.Length!=n)return;
        if(!lobby&&line.Count==n){
            bool same=true;
            foreach(var id in ids)if(!line.Contains(id))same=false;
            if(same)return;
        }
        line.Clear();line.AddRange(ids);
    }
    int Place(PartyTable.View v,int i){
        int at=v.trainIds!=null&&i<v.trainIds.Length&&line.Count==n?line.IndexOf(v.trainIds[i]):i;
        return at<0?i:at;
    }
    int Side(Vector2 home,int i)=>home.x<0||(home.x==0&&i%2==1)?-1:1;
    public override void Frame(TrainFrame f){
        var v=f.view;
        n=Mathf.Max(1,v.actors?.Length??0);
        rows=n>7?2:1;perRow=Mathf.CeilToInt(n/(float)rows);
        bool waiting=f.Waiting,calm=f.calm;
        float duration=f.phaseLength>0?f.phaseLength:6;
        float elapsed=f.phaseAge;
        float time=calm?0:f.time,t=waiting?0:calm?.3f:elapsed;
        float aspect=f.aspect;
        float s=t*6/duration;
        float closing=Ease(s,4.35f,4.85f),open=waiting?0:calm?1:Ease(s,.15f,.7f)*(1-closing);
        float pull=Mathf.Max(0,s-5),travel=calm?0:.9f*pull*pull+.55f*pull*pull*pull;
        train.localPosition=new Vector3(-(travel%BAY),travel>0?Mathf.Sin(time*21)*.006f:0,0);
        foreach(var (part,side) in leaves){part.o.localPosition=part.from+new Vector3(side*.7f*open,0,0);}
        foreach(var m in spillMats){var c=m.color;c.a=.62f*open;m.color=c;}

        // ---- camera: a wide platform, then in towards the doors ----
        float near=waiting?0:calm?1:Ease(s,0,1.3f);
        float room=(rows>1?perRow*1.3f:n*1.12f)+.8f;
        float tan=Mathf.Tan(15*Mathf.Deg2Rad);
        float wideH=Mathf.Max(6.3f,room/aspect),nearH=Mathf.Max(4.3f,9.4f/aspect);
        float tall=Mathf.Lerp(wideH,nearH,near),focus=Mathf.Lerp(2.4f,.9f,near),lift=Mathf.Lerp(.35f,1.15f,near);
        float middle=Mathf.Lerp(tall*.5f-.16f,tall*.5f-(n>6?1.35f:.95f),near);
        // Keep the live platform and the IMGUI seat target in the same
        // 844 x 390 coordinate system, including the reserved invite slots.
        bool lobby=f.landscapeTable&&f.phase=="lobby";
        int spots=Mathf.Max(5,n);
        // From five up to a full train, one invite place stays at the end of the front row.
        float extra=n>=5&&n<12?.75f:0,slide=0;
        if(lobby){
            // The group fills the space between the departure board, the controls and the settings.
            float free=(LobbyRight-LobbyLeft)/844f,high=844/aspect; // a taller window keeps the same margins
            float across=(rows>1?(perRow+extra)*1.32f+.5f:(spots+extra)*1.22f+.4f)/(aspect*free);
            tall=Mathf.Max(across,(rows>1?2.2f:1.9f)/((high-160)/high));
            middle=tall*((high-390+LobbyBottom)/high-.5f)-.05f;
            lift=.55f;focus=2.4f;
            slide=(422-(LobbyLeft+LobbyRight)*.5f)*tall/high;
        }
        Remember(v,lobby);
        float sway=calm||lobby?0:Mathf.Sin(time*.35f)*.12f;
        world.Look(new Vector3(sway+slide,middle+lift,focus+tall/2/tan),new Vector3(sway*.4f+slide,middle,focus),30);

        // ---- the travellers ----
        float wide=Mathf.Min(rows>1?1.6f:2,(wideH*aspect-1.1f)/Mathf.Max(perRow,1));
        if(lobby)wide=Mathf.Min(rows>1?1.95f:1.65f,(tall*aspect*(LobbyRight-LobbyLeft)/844f-.4f)/(rows>1?perRow+.1f+extra:spots+extra));
        int lanes=Mathf.CeilToInt(n/2f);
        for(int i=0;i<(v.actors?.Length??0);i++){
            var a=world.Actor(i,v.actors[i]);
            int slot=Place(v,i);
            var home=Spot(slot,wide);
            if(lobby)home.x=rows>1||extra>0?home.x-extra*.5f*wide:(i-(spots-1)*.5f)*wide;
            float x=home.x,z=home.y,y=0,face=-home.x*.05f,scale=1;
            bool walking=false;
            a.Visible=true;
            if(waiting){
                float glance=calm?0:Mathf.Sin(time*.45f+i*2.1f)*.16f;
                face=-home.x*.05f+glance;
            }else if(!calm){
                // The nearest to each doorway go first, one after another.
                int side=Side(Spot(slot,1),slot);
                var mates=new List<int>();
                for(int j=0;j<n;j++)if(Side(Spot(j,1),j)==side)mates.Add(j);
                mates.Sort((p,q)=>{
                    float dp=Mathf.Abs(Mathf.Abs(Spot(p,1.3f).x)-DOOR)+Spot(p,1).y,dq=Mathf.Abs(Mathf.Abs(Spot(q,1.3f).x)-DOOR)+Spot(q,1).y;
                    int c=dp.CompareTo(dq);return c!=0?c:p.CompareTo(q);
                });
                int turn=mates.IndexOf(slot);
                float start=.55f+turn*Mathf.Min(.85f,2.2f/Mathf.Max(1,Mathf.Max(mates.Count,lanes)-1));
                float u=(s-start)/1.45f;
                float dx=side*DOOR;
                if(u>=1){a.Visible=false;continue;}
                float over=Ease(u,0,.62f),into=Ease(u,.45f,1);
                x=Mathf.Lerp(home.x,dx,over);
                float mz=Mathf.Lerp(home.y,.75f,over);
                z=Mathf.Lerp(mz,-1.5f,into);
                y=STEP_IN*Ease(-z,-.28f,EDGE);
                walking=u>0;
                float way=Mathf.Atan2(dx-home.x,.75f-home.y);
                float look=u<.5f?way:Mathf.Lerp(way,Mathf.PI*(way==0?1:Mathf.Sign(way)),Ease(u,.5f,.75f));
                face=Mathf.Lerp(face,look,Ease(u,-.12f,.12f));
                scale=1-.1f*into;
            }
            a.Place(x,y,-z,face,scale);
            a.shadow.gameObject.SetActive(z>.2f);
            a.Pose(walking?TrainActor.Walk:TrainActor.Idle,f.dt,calm,i*.27f);
        }

        // ---- snow and steam ----
        var camRot=world.camera.transform.localRotation;
        for(int i=0;i<flakes.Count;i++){
            float u=Mathf.Repeat(Seed(i,78.23f)+time*(.045f+.04f*Seed(i,21.7f)),1),size=.03f+.045f*Seed(i,39.4f);
            var q=flakes[i];
            q.localScale=new Vector3(size,size,1);
            q.localPosition=new Vector3((Seed(i,12.98f)-.5f)*17+Mathf.Sin(time*.6f+i)*.3f-travel*.02f,7*(1-u),-(Seed(i,5.5f)*6.5f-.1f));
            q.localRotation=Quaternion.identity;
        }
        float puff=waiting?.35f:calm?0:.35f+.65f*Ease(s,4.3f,5);
        foreach(var (q,m,i) in steam){
            float life=Mathf.Repeat(time*(waiting?.16f:.42f)+Seed(i,9.1f),1);
            q.gameObject.SetActive(!calm);
            float size=.5f+life*2.1f;
            q.localScale=new Vector3(size*1.3f,size,1);
            q.localPosition=new Vector3((Seed(i,33.3f)-.5f)*15+life*.7f,.05f+life*1.1f,-(.25f+Seed(i,7.7f)*.5f));
            q.localRotation=camRot;
            var c=m.color;c.a=puff*.13f*Mathf.Sin(Mathf.PI*life);m.color=c;
        }
    }
}

public sealed partial class PartyTable {
    partial void RegisterTrainScenes(TrainWorld world){
        world.Register(TrainScenes.Station,new TrainStation());
        // Each scene's own file registers it, so they can land one at a time.
        RegisterTrainNight(world);
        RegisterTrainLounge(world);
        RegisterTrainBallot(world);
        RegisterTrainEnding(world);
    }
    partial void RegisterTrainNight(TrainWorld world);
    partial void RegisterTrainLounge(TrainWorld world);
    partial void RegisterTrainBallot(TrainWorld world);
    partial void RegisterTrainEnding(TrainWorld world);
}
#endif
