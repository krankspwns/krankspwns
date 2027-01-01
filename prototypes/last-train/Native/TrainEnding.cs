#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;
#endif

#if UNITY_5_3_OR_NEWER || ARCADE_TESTS
public sealed partial class PartyTable {
    public partial class View {
        // The ending's teams: "good" or "bad", and for each seat whether it is on the winning side.
        [System.NonSerialized] public string trainWinner;
        [System.NonSerialized] public bool[] trainWinners;
    }
}
#endif

#if UNITY_5_3_OR_NEWER
// The ending, after public/last-train-ending.js and the moon of public/last-train-moon.js. The train races
// through the night with the winners dancing on its roof, in front of the moon that told the truth, while
// the other team drifts past in their bubbles. Written in the web version's coordinates with z mirrored
// (web z becomes -z here) and yaw negated, so numbers can be checked against the original.
sealed class TrainEnding : TrainScene {
    // ROOF is where the web version's ray from (0.4, 9, STAND) lands on the baked carriage (its fallback is 3.8).
    const float BAY=15.4f,STAND=-.42f,ROOF=3.56f;
    const int DISC=192,SPARKS=42,SHELLS=3;
    static readonly int[] GoodPaper={0xffd25e,0x4dffb0,0xfff6dc,0x37b8ff},BadPaper={0xff3650,0xffb347,0x7a1f4a,0xfff0e0};
    // Where each bubble floats, in half-widths and half-heights of the picture: the web version's TALL, then ROUND.
    static readonly Vector2[] Drift={new(-.74f,.46f),new(.74f,.52f),new(-.28f,.56f),new(.3f,.6f),new(-.8f,.3f),new(.8f,.1f),
        new(-.56f,.04f),new(.56f,.2f),new(-.82f,-.2f),new(.8f,-.4f),new(.5f,-.3f),new(-.54f,-.44f)};
    static readonly float[] Vents={-5.2f,-1.7f,1.7f,5.2f};
    sealed class Backdrop { public Material m; public float rate; public int good,bad; }

    Transform train,sky,moon,ring,air,paperRoot,sparkRoot,bubbleRoot;
    Material haloMat,wideMat,ringMat,snowMat,shellMat,edgeMat;
    readonly List<TrainSet> sets=new();
    readonly List<Backdrop> backdrops=new();
    readonly List<(Transform t,Material m)> motes=new(),steam=new();
    readonly List<Transform> snow=new(),paper=new(),sparks=new();
    readonly List<(Transform shell,Transform edge)> bubbles=new();
    readonly Material[] paperMats=new Material[4],sparkMats=new Material[SHELLS];
    readonly List<TrainActor> touched=new();
    readonly List<int> winners=new(),losers=new();
    string painted;
    PartyTable.View teamView;
    string team="good";
    float paintShade=-1,paintTurn=-1,paintTime;
    bool paintBad;

    static float Noise(int i,double n){double v=System.Math.Sin((i+1)*n)*43758.5453;return (float)(v-System.Math.Floor(v));}
    // three.js MathUtils.smoothstep(x, min, max), including its order of tests when min is past max.
    static float Ease(float x,float a,float b){if(x<=a)return 0;if(x>=b)return 1;x=(x-a)/(b-a);return x*x*(3-2*x);}
    // GLSL smoothstep, which the moon's shader also uses with its edges reversed.
    static float Smooth(float e0,float e1,float x){float t=Mathf.Clamp01((x-e0)/(e1-e0));return t*t*(3-2*t);}
    static Color Hex(int h,float a=1)=>new Color(((h>>16)&255)/255f,((h>>8)&255)/255f,(h&255)/255f,a);
    static Color Alpha(Color c,float a){c.a=a;return c;}
    // A three.js rotation (Euler XYZ, radians) with z mirrored: axis (x,y,z) by θ becomes (-x,-y,z) by θ.
    static Quaternion Turn(float x,float y,float z)=>Quaternion.AngleAxis(x*Mathf.Rad2Deg,Vector3.left)*
        Quaternion.AngleAxis(y*Mathf.Rad2Deg,Vector3.down)*Quaternion.AngleAxis(z*Mathf.Rad2Deg,Vector3.forward);

    Transform Holder(string name){var t=new GameObject(name).transform;t.SetParent(world.root,false);return t;}
    Material Soft(Color c,bool additive,int queue,Texture map=null){var m=world.Soft(c,additive,map);m.renderQueue=queue;return m;}

