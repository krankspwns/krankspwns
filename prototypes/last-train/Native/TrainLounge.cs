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
    Transform group,spot;
    Material spotMat;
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
    }
    void Place(TrainSet set,Vector3 at,float yaw,float squeeze,bool cabin){
        var r=set.root;
        r.SetParent(group,false);
        r.localPosition=at;r.localRotation=Quaternion.Euler(0,yaw,0);r.localScale=new Vector3(squeeze,1,1);
        set.Show(true);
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

    public override void Frame(TrainFrame f){
        var v=f.view;
        bool calm=f.calm;
        float dt=Mathf.Clamp(f.dt,0,.1f);
        if(f.landscapeTable)clock=f.phase=="gathering"?Mathf.Lerp(SETTLED*.78f,SETTLED,Mathf.Clamp01(f.phaseAge/4)):SETTLED;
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
        float shift=n>0?(front+rear+.45f)*.5f-HOME_Z:0;
        float pan=calm?1:Ease(t,.6f,6);
        float aspect=Mathf.Max(.5f,f.aspect),wide=Mathf.Max(1,aspect/2.85f);
        // The web lens widens with the screen; past 2.85 it holds the same width, as it does here.
        float zoomStart=wide,zoomEnd=1.8f*wide;
        float need=Fit(n,shift,aspect);
        if(need>0)zoomEnd=Mathf.Min(zoomEnd,TAN/need);
        float zoom=Mathf.Lerp(zoomStart,zoomEnd,pan);
        float fov=2*Mathf.Atan(TAN/zoom)*Mathf.Rad2Deg;
        world.Look(new Vector3(0,2.15f+pan*9.234f,HOME_Z+pan*(12.42f+shift)),new Vector3(0,.8f-pan*.18f,-3+pan*(8.6f+shift)),fov);

        // ---- the travellers ----
        bool lit=false;
        int rank=0;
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
            if(f.landscapeTable&&f.phase=="morning"){px=(k%3-1)*.65f;pz=4+(k/3)*.63f;}
            float yaw=-side*1.57f*(1-u)-ang*.67f*spread;
            bool walking=!calm&&u>0&&w<1;
            a.Visible=true;
            a.Place(px,0,-pz,yaw,1);
            a.Pose(walking?TrainActor.Walk:TrainActor.Idle,dt,calm,i*.27f);
            // Whoever holds the floor stands in the spotlight once they have arrived.
            bool speaking=v.active==i&&w>=1;
            a.shadow.gameObject.SetActive(!speaking);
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
