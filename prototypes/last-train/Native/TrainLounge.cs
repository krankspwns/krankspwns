#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;

// The morning walk into the lounge, after public/last-train-procession.js. Twelve cabin doors line the
// corridor behind the lounge; at the start of the gathering they slide open, everyone steps into the
// aisle and walks down to a place in the half circle around the rug while the camera draws back into
// the lounge's wide shot. The discussion then holds that shot, with a warm spotlight under whoever is
// speaking. Written in the web version's coordinates with z mirrored (web z becomes -z here) and yaw
// negated, so numbers can be checked against the original.
sealed class TrainLounge : TrainScene {
    const float SETTLED=30,HOME_Z=5.6f;
    static readonly float TAN=Mathf.Tan(20*Mathf.Deg2Rad); // the web camera's 40 degree lens
    Transform group,spot,floor;
    Material spotMat;
    readonly Material[] quarters=new Material[4];
    readonly TrainMood mood=TrainMood.Lounge();
    public override TrainMood Mood=>mood;
    readonly Vector2[] stand=new Vector2[16];
    readonly float[] facing=new float[16];
    readonly Vector2[] talk=new Vector2[16];
    readonly float[] turned=new float[16];
    (int from,int to,float age,float direction)[] hits;
    float hitsSeen;
    float meeting=1;
    readonly List<TrainSet.Part> doors=new();
    readonly List<int> present=new();
    float clock;
    static Texture2D light;
    static float Ease(float t,float a,float b)=>Mathf.SmoothStep(0,1,Mathf.Clamp01((t-a)/(b-a)));
    // The server's loungeFormation: public cabin order, fanned around the rug's medallion.
    static float Angle(int k,int n)=>(k-(n-1)*.5f)*Mathf.Min(.62f,4.75f/Mathf.Max(1,n));
    static float EndX(float a)=>3.38f*Mathf.Sin(a);
    static float EndZ(float a)=>5.3f-2.46f*Mathf.Cos(a);