    void Build(){
        // Three carriages without the platform, so the train's ends never come into view.
        train=Holder("Ending train");
        foreach(int bay in new[]{-1,0,1}){
            var set=world.Room("station","ending "+bay);
            sets.Add(set);
            set.root.SetParent(train,false);
            set.root.localPosition=new Vector3(bay*BAY,0,0);
            foreach(Transform piece in set.root)if(piece.name.StartsWith("deck"))piece.gameObject.SetActive(false);
        }
        // The painted sky, far peaks and pine wood of the mountain pass, scrolling past.
        sky=Holder("Ending sky");
        AddBackdrop("pass-sky",2,230,62,15,-70,false,0x78bcb8,0xb06a86,0);
        AddBackdrop("pass-far",2,130,15,3.6f,-30,true,0x7cc0bd,0x9c5a78,1.1f);
        AddBackdrop("pass-wood",5,100,6.4f,3.1f,-13,true,0x6aa9a6,0x8a4c66,9);
        // The moon: two glows behind it, the painted disc, the ring that bursts outwards and the motes.
        moon=Holder("Ending moon");
        wideMat=Soft(Color.clear,true,2981);
        var wide=world.Quad(moon,wideMat,"Moon glow");wide.localScale=Vector3.one*7;wide.localPosition=new Vector3(0,0,1.05f);
        haloMat=Soft(Color.clear,true,2982);
        var halo=world.Quad(moon,haloMat,"Moon halo");halo.localScale=Vector3.one*3.7f;halo.localPosition=new Vector3(0,0,1.05f);
        var disc=world.Quad(moon,Soft(Color.white,false,2983,Disc()),"Moon");disc.localScale=new Vector3(2,2,1);
        ringMat=Soft(Color.clear,true,2984,Ring());
        ring=world.Quad(moon,ringMat,"Moon ring");
        for(int i=0;i<34;i++){var m=Soft(Color.clear,true,2985);motes.Add((world.Quad(moon,m,"Mote"),m));}
        // Rockets, smoke from the roof vents, snow and paper.
        sparkRoot=Holder("Ending rockets");
        for(int k=0;k<SHELLS;k++){
            sparkMats[k]=Soft(Color.clear,true,2986);
            for(int i=0;i<SPARKS;i++)sparks.Add(world.Quad(sparkRoot,sparkMats[k],"Spark"));
        }
        air=Holder("Ending air");
        for(int i=0;i<22;i++){var m=Soft(Color.clear,false,2991);steam.Add((world.Quad(air,m,"Steam"),m));}
        snowMat=Soft(Hex(0xeaf4ff,.75f),false,2992);
        for(int i=0;i<80;i++)snow.Add(world.Quad(air,snowMat,"Snow"));
        paperRoot=Holder("Ending paper");
        for(int k=0;k<4;k++)paperMats[k]=Soft(Color.white,false,2993,White());
        for(int i=0;i<170;i++)paper.Add(world.Quad(paperRoot,paperMats[i%4],"Paper"));
        bubbleRoot=Holder("Ending bubbles");
        shellMat=Soft(Hex(0xbfe2ff),false,2994,Shell());
        edgeMat=Soft(Hex(0xcfe9ff,.85f),true,2995,Edge());
    }
    void AddBackdrop(string picture,float repeat,float w,float h,float y,float z,bool clear,int good,int bad,float speed){
        var map=TrainSet.Picture(picture);
        map.wrapMode=TextureWrapMode.Repeat;
        var m=Soft(Color.white,false,clear?2990:2980,map);
        m.mainTextureScale=new Vector2(repeat,1);
        var q=world.Quad(sky,m,picture);
        q.localScale=new Vector3(w,h,1);q.localPosition=new Vector3(0,y,-z);
        backdrops.Add(new Backdrop{m=m,rate=speed*repeat/w,good=good,bad=bad});
    }
    (Transform shell,Transform edge) Bubble(int k){
        while(bubbles.Count<=k)bubbles.Add((world.Quad(bubbleRoot,shellMat,"Bubble"),world.Quad(bubbleRoot,edgeMat,"Bubble edge")));
        return bubbles[k];
    }
    void Recolor(string next){
        painted=next;
        bool bad=next=="bad";
        world.camera.backgroundColor=Hex(bad?0x14061a:0x07182c);
        // The baked carriage takes on a little of the moonlight.
        var wash=Hex(bad?0xe09aa6:0xb4e6da);
        foreach(var set in sets)foreach(var m in set.materials)m.color=wash;
        foreach(var b in backdrops)b.m.color=Hex(bad?b.bad:b.good);
        for(int k=0;k<4;k++)paperMats[k].color=Hex((bad?BadPaper:GoodPaper)[k]);
    }
    public override void Enter(TrainFrame f){
        if(train==null)Build();
        foreach(var t in new[]{train,sky,moon,air,paperRoot,sparkRoot,bubbleRoot})t.gameObject.SetActive(true);
        painted=null;teamView=null;paintShade=-1;
    }
    public override void Exit(){
        if(train==null)return;
        foreach(var t in new[]{train,sky,moon,air,paperRoot,sparkRoot,bubbleRoot})t.gameObject.SetActive(false);
        // Hand the travellers back as the other scenes expect them.
        foreach(var a in touched)if(a.root){a.body.localPosition=Vector3.zero;a.shadow.gameObject.SetActive(true);}
        touched.Clear();
    }
    static string Team(PartyTable.View v){
        string w=v?.trainWinner;
        if(!string.IsNullOrEmpty(w)){w=w.ToLowerInvariant();return w=="bad"||w.Contains("sabot")?"bad":"good";}
        // Older views only carry the result as text: "Saboteurs win", "Saboteur wins" or a web room's win reason.
        string text=((v?.phase??"")+" "+(v?.detail??"")).ToLowerInvariant();
        return text.Contains("saboteurs win")||text.Contains("saboteur wins")||text.Contains("passengers are out")||text.Contains("crew are out")?"bad":"good";
    }
    // Without a per-seat list, everyone celebrates.
    static bool Won(PartyTable.View v,int i)=>v.trainWinners==null||i>=v.trainWinners.Length||v.trainWinners[i];
    // One line along the roof. The first winner takes the middle, the next ones fill out to both sides.
    static float Slot(int i,int n)=>n%2==1?(i%2==1?1:-1)*Mathf.Ceil(i/2f):(i%2==1?-1:1)*(Mathf.Floor(i/2f)+.5f);
    TrainActor Traveller(int seat,string id){
        var a=world.Actor(seat,id);
        if(!touched.Contains(a))touched.Add(a);
        return a;
    }

