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
    Transform room,outside,space,gun,barrel,moon,halo,flash,bubble,pool;
    Material moonlightMat,spillMat,haloMat,moonMat,moonGlow,flashMat,poolMat,bubbleMat;
    readonly List<(TrainSet.Part part,float side)> leaves=new();
    readonly List<(Material m,float tile,float speed)> layers=new();
    readonly List<Transform> flakes=new();
    readonly List<Material> owned=new();
    Shader metal;
    readonly float[] turn=new float[16];
    readonly Vector3[] placed=new Vector3[16];
    bool seen;
    int lastSeat=-2;
    static float Ease(float t,float a,float b)=>Mathf.SmoothStep(0,1,Mathf.Clamp01((t-a)/(b-a)));
    static float Climb(float s)=>s>0?4.4f*(1-Mathf.Exp(-s*2.3f)):0;
    static float Noise(int i,float n){float v=Mathf.Sin((i+1)*n)*43758.5453f;return v-Mathf.Floor(v);}
    static Vector3 U(float x,float y,float z)=>new Vector3(x,y,-z);

    Material Metal(Color c,float polish){
        var m=new Material(metal){color=c};
        m.SetFloat("_Polish",polish);
        owned.Add(m);
        return m;
    }
    Transform Prim(PrimitiveType type,Transform parent,Material m,Vector3 at,Vector3 size,Quaternion? turn=null){
        var o=GameObject.CreatePrimitive(type);
        Object.Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);
        o.transform.localPosition=at;o.transform.localScale=size;
        if(turn.HasValue)o.transform.localRotation=turn.Value;
        var r=o.GetComponent<Renderer>();
        r.sharedMaterial=m;r.shadowCastingMode=UnityEngine.Rendering.ShadowCastingMode.Off;
        return o.transform;
    }
    Transform Group(string name,Transform parent){var t=new GameObject(name).transform;t.SetParent(parent,false);return t;}
    Transform Sheet(Transform parent,Material m,float w,float h,Vector3 at,bool flat=false){
        var q=world.Quad(parent,m);
        q.localScale=new Vector3(w,h,1);q.localPosition=at;
        if(flat)q.localRotation=Quaternion.Euler(90,0,0);
        return q;
    }
    void Build(){
        metal=Resources.Load<Shader>("StageMetal");
        room=Group("Carriage end",world.root);
        var set=world.Room("exit","ballot exit");
        set.root.SetParent(room,false);
        foreach(var p in set.parts.Values)leaves.Add((p,p.name=="Left"?-1:1));
        outside=Group("Mountain pass",room);
        var dark=world.Soft(new Color(.086f,.047f,.071f,1),false);
        owned.Add(dark);
        Sheet(room,dark,40,6,U(0,6.3f,.02f));
        foreach(int side in new[]{-1,1})Sheet(room,dark,14,14,U(side*(8.2f+6.9f),4,.03f));
        moonlightMat=world.Soft(new Color(.561f,.706f,1,0),true);
        Sheet(room,moonlightMat,3.1f,4.6f,U(.25f,.03f,.9f),true);
        spillMat=world.Soft(new Color(1,.718f,.396f,0),true);
        Sheet(outside,spillMat,6.5f,9,U(0,-1.12f,-4.2f),true);
        var lampMat=Metal(new Color(1,.765f,.416f),.9f);
        Prim(PrimitiveType.Sphere,room,lampMat,U(0,2.96f,.27f),new Vector3(.26f,.26f,.156f));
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
        for(int i=0;i<110;i++)flakes.Add(world.Quad(room,flakeMat,"Snow"));
        // The brass cannon outside the door: carriage, wheels and a banded iron barrel.
        var brass=Metal(new Color(.886f,.651f,.29f),.87f);
        var iron=Metal(new Color(.184f,.29f,.369f),.5f);
        var wood=Metal(new Color(.478f,.278f,.149f),.15f);
        var red=Metal(new Color(.612f,.141f,.212f),.3f);
        var bore=Metal(new Color(.043f,.039f,.063f),0);
        gun=Group("Cannon",outside);gun.localPosition=U(0,0,-1.85f);
        Prim(PrimitiveType.Cube,gun,wood,U(0,-.1f,.05f),new Vector3(4.4f,.16f,3.1f));
        Prim(PrimitiveType.Cube,gun,brass,U(0,-.03f,1.6f),new Vector3(4.5f,.1f,.1f));
        foreach(float x in new[]{-2.05f,2.05f}){
            foreach(float z in new[]{-1.3f,0,1.3f})Prim(PrimitiveType.Cylinder,gun,brass,U(x,.35f,z),new Vector3(.07f,.4f,.07f));
            Prim(PrimitiveType.Cube,gun,brass,U(x,.75f,0),new Vector3(.06f,.06f,2.7f));
        }
        foreach(float x in new[]{-.6f,.6f})Prim(PrimitiveType.Cube,gun,wood,U(x,.39f,0),new Vector3(.12f,.78f,1.47f));
        foreach(float x in new[]{-.86f,.86f}){
            var wheel=Group("Wheel",gun);wheel.localPosition=U(x,.47f,.08f);
            Prim(PrimitiveType.Cylinder,wheel,brass,Vector3.zero,new Vector3(.9f,.03f,.9f),Quaternion.Euler(0,0,90));
            Prim(PrimitiveType.Cylinder,wheel,red,Vector3.zero,new Vector3(.75f,.035f,.75f),Quaternion.Euler(0,0,90));
            Prim(PrimitiveType.Cylinder,wheel,brass,Vector3.zero,new Vector3(.24f,.11f,.24f),Quaternion.Euler(0,0,90));
        }
        barrel=Group("Barrel",gun);barrel.localPosition=U(0,.66f,0);
        Prim(PrimitiveType.Cylinder,barrel,iron,new Vector3(0,.2f,0),new Vector3(.98f,.82f,.98f));
        Prim(PrimitiveType.Sphere,barrel,iron,new Vector3(0,-.55f,0),new Vector3(1.05f,.6f,1.05f));
        Prim(PrimitiveType.Cylinder,barrel,brass,new Vector3(0,1.13f,0),new Vector3(1.22f,.1f,1.22f));
        Prim(PrimitiveType.Cylinder,barrel,bore,new Vector3(0,1.19f,0),new Vector3(.82f,.02f,.82f));
        foreach(var (r,y) in new[]{(.545f,-.12f),(.535f,.2f),(.485f,.62f)})
            Prim(PrimitiveType.Cylinder,barrel,brass,new Vector3(0,y,0),new Vector3(r*2+.09f,.045f,r*2+.09f));
        Prim(PrimitiveType.Sphere,barrel,brass,new Vector3(0,-.7f,0),Vector3.one*.26f);
        Prim(PrimitiveType.Cylinder,barrel,brass,Vector3.zero,new Vector3(.2f,.66f,.2f),Quaternion.Euler(0,0,90));
        flashMat=world.Soft(new Color(1,.85f,.6f,0),true);
        flash=Sheet(room,flashMat,6,6,U(0,2.2f,-1.2f));
        poolMat=world.Soft(new Color(1,.831f,.541f,0),true);
        pool=Sheet(room,poolMat,1.7f,1.7f,Vector3.zero,true);
        // Space, high above the train: stars, nebulae, the earth's rim and the truth moon.
        space=Group("Space",world.root);space.localPosition=new Vector3(0,SKY,0);
        var starMat=world.Soft(new Color(.85f,.9f,1,1),true);
        for(int i=0;i<320;i++){
            var d=new Vector3(Noise(i,12.98f)-.5f,Noise(i,78.23f)-.5f,-.08f-Noise(i,39.42f)*.5f).normalized*52;
            var s=world.Quad(space,starMat,"Star");
            s.localPosition=U(d.x,d.y,d.z);s.localScale=Vector3.one*(.18f+.5f*Noise(i,91.3f));
        }
        foreach(var (c,a,w,h,x,y,z,turn) in new[]{(new Color(.231f,.165f,.561f),.75f,70f,26f,-12f,8f,-45f,.4f),(new Color(.11f,.373f,.541f),.6f,60f,18f,16f,-2f,-46f,.5f),(new Color(.541f,.184f,.486f),.4f,36f,12f,4f,6f,-44f,.35f)}){
            var m=world.Soft(new Color(c.r,c.g,c.b,a),true);
            var q=Sheet(space,m,w,h,U(x,y,z));q.localRotation=Quaternion.Euler(0,0,-turn*Mathf.Rad2Deg);
        }
        var earth=Metal(new Color(.17f,.36f,.62f),.2f);
        Prim(PrimitiveType.Sphere,space,earth,U(-9,-33.2f,-28),Vector3.one*48);
        moon=Group("Truth moon",space);
        moonMat=Metal(Grey,.05f);
        Prim(PrimitiveType.Sphere,moon,moonMat,Vector3.zero,Vector3.one*2);
        moonGlow=world.Soft(new Color(Grey.r,Grey.g,Grey.b,.3f),true);
        halo=Sheet(moon,moonGlow,7.4f,7.4f,new Vector3(0,0,.3f));
        bubbleMat=world.Soft(new Color(.8f,.9f,1,.18f),true);
        bubble=Sheet(space,bubbleMat,2.6f,2.6f,Vector3.zero);
    }
    public override void Enter(TrainFrame f){
        if(room==null)Build();
        room.gameObject.SetActive(true);space.gameObject.SetActive(false);
        seen=false;lastSeat=-2;
    }
    public override void Exit(){
        if(room==null)return;
        room.gameObject.SetActive(false);space.gameObject.SetActive(false);
    }
    public override void Frame(TrainFrame f){
        var v=f.view;
        int n=v.actors?.Length??0;
        bool calm=f.calm;
        var ballot=v.activity as TrainBallot;
        var exit=ballot?.departure;
        int chosen=exit?.seat??-1;
        if(chosen!=lastSeat){lastSeat=chosen;seen=false;}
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
        int pickedSeat=(v.activity as TrainVote)?.selected??-1;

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
        SetAlpha(flashMat,white);
        world.camera.backgroundColor=inSpace?new Color(.027f,.024f,.086f):t>FIRE-.25f&&exit!=null?new Color(.082f,.086f,.235f):new Color(.078f,.047f,.086f);

        // ---- camera: the line, then the door, then up and out after them ----
        float half=Mathf.Max(1.3f,(line.Count*.455f+.42f)/aspect),back=half/(f.landscapeTable?.267f:.364f);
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
        world.Look(seat,goal,30);

        // ---- the moon ----
        if(inSpace){
            moon.localPosition=U(5.2f*Mathf.Max(0,aspect-1)/1.1f,1.7f,-26);
            moon.localScale=Vector3.one*8.6f*Mathf.Min(1,aspect/2.2f)*.5f;
            bool told=ballot.alignment!=null;
            bool bad=ballot.alignment=="Saboteur";
            float shade=calm?1:Ease(t,SPACE+.1f,REVEAL-.1f);
            float glow=told?(calm?1:Ease(t,REVEAL,REVEAL+.95f)):0;
            var tint=Color.Lerp(Color.Lerp(Grey,new Color(.2f,.22f,.3f),shade*(1-glow)),bad?Bad:Good,glow);
            moonMat.color=tint;
            var g=glow>0?(bad?Bad:Good):Grey;
            moonGlow.color=new Color(g.r,g.g,g.b,(.3f*(1-shade)+.12f*shade)*(1-glow)+.95f*glow*(calm?1:.85f+.15f*Mathf.Sin(t*3)));
            halo.localRotation=world.camera.transform.localRotation*Quaternion.Inverse(space.localRotation);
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
            var home=new Vector3(x,0,LINE+curve*.35f+(i==pickedSeat?.42f:0));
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
                    lean=calm?-14:(-126+(1-Mathf.Exp(-(t-SPACE)*1.6f))*126+Mathf.Sin(t*.6f)*17);
                    bubble.gameObject.SetActive(true);
                    bubble.localPosition=new Vector3(at.x,at.y-SKY+.7f,-at.z);
                    bubble.localRotation=world.camera.transform.localRotation;
                    bubble.localScale=Vector3.one*2.6f*(1+(calm?0:.02f*Mathf.Sin(t*3)));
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
            if(lean!=0)actor.body.localRotation=Quaternion.Euler(lean,0,0);
            else actor.body.localRotation=Quaternion.identity;
            actor.Pose(lift>.5f?TrainActor.Cheer:walking?TrainActor.Walk:TrainActor.Idle,f.dt,calm,i*.27f);
            if(i==chosen&&t>FIRE-.15f&&!calm){
                // Flailing arms from the bang onwards, still sobbing under the moon.
                float flail=Ease(t,FIRE-.15f,FIRE+.1f);
                var l=actor.rig.Joint("Arm_L");var r=actor.rig.Joint("Arm_R");
                if(l)l.localRotation*=Quaternion.Euler(0,0,-70*flail+25*Mathf.Sin(t*17));
                if(r)r.localRotation*=Quaternion.Euler(0,0,70*flail+25*Mathf.Sin(t*19));
            }
        }
    }
    static void SetAlpha(Material m,float a){var c=m.color;c.a=a;m.color=c;}
}

public sealed partial class PartyTable {
    partial void RegisterTrainBallot(TrainWorld world){world.Register(TrainScenes.Ballot,new TrainBallotScene());}
}
#endif
