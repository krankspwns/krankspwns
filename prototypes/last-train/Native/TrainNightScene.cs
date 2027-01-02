#if UNITY_5_3_OR_NEWER
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Text;
using UnityEngine;
using UnityEngine.Rendering;

// The sleeper car at night, after public/last-train-carriage.js, last-train-hall.js and last-train-cabin.js.
// Seven corridor bays are laid around the patrol's door exactly where TrainBay and TrainWalk put them, so
// the walk, its clearance tests and the camera agree with the rules. Bays meet at a mitre on the bends,
// as in the web version. Outside the corridor the traveller waits in a cabin; a visit shows the host.
// The corridor is written in the stage's own Unity frame (TrainBay: along +x, depth -z). The cabin and
// its camera are written in the web version's numbers with z mirrored.
sealed class TrainNightScene : TrainScene {
    const float BAY=4.4f,WIDE=3.8f,K=1.45f/.98f,DEPTH=3.4f,FOG_NEAR=4.5f,FOG_FAR=15;
    static readonly Color Night=new Color(.047f,.063f,.118f),FogTint=new Color(.14f,.17f,.3f);
    readonly Func<float> look;
    TrainMood mood=TrainMood.Night(true,Vector3.zero);
    public override TrainMood Mood=>mood;
    void Light(bool inside,Vector3 web){
        mood=TrainMood.Night(inside,web);
        mood.wet=0; // the web's sleeper car has no mirror on its floor
        mood.fog=TrainMood.Hex(0x0c101e);mood.fogNear=inside?60:FOG_NEAR;mood.fogFar=inside?90:FOG_FAR;
    }
    public TrainNightScene(Func<float> look){this.look=look;}

    sealed class Bay {
        public Transform root;
        public TrainSet hall,inner;
        public readonly List<(MeshFilter filter,Mesh original,bool inner,int piece,int sub)> shell=new();
        public Material sign,blade;
        public string shape="";
        public string plate;
        public float fog=-1;
    }
    sealed class Figure { public Transform root,body,band; public Transform[] limbs; public bool used; }
    sealed class Walker { public float p,yaw; public bool turned,kept; public string ally; public Figure look; }

    Transform top,hall,cabin;
    readonly Bay[] bays=new Bay[7];
    readonly TrainBay[] frames=new TrainBay[7];
    readonly List<Figure> figures=new();
    readonly List<Walker> walkers=new();
    readonly List<(Material m,float rate)> scenery=new();
    readonly List<Transform> halos=new();
    readonly List<TrainActor> shown=new(),before=new();
    Material bandMaterial;
    int size=-1,door=-1,direction,lastBay;
    float crossed,fromLook,lastLook,arm=1.6f,clock;