    public override void Frame(TrainFrame f){
        var v=f.view;
        if(v!=teamView){teamView=v;team=Team(v);}
        bool bad=team=="bad",calm=f.calm;
        if(team!=painted)Recolor(team);
        float time=calm?3:f.time,t=calm?20:f.age,dt=f.dt,open=Mathf.Max(1,f.aspect);
        int count=v?.actors?.Length??0;
        winners.Clear();losers.Clear();
        for(int i=0;i<count;i++)(Won(v,i)?winners:losers).Add(i);

        // ---- camera: the moon first, then down to the roof ----
        int n=winners.Count;
        float tan=Mathf.Tan(15*Mathf.Deg2Rad),down=Ease(t,1.5f,3);
        float gap=n>7?.98f:n>4?1.12f:1.35f;
        float tall=Mathf.Max(4.7f,(n*gap+.5f)/open),reach=tall/2/tan;
        float middle=ROOF+tall*.15f,rumble=calm?0:Mathf.Sin(time*23)*.008f;
        world.Look(new Vector3(calm?0:Mathf.Sin(time*.3f)*.16f,middle+.5f,STAND+reach),new Vector3(0,middle+Mathf.Lerp(2.3f,0,down),STAND),30);
        train.localPosition=new Vector3(0,rumble,0);
        foreach(var b in backdrops)b.m.mainTextureOffset=new Vector2(calm?0:Mathf.Repeat(time*b.rate,1),0);
        var face=world.camera.transform.localRotation;
        var eye=world.camera.transform.localPosition;

        // The moon hangs right behind the dancers.
        float depth=48+reach,half=tan*depth,drop=.5f/reach*48;
        moon.localPosition=new Vector3(0,middle-drop+half*.13f,-(STAND-48));
        moon.localScale=Vector3.one*half*Mathf.Min(.62f,open*.6f);
        Moon(Ease(t,0,.7f),Ease(t,.75f,1.7f),bad,time,calm);

        // ---- the travellers ----
        for(int k=0;k<winners.Count;k++){
            int seat=winners[k];
            var a=Traveller(seat,v.actors[seat]);
            float x=Slot(k,n),start=1.7f+Mathf.Abs(x)*.17f,u=Mathf.Clamp01((t-start)/.6f);
            a.Visible=u>0;
            if(u<=0)continue;
            // They drop in with a bounce, then each celebrates in their own way.
            a.Place(x*gap,ROOF+rumble,-STAND,-x*.06f);
            a.body.localPosition=new Vector3(0,(1-Ease(u,0,.75f))*2.8f+Mathf.Sin(Mathf.PI*Mathf.Clamp01(u*2.6f-1.6f))*.22f,0);
            a.shadow.gameObject.SetActive(true);
            // Two rounds of joy, then a breather. The clip begins and ends at rest, so the change never shows.
            float span=Mathf.Max(.1f,a.rig.TrainDuration(TrainActor.Cheer));
            float beat=Mathf.Max(0,t-start-.8f)/span+k%3;
            bool joy=calm||!(t<start+.8f||Mathf.FloorToInt(beat)%3==2);
            if(joy)a.PoseAt(TrainActor.Cheer,calm?span/2:Mathf.Repeat(beat,1)*span);
            else a.Pose(TrainActor.Idle,dt,calm,k*.31f);
        }
        for(int k=0;k<losers.Count;k++){
            int seat=losers[k];
            var a=Traveller(seat,v.actors[seat]);
            var (shell,edge)=Bubble(k);
            // Drifting past on both sides of the moon, tumbling a little.
            var spot=Drift[k%Drift.Length];
            float z=STAND+1.6f,h=tan*(reach-1.6f),sideways=Mathf.Sign(spot.x),u=Ease(t,2.2f+k*.18f,3.8f);
            a.Visible=u>0;
            shell.gameObject.SetActive(u>0);edge.gameObject.SetActive(u>0);
            if(u<=0)continue;
            var c=new Vector3(spot.x*open*h+sideways*(1-u)*h+(calm?0:Mathf.Sin(time*.23f+k*2)*.12f),
                middle+.5f/reach*1.6f+h*spot.y+(1-u)*1.4f+(calm?0:Mathf.Sin(time*.7f+k*1.7f)*.09f),-z);
            float s=h*(losers.Count>4?.155f:.19f);
            var tilt=Turn(.15f,calm?.2f:Mathf.Sin(time*.4f+k)*.6f,sideways*-.28f+(calm?0:Mathf.Sin(time*.5f+k*2)*.25f));
            a.Place(c.x,c.y,c.z,0,s);
            a.root.localRotation=tilt;
            a.root.localPosition=c+tilt*new Vector3(0,-.72f*s,0);
            a.body.localPosition=Vector3.zero;
            a.shadow.gameObject.SetActive(false);
            a.Pose(TrainActor.Idle,dt,calm,k*.31f);
            // The shell stands just in front of the traveller, sized to the sphere it stands for.
            var toward=eye-c;
            float dist=Mathf.Max(s*2,toward.magnitude),lift=s*1.02f;
            var at=c+toward.normalized*lift;
            var size=Vector3.one*2.16f*s*(dist-lift)/dist;
            shell.localPosition=edge.localPosition=at;
            shell.localRotation=edge.localRotation=face;
            shell.localScale=edge.localScale=size;
        }
        for(int k=losers.Count;k<bubbles.Count;k++){bubbles[k].shell.gameObject.SetActive(false);bubbles[k].edge.gameObject.SetActive(false);}

        // ---- paper ----
        float party=Ease(t,2,3.2f);
        paperRoot.gameObject.SetActive(party>0);
        if(party>0)for(int i=0;i<paper.Count;i++){
            float fall=Mathf.Repeat(Noise(i,78.23)+time*(.07f+.05f*Noise(i,21.7)),1);
            var q=paper[i];
            q.localPosition=new Vector3((Mathf.Repeat(Noise(i,12.98)+time*.05f,1)-.5f)*tall*2.7f+Mathf.Sin(time*1.3f+i)*.25f,
                middle+tall*(.56f-1.12f*fall),-Mathf.Lerp(-1.6f,3,Noise(i,5.5)));
            q.localRotation=Turn(time*(1+Noise(i,3.3)*2)+i,time*(.7f+Noise(i,6.1))+i*2,i);
            float s=(.055f+.045f*Noise(i,39.4))*party;
            q.localScale=new Vector3(s,s*1.7f,1);
        }

        // ---- smoke and snow, streaming back along the train ----
        var smoke=Hex(bad?0xd8a2b2:0xbfe6de);
        for(int i=0;i<steam.Count;i++){
            var (q,m)=steam[i];
            q.gameObject.SetActive(!calm);
            if(calm)continue;
            float life=Mathf.Repeat(time*.33f+Noise(i,9.1),1),grow=.35f+life*1.5f;
            q.localPosition=new Vector3(Vents[i%4]+life*4.6f,ROOF+.55f+life*.75f,.95f+.5f*Noise(i,4.4));
            q.localScale=new Vector3(grow*1.7f,grow,1);
            q.localRotation=face;
            m.color=Alpha(smoke,.2f*Mathf.Sin(Mathf.PI*Mathf.Min(1,life*1.05f)));
        }
        for(int i=0;i<snow.Count;i++){
            float run=Mathf.Repeat(Noise(i,17.1)+(calm?0:time*(.32f+.3f*Noise(i,8.3))),1),s=.022f+.03f*Noise(i,39.4);
            var q=snow[i];
            q.localScale=new Vector3(s*5,s,1);
            q.localPosition=new Vector3((run-.5f)*tall*3,middle+(Noise(i,78.2)-.5f)*tall*1.1f-run*.5f,-Mathf.Lerp(-2,3,Noise(i,5.5)));
        }

        // ---- rockets ----
        bool rockets=!calm&&t>2.4f;
        sparkRoot.gameObject.SetActive(rockets);
        if(rockets){
            // A three.js point's size is in pixels at its distance; as a quad that is size × tan(fov/2) across.
            float dot=half*.055f*tan;
            for(int k=0;k<SHELLS;k++){
                float beat=time*.42f+k/(float)SHELLS;
                int turnNo=Mathf.FloorToInt(beat),id=turnNo*3+k;
                float age=beat-turnNo;
                float cx=(Noise(id,7.7)-.5f)*half*open*1.5f,cy=middle-drop+half*(.45f+.5f*Noise(id,3.1)),grow=(1-Mathf.Exp(-age*7))*half*.27f;
                var col=Hex((bad?BadPaper:GoodPaper)[((id%4)+4)%4])*(Mathf.Pow(Mathf.Max(0,1-age*1.5f),1.4f)*1.5f);
                sparkMats[k].color=new Color(col.r,col.g,col.b,1);
                for(int i=0;i<SPARKS;i++){
                    float y=1-2*(i+.5f)/SPARKS,round=Mathf.Sqrt(1-y*y),angle=i*2.39996f;
                    var q=sparks[k*SPARKS+i];
                    q.localPosition=new Vector3(cx+Mathf.Cos(angle)*round*grow,cy+y*grow-age*age*half*.13f,-(-40+Mathf.Sin(angle)*round*grow));
                    q.localRotation=face;
                    q.localScale=new Vector3(dot,dot,1);
                }
            }
        }
    }