    void Build(){
        group=new GameObject("Lounge procession").transform;group.SetParent(world.root,false);
        // The lounge and its corridor use the same sculpted rooms as the night walk.
        Place(world.Room("lounge","procession lounge"),Vector3.zero,0,1,false);
        // Six cabin walls a side, squeezed to the 2.1 cabin pitch and turned to face the aisle.
        foreach(int side in new[]{-1,1})
            for(int j=0;j<6;j++)
                Place(world.Room("hall","procession hall "+side+" "+j),new Vector3(side*2.3f,0,-(.2f-j*2.1f)),side*90,.477f,true);
        // The far end of the corridor, with its own closed door.
        Place(world.Room("hall","procession hall end"),new Vector3(0,0,11.4f),0,1,false);
        spotMat=world.Soft(Color.white,false,Spotlight());
        spot=world.Quad(group,spotMat,"Speaker light");
        spot.localRotation=Quaternion.Euler(90,0,0);
        spot.gameObject.SetActive(false);
        spot.gameObject.layer=TrainLook.Airborne;
        // The morning vote: the whole hall is painted in four quarters, two to five minutes.
        floor=new GameObject("Morning quarters").transform;floor.SetParent(group,false);
        for(int i=0;i<4;i++){
            var m=quarters[i]=world.Soft(Color.white,false,TrainProps.Picture("quarters"));
            m.renderQueue=2899; // under the travellers' shadows
            bool right=i%2==1,front=i>1;
            float z0=front?QMID:QBACK,z1=front?QFRONT:QMID;
            m.mainTextureScale=new Vector2(.5f,(z1-z0)/(QFRONT-QBACK));
            m.mainTextureOffset=new Vector2(right?.5f:0,(QFRONT-z1)/(QFRONT-QBACK));
            var q=world.Quad(floor,m,(i+2)+" minutes");
            q.localRotation=Quaternion.Euler(90,0,0);
            q.localScale=new Vector3(QHALF,z1-z0,1);
            q.localPosition=new Vector3((right?.5f:-.5f)*QHALF,.06f,-(z0+z1)/2); // clear of the rug
        }
        floor.gameObject.SetActive(false);
    }
    const float QHALF=12.8f,QBACK=2.5f,QMID=6.4f,QFRONT=13,HALL_WIDE=16,HALL_DEEP=7.4f,HALL_MID=6.25f;
    void Place(TrainSet set,Vector3 at,float yaw,float squeeze,bool cabin){
        var r=set.root;
        r.SetParent(group,false);
        r.localPosition=at;r.localRotation=Quaternion.Euler(0,yaw,0);r.localScale=new Vector3(squeeze,1,1);
        set.Show(true);
        if(!cabin)set.Wet(.8f,0,"floor");
        // The lounge already has a floor running down the corridor, so the hall's own deck stays hidden.
        var deck=r.Find("deck");
        if(deck)deck.gameObject.SetActive(false);
        if(cabin&&set.parts.TryGetValue("Door",out var door)){door.Set(0);doors.Add(door);}
    }
    // The web version's floor spotlight: a warm pool, a bright ring and eight small diamonds.
    static readonly float[] stopAt={0,.48f,.62f,.65f,.68f,1};
    static readonly Color[] stopColor={new Color(1,.69f,.192f,.267f),new Color(1,.682f,.188f,.533f),new Color(1,.831f,.4f,.851f),
        new Color(1,.965f,.729f,1),new Color(1,.831f,.459f,.667f),new Color(1,.604f,.086f,0)};
    static Color Stop(float d){
        if(d>=1)return stopColor[stopColor.Length-1];
        for(int i=1;i<stopAt.Length;i++)
            if(d<=stopAt[i])return Color.Lerp(stopColor[i-1],stopColor[i],(d-stopAt[i-1])/(stopAt[i]-stopAt[i-1]));
        return stopColor[stopColor.Length-1];
    }
    static Texture2D Spotlight(){
        if(light)return light;
        const int S=128;
        var map=new Texture2D(S,S,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,name="Speaker light"};
        var px=new Color32[S*S];
        var mark=new Color(1,.984f,.831f,1);
        for(int y=0;y<S;y++)for(int x=0;x<S;x++){
            // Measured in the web canvas's 256 pixel units from the centre.
            var p=new Vector2((x+.5f)*256f/S-128,(y+.5f)*256f/S-128);
            float r=p.magnitude;
            var c=Stop(r/128);
            float turn=Mathf.Atan2(p.y,p.x),step=Mathf.PI/4;
            float rel=turn-Mathf.RoundToInt(turn/step)*step;
            float along=r*Mathf.Cos(rel),across=r*Mathf.Sin(rel);
            if(Mathf.Abs(across)/5+Mathf.Abs(along-83)/14<=1)c=mark;
            px[y*S+x]=c;
        }
        map.SetPixels32(px);map.Apply(false,true);
        return light=map;
    }

    public override void Enter(TrainFrame f){
        if(group==null)Build();
        group.gameObject.SetActive(true);
        world.camera.backgroundColor=new Color(.071f,.039f,.078f);
        // The walk plays on the room clock during the gathering. Practice tables go straight to the
        // morning roll call, so the walk plays there too; later phases join with everyone in place.
        clock=f.phase=="gathering"||f.phase=="morning"?f.phaseAge:SETTLED;
        meeting=f.phase=="morning"?0:1;
        for(int i=0;i<facing.Length;i++){facing[i]=float.NaN;talk[i]=new Vector2(float.NaN,0);turned[i]=float.NaN;}
    }
    public override void Exit(){
        if(group==null)return;
        group.gameObject.SetActive(false);
    }
    static bool Out(PartyTable.View v,int i)=>v.names!=null&&i<v.names.Length&&v.names[i]!=null&&v.names[i].EndsWith(" OUT");

    // How wide the lens must open for the whole half circle to fit the band, as a tangent of half the
    // vertical angle, seen from the final camera.
    static float Fit(int n,float shift,float aspect){
        var eye=new Vector3(0,11.384f,-(18.02f+shift));
        var at=new Vector3(0,.62f,-(HOME_Z+shift));
        var back=Quaternion.Inverse(Quaternion.LookRotation(at-eye,Vector3.up));
        float need=0;
        for(int k=0;k<n;k++){
            float a=Angle(k,n),x=EndX(a),z=-EndZ(a);
            for(int c=0;c<4;c++){
                var p=c==0?new Vector3(x-.5f,0,z):c==1?new Vector3(x+.5f,0,z):c==2?new Vector3(x,0,z-.45f):new Vector3(x,1.55f,z);
                var q=back*(p-eye);
                if(q.z<=.1f)continue;
                need=Mathf.Max(need,Mathf.Max(Mathf.Abs(q.y),Mathf.Abs(q.x)/aspect)/q.z);
            }
        }
        return need*1.12f;
    }

