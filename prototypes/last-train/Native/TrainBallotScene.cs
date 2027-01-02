#if UNITY_5_3_OR_NEWER
using System.Collections.Generic;
using UnityEngine;

// The ballot at the end of the carriage, after public/last-train-ballot.js and carriageEnd() in
// public/last-train-pass.js. Everyone lines up by the exit door with the mountain pass rushing by
// outside. On a removal the doors open, the traveller walks out, hops into the brass cannon and is
// fired into space, where the truth moon turns red for a Saboteur or green for the good team.
// Numbers are the web version's; web z becomes -z here and yaw is negated by TrainActor.Place.
sealed class TrainBallotScene : TrainScene {
    const float FIRE=TrainDeparture.Fire,SPACE=TrainDeparture.Space,REVEAL=7,LINE=2.5f,SKY=400,HALF=1.08f;
    static readonly Color Bad=new Color(1,.184f,.294f),Good=new Color(.169f,1,.659f),Grey=new Color(.663f,.753f,1);
    Transform room,outside,space,gun,barrel,stars,globe,flash,bubble,pool,fuse;
    TrainMoon moon;
    // Ported from last-train-wail.js: a howl, squeezed eyes and tears thrown up and out in an arc.
    const int Drops=14;
    Transform[] tears;
    Transform cried;
    Transform[] gaze;
    Vector3[] brim;
    Vector3 gapAt,gapSize;Quaternion gapTurn;
    Transform gap;
    Vector3[] gazeSize;
    // The idle clip leaves some joints alone, so a turn is always added to the joint's own pose, never to last frame's turn.
    readonly Dictionary<Transform,(Quaternion own,Quaternion put)> twists=new();
    void Twist(Transform joint,Quaternion by){
        if(!joint)return;
        var own=twists.TryGetValue(joint,out var was)&&joint.localRotation==was.put?was.own:joint.localRotation;
        joint.localRotation=own*by;twists[joint]=(own,joint.localRotation);
    }
    void Wail(AvatarRig rig,string id,float amount,float time){
        var head=rig.Joint("Head");
        if(!head)return;
        if(cried!=head){
            Hush();cried=head;
            gaze=new[]{rig.Joint("eyeR"),rig.Joint("eyeL")};gazeSize=new[]{gaze[0]?gaze[0].localScale:Vector3.one,gaze[1]?gaze[1].localScale:Vector3.one};
            brim=new Vector3[2];
            for(int k=0;k<2;k++)brim[k]=gaze[k]?gaze[k].localPosition:new Vector3(k==0?-.14f:.14f,id=="ghost"?.09f:.23f,-.31f);
            gap=rig.Joint("MouthOpen");if(gap){gapAt=gap.localPosition;gapSize=gap.localScale;gapTurn=gap.localRotation;}
            var water=world.Solid(TrainMood.Hex(0x8fdcff),1,0);
            tears=new Transform[Drops*2+2];
            for(int i=0;i<tears.Length;i++){tears[i]=TrainProps.Thing("Tear",head,TrainProps.Ball,water);tears[i].gameObject.layer=TrainLook.Airborne;}
        }
        float sob=.8f+.2f*Mathf.Sin(time*13),squeeze=.6f+.25f*Mathf.Max(0,Mathf.Sin(time*5));
        if(gap){
            gap.localRotation=gapTurn*Quaternion.Euler(0,0,180);gap.localPosition=gapAt+new Vector3(0,.012f*amount,-.012f);
            gap.localScale=new Vector3(1+.5f*amount,Mathf.Max(.02f,2.1f*sob*amount),1);
        }
        for(int k=0;k<2;k++)if(gaze[k]){var s=gazeSize[k];s.y=Mathf.Lerp(s.y,squeeze,amount);gaze[k].localScale=s;}
        Twist(head,Quaternion.Euler(-(-.16f+.05f*Mathf.Sin(time*31))*amount*Mathf.Rad2Deg,0,0)*Quaternion.Euler(0,0,amount*.07f*Mathf.Sin(time*9)*Mathf.Rad2Deg));
        for(int k=0;k<2;k++){
            Twist(rig.Joint(k==0?"Leg_R":"Leg_L"),Quaternion.Euler(-amount*.65f*Mathf.Sin(time*17+k*Mathf.PI)*Mathf.Rad2Deg,0,0));
            float side=k==0?-1:1;var from=brim[k];
            var pool=tears[k*(Drops+1)];pool.gameObject.SetActive(true);
            pool.localPosition=from+new Vector3(side*.018f,-.05f,-.024f);pool.localScale=new Vector3(.046f,.017f,.02f)*amount;
            for(int i=0;i<Drops;i++){
                float u=Mathf.Repeat(i/(float)Drops+time*1.7f,1),wide=.7f+.5f*(i*7%5)/4f;
                float size=(.026f-.012f*u)*Mathf.Min(1,u*9)*Mathf.Min(1,(1-u)*5)*amount*(.8f+.4f*(i*3%4)/3f);
                var drop=tears[k*(Drops+1)+1+i];drop.gameObject.SetActive(true);
                drop.localPosition=from+new Vector3(side*(.04f+.5f*u*wide),-.02f+.62f*u*wide-1.15f*u*u,-.03f-.16f*u);
                drop.localScale=new Vector3(size,size*1.35f,size);
            }
        }
    }
    void Hush(){
        if(tears!=null)foreach(var q in tears)if(q)UnityEngine.Object.Destroy(q.gameObject);
        tears=null;
        foreach(var (joint,turn) in twists)if(joint&&joint.localRotation==turn.put)joint.localRotation=turn.own;
        twists.Clear();
        if(cried){
            for(int k=0;k<2;k++)if(gaze[k])gaze[k].localScale=gazeSize[k];
            if(gap){gap.localPosition=gapAt;gap.localScale=gapSize;gap.localRotation=gapTurn;}
        }
        cried=null;
    }
    Material moonlightMat,spillMat,haloMat,flashMat,poolMat,bubbleMat;
    readonly List<(Transform t,Material m,bool smoke)> puffs=new();
    readonly List<(TrainSet.Part part,float side)> leaves=new();
    readonly List<(Material m,float tile,float speed)> layers=new();
    readonly List<Transform> flakes=new();
    readonly float[] turn=new float[16];
    readonly Vector3[] placed=new Vector3[16];
    bool seen;
    int lastSeat=-2;
    static float Ease(float t,float a,float b)=>Mathf.SmoothStep(0,1,Mathf.Clamp01((t-a)/(b-a)));
    static float Climb(float s)=>s>0?4.4f*(1-Mathf.Exp(-s*2.3f)):0;
    static float Noise(int i,float n){float v=Mathf.Sin((i+1)*n)*43758.5453f;return v-Mathf.Floor(v);}
    static Vector3 U(float x,float y,float z)=>new Vector3(x,y,-z);