    // ---- the moon that tells the truth: grey, into shadow, then red for the Saboteurs or green for the good team ----
    void Moon(float shade,float turn,bool bad,float time,bool calm){
        // The disc is repainted while the shadow and the colour move, then ten times a second for a red moon's pulse.
        if(shade!=paintShade||turn!=paintTurn||bad!=paintBad||bad&&!calm&&turn>0&&Mathf.Abs(time-paintTime)>.1f){
            Paint(shade,turn,bad,calm?0:time);
            paintShade=shade;paintTurn=turn;paintBad=bad;paintTime=time;
        }
        var c=turn>0?Hex(bad?0xff2f4b:0x2bffa8):Hex(0xa9c0ff);
        float breath=calm?1:1+.07f*Mathf.Sin(time*1.5f);
        haloMat.color=Alpha(c,(.3f*(1-shade)+.12f*shade)*(1-turn)+.95f*turn*breath);
        wideMat.color=Alpha(c,.5f*turn*breath);
        ring.gameObject.SetActive(turn>0&&turn<1);
        ring.localScale=Vector3.one*2*(1+turn*1.5f);
        ringMat.color=Alpha(c,(1-turn)*.9f);
        // Embers climb off a red moon; a green one lets slow fireflies go.
        var ember=Hex(bad?0xff8a3c:0xb4ffd2);
        for(int i=0;i<motes.Count;i++){
            var (q,m)=motes[i];
            bool on=turn>.3f&&!calm;
            q.gameObject.SetActive(on);
            if(!on)continue;
            float life=Mathf.Repeat(time*(bad?.2f:.1f)*(.7f+.6f*Noise(i,5.1))+Noise(i,9.7),1),a=Noise(i,12.98)*6.283f,r=.95f+life*(bad?.55f:.75f);
            q.localPosition=new Vector3(Mathf.Cos(a)*r+Mathf.Sin(time*.7f+i)*.04f,Mathf.Sin(a)*r+(bad?life*.45f:.1f*Mathf.Sin(time+i)),-.2f);
            q.localScale=Vector3.one*(bad?.028f:.042f)*(.7f+Noise(i,3.3));
            m.color=Alpha(ember,turn*Mathf.Sin(Mathf.PI*life));
        }
    }

