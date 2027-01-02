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
    const int SPARKS=42,SHELLS=3;
    static readonly int[] GoodPaper={0xffd25e,0x4dffb0,0xfff6dc,0x37b8ff},BadPaper={0xff3650,0xffb347,0x7a1f4a,0xfff0e0};
    // Where each bubble floats, in half-widths and half-heights of the picture: the web version's TALL, then ROUND.
    static readonly Vector2[] Drift={new(-.74f,.46f),new(.74f,.52f),new(-.28f,.56f),new(.3f,.6f),new(-.8f,.3f),new(.8f,.1f),
        new(-.56f,.04f),new(.56f,.2f),new(-.82f,-.2f),new(.8f,-.4f),new(.5f,-.3f),new(-.54f,-.44f)};
    static readonly float[] Vents={-5.2f,-1.7f,1.7f,5.2f};
    sealed class Backdrop { public Material m; public float rate; public int good,bad; }

    Transform train,sky,moon,air,paperRoot,sparkRoot,bubbleRoot;
    TrainMoon truth;
    Material snowMat,edgeMat;
    readonly TrainMood mood=TrainMood.Ending(Hex(0x2bffa8),ROOF,STAND);
    public override TrainMood Mood=>mood;
    readonly List<TrainSet> sets=new();
    readonly List<Backdrop> backdrops=new();
    readonly List<(Transform t,Material m)> steam=new();
    readonly List<Transform> snow=new(),paper=new(),sparks=new();
    readonly List<Transform> bubbles=new();
    readonly Material[] paperMats=new Material[4],sparkMats=new Material[SHELLS];
    readonly List<TrainActor> touched=new();
    readonly List<int> winners=new(),losers=new();
    string painted;
    PartyTable.View teamView;
    string team="good";

    static float Noise(int i,double n){double v=System.Math.Sin((i+1)*n)*43758.5453;return (float)(v-System.Math.Floor(v));}
    // three.js MathUtils.smoothstep(x, min, max), including its order of tests when min is past max.
    static float Ease(float x,float a,float b){if(x<=a)return 0;if(x>=b)return 1;x=(x-a)/(b-a);return x*x*(3-2*x);}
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
        moon=Holder("Ending moon");
        truth=new TrainMoon(world,moon,2981);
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
        edgeMat=world.Own(new Material(Resources.Load<Shader>("TrainRim")){color=Hex(0xbfe2ff),renderQueue=2994});
        edgeMat.SetFloat("_Power",2.2f);edgeMat.SetFloat("_Strength",.85f);edgeMat.SetFloat("_Base",.1f);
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
    Transform Bubble(int k){
        while(bubbles.Count<=k)bubbles.Add(TrainProps.Thing("Bubble",bubbleRoot,TrainProps.Ball,edgeMat,TrainLook.Airborne));
        return bubbles[k];
    }
    void Recolor(string next){
        painted=next;
        bool bad=next=="bad";
        mood.cool=Hex(bad?0xff2f4b:0x2bffa8);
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
        painted=null;teamView=null;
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

    // The share of the picture under the ending's buttons, and where bubbles float clear of them and the title.
    const float Buttons=.27f;
    static readonly Vector2[] Over={new(.92f,.72f),new(1.24f,.76f),new(.6f,.76f),new(1.54f,.72f),
        new(-.8f,.3f),new(.8f,.1f),new(-.56f,.04f),new(.56f,.2f),new(-.82f,-.2f),new(.8f,-.4f),new(.5f,-.3f),new(-.54f,-.44f)};
    public override void Frame(TrainFrame f){
        var v=f.view;
        if(v!=teamView){teamView=v;team=Team(v);}
        bool bad=team=="bad",calm=f.calm;
        if(team!=painted)Recolor(team);
        float time=calm?3:f.time,t=calm?20:f.age,dt=f.dt,side=f.landscapeTable?Buttons:0,open=Mathf.Max(1,f.aspect*(1-side)); // what the buttons leave open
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
        if(side>0){
            var lens=world.camera.projectionMatrix;lens.m02+=side;world.camera.projectionMatrix=lens;
        }
        train.localPosition=new Vector3(0,rumble,0);
        foreach(var b in backdrops)b.m.mainTextureOffset=new Vector2(calm?0:Mathf.Repeat(time*b.rate,1),0);
        var face=world.camera.transform.localRotation;

        // The moon hangs right behind the dancers.
        float depth=48+reach,half=tan*depth,drop=.5f/reach*48;
        moon.localPosition=new Vector3(0,middle-drop+half*.13f,-(STAND-48));
        moon.localScale=Vector3.one*half*Mathf.Min(.62f,open*.6f);
        truth.Update(Ease(t,0,.7f),Ease(t,.75f,1.7f),bad,time,calm);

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
            var shell=Bubble(k);
            // Drifting past on both sides of the moon, tumbling a little.
            var spot=(side>0?Over:Drift)[k%(side>0?Over:Drift).Length];
            float z=STAND+1.6f,h=tan*(reach-1.6f),sideways=Mathf.Sign(spot.x),u=Ease(t,2.2f+k*.18f,3.8f);
            a.Visible=u>0;
            shell.gameObject.SetActive(u>0);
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
            shell.localPosition=c;shell.localScale=Vector3.one*s*1.02f;
        }
        for(int k=losers.Count;k<bubbles.Count;k++)bubbles[k].gameObject.SetActive(false);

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

    static Texture2D whiteMap;
    // White pictures whose alpha is a function of the position on the quad, -1 to 1 across.
    static Texture2D Mask(int size,string name,System.Func<float,float,float> alpha){
        var map=new Texture2D(size,size,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp,name=name};
        var px=new Color32[size*size];
        for(int y=0;y<size;y++)for(int x=0;x<size;x++)
            px[y*size+x]=new Color32(255,255,255,(byte)Mathf.RoundToInt(Mathf.Clamp01(alpha((x+.5f)/size*2-1,(y+.5f)/size*2-1))*255));
        map.SetPixels32(px);map.Apply(false,true);
        return map;
    }
    static Texture2D White(){if(!whiteMap)whiteMap=Mask(4,"Paper",(x,y)=>1);return whiteMap;}
}

public sealed partial class PartyTable {
    partial void RegisterTrainEnding(TrainWorld world){world.Register(TrainScenes.Ending,new TrainEnding());}
}
#endif