    Transform Group(string name,Transform parent){var t=new GameObject(name).transform;t.SetParent(parent,false);return t;}
    Transform Sheet(Transform parent,Material m,float w,float h,Vector3 at,bool flat=false){
        var q=world.Quad(parent,m);
        q.localScale=new Vector3(w,h,1);q.localPosition=at;
        if(flat)q.localRotation=Quaternion.Euler(90,0,0);
        return q;
    }
    void Build(){
        room=Group("Carriage end",world.root);
        var set=world.Room("exit","ballot exit");
        set.root.SetParent(room,false);
        set.Wet(.9f,0,"floor");
        foreach(var p in set.parts.Values)leaves.Add((p,p.name=="Left"?-1:1));
        outside=Group("Mountain pass",room);
        var dark=world.Soft(new Color(.086f,.047f,.071f,1),false);
        Sheet(room,dark,40,6,U(0,6.3f,.02f));
        foreach(int side in new[]{-1,1})Sheet(room,dark,14,14,U(side*(8.2f+6.9f),4,.03f));
        moonlightMat=world.Soft(new Color(.561f,.706f,1,0),true);
        Sheet(room,moonlightMat,3.1f,4.6f,U(.25f,.03f,.9f),true);
        spillMat=world.Soft(new Color(1,.718f,.396f,0),true);
        Sheet(outside,spillMat,6.5f,9,U(0,-1.12f,-4.2f),true);
        var lamp=TrainProps.Thing("Signal lamp",room,TrainProps.Ball,world.Solid(new Color(1,.765f,.416f),0,1,null,true));
        lamp.localPosition=U(0,2.96f,.27f);lamp.localScale=new Vector3(.13f,.13f,.078f);
        haloMat=world.Soft(new Color(1,.725f,.361f,.5f),true);
        Sheet(room,haloMat,1.1f,1.1f,U(0,2.96f,.42f));
        // The painted layers, far to near, each sliding past at its own speed.
        void Layer(string picture,float tile,float w,float h,float x,float y,float z,float speed,int queue){
            var map=TrainSet.Picture(picture);map.wrapMode=TextureWrapMode.Repeat;
            var m=world.Soft(Color.white,false,map);m.mainTextureScale=new Vector2(w/tile,1);m.renderQueue=queue;
            Sheet(outside,m,w,h,U(x,y,z));
            layers.Add((m,tile,speed));
        }
        Layer("pass-sky",84,168,42,-6,1.2f,-46,0,2980);
        Layer("pass-far",66,132,14.5f,0,4.4f,-40,.5f,2981);
        Layer("pass-wood",22,88,5.2f,0,1.2f,-21,3.4f,2982);
        Layer("pass-trees",42,84,5.4f,0,1.3f,-11.5f,8.5f,2983);
        var snowMap=TrainSet.Picture("pass-snow");snowMap.wrapMode=TextureWrapMode.Repeat;
        var ground=world.Soft(Color.white,false,snowMap);ground.mainTextureScale=new Vector2(16,12);ground.renderQueue=2979;
        Sheet(outside,ground,96,44,U(0,-1.15f,-22.6f),true);
        layers.Add((ground,6,8.5f));
        var flakeMat=world.Soft(new Color(.894f,.929f,1,.8f),false);
        for(int i=0;i<110;i++){var q=world.Quad(room,flakeMat,"Snow");q.gameObject.layer=TrainLook.Airborne;flakes.Add(q);}
        // The brass cannon outside the door, with the web version's own shapes.
        gun=Group("Cannon",outside);gun.localPosition=U(0,0,-1.85f);
        TrainProps.Build(world,"gun",gun);
        barrel=Group("Barrel",gun);barrel.localPosition=U(0,.66f,0);
        TrainProps.Build(world,"barrel",barrel);
        fuse=Group("Fuse",barrel);fuse.localPosition=U(.4f,-.5f,.34f);
        // Sparks from the fuse, then smoke and embers from the muzzle.
        for(int i=0;i<40;i++){
            bool smoke=i%4!=0;
            var m=world.Soft(Color.white,!smoke);m.renderQueue=3050;
            var q=world.Quad(world.root,m,smoke?"Smoke":"Ember");
            q.gameObject.layer=TrainLook.Airborne;q.gameObject.SetActive(false);
            puffs.Add((q,m,smoke));
        }
        flashMat=world.Soft(new Color(1,.953f,.816f,0),false);flashMat.renderQueue=3200;flashMat.SetFloat("_Web",1);
        flash=world.Quad(world.root,flashMat,"Flash");flash.gameObject.layer=TrainLook.Airborne;
        poolMat=world.Soft(new Color(1,.831f,.541f,0),true);
        pool=Sheet(room,poolMat,1.7f,1.7f,Vector3.zero,true);pool.gameObject.layer=TrainLook.Airborne;
        // Space, high above the train: stars, nebulae, the earth's rim and the truth moon.
        space=Group("Space",world.root);space.localPosition=new Vector3(0,SKY,0);
        stars=TrainProps.Thing("Stars",space,Stars(),world.Soft(Color.white,true));
        foreach(var (c,a,w,h,x,y,z,turn) in new[]{(new Color(.231f,.165f,.561f),.75f,70f,26f,-12f,8f,-45f,.4f),(new Color(.11f,.373f,.541f),.6f,60f,18f,16f,-2f,-46f,.5f),(new Color(.541f,.184f,.486f),.4f,36f,12f,4f,6f,-44f,.35f)}){
            var m=world.Soft(new Color(c.r,c.g,c.b,a),true);m.SetFloat("_Web",1);
            var q=Sheet(space,m,w,h,U(x,y,z));q.localRotation=Quaternion.Euler(0,0,-turn*Mathf.Rad2Deg);
        }
        // The world they left: snowfields, dark seas and cloud bands under a thin blue air.
        globe=TrainProps.Thing("World",space,TrainProps.Ball,world.Solid(TrainMood.Hex(0x55647c),0,1,TrainProps.Picture("world")));
        globe.localPosition=U(-9,-33.2f,-28);globe.localScale=Vector3.one*24;
        var air=TrainProps.Thing("Air",space,TrainProps.Ball,Rim(0x4fa8ff,4.5f,.9f,0));
        air.localPosition=globe.localPosition;air.localScale=Vector3.one*24*1.015f;
        moon=new TrainMoon(world,space,3001);
        bubbleMat=Rim(0xa9dcff,2.4f,.85f,.03f);bubbleMat.renderQueue=3020;
        bubble=TrainProps.Thing("Bubble",space,TrainProps.Ball,bubbleMat);
    }
    Material Rim(int color,float power,float strength,float middle){
        var m=world.Own(new Material(Resources.Load<Shader>("TrainRim")){color=TrainMood.Hex(color)});
        m.SetFloat("_Power",power);m.SetFloat("_Strength",strength);m.SetFloat("_Base",middle);
        return m;
    }
    // Nine hundred stars in one mesh: cool and warm points, each facing the train.
    static Mesh starMesh;
    static Mesh Stars(){
        if(starMesh)return starMesh;
        const int N=900;
        var v=new Vector3[N*4];var uv=new Vector2[N*4];var ink=new Color[N*4];var t=new int[N*6];
        for(int i=0;i<N;i++){
            var d=U(Noise(i,12.98f)-.5f,Noise(i,78.23f)-.5f,-.08f-Noise(i,39.42f)*.5f).normalized;
            var right=Vector3.Cross(Vector3.up,d).normalized*.21f;var up=Vector3.Cross(d,right);
            float light=.62f+.38f*Noise(i,21.7f),dim=.35f+.65f*Noise(i,91.3f),h=.7f*(1-Mathf.Abs(2*light-1));
            var c=Noise(i,5.5f)<.6f?new Color(light-h/2,light-h/2+h*.4f,light+h/2):new Color(light+h/2,light-h/2+h*.6f,light-h/2);
            c=c.linear*dim;c.a=1;
            for(int k=0;k<4;k++){
                int sx=k==1||k==2?1:-1,sy=k>1?1:-1;
                v[i*4+k]=d*52+right*sx+up*sy;uv[i*4+k]=new Vector2(sx*.5f+.5f,sy*.5f+.5f);ink[i*4+k]=c;
            }
            int q=i*6,a=i*4;
            t[q]=a;t[q+1]=a+2;t[q+2]=a+1;t[q+3]=a;t[q+4]=a+3;t[q+5]=a+2;
        }
        starMesh=new Mesh{name="Stars",vertices=v,uv=uv,colors=ink,triangles=t};
        starMesh.RecalculateBounds();
        return starMesh;
    }
    readonly TrainMood mood=TrainMood.Ballot();
    public override TrainMood Mood=>mood;
    public override void Enter(TrainFrame f){
        if(room==null)Build();
        room.gameObject.SetActive(true);space.gameObject.SetActive(false);
        seen=false;lastSeat=-2;
    }
    public override void Exit(){
        Hush();
        if(room==null)return;
        room.gameObject.SetActive(false);space.gameObject.SetActive(false);flash.gameObject.SetActive(false);
        foreach(var q in puffs)q.t.gameObject.SetActive(false);
    }
    public override void Frame(TrainFrame f){
        var v=f.view;
        int n=v.actors?.Length??0;
        bool calm=f.calm;
        var ballot=v.activity as TrainBallot??v.trainExit;
        var exit=ballot?.departure;
        int chosen=exit?.seat??-1;
        if(chosen!=lastSeat){lastSeat=chosen;seen=false;Hush();}
        bool snap=!seen||calm;seen=true;
        float t=exit!=null?exit.Age:0;
        float clock=f.time;
        float aspect=f.aspect;
        var alive=new bool[n];
        for(int i=0;i<n;i++)alive[i]=i==chosen||!(v.names!=null&&i<v.names.Length&&v.names[i].EndsWith(" OUT"));
        var line=new List<int>();
        for(int i=0;i<n;i++)if(alive[i])line.Add(i);
        if(f.landscapeTable&&v.platformOrder?.Length==n)line.Sort((a,b)=>v.platformOrder[a].CompareTo(v.platformOrder[b]));
        float middle=(line.Count-1)*.5f;
        int pickedSeat=(v.activity as TrainVote)?.selected??(f.phase=="voting"?v.trainPick:-1);

        // ---- the cannon: low behind the closed door, tipped up to be boarded, then aimed at the sky ----
        float open=exit!=null?Ease(t,.9f,1.9f):0;
        float angle=exit!=null?Mathf.Lerp(Mathf.Lerp(14,56,Ease(t,1.1f,2.1f)),92,Ease(t,3.25f,4.3f)):14;
        float kick=t>FIRE?Mathf.Exp(-(t-FIRE)*5):0;
        float a=angle*Mathf.Deg2Rad;
        var aim=new Vector3(0,Mathf.Sin(a),-Mathf.Cos(a));
        barrel.localRotation=Quaternion.Euler(-(90-angle),0,0);
        barrel.localScale=new Vector3(1+kick*.16f,1-kick*.24f,1+kick*.16f);
        gun.localPosition=U(0,calm?0:-kick*.12f,-1.85f);
        var muzzle=barrel.localPosition+gun.localPosition+aim*1.2f;
        bool inSpace=exit!=null&&t>=SPACE;
        space.gameObject.SetActive(inSpace);
        room.gameObject.SetActive(!inSpace&&t<FIRE+.42f||exit==null);
        float run=calm?0:(exit!=null?t:clock%240);
        foreach(var (m,tile,speed) in layers){var o=m.mainTextureOffset;o.x=-(run*speed/tile)%1;m.mainTextureOffset=o;}
        foreach(var (part,side) in leaves)part.o.localPosition=part.from+new Vector3(side*(HALF-.04f)*open,0,0);
        SetAlpha(moonlightMat,.5f*open);SetAlpha(spillMat,.75f*open);SetAlpha(haloMat,.45f+.35f*open);
        for(int i=0;i<flakes.Count;i++){
            bool inside=i%4==0;
            float near=inside?open:1,span=inside?5:15,s=Noise(i,21.7f);
            float u=Mathf.Repeat(Noise(i,12.98f)+run*(inside?.35f:.62f)*(.8f+s*.5f),1);
            float size=near*(.022f+.034f*s);
            var q=flakes[i];
            if(inside){q.localScale=new Vector3(size,size,1);q.localPosition=U((Noise(i,39.42f)-.5f)*2+Mathf.Sin(u*6+i)*.5f,2.5f*Noise(i,78.23f)*(1-u*.8f)+.1f,u*2.6f-.3f);}
            else{q.localScale=new Vector3(size*(calm?1:7),size,1);q.localPosition=U((u-.5f)*span,Noise(i,78.23f)*5-1,-.7f-Noise(i,39.42f)*5);}
        }
        float age=t-FIRE;
        float white=exit==null||calm?0:Mathf.Max(age>0?.75f*Mathf.Exp(-age*9):0,1-Mathf.Abs(t-SPACE)/.3f);
        world.camera.backgroundColor=inSpace?new Color(.027f,.024f,.086f):t>FIRE-.25f&&exit!=null?new Color(.082f,.086f,.235f):new Color(.078f,.047f,.086f);

        // ---- camera: the line, then the door, then up and out after them ----
        float half=Mathf.Max(1.3f,(line.Count*.455f+.42f)/aspect),back=half/.364f;
        Vector3 seat,goal;
        if(inSpace){
            seat=new Vector3(0,SKY,7);goal=new Vector3(0,SKY,0);
        }else{
            seat=new Vector3(calm?0:Mathf.Sin(clock*.8f)*.03f,1.1f+half*.32f,LINE+back);
            goal=new Vector3(0,half*.38f,LINE);
            if(exit!=null){
                float watch=Ease(t,.2f,2),close=calm?.6f:Ease(t,2.5f,4.5f),chase=calm?0:Ease(t,FIRE-.25f,FIRE+.2f);
                float wide=Mathf.Max(6.4f,3.4f+5.6f/aspect);
                var webMuzzle=new Vector3(muzzle.x,muzzle.y,-muzzle.z);var webAim=new Vector3(aim.x,aim.y,-aim.z);
                seat=Vector3.Lerp(Vector3.Lerp(Vector3.Lerp(seat,new Vector3(0,1.75f,wide),watch),new Vector3(0,1.35f,3.1f),close),new Vector3(0,1.25f,-.5f),chase);
                goal=Vector3.Lerp(Vector3.Lerp(Vector3.Lerp(goal,new Vector3(0,1.35f,0),watch),new Vector3(0,1.5f,-1.85f),close),webMuzzle+webAim*(.3f+Climb(t-FIRE)),chase);
            }
            float shake=calm?0:kick*.09f;
            seat+=new Vector3(shake*Mathf.Sin(Time.time*90),shake*Mathf.Cos(Time.time*110),0);
        }
        if(f.landscapeTable&&f.phase=="voteResult"&&exit==null&&!calm){
            float zoom=Ease(f.phaseAge,.1f,1.4f);
            seat=Vector3.Lerp(seat,new Vector3(0,1.5f,LINE+back*.56f),zoom);
            goal=Vector3.Lerp(goal,new Vector3(0,1.08f,LINE),zoom);
        }
        world.Look(seat,goal,f.landscapeTable?40:30);
        if(inSpace&&!calm)world.camera.transform.localRotation*=Quaternion.Euler(0,0,Mathf.Sin(t*.35f)*.03f*Mathf.Rad2Deg);
        var face0=world.camera.transform.localRotation;

        // ---- sparks, bang, smoke ----
        bool burning=exit!=null&&!calm&&t>3.5f&&t<FIRE;
        var tip=world.root.InverseTransformPoint(fuse.position);
        for(int i=0;i<puffs.Count;i++){
            var (q,m,smoke)=puffs[i];
            bool show=false;
            if(burning&&i<14){
                float life=Mathf.Repeat(t*3+Noise(i,7.3f),1);
                q.localPosition=tip+U((Noise(i,3.1f)-.3f)*life*.5f,(Noise(i,5.9f)-.2f)*life*.5f,Noise(i,8.3f)*life*.3f);
                m.color=new Color(1,.776f,.361f,1-life);Blend(m,true);
                q.localScale=Vector3.one*(.05f+.13f*Noise(i,2.7f));show=true;
            }else if(exit!=null&&!calm&&age>0&&!inSpace){
                float grow=1-Mathf.Exp(-age*6),turnTo=Noise(i,12.98f)*6.283f,r=grow*(smoke?.4f+Noise(i,4.7f)*1.7f:1+Noise(i,6.1f)*2.8f);
                // Mostly behind them, so the flight stays in view.
                q.localPosition=muzzle+aim*(grow*(.3f+Noise(i,9.1f)*2.6f))+U(Mathf.Cos(turnTo)*r,Mathf.Sin(turnTo*2)*.3f,Mathf.Sin(turnTo)*r*.5f-.7f);
                m.color=smoke?new Color(.812f,.831f,.91f,Mathf.Clamp01(.6f*(1-age*.9f))):new Color(1,.651f,.239f,Mathf.Clamp01(1-age));Blend(m,!smoke);
                q.localScale=Vector3.one*(smoke?.5f+grow*(1+Noise(i,1.9f)*1.3f):.1f+.14f*Noise(i,2.2f));show=true;
            }
            q.gameObject.SetActive(show);
            if(show)q.localRotation=face0;
        }
        // White at the bang, and again as the picture leaves the train for the stars.
        flash.gameObject.SetActive(white>.01f);
        if(white>.01f){
            SetAlpha(flashMat,Mathf.Min(1,white));
            flash.localPosition=world.camera.transform.localPosition+face0*Vector3.forward;
            flash.localRotation=face0;
            flash.localScale=new Vector3(5.5f*Mathf.Max(1,aspect/1.8f),5.5f,1);
        }

        // ---- the moon and the light it throws ----
        mood.blastPower=burning?.35f+.2f*Mathf.Sin(Time.time*50):exit!=null&&!calm&&age>0&&!inSpace?60*Mathf.Exp(-age*7):0;
        mood.fogFar=inSpace?0:52;mood.wet=inSpace?0:.9f;mood.shadow=inSpace?0:.52f;
        if(inSpace){
            bool told=ballot.alignment!=null,bad=ballot.alignment=="Saboteur";
            float glow=told?(calm?1:Ease(t,REVEAL,REVEAL+.95f)):0;
            var tint=told?bad?Bad:Good:Color.white;
            moon.root.localPosition=U(5.2f*Mathf.Max(0,aspect-1)/1.1f,1.7f,-26);
            moon.root.localScale=Vector3.one*8.6f*Mathf.Min(1,aspect/1.9f);
            moon.Update(calm?1:Ease(t,SPACE+.1f,REVEAL-.1f),glow,bad,t,calm);
            stars.localRotation=Quaternion.Euler(0,0,calm?0:t*.012f*Mathf.Rad2Deg);
            globe.localRotation=Quaternion.Euler(0,-(.4f+t*.02f)*Mathf.Rad2Deg,0);
            bubbleMat.color=Mix(TrainMood.Hex(0xa9dcff),tint,glow);
            mood.sky=Mix(TrainMood.Hex(0xa9c2ff),tint,glow*.35f);mood.fill=1.1f;mood.env=.12f;
            mood.cool=Mix(TrainMood.Hex(0x8fdfff),tint,glow);mood.coolPower=1.6f+glow*2.4f;
        }else{
            mood.sky=TrainMood.Hex(0xfff7ed);mood.fill=.95f;mood.env=1.5f;
            mood.cool=TrainMood.Hex(0x8fdfff);mood.coolPower=1.4f;
        }

        // ---- the travellers ----
        int chosenAt=line.IndexOf(chosen);
        pool.gameObject.SetActive(false);
        bubble.gameObject.SetActive(false);
        for(int i=0;i<n;i++){
            var actor=world.Actor(i,v.actors[i]);
            if(!alive[i]){actor.Visible=false;continue;}
            int k=line.IndexOf(i);
            float x=(k-middle)*.88f,curve=middle>0?Mathf.Pow((k-middle)/Mathf.Max(middle,3),2):0;
            var home=new Vector3(x,0,LINE+curve*.35f+(i==pickedSeat?.42f:v.trainBarred!=null&&i<v.trainBarred.Length&&v.trainBarred[i]?-.75f:0));
            float face=0,size=1,lean=0,lift=0;
            bool walking=false;
            var at=home;
            actor.Visible=!inSpace||i==chosen;
            if(i==chosen){
                float step=Ease(t,.5f,2.25f),hop=Mathf.Clamp01((t-2.35f)/.75f),flight=Mathf.Max(0,t-FIRE);
                var door=new Vector3(0,0,.35f);
                at=Vector3.Lerp(home,door,step);
                walking=!calm&&t>.5f&&step<.985f;
                face=walking?Mathf.Atan2(door.x-home.x,door.z-home.z):hop>0?0:Mathf.PI;
                if(hop>0){
                    float sink=.62f*Ease(hop,.55f,1);
                    var webMuzzle=new Vector3(muzzle.x,muzzle.y,-muzzle.z);var webAim=new Vector3(aim.x,aim.y,-aim.z);
                    at=Vector3.Lerp(at,webMuzzle+webAim*(.15f-sink),hop);
                    at.y+=Mathf.Sin(hop*Mathf.PI)*.75f;
                    lean=(90-angle)*hop;
                    size=Mathf.Lerp(1,.8f,hop);
                    if(flight>0){at+=webAim*Climb(flight);at.x+=flight*.4f;lean+=calm?0:flight*2.2f*Mathf.Rad2Deg;}
                }
                if(inSpace){
                    float drift=t-SPACE,slow=1-Mathf.Exp(-drift*1.5f);
                    at=new Vector3(Mathf.Lerp(.2f,-Mathf.Min(2.5f,aspect*1.05f),Ease(t,SPACE,REVEAL+.3f)),SKY+Mathf.Lerp(-2.6f,.05f,slow)+(calm?0:Mathf.Sin(t*.9f)*.12f),Mathf.Lerp(4.5f,0,slow)-drift*.05f);
                    size=1.25f;
                    lean=0;
                    bubble.gameObject.SetActive(true);
                    bubble.localPosition=new Vector3(at.x,at.y-SKY,-at.z);
                    bubble.localScale=Vector3.one*1.02f*(1+(calm?0:.02f*Mathf.Sin(t*3)));
                }
                float lit=1-Ease(t,2.1f,2.5f);
                if(lit>0&&!inSpace){pool.gameObject.SetActive(true);pool.localPosition=U(at.x,.05f,at.z);SetAlpha(poolMat,lit);}
                actor.shadow.gameObject.SetActive(hop<=0&&!inSpace);
                lift=exit!=null?Ease(t,3.2f,3.6f)*(1-Ease(t,FIRE-.1f,FIRE+.1f)):0;
            }else if(exit!=null){
                // Everyone else makes way, each half of the line to its own side, and turns to watch.
                int kk=k>chosenAt&&chosenAt>=0?k-1:k;
                int halfLine=Mathf.CeilToInt((line.Count-1)/2f);
                int side=kk<halfLine?-1:1,row=side<0?halfLine-1-kk:kk-halfLine;
                float step=Ease(t,.15f+(row%3)*.08f,1.5f);
                var spot=new Vector3(side*(1.62f+(row/2)*.88f+(row%2)*.42f),0,1.5f+(row%2)*.95f);
                face=Mathf.Lerp(0,Mathf.Atan2(-spot.x,-1.6f-spot.z),Ease(t,1,1.6f));
                walking=!calm&&step>.01f&&step<.98f;
                if(walking)face=Mathf.Atan2(spot.x-home.x,spot.z-home.z);
                at=Vector3.Lerp(home,spot,step);
                float jump=calm?0:Mathf.Clamp01((t-FIRE-(kk%4)*.03f)/.35f);
                at.y=Mathf.Sin(jump*Mathf.PI)*.2f;
                actor.shadow.gameObject.SetActive(true);
            }else{
                // Ease into place as the line changes; the picked traveller steps forward into a pool of light.
                at=snap?home:Vector3.Lerp(placed[i],home,1-Mathf.Exp(-7*f.dt));
                walking=!calm&&Vector3.Distance(placed[i],home)>.12f;
                if(i==pickedSeat){pool.gameObject.SetActive(true);pool.localPosition=U(at.x,.05f,at.z);SetAlpha(poolMat,.9f+.1f*Mathf.Sin(clock*5));}
                actor.shadow.gameObject.SetActive(true);
            }
            if(i<placed.Length)placed[i]=at;
            if(i<turn.Length){turn[i]=snap?face:Mathf.LerpAngle(turn[i]*Mathf.Rad2Deg,face*Mathf.Rad2Deg,1-Mathf.Exp(-9*f.dt))*Mathf.Deg2Rad;face=turn[i];}
            actor.Place(at.x,at.y,-at.z,face,size);
            actor.body.localPosition=Vector3.zero;
            actor.body.localRotation=Quaternion.Euler(-lean,0,0);
            if(i==chosen&&inSpace){
                // Tumbling about the middle, not the feet, with the face kept to the window. three.js YXZ, z mirrored.
                float spin=calm?0:(1-Mathf.Exp(-(t-SPACE)*1.6f))*2.2f;
                var q=Quaternion.Euler(0,-(calm?.35f:.35f*Mathf.Sin(t*.5f))*Mathf.Rad2Deg,0)*Quaternion.Euler(-(calm?.1f:.1f+.18f*Mathf.Sin(t*.8f))*Mathf.Rad2Deg,0,0)
                    *Quaternion.Euler(0,0,(calm?-.25f:-2.2f+spin+Mathf.Sin(t*.6f)*.3f)*Mathf.Rad2Deg);
                actor.body.localRotation=q;actor.body.localPosition=q*new Vector3(0,-.7f,0);
            }
            actor.Pose(lift>.5f?TrainActor.Cheer:walking?TrainActor.Walk:TrainActor.Idle,f.dt,calm,i*.27f);
            if(i==chosen&&t>FIRE-.15f&&!calm){
                // Flailing arms from the bang onwards, still sobbing under the moon.
                float flail=Ease(t,FIRE-.15f,FIRE+.1f);
                var l=actor.rig.Joint("Arm_L");var r=actor.rig.Joint("Arm_R");
                Twist(l,Quaternion.Euler(0,0,-70*flail+25*Mathf.Sin(t*17)));
                Twist(r,Quaternion.Euler(0,0,70*flail+25*Mathf.Sin(t*19)));
                Wail(actor.rig,actor.id,flail*Mathf.Lerp(1,.72f,Ease(t,REVEAL,REVEAL+2)),t);
            }
        }
    }
    static void Blend(Material m,bool add){m.SetFloat("_Web",1);m.SetFloat("_Add",add?1:0);m.SetFloat("_Src",add?1:5);m.SetFloat("_Dst",add?1:10);}
    // Colours blend in linear light, as three.js does it.
    static Color Mix(Color a,Color b,float u)=>Color.Lerp(a.linear,b.linear,u).gamma;
    static void SetAlpha(Material m,float a){var c=m.color;c.a=a;m.color=c;}
}

public sealed partial class PartyTable {
    partial void RegisterTrainBallot(TrainWorld world){world.Register(TrainScenes.Ballot,new TrainBallotScene());}
}
#endif