    // The web moon is a shaded sphere. Seen from the roof it is always face on, so here it is a disc painted
    // on the CPU from the same formulas: the sphere's normals, craters, folds and cracks are worked out once.
    static Texture2D discMap,ringMap,shellMap,edgeMap,whiteMap;
    static Color32[] discPixels;
    static float[] mFar,mLit,mBright,mA,mB,mCrack,mRibbon,mNx,mNy,mEdge,mRim;
    static Color[] mRock;
    static byte[] mAlpha;
    static Texture2D Disc(){
        if(discMap)return discMap;
        Survey();
        discMap=new Texture2D(DISC,DISC,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,name="Truth moon"};
        discPixels=new Color32[DISC*DISC];
        return discMap;
    }
    static void Paint(float shade,float turn,bool bad,float time){
        var sc=new Vector2(2.3f,-.7f)*(1-shade);
        float front=turn*1.5f;
        var flash=bad?new Color(1,.62f,.3f):new Color(.75f,1,.85f);
        for(int k=0;k<discPixels.Length;k++){
            if(mAlpha[k]==0){discPixels[k]=new Color32(0,0,0,0);continue;}
            float far=mFar[k],lit=mLit[k],bright=mBright[k];
            var grey=mRock[k]*new Color(.86f,.88f,1)*(.1f+1.05f*lit);
            float dx=mNx[k]-sc.x,dy=mNy[k]-sc.y;
            // A round shadow slides across, leaving a thin bright rim.
            float covered=Smooth(1.16f,.8f,Mathf.Sqrt(dx*dx+dy*dy));
            var dark=new Color(.012f,.012f,.03f)+new Color(.5f,.55f,.8f)*(mRim[k]*.55f);
            var g=Color.LerpUnclamped(grey,dark,covered*.985f);
            Color told;
            if(bad){
                float pulse=.8f+.2f*Mathf.Sin(time*1.7f+mA[k]*9);
                told=Color.LerpUnclamped(new Color(.13f,0,.015f),new Color(1,.085f,.07f),Smooth(.25f,.95f,bright)*(.45f+.55f*lit))
                    +new Color(1.25f,.43f,.08f)*(mCrack[k]*pulse)+new Color(.95f,.06f,.08f)*(mEdge[k]*.7f);
            }else{
                told=Color.LerpUnclamped(new Color(0,.12f,.1f),new Color(.12f,.92f,.5f),Smooth(.28f,.95f,bright)*(.42f+.58f*lit))
                    +new Color(.75f,.95f,.42f)*(mRibbon[k]*.55f)+new Color(.3f,1,.7f)*(mEdge[k]*.75f);
            }
            // The colour breaks out of the middle and runs to the rim.
            var col=Color.LerpUnclamped(g,told,Smooth(front,front-.32f,far+(mB[k]-.5f)*.3f));
            if(turn>.001f){float w=(far-front+.1f)*9;col+=flash*(Mathf.Exp(-w*w)*(1-turn)*1.6f);}
            discPixels[k]=new Color32(Channel(col.r),Channel(col.g),Channel(col.b),mAlpha[k]);
        }
        discMap.SetPixels32(discPixels);
        discMap.Apply(false);
    }
    static byte Channel(float linear)=>(byte)Mathf.RoundToInt(Mathf.Clamp01(Mathf.LinearToGammaSpace(Mathf.Max(0,linear)))*255);
    static float Fract(float x)=>x-Mathf.Floor(x);
    static float Hash(float x,float y,float z){
        x=Fract(x*.3183f+.1f)*17;y=Fract(y*.3183f+.1f)*17;z=Fract(z*.3183f+.1f)*17;
        return Fract(x*y*z*(x+y+z));
    }
    static float Grain(float x,float y,float z){
        float ix=Mathf.Floor(x),iy=Mathf.Floor(y),iz=Mathf.Floor(z),fx=x-ix,fy=y-iy,fz=z-iz;
        fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
        float Row(float dy,float dz)=>Mathf.Lerp(Hash(ix,iy+dy,iz+dz),Hash(ix+1,iy+dy,iz+dz),fx);
        return Mathf.Lerp(Mathf.Lerp(Row(0,0),Row(1,0),fy),Mathf.Lerp(Row(0,1),Row(1,1),fy),fz);
    }
    static void Survey(){
        const int W=512,H=256;
        var rock=Surface(W,H);
        // The ball's turn (0.12, -0.9, 0.16) as three.js builds it, so view normals map back onto the surface.
        float ca=Mathf.Cos(.12f),sa=Mathf.Sin(.12f),cb=Mathf.Cos(-.9f),sb=Mathf.Sin(-.9f),cc=Mathf.Cos(.16f),sc=Mathf.Sin(.16f);
        var r0=new Vector3(cb*cc,-cb*sc,sb);
        var r1=new Vector3(ca*sc+sa*cc*sb,ca*cc-sa*sc*sb,-sa*cb);
        var r2=new Vector3(sa*sc-ca*cc*sb,sa*cc+ca*sc*sb,ca*cb);
        var light=new Vector3(-.5f,.55f,.7f).normalized;
        int N=DISC*DISC;
        mFar=new float[N];mLit=new float[N];mBright=new float[N];mA=new float[N];mB=new float[N];mCrack=new float[N];
        mRibbon=new float[N];mNx=new float[N];mNy=new float[N];mEdge=new float[N];mRim=new float[N];mRock=new Color[N];mAlpha=new byte[N];
        float R=DISC*.5f;
        for(int py=0;py<DISC;py++)for(int px=0;px<DISC;px++){
            int k=py*DISC+px;
            float x=(px+.5f)/R-1,y=(py+.5f)/R-1,r=Mathf.Sqrt(x*x+y*y);
            float alpha=Mathf.Clamp01((1-r)*R+.5f);
            if(alpha<=0)continue;
            if(r>.999f){x*=.999f/r;y*=.999f/r;r=.999f;}
            var nv=new Vector3(x,y,Mathf.Sqrt(1-r*r));
            // o: the point on the unit ball in its own space (R transposed times the view normal).
            var o=r0*nv.x+r1*nv.y+r2*nv.z;
            float theta=Mathf.Acos(Mathf.Clamp(o.y,-1,1)),phi=Mathf.Atan2(o.z,-o.x);
            var c=Sample(rock,W,H,Mathf.Repeat(phi/(2*Mathf.PI),1)*W,theta/Mathf.PI*H);
            float a=Grain(o.x*4.2f+3,o.y*4.2f+3,o.z*4.2f+3),b=Grain(o.x*9.5f+a*2.2f,o.y*9.5f+a*2.2f,o.z*9.5f+a*2.2f);
            mAlpha[k]=(byte)Mathf.RoundToInt(alpha*255);
            mFar[k]=r;mNx[k]=x;mNy[k]=y;mA[k]=a;mB[k]=b;mRock[k]=c;
            mBright[k]=(c.r+c.g+c.b)*.33f;
            mLit[k]=Smooth(-.35f,.9f,Vector3.Dot(nv,light));
            mEdge[k]=Mathf.Pow(r,5);mRim[k]=Mathf.Pow(r,16);
            mCrack[k]=Mathf.Pow(Mathf.Max(0,1-Mathf.Abs(a*.62f+b*.38f-.5f)*2),22);
            // The web version lets these ribbons drift with time; here they hold still.
            mRibbon[k]=Smooth(.45f,.9f,Grain(o.x*1.6f,o.y*5.5f+a*1.4f,o.z*1.6f));
        }
    }
    // The web moon's canvas at half size: broad dark plains, then craters with a lit and a shaded lip.
    static Color[] Surface(int w,int h){
        var px=new Color[w*h];
        var baseColor=new Color(211/255f,205/255f,204/255f);
        for(int i=0;i<px.Length;i++)px[i]=baseColor;
        float scale=w/1024f;
        void Spot(float cx,float cy,float r,Color col,float a,bool fade){
            int x0=Mathf.Max(0,Mathf.FloorToInt(cx-r-1)),x1=Mathf.Min(w-1,Mathf.CeilToInt(cx+r+1));
            int y0=Mathf.Max(0,Mathf.FloorToInt(cy-r-1)),y1=Mathf.Min(h-1,Mathf.CeilToInt(cy+r+1));
            for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
                float d=Mathf.Sqrt((x+.5f-cx)*(x+.5f-cx)+(y+.5f-cy)*(y+.5f-cy));
                float k=fade?a*Mathf.Max(0,1-d/r):a*Mathf.Clamp01(r-d+.5f);
                if(k>0)px[y*w+x]=Color.Lerp(px[y*w+x],col,k);
            }
        }
        var plain=new Color(96/255f,90/255f,112/255f);
        for(int i=0;i<46;i++)
            Spot(Noise(i,17.3)*w,h*(.12f+.76f*Noise(i,8.9)),(34+90*Noise(i,4.1))*scale,plain,.16f+.2f*Noise(i,3.7),true);
        Color lip=Color.white,pit=new Color(139/255f,132/255f,152/255f),floorColor=new Color(184/255f,177/255f,185/255f);
        for(int i=0;i<210;i++){
            float x=Noise(i,11.7)*w,y=h*(.06f+.88f*Noise(i,23.1)),r=(2.5f+30*Mathf.Pow(Noise(i,31.9),5))*scale;
            Spot(x+r*.14f,y+r*.14f,r*1.14f,lip,.4f,false);
            Spot(x,y,r,pit,.69f,false);
            Spot(x+r*.2f,y+r*.2f,r*.8f,floorColor,.816f,false);
        }
        // Rows run top to bottom like the canvas; colours go to linear light as the shader reads them.
        for(int i=0;i<px.Length;i++){var c=px[i];px[i]=new Color(Mathf.GammaToLinearSpace(c.r),Mathf.GammaToLinearSpace(c.g),Mathf.GammaToLinearSpace(c.b));}
        return px;
    }
    static Color Sample(Color[] px,int w,int h,float x,float y){
        x-=.5f;y=Mathf.Clamp(y-.5f,0,h-1.001f);
        int x0=Mathf.FloorToInt(x),y0=Mathf.FloorToInt(y);
        float fx=x-x0,fy=y-y0;
        int xa=((x0%w)+w)%w,xb=(xa+1)%w;
        var top=Color.Lerp(px[y0*w+xa],px[y0*w+xb],fx);
        var bottom=Color.Lerp(px[(y0+1)*w+xa],px[(y0+1)*w+xb],fx);
        return Color.Lerp(top,bottom,fy);
    }
    // White pictures whose alpha is a function of the position on the quad, -1 to 1 across.
    static Texture2D Mask(int size,string name,System.Func<float,float,float> alpha){
        var map=new Texture2D(size,size,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,name=name};
        var px=new Color32[size*size];
        for(int y=0;y<size;y++)for(int x=0;x<size;x++)
            px[y*size+x]=new Color32(255,255,255,(byte)Mathf.RoundToInt(Mathf.Clamp01(alpha((x+.5f)/size*2-1,(y+.5f)/size*2-1))*255));
        map.SetPixels32(px);map.Apply(false,true);
        return map;
    }
    static float Radius(float x,float y)=>Mathf.Sqrt(x*x+y*y);
    static Texture2D White(){if(!whiteMap)whiteMap=Mask(4,"Paper",(x,y)=>1);return whiteMap;}
    // The ring geometry (0.965 to 1) as a picture.
    static Texture2D Ring(){
        if(!ringMap)ringMap=Mask(256,"Moon ring",(x,y)=>{float r=Radius(x,y);return Mathf.Clamp01((r-.965f)*128+.5f)*Mathf.Clamp01((1-r)*128+.5f);});
        return ringMap;
    }
    // The web bubble's rim: its radial gradient stops, with the sphere's silhouette at 0.925.
    static Texture2D Edge(){
        if(!edgeMap)edgeMap=Mask(128,"Bubble edge",(x,y)=>{
            float r=Radius(x,y);
            float[] at={0,.74f,.9f,.925f,.95f},a={0,.03f,.5f,.85f,0};
            if(r>=at[4])return 0;
            for(int i=1;i<at.Length;i++)if(r<at[i])return Mathf.Lerp(a[i-1],a[i],(r-at[i-1])/(at[i]-at[i-1]));
            return 0;
        });
        return edgeMap;
    }
    // The web bubble's faint glassy shell (opacity 0.17) with the glint its shiny material catches.
    static Texture2D Shell(){
        if(!shellMap)shellMap=Mask(128,"Bubble",(x,y)=>{
            float r=Radius(x,y);
            if(r>=.925f)return 0;
            float glint=Mathf.Pow(Mathf.Max(0,1-Radius(x+.36f,y-.4f)/.24f),2)*.75f;
            return Mathf.Max(.17f*(.75f+.25f*r*r),glint)*Mathf.Clamp01((.925f-r)*64);
        });
        return shellMap;
    }
}

public sealed partial class PartyTable {
    partial void RegisterTrainEnding(TrainWorld world){world.Register(TrainScenes.Ending,new TrainEnding());}
}
#endif