    // Before anyone has walked, they wait in a ring on the hall's medallion.
    internal static Vector2 Ring(int seat,string[] names,int[] order){
        int k=0,n=0;
        for(int j=0;j<names.Length;j++){
            if(names[j].EndsWith(" OUT"))continue;
            n++;if(j!=seat&&(order?.Length==names.Length?order[j]<order[seat]:j<seat))k++;
        }
        return Ring(k,n);
    }
    // The part of the picture the talk's floor covers, as the web version lays it out.
    internal static readonly Rect Carpet=new Rect(.147f,.44f,.778f,.48f);
    static Vector2 Ring(int k,int n){
        float a=(k+.5f)/Mathf.Max(1,n)*Mathf.PI*2;
        return new Vector2(.5f+Mathf.Sin(a)*1.03f/HALL_WIDE,.5f+(.145f-Mathf.Cos(a)*.945f)/HALL_DEEP);
    }
    public override void Frame(TrainFrame f){
        var v=f.view;
        bool calm=f.calm;
        float dt=Mathf.Clamp(f.dt,0,.1f);
        if(f.landscapeTable&&f.phase!="gathering")clock=SETTLED;
        else if(f.phase=="gathering")clock=f.phaseAge;else clock+=dt;
        float t=calm?SETTLED:clock;
        int count=v.actors?.Length??0;
        present.Clear();
        for(int i=0;i<count;i++)if(!Out(v,i))present.Add(i);
        int n=present.Count;

        // ---- the cabin doors: open as the walk starts, shut once the aisle is clear ----
        float open=Ease(t,.25f,1.25f)-Ease(t,2.9f,4);
        foreach(var d in doors)d.Set(open);

        // ---- camera: from the lounge door, back and up to the wide shot over the rug ----
        // The web version centres the circle in a taller picture; in the wide band the final shot is
        // slid to the middle of the half circle so heads at the back and feet at the front both fit.
        float front=HOME_Z,rear=HOME_Z;
        for(int k=0;k<n;k++){float z=EndZ(Angle(k,n));if(k==0||z<front)front=z;if(k==0||z>rear)rear=z;}
        float shift=n>0&&!f.landscapeTable?(front+rear+.45f)*.5f-HOME_Z:0;
        float pan=calm?1:Ease(t,.6f,6);
        float aspect=Mathf.Max(.5f,f.aspect),wide=Mathf.Max(1,aspect/2.85f);
        // The web lens widens with the screen; past 2.85 it holds the same width, as it does here.
        float zoomStart=wide,zoomEnd=1.8f*wide;
        float need=Fit(n,shift,aspect);
        if(need>0&&!f.landscapeTable)zoomEnd=Mathf.Min(zoomEnd,TAN/need);
        float zoom=Mathf.Lerp(zoomStart,zoomEnd,pan);
        // The morning shot looks down on the whole floor. When talk begins everyone walks to the rug while it eases into the lounge shot.
        bool dawn=f.landscapeTable&&f.phase=="morning";
        meeting=dawn?0:calm||!f.landscapeTable?1:Mathf.Min(1,meeting+dt/2.6f);
        float mix=Ease(meeting,0,1);
        float fov=2*Mathf.Atan(TAN/zoom)*Mathf.Rad2Deg;
        var eye=new Vector3(0,2.15f+pan*9.234f,HOME_Z+pan*(12.42f+shift));
        var target=new Vector3(0,.8f-pan*.18f,-3+pan*(8.6f+shift));
        if(mix<1){
            float back=Mathf.Max(9.8f,(HALL_WIDE/2+.4f)/(.364f*aspect)+2.5f);
            eye=Vector3.Lerp(new Vector3(0,.5f+back*.74f,HALL_MID+back*.67f),eye,mix);
            target=Vector3.Lerp(new Vector3(0,.5f,HALL_MID),target,mix);
            fov=2*Mathf.Atan(TAN/Mathf.Exp(Mathf.Log(zoom)*mix))*Mathf.Rad2Deg;
        }
        world.Look(eye,target,fov);
        floor.gameObject.SetActive(mix<1);
        int mine=v.trainMinutes;
        for(int i=0;i<4&&mix<1;i++){
            bool own=mine==i+2;
            float light=own?1.35f+(calm?0:.12f*Mathf.Sin(f.time*4)):1,seen=(1-mix)*(1-mix)*(own?1:mine>0?.66f:.86f);
            quarters[i].color=new Color(light,light,light,seen);
        }

        // ---- the travellers ----
        bool lit=false;
        int rank=0;
        if(!ReferenceEquals(v.trainHits,hits)){hits=v.trainHits;hitsSeen=f.time;}
        for(int i=0;i<count;i++){
            var a=world.Actor(i,v.actors[i]);
            if(Out(v,i)){a.Visible=false;continue;}
            int k=rank++,seat=i+1;
            if(f.landscapeTable&&v.platformOrder?.Length==count){
                k=0;for(int j=0;j<count;j++)if(!Out(v,j)&&v.platformOrder[j]<v.platformOrder[i])k++;
            }
            bool own=i==0;
            float side=seat%2==1?-1:1,z=.2f-((seat-1)/2)*2.1f;
            float u=calm?1:Ease(t,own?.65f:.85f+k*.06f,2.3f+k*.06f);
            float w=calm?1:Ease(t,1.7f+k*.06f,5.1f+(seat/2)*.41f);
            float ang=Angle(k,n);
            float x=side*(2.95f-2.33f*u);
            float spread=Ease(w,.59f,1);
            float px=Mathf.Lerp(x,EndX(ang),spread),pz=Mathf.Lerp(z,EndZ(ang),w);
            float yaw=-side*1.57f*(1-u)-ang*.67f*spread,grow=1,tilt=0;
            bool walking=!calm&&u>0&&w<1;
            float scale=1,hitTurn=float.NaN,swing=0,recoil=0,push=0;
            if(f.landscapeTable&&f.phase=="discussion"&&i<talk.Length&&v.trainSpots!=null&&i<v.trainSpots.Length&&!float.IsNaN(v.trainSpots[i].x)){
                // In the talk everyone walks a carpet measured on the picture itself.
                var s=v.trainSpots[i];
                var spot=new Vector2(Carpet.x+Carpet.width*s.x,Carpet.y+Carpet.height*s.y);
                if(world.Floor(spot,out var web)){
                    var to=new Vector2(web.x,web.z);
                    if(float.IsNaN(talk[i].x)||calm)talk[i]=to;
                    var way=to-talk[i];
                    walking=!calm&&way.magnitude>.05f;
                    talk[i]=Vector2.MoveTowards(talk[i],to,dt*(own?9:4.6f));
                    px=talk[i].x;pz=talk[i].y;
                    yaw=walking?Mathf.Atan2(way.x,way.y):float.IsNaN(s.angle)?Mathf.Atan2(-px,eye.z-pz):-s.angle*.67f;
                    if(float.IsNaN(turned[i]))turned[i]=yaw;
                    yaw=turned[i]=Mathf.LerpAngle(turned[i]*Mathf.Rad2Deg,yaw*Mathf.Rad2Deg,1-Mathf.Exp(-dt*16))*Mathf.Deg2Rad;
                    float size=Mathf.Min(n>9?.21f:.235f,.134f*aspect)*(.78f+.23f*s.y);
                    scale=.89f*size/Mathf.Max(.02f,world.Height(px,pz,1.35f));
                }
            }
            if(v.trainHits!=null&&!calm)foreach(var hit in v.trainHits){
                float since=hit.age+Mathf.Max(0,f.time-hitsSeen);
                if(hit.from==i&&since<.45f){
                    swing=Mathf.Sin(Mathf.Clamp01(since/.45f)*Mathf.PI);
                    hitTurn=!float.IsNaN(hit.direction)?hit.direction:hit.to>=0&&hit.to<talk.Length?Mathf.Atan2(talk[hit.to].x-px,talk[hit.to].y-pz):float.NaN;
                }
                if(hit.to==i&&since>.16f&&since<.8f){
                    recoil=Mathf.Sin(Mathf.Clamp01((since-.16f)/.64f)*Mathf.PI);
                    if(hit.from>=0&&hit.from<talk.Length)push=Mathf.Clamp(px-talk[hit.from].x,-1,1);
                }
            }
            if(!float.IsNaN(hitTurn))yaw=hitTurn;
            grow=scale;
            if(mix<1&&i<stand.Length){
                // Where the rules say they stand on the hall's floor, from 0 to 1 each way.
                if(dawn){
                    var spot=v.trainSpots!=null&&i<v.trainSpots.Length&&!float.IsNaN(v.trainSpots[i].x)?new Vector2(v.trainSpots[i].x,v.trainSpots[i].y):Ring(k,n);
                    var to=new Vector2((spot.x-.5f)*HALL_WIDE,HALL_MID+(spot.y-.5f)*HALL_DEEP);
                    bool fresh=float.IsNaN(facing[i]);
                    if(fresh||calm){stand[i]=to;facing[i]=0;}
                    var gap=to-stand[i];
                    walking=!calm&&gap.magnitude>.06f;
                    stand[i]=Vector2.MoveTowards(Vector2.Lerp(stand[i],to,1-Mathf.Exp(-dt*6)),to,dt*.4f);
                    float want=walking?Mathf.Atan2(gap.x,gap.y):0;
                    facing[i]+=Mathf.DeltaAngle(facing[i]*Mathf.Rad2Deg,want*Mathf.Rad2Deg)*Mathf.Deg2Rad*(1-Mathf.Exp(-dt*11));
                    px=stand[i].x;pz=stand[i].y;yaw=facing[i];
                }else if(!float.IsNaN(facing[i])){
                    var go=new Vector2(px,pz)-stand[i];
                    walking=!calm&&mix<.97f&&go.magnitude>.1f;
                    yaw=Mathf.LerpAngle(Mathf.Atan2(go.x,go.y)*Mathf.Rad2Deg,yaw*Mathf.Rad2Deg,Ease(mix,.8f,1))*Mathf.Deg2Rad;
                    px=Mathf.Lerp(stand[i].x,px,mix);pz=Mathf.Lerp(stand[i].y,pz,mix);
                }
                grow=Mathf.Lerp(1.12f,scale,mix);tilt=-.12f*(1-mix);
            }
            if(f.landscapeTable)tilt-=.18f*pan*mix;
            tilt+=.32f*swing-.52f*recoil;
            a.Visible=true;
            a.Place(px,.36f*recoil,-pz,yaw,grow);
            a.body.localRotation=Quaternion.identity;
            if(tilt!=0)a.root.localRotation=Quaternion.Euler(-tilt*Mathf.Rad2Deg,0,0)*a.root.localRotation;
            if(recoil>0)a.root.localRotation*=Quaternion.Euler(0,0,.48f*push*recoil*Mathf.Rad2Deg);
            a.Pose(walking?TrainActor.Walk:TrainActor.Idle,dt,calm,i*.27f);
            if(swing>0&&a.rig.Joint("Arm_R") is Transform arm&&arm)arm.localRotation*=Quaternion.Euler(-95*swing,0,0);
            // Whoever holds the floor stands in the spotlight once they have arrived.
            bool speaking=v.active==i&&w>=1;
            a.shadow.gameObject.SetActive(!speaking&&!f.landscapeTable);
            if(speaking){
                lit=true;
                float power=calm?.6f:.55f+.35f*Mathf.Sin(f.time*5);
                float size=.9f*(2.9f+power*.42f);
                spot.localPosition=new Vector3(px,.045f,-pz);
                spot.localScale=new Vector3(size,size,1);
                spotMat.color=new Color(1,1,1,.85f+.15f*power);
            }
        }
        if(spot.gameObject.activeSelf!=lit)spot.gameObject.SetActive(lit);
    }
}

public sealed partial class PartyTable {
    partial void RegisterTrainLounge(TrainWorld world){world.Register(TrainScenes.Lounge,new TrainLounge());}
}
#endif