    Material inkMetal;
    static Transform Prim(PrimitiveType type,Transform parent,Material m,Vector3 at,Vector3 size){
        var o=GameObject.CreatePrimitive(type);
        UnityEngine.Object.Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);
        o.transform.localPosition=at;
        o.transform.localScale=size;
        var r=o.GetComponent<Renderer>();
        r.sharedMaterial=m;
        r.shadowCastingMode=ShadowCastingMode.Off;
        r.receiveShadows=false;
        return o.transform;
    }
    static Transform Group(string name,Transform parent){
        var t=new GameObject(name).transform;
        t.SetParent(parent,false);
        return t;
    }

    void Build(){
        top=Group("Night carriage",world.root);
        hall=Group("Sleeper corridor",top);
        cabin=Group("Sleeper cabin",top);
        inkMetal=world.Solid(new Color(.024f,.027f,.075f),0,.9f);
        var brass=world.Solid(new Color(.827f,.604f,.286f),.75f,.3f);
        bandMaterial=world.Soft(new Color(1,.176f,.204f,.95f),true);
        for(int i=0;i<bays.Length;i++){
            var b=bays[i]=new Bay{root=Group("Bay "+(i-3),hall)};
            b.hall=world.Room("hall","night hall "+i);
            b.hall.root.SetParent(b.root,false);
            // The lounge-side wall, turned to face the doors across the aisle.
            b.inner=world.Room("inner","night inner "+i);
            b.inner.root.SetParent(b.root,false);
            b.inner.root.localPosition=new Vector3(0,0,-WIDE);
            b.inner.root.localRotation=Quaternion.Euler(0,180,0);
            Collect(b,b.hall,false);
            Collect(b,b.inner,true);
            b.hall.parts.TryGetValue("Door",out var leaf);
            leaf?.Set(0);
            foreach(var set in new[]{b.hall,b.inner}){set.Wet(.85f);foreach(var m in set.materials)m.SetFloat("_Fogged",1);}
            // The seat number on the door, and lit on a brass blade over the aisle.
            b.sign=world.Soft(Color.white,false,Plate(i+1,null,false));
            b.blade=world.Soft(Color.white,false,Plate(i+1,null,false));
            if(leaf!=null){
                var plaque=world.Quad(leaf.o,b.sign,"Door plaque");
                plaque.localPosition=new Vector3(0,1.77f,-.08f);
                plaque.localScale=new Vector3(1.42f,.6f,1);
            }
            Prim(PrimitiveType.Cube,b.root,brass,new Vector3(1.2f,2.62f,-.3f),new Vector3(.03f,.03f,.6f));
            Prim(PrimitiveType.Cube,b.root,brass,new Vector3(1.2f,2.36f,-.36f),new Vector3(.035f,.42f,.42f));
            foreach(int side in new[]{-1,1}){
                var face=world.Quad(b.root,b.blade,"Door number");
                face.localPosition=new Vector3(1.2f+side*.02f,2.36f,-.36f);
                face.localRotation=Quaternion.Euler(0,-side*90,0);
                face.localScale=new Vector3(.37f,.37f,1);
            }
        }
        // The cabin: authored for a .98 traveller, scaled by K and set back by DEPTH as on the web.
        var room=Group("Cabin room",cabin);
        room.localPosition=new Vector3(0,0,-DEPTH);
        room.localScale=Vector3.one*K;
        var cabinSet=world.Room("cabin","night cabin");
        cabinSet.root.SetParent(room,false);
        foreach(var part in cabinSet.parts.Values)part.Set(0);
        cabinSet.Wet(.85f,0);
        // Passing countryside behind the window, far layers first.
        Layer(room,"cabin-sky",30,90,42,6,0,0);
        Layer(room,"cabin-far",24,74,14,.4f,.25f,1);
        Layer(room,"cabin-wood",17,54,11,-.6f,.8f,2);
        Layer(room,"cabin-trees",10,34,8,-.9f,2.2f,3);
        Layer(room,"cabin-near",5.4f,22,5.6f,-1.25f,5.5f,4);
        foreach(var (x,y,z,s,o) in new[]{(-2.75f,1.97f,-1.3f,1.1f,.34f),(2.75f,1.97f,-1.45f,1.1f,.34f),(.86f,1.97f,2.15f,1.1f,.34f),
            (-.86f,1.97f,2.15f,1.1f,.34f),(-2.28f,1.18f,-1.9f,1.5f,.36f),(0f,3f,0f,1.6f,.28f)}){
            var q=world.Quad(room,world.Soft(new Color(1,.706f,.369f,o),true),"Lamp glow");
            q.localPosition=new Vector3(x,y,-z);
            q.localScale=new Vector3(s,s,1);
            halos.Add(q);
        }
        // Corridor light under the door.
        var gap=world.Quad(room,world.Soft(new Color(1,.745f,.416f,.75f),true),"Door gap");
        gap.localPosition=new Vector3(0,.03f,-2.1f);
        gap.localRotation=Quaternion.Euler(90,0,0);
        gap.localScale=new Vector3(1.1f,.34f,1);
    }
    void Layer(Transform parent,string picture,float z,float w,float h,float y,float speed,int order){
        var map=TrainSet.Picture(picture);
        map.wrapMode=TextureWrapMode.Repeat;
        // Match the dark blue silhouettes of the web cabin. These five
        // unlit layers bypass the traveller lights. Keep snow subdued at night.
        var moonlight=order==0?new Color(.42f,.35f,.42f):
            order==1?new Color(.27f,.27f,.36f):
            order==2?new Color(.18f,.22f,.34f):new Color(.11f,.16f,.27f);
        var m=world.Soft(moonlight,false,map);
        float repeat=Mathf.Max(1,w/(h*(map.width/(float)Mathf.Max(1,map.height))));
        m.mainTextureScale=new Vector2(repeat,1);
        m.renderQueue=2980+order;
        var q=world.Quad(parent,m,picture);
        q.localScale=new Vector3(w,h,1);
        q.localPosition=new Vector3(0,y,z);
        if(speed>0)scenery.Add((m,speed/w*repeat));
    }
    void Collect(Bay b,TrainSet set,bool inner){
        for(int i=0;i<set.root.childCount;i++){
            var node=set.root.GetChild(i);
            if(node.name.StartsWith("part ",StringComparison.Ordinal))continue;
            for(int j=0;j<node.childCount;j++){
                var filter=node.GetChild(j).GetComponent<MeshFilter>();
                if(filter)b.shell.Add((filter,filter.sharedMesh,inner,i,j));
            }
        }
    }
    Figure FreeFigure(){
        foreach(var f in figures)if(!f.used)return f;
        if(figures.Count>=12)return null;
        // Strangers are identical dark shapes. They never carry an identity.
        var g=new Figure{root=Group("Figure",hall),limbs=new Transform[6]};
        g.body=Group("Body",g.root);
        var spec=new[]{(0f,1.04f,.51f,.49f),(0f,.54f,.34f,.36f),(-.16f,.21f,.135f,.24f),(.16f,.21f,.135f,.24f),(-.34f,.56f,.117f,.25f),(.34f,.56f,.117f,.25f)};
        for(int k=0;k<spec.Length;k++){
            var (x,y,r,h)=spec[k];
            g.limbs[k]=Prim(PrimitiveType.Sphere,g.body,inkMetal,new Vector3(x,y,0),new Vector3(r*2,h*2,r*2));
        }
        g.band=world.Quad(g.root,bandMaterial,"Ally glow");
        g.band.localPosition=new Vector3(0,.035f,0);
        g.band.localRotation=Quaternion.Euler(90,0,0);
        g.band.localScale=new Vector3(2.2f,1.2f,1);
        g.root.gameObject.SetActive(false);
        figures.Add(g);
        return g;
    }
    void ClearWalkers(){
        foreach(var w in walkers){w.look.used=false;w.look.root.gameObject.SetActive(false);}
        walkers.Clear();
    }

    public override void Enter(TrainFrame f){
        if(top==null)Build();
        top.gameObject.SetActive(true);
        world.camera.backgroundColor=Night;
        world.camera.nearClipPlane=.05f;
        door=size=-1;lastBay=0;arm=1.6f;
        lastLook=look?.Invoke()??0;
        ClearWalkers();
        shown.Clear();
    }
    public override void Exit(){
        if(top==null)return;
        ClearWalkers();
        top.gameObject.SetActive(false);
        world.camera.nearClipPlane=.1f;
        world.camera.farClipPlane=120;
        shown.Clear();
    }
    TrainActor Traveller(TrainFrame f,int seat){
        var ids=f.view.actors;
        if(ids==null||seat<0||seat>=ids.Length||string.IsNullOrEmpty(ids[seat]))return null;
        var a=world.Actor(seat,ids[seat]);
        a.Visible=true;
        if(!shown.Contains(a))shown.Add(a);
        return a;
    }
    public override void Frame(TrainFrame f){
        float dt=Mathf.Clamp(f.dt,0,.1f);
        if(!f.calm)clock+=dt;
        before.Clear();before.AddRange(shown);shown.Clear();
        var p=f.view.activity as TrainPatrol;
        if(p==null){door=size=-1;lastBay=0;}
        bool corridor=p!=null&&!p.inside&&p.size>0&&f.walk!=null;
        if(hall.gameObject.activeSelf!=corridor)hall.gameObject.SetActive(corridor);
        if(cabin.gameObject.activeSelf==corridor)cabin.gameObject.SetActive(!corridor);
        if(corridor)Corridor(f,p,dt);
        else{ClearWalkers();Cabin(f,p,dt);}
        lastLook=look?.Invoke()??0;
        foreach(var a in before)if(a.root&&!shown.Contains(a))a.Visible=false;
    }
    void Aim(Vector3 eye,Quaternion turn,float fov){
        var at=eye+turn*Vector3.forward;
        world.Look(new Vector3(eye.x,eye.y,-eye.z),new Vector3(at.x,at.y,-at.z),fov);
    }

    // ---- the cabin: your own while you wait, or the one you visit ----
    void Cabin(TrainFrame f,TrainPatrol p,float dt){
        bool visit=p!=null&&p.inside;
        world.camera.farClipPlane=120;
        var me=Traveller(f,0);
        if(me!=null){
            bool behind=!visit&&f.landscapeTable;
            var own=behind?f.cabin:null;
            me.Place(visit?-.93f:behind?.148f:0,.02f,behind?-3.844f:-2.1f,visit?.82f:behind?Mathf.PI:0);
            me.shadow.gameObject.SetActive(!f.landscapeTable);
            if(own!=null)me.Place((float)own.x*K,.02f,-((float)own.z*K+DEPTH),(float)own.face);
            me.Visible=own==null||own.dist>.5;
            me.Pose(own!=null&&own.pace>.2?TrainActor.Walk:TrainActor.Idle,dt,f.calm);
        }
        if(visit&&!p.empty&&(p.door>0||f.view.platformOrder!=null)){
            int who=f.view.platformOrder!=null?System.Array.IndexOf(f.view.platformOrder,p.door+1):p.door;
            var host=who>0?Traveller(f,who):null;
            if(host!=null){host.Place(.93f,0,-2f,-.62f);host.shadow.gameObject.SetActive(!f.landscapeTable);host.Pose(TrainActor.Idle,dt,f.calm,.4f);}
        }
        float sway=f.calm?0:Mathf.Sin(clock*.3f)*.06f,bob=f.calm?0:Mathf.Sin(clock*7.1f)*.003f;
        // Over your shoulder, as the web version stands when you wake in your own cabin.
        if(f.landscapeTable&&!visit&&f.cabin!=null){
            var c=f.cabin;
            world.Look(new Vector3((float)c.eye.x*K,(float)c.eye.y*K+bob,(float)c.eye.z*K+DEPTH),new Vector3((float)c.aim.x*K,(float)c.aim.y*K+bob,(float)c.aim.z*K+DEPTH),58);
        }else if(f.landscapeTable&&!visit)world.Look(new Vector3(.533f+sway*.3f,2.277f+bob,6.507f),new Vector3(.533f,2.028f+bob,5.539f),58);
        else world.Look(new Vector3(sway,2.02f+bob,6.58f),new Vector3(sway*.3f,1.14f,1.65f),f.landscapeTable?48:34);
        Light(true,visit?new Vector3(0,.02f,2.1f):f.cabin!=null&&f.landscapeTable?new Vector3((float)f.cabin.x*K,.02f,(float)f.cabin.z*K+DEPTH):new Vector3(.148f,.02f,3.844f));
        if(!f.calm)foreach(var (m,rate) in scenery){
            var o=m.mainTextureOffset;
            m.mainTextureOffset=new Vector2(Mathf.Repeat(o.x+rate*dt,1),o.y);
        }
        var face=world.camera.transform.rotation;
        foreach(var q in halos)q.rotation=face;
    }

    // ---- the corridor ----
    void Corridor(TrainFrame f,TrainPatrol p,float dt){
        var walk=f.walk;
        float turn=look?.Invoke()??0;
        if(p.size!=size||p.door!=door){
            int travel=door>=0&&p.size==size?TrainBay.Travel(door,p.door,size):0;
            // A walk that already carried you across needs no glide; a step from the buttons does.
            direction=travel!=0&&lastBay==travel?0:travel;
            if(travel!=0)foreach(var w in walkers)w.p-=travel;
            else ClearWalkers();
            size=p.size;door=p.door;
            for(int i=0;i<frames.Length;i++)frames[i]=new TrainBay(size,door,i-3);
            fromLook=lastLook+(float)frames[3-direction].yaw*Mathf.Rad2Deg;
            crossed=Time.unscaledTime;
            for(int i=0;i<bays.Length;i++)Lay(bays[i],frames[i]);
        }
        for(int i=0;i<bays.Length;i++){
            int seat=((door+i-3)%size+size)%size;
            bool closed=!Open(p,seat);
            string who=Named(seat+1)??"",key=seat+"/"+closed+"/"+who;
            if(bays[i].plate!=key||!((RenderTexture)bays[i].sign.mainTexture).IsCreated()||!((RenderTexture)bays[i].blade.mainTexture).IsCreated()){
                bays[i].plate=key;
                bays[i].sign.mainTexture=Plate(seat+1,who,closed);
                bays[i].blade.mainTexture=Plate(seat+1,null,closed);
            }
        }
        world.camera.farClipPlane=30;
        float u=f.calm||direction==0||p.hidden?1:Mathf.SmoothStep(0,1,(Time.unscaledTime-crossed)/.2f);
        int bay=Mathf.Clamp(walk.Bay,-3,3);
        float bayYaw=(float)frames[3+bay].yaw*Mathf.Rad2Deg;
        var pos=walk.Position;
        var past=frames[3-direction].Point(0,.87);
        var origin=Vector3.Lerp(new Vector3((float)past.x,0,(float)past.z),new Vector3((float)pos.x,0,(float)pos.z),u);
        var me=Traveller(f,0);
        Vector3 eye;
        float yaw;
        if(p.hidden){
            // Tucked into the alcove across the aisle, facing the doors.
            var f0=frames[3];
            double l=(f0.left+BAY/2)/WIDE,r=(BAY/2-f0.right)/WIDE;
            var nook=f0.Point(WIDE*(l-r)/2-1.28*(BAY-WIDE*(l+r))/BAY,WIDE+.32);
            float front=(float)f0.yaw*Mathf.Rad2Deg;
            var spot=new Vector3((float)nook.x,0,(float)nook.z);
            if(me!=null){
                me.Place(spot.x,.02f,spot.z,-(front+180)*Mathf.Deg2Rad,.71f);
                me.Visible=true;
                me.Pose(TrainActor.Idle,dt,f.calm);
            }
            // The lens stays out in the aisle, as on the web, so the alcove never covers it.
            // It turns to look at you, and dragging still looks around.
            yaw=turn+(turn<0?-59:59)+bayYaw;
            var heading=Quaternion.Euler(0,yaw,0);
            var body=f0.Point(WIDE*(l-r)/2-1.28*(BAY-WIDE*(l+r))/BAY,3.3);
            var aisle=new Vector3((float)body.x,0,(float)body.z);
            var shoulder=aisle+heading*Vector3.right*.34f;
            if(!walk.Open(shoulder.x,shoulder.z))shoulder=aisle;
            arm=(float)walk.Clearance(shoulder.x,shoulder.z,yaw*Mathf.Deg2Rad);
            eye=shoulder+Vector3.up*(1.5f+arm*.16f)-heading*Vector3.forward*arm;
        }else{
            yaw=Mathf.LerpAngle(fromLook,turn,u)+bayYaw;
            var heading=Quaternion.Euler(0,yaw,0);
            var shoulder=origin+heading*Vector3.right*.34f;
            if(!walk.Open(shoulder.x,shoulder.z))shoulder=origin;
            float room=(float)walk.Clearance(shoulder.x,shoulder.z,yaw*Mathf.Deg2Rad);
            arm=f.calm?room:Mathf.Min(room,Mathf.Lerp(arm,room,1-Mathf.Exp(-4*dt)));
            eye=shoulder+Vector3.up*(1.5f+arm*.16f)-heading*Vector3.forward*arm;
            if(me!=null){
                float face=u<1?-direction*90:(float)walk.angle+bayYaw;
                me.Place(origin.x,.02f,origin.z,-face*Mathf.Deg2Rad);
                me.Visible=arm>.75f;
                me.shadow.gameObject.SetActive(!f.landscapeTable);
                me.Pose(u<1||walk.pace>.2?TrainActor.Walk:TrainActor.Idle,dt,f.calm);
            }
        }
        if(!f.calm)eye.y+=Mathf.Sin(clock*7.1f)*.004f;
        Aim(eye,Quaternion.Euler(11,yaw,0),f.landscapeTable?58:46);
        Light(false,new Vector3(origin.x,.02f,-origin.z));
        // The rooms fade into the dark by themselves. The lit door numbers take one tint per bay.
        for(int i=0;i<bays.Length;i++){
            var c=frames[i].Point(0,WIDE/2);
            float d=Vector2.Distance(new Vector2((float)c.x,(float)c.z),new Vector2(eye.x,eye.z));
            float fog=Mathf.Round(Mathf.Clamp01((d-FOG_NEAR)/(FOG_FAR-FOG_NEAR))*50)/50;
            var b=bays[i];
            if(Mathf.Approximately(fog,b.fog))continue;
            b.fog=fog;
            var tint=Color.Lerp(Color.white,FogTint,fog);
            b.sign.color=b.blade.color=tint;
        }
        Crowd(f,p,dt,eye);
        lastBay=walk.Bay;
    }
    static bool Open(TrainPatrol p,int seat){
        if(p.bays!=null)foreach(var b in p.bays)if(b.seat==seat)return b.open;
        return true;
    }
    void Lay(Bay b,TrainBay f){
        b.root.localPosition=new Vector3((float)f.x,0,(float)f.z);
        b.root.localRotation=Quaternion.Euler(0,(float)f.yaw*Mathf.Rad2Deg,0);
        float l=(float)((f.left+BAY/2)/WIDE),r=(float)((BAY/2-f.right)/WIDE);
        string key=l.ToString("0.000",System.Globalization.CultureInfo.InvariantCulture)+"/"+r.ToString("0.000",System.Globalization.CultureInfo.InvariantCulture);
        if(key==b.shape)return;
        b.shape=key;
        bool straight=l<1e-4f&&r<1e-4f;
        foreach(var (filter,original,inner,piece,sub) in b.shell)
            filter.sharedMesh=straight?original:Bent(inner?"inner":"hall",piece,sub,l,r,key)??original;
        b.fog=-1;
    }

    // The server only shares which door a walker is at, so glide them between doors. A shadow is
    // matched to the nearest one already in view and never carries an identity.
    void Crowd(TrainFrame f,TrainPatrol p,float dt,Vector3 eye){
        foreach(var w in walkers)w.kept=false;
        if(p.figures!=null)foreach(var o in p.figures){
            float target=o.offset;
            Walker best=null;
            foreach(var w in walkers)
                if(!w.kept&&w.ally==o.ally&&Mathf.Abs(w.p-target)<1.7f&&(best==null||Mathf.Abs(w.p-target)<Mathf.Abs(best.p-target)))best=w;
            if(best==null){
                var look=FreeFigure();
                if(look==null)continue;
                look.used=true;
                best=new Walker{p=f.calm?target:target-o.dir*.4f,ally=o.ally,look=look};
                walkers.Add(best);
            }
            best.kept=true;
            float gap=target-best.p;
            bool stride=!f.calm&&Mathf.Abs(gap)>.03f;
            if(f.calm)best.p=target;
            else best.p+=Mathf.Sign(gap)*Mathf.Min(Mathf.Abs(gap),dt*Mathf.Max(1.5f,Mathf.Abs(gap)*2.2f));
            int k=Mathf.Clamp(Mathf.RoundToInt(best.p),-3,3);
            var fr=frames[3+k];
            double lane=o.ally!=null?2.2:2.95;
            double left=-BAY/2+(fr.left+BAY/2)*lane/WIDE,right=BAY/2-(BAY/2-fr.right)*lane/WIDE;
            var at=fr.Point(Math.Clamp((best.p-k)*BAY,left,right),lane);
            var spot=new Vector3((float)at.x,0,(float)at.z);
            float want=-(float)fr.yaw+(stride?Mathf.Sign(gap)*Mathf.PI/2:o.dir*1.2f);
            best.yaw=!best.turned||f.calm?want:best.yaw+Mathf.DeltaAngle(best.yaw*Mathf.Rad2Deg,want*Mathf.Rad2Deg)*Mathf.Deg2Rad*(1-Mathf.Exp(-dt*9));
            best.turned=true;
            // Someone brushing past the camera must not black out the view.
            bool near=Vector2.Distance(new Vector2(spot.x,spot.z),new Vector2(eye.x,eye.z))<=2f;
            int seat=Seat(f.view,o.ally);
            var g=best.look;
            if(g.root.gameObject.activeSelf==near)g.root.gameObject.SetActive(!near);
            g.root.localPosition=spot;
            g.root.localRotation=Quaternion.Euler(0,-best.yaw*Mathf.Rad2Deg,0);
            g.band.gameObject.SetActive(o.ally!=null);
            g.body.gameObject.SetActive(seat<0);
            if(seat>=0){
                if(near){var hide=Traveller(f,seat);if(hide!=null)hide.Visible=false;continue;}
                var a=Traveller(f,seat);
                if(a==null){g.body.gameObject.SetActive(true);continue;}
                a.Place(spot.x,.02f,spot.z,best.yaw);
                a.Pose(stride?TrainActor.Walk:TrainActor.Idle,dt,f.calm,seat*.31f);
            }else{
                g.body.localPosition=new Vector3(0,stride?Mathf.Abs(Mathf.Sin(clock*9))*.05f:0,0);
                for(int n=2;n<6;n++){
                    var limb=g.limbs[n].localPosition;
                    limb.z=stride?Mathf.Sin(clock*9+(n%2)*Mathf.PI)*(n<4?.17f:.1f):0;
                    g.limbs[n].localPosition=limb;
                }
            }
        }
        for(int i=walkers.Count-1;i>=0;i--){
            var w=walkers[i];
            if(w.kept)continue;
            w.look.used=false;
            w.look.root.gameObject.SetActive(false);
            walkers.RemoveAt(i);
        }
    }
    // Allies are named; a name that matches another traveller shows them, otherwise a marked shadow.
    static int Seat(PartyTable.View v,string ally){
        if(ally==null||v.names==null||v.actors==null)return -1;
        int i=Array.IndexOf(v.names,ally);
        return i>0&&i<v.actors.Length?i:-1;
    }

    // ---- door plates: the seat number and whose cabin it is, painted once on a brass-rimmed plate ----
    static readonly Dictionary<string,RenderTexture> plates=new();
    static Font lettering;
    static Material letterInk,plain;
    static string Named(int seat)=>RoomWeb.Current?.state?.List("players")?.Find(p=>p.Int("seat")==seat).Text("name");
    // Without a name this is the square blade over the aisle.
    static RenderTexture Plate(int number,string name,bool closed){
        bool blade=name==null;
        string key=number+"/"+closed+"/"+name+(blade?"blade":"");
        if(plates.TryGetValue(key,out var map)&&map&&map.IsCreated())return map;
        int w=blade?192:568,h=blade?192:240;
        if(!map)map=new RenderTexture(w,h,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB){useMipMap=true,autoGenerateMips=false,wrapMode=TextureWrapMode.Clamp,filterMode=FilterMode.Trilinear,anisoLevel=4,name="Door "+number};
        if(!lettering)lettering=Resources.Load<Font>("Legacy/Inter");
        if(!plain){
            plain=new Material(Shader.Find("Hidden/Internal-Colored")??Shader.Find("Unlit/Color"));
            plain.SetInt("_Cull",0);plain.SetInt("_ZTest",8);plain.SetInt("_ZWrite",0);
        }
        Color Hex(int c)=>TrainMood.Hex(c);
        var ink=closed?Hex(0xb0a29c):Hex(0xffda83);
        var old=RenderTexture.active;
        RenderTexture.active=map;
        GL.PushMatrix();
        try{
            GL.LoadPixelMatrix(0,w,h,0);
            GL.Clear(true,true,Color.clear);
            Plate(w,h,0,h*.13f,Hex(0xe6bb70));
            Plate(w,h,h*.035f,h*.1f,closed?Hex(0x251c26):Hex(0x091e2c));
            string text=number.ToString("00");
            if(blade)Letter(text,96,102,112,170,ink);
            else if(name.Length==0)Letter(closed?"× "+text:text,284,120,128,510,ink);
            else{
                Letter(closed?"× "+text:text,284,82,108,510,ink);
                Letter(name,284,176,66,510,closed?ink:Hex(0xfff7dc));
            }
        }finally{GL.PopMatrix();RenderTexture.active=old;}
        map.GenerateMips();
        return plates[key]=map;
    }
    // A rounded plate, drawn as a fan around its middle.
    static void Plate(int w,int h,float inset,float round,Color color){
        plain.SetPass(0);
        GL.Begin(GL.TRIANGLES);
        GL.Color(color.linear);
        var edge=new List<Vector2>();
        foreach(var (x,y,from) in new[]{(w-inset-round,inset+round,-90),(w-inset-round,h-inset-round,0),(inset+round,h-inset-round,90),(inset+round,inset+round,180)})
            for(int i=0;i<=8;i++){float a=(from+i*11.25f)*Mathf.Deg2Rad;edge.Add(new Vector2(x+Mathf.Cos(a)*round,y+Mathf.Sin(a)*round));}
        for(int i=0;i<edge.Count;i++){
            var a=edge[i];var b=edge[(i+1)%edge.Count];
            GL.Vertex3(w*.5f,h*.5f,0);GL.Vertex3(a.x,a.y,0);GL.Vertex3(b.x,b.y,0);
        }
        GL.End();
    }
    static void Letter(string text,float x,float y,int size,float room,Color color){
        if(!lettering)return;
        float Wide(string t){
            lettering.RequestCharactersInTexture(t,size,FontStyle.Normal);
            float sum=0;foreach(char c in t)if(lettering.GetCharacterInfo(c,out var g,size,FontStyle.Normal))sum+=g.advance;
            return sum;
        }
        while(Wide(text)>room&&text.Length>2)text=text.TrimEnd('…').Substring(0,Mathf.Max(1,text.TrimEnd('…').Length-1))+"…";
        float at=x-Wide(text)/2,foot=y+size*.36f;
        if(!letterInk)letterInk=new Material(lettering.material);
        letterInk.mainTexture=lettering.material.mainTexture;
        letterInk.color=Color.white;
        letterInk.SetPass(0);
        GL.Begin(GL.QUADS);
        GL.Color(color.linear);
        foreach(char c in text){
            if(!lettering.GetCharacterInfo(c,out var g,size,FontStyle.Normal))continue;
            GL.TexCoord(g.uvTopLeft);GL.Vertex3(at+g.minX,foot-g.maxY,0);
            GL.TexCoord(g.uvTopRight);GL.Vertex3(at+g.maxX,foot-g.maxY,0);
            GL.TexCoord(g.uvBottomRight);GL.Vertex3(at+g.maxX,foot-g.minY,0);
            GL.TexCoord(g.uvBottomLeft);GL.Vertex3(at+g.minX,foot-g.minY,0);
            at+=g.advance;
        }
        GL.End();
    }

    // ---- the mitre: TrainSet uploads its meshes unreadable, so read the room once more for bent copies ----
    sealed class Shape { public Vector3 at; public readonly List<(Vector3[] v,Vector3[] n,Vector2[] uv,int[] tri)> subs=new(); }
    static readonly Dictionary<string,List<Shape>> shapes=new();
    static readonly Dictionary<string,Mesh> bent=new();
    static List<Shape> Shapes(string name){
        if(shapes.TryGetValue(name,out var list))return list;
        var asset=Resources.Load<TextAsset>("TrainSets/"+name);
        if(!asset)throw new InvalidOperationException("Train room "+name+" unavailable");
        list=new List<Shape>();
        using(var packed=new MemoryStream(asset.bytes,false))
        using(var zip=new GZipStream(packed,CompressionMode.Decompress))
        using(var data=new MemoryStream()){
            zip.CopyTo(data);
            data.Position=0;
            using var r=new BinaryReader(data);
            if(Encoding.ASCII.GetString(r.ReadBytes(4))!="LTS1")throw new InvalidDataException(name);
            string Text()=>Encoding.UTF8.GetString(r.ReadBytes(r.ReadByte()));
            int nodes=r.ReadUInt16();
            for(int n=0;n<nodes;n++){
                Text();
                var shape=new Shape{at=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle())};
                int subs=r.ReadUInt16();
                for(int s=0;s<subs;s++){
                    Text();
                    int count=r.ReadInt32();
                    if(count<0||count>2000000)throw new InvalidDataException(name);
                    var v=new Vector3[count];var nor=new Vector3[count];var uv=new Vector2[count];
                    for(int i=0;i<count;i++)v[i]=new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
                    for(int i=0;i<count;i++)nor[i]=new Vector3(r.ReadSByte(),r.ReadSByte(),r.ReadSByte())/127f;
                    for(int i=0;i<count;i++)uv[i]=new Vector2(r.ReadSingle(),r.ReadSingle());
                    int tris=r.ReadInt32();
                    if(tris<0||tris>6000000)throw new InvalidDataException(name);
                    var index=new int[tris];
                    for(int i=0;i<tris;i++){index[i]=r.ReadInt32();if((uint)index[i]>=(uint)count)throw new InvalidDataException(name);}
                    shape.subs.Add((v,nor,uv,index));
                }
                list.Add(shape);
            }
        }
        Resources.UnloadAsset(asset);
        return shapes[name]=list;
    }
    // Every vertex slides along the corridor with its depth, as the web version's shell() does:
    // x += z (l (1/2 - x/4.4) - r (1/2 + x/4.4)), in the bay's web frame (z from the doors).
    static Mesh Bent(string room,int piece,int sub,float l,float r,string key){
        string id=room+" "+piece+" "+sub+" "+key;
        if(bent.TryGetValue(id,out var mesh)&&mesh)return mesh;
        var list=Shapes(room);
        if(piece>=list.Count||sub>=list[piece].subs.Count)return null;
        var shape=list[piece];
        var (v,n,uv,tri)=shape.subs[sub];
        bool turned=room=="inner";
        var moved=new Vector3[v.Length];
        for(int i=0;i<v.Length;i++){
            var u=v[i]+shape.at;
            float x=turned?-u.x:u.x,z=Mathf.Max(0,turned?u.z+WIDE:-u.z);
            x+=z*(l*(.5f-x/BAY)-r*(.5f+x/BAY));
            moved[i]=new Vector3((turned?-x:x)-shape.at.x,v[i].y,v[i].z);
        }
        mesh=new Mesh{name=room+" mitre "+key,indexFormat=v.Length>65535?IndexFormat.UInt32:IndexFormat.UInt16};
        mesh.vertices=moved;mesh.normals=n;mesh.uv=uv;mesh.triangles=tri;
        mesh.RecalculateBounds();
        mesh.UploadMeshData(true);
        return bent[id]=mesh;
    }
}

public sealed partial class PartyTable {
    // The corridor camera follows the look the night controls already keep on the stage.
    partial void RegisterTrainNight(TrainWorld world){
        world.Register(TrainScenes.Night,new TrainNightScene(()=>stage!=null?stage.PatrolYaw:0));
    }
}
#endif
