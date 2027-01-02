#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// Joker Bomb's 3D arena: the plain test ring or the circus, the runners, the
// Joker, the stands and the pies. Included in the Last Laugh and arcade players.
public sealed partial class PartyTable {
    BombScene bomb;
    Transform bombRoot,bombCarousel;
    Camera bombCam;
    readonly Dictionary<Color,Material> bombPaint=new();
    BombRunner[] runners;
    readonly List<JokerHead> bombJokers=new();
    readonly List<Transform> bombPeels=new(),bombPies=new(),bombSplats=new();
    readonly List<(Transform t,float born,float life,Vector3 v,float size)> bombBits=new();
    float bombYaw,bombPitch=22,bombShake,bombTickAt,bombLaughAt;
    Vector2 bombStick;
    readonly BombTouch bombTouch=new();
    // Show touch hints on phones, and after any touch until a key is used.
    bool bombFingers=Application.isMobilePlatform;
    int bombSeen;
    string bombToss="pie";
    AudioSource bombAudio;
    AudioClip bombTick,bombLaugh,bombBoom,bombPass,bombSplat,bombSlide,bombBoing;
    static readonly Color Tent1=new Color(.72f,.08f,.14f),Tent2=new Color(.96f,.92f,.82f),Sand=new Color(.82f,.66f,.42f),
        Slate=new Color(.36f,.4f,.48f),Chalk=new Color(.86f,.88f,.9f),JokerPurple=new Color(.45f,.16f,.62f),JokerGreen=new Color(.32f,.82f,.32f);

    Material BombPaint(Color tint){
        if(!bombPaint.TryGetValue(tint,out var paint)){
            paint=new Material(Resources.Load<Shader>("StageMetal")){color=tint};bombPaint.Add(tint,paint);
        }
        return paint;
    }
    Transform BombShape(Transform parent,Vector3 at,Vector3 size,Color tint,PrimitiveType type=PrimitiveType.Cube){
        var o=GameObject.CreatePrimitive(type);
        Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);o.transform.localPosition=at;o.transform.localScale=size;
        o.GetComponent<Renderer>().sharedMaterial=BombPaint(tint);
        return o.transform;
    }
    static Vector3 ArenaPoint(double x,double z,float y=0)=>new Vector3((float)x,y,(float)z);
    AudioClip BombClip(string name,float[] s){var c=AudioClip.Create(name,s.Length,1,BombSounds.Rate,false);c.SetData(s,0);return c;}
    void BombSound(AudioClip clip,float volume){if(bombAudio&&clip&&!muted&&!privacy.Hidden)bombAudio.PlayOneShot(clip,volume);}

    void BuildBomb(){
        var a=bomb.match.arena;
        bool circus=a.id=="circus";
        bombRoot=new GameObject("Joker Bomb arena").transform;
        bombRoot.position=new Vector3(0,2000,0);
        bombCam=new GameObject("Arena camera").AddComponent<Camera>();
        bombCam.transform.SetParent(bombRoot,false);
        bombCam.clearFlags=CameraClearFlags.SolidColor;bombCam.depth=cam.depth+1;
        bombCam.fieldOfView=60;bombCam.nearClipPlane=.1f;bombCam.farClipPlane=160;
        bombCam.backgroundColor=circus?new Color(.09f,.04f,.12f):new Color(.16f,.19f,.25f);
        float ring=(float)a.ring;
        // Floor and ring wall.
        BombShape(bombRoot,new Vector3(0,-.06f,0),new Vector3(ring*2+1,.06f,ring*2+1),circus?Sand:Slate,PrimitiveType.Cylinder);
        BombShape(bombRoot,new Vector3(0,-.02f,0),new Vector3(ring*2-.2f,.03f,ring*2-.2f),circus?new Color(.88f,.74f,.5f):new Color(.44f,.48f,.56f),PrimitiveType.Cylinder);
        for(int i=0;i<60;i++){
            float ang=i*Mathf.PI*2/60;
            var seg=BombShape(bombRoot,new Vector3(Mathf.Cos(ang)*(ring+.25f),.35f,Mathf.Sin(ang)*(ring+.25f)),new Vector3(.35f,.7f,ring*2*Mathf.PI/60+.05f),
                circus?(i%2==0?Tent1:Tent2):Chalk);
            seg.localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg,0);
        }
        if(!circus){
            // Plain test ring: chalk lines so distance is easy to judge.
            for(int r=3;r<ring;r+=3)for(int i=0;i<48;i++){
                float ang=i*Mathf.PI*2/48;
                BombShape(bombRoot,new Vector3(Mathf.Cos(ang)*r,.005f,Mathf.Sin(ang)*r),new Vector3(.08f,.01f,r*2*Mathf.PI/48*.55f),Chalk)
                    .localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg,0);
            }
        }
        foreach(var p in a.posts){
            if(p.curtain)continue;
            BombShape(bombRoot,ArenaPoint(p.x,p.z,1.3f),new Vector3((float)p.r*2,1.3f,(float)p.r*2),circus?new Color(.85f,.68f,.2f):Chalk,PrimitiveType.Cylinder);
        }
        foreach(var c in a.curtains){
            var drape=new GameObject("Curtain").transform;drape.SetParent(bombRoot,false);
            drape.localPosition=ArenaPoint(c.x,c.z);
            drape.localRotation=Quaternion.LookRotation(new Vector3((float)-c.dz,0,(float)c.dx));
            for(int k=-3;k<=3;k++)BombShape(drape,new Vector3(k*.4f,1.25f,(k%2)*.06f),new Vector3(.42f,2.5f,.12f),k%2==0?new Color(.55f,.05f,.12f):new Color(.66f,.08f,.16f));
            BombShape(drape,new Vector3(0,2.55f,0),new Vector3(3.1f,.08f,.08f),new Color(.9f,.72f,.25f));
        }
        if(a.carousel){
            bombCarousel=new GameObject("Carousel").transform;bombCarousel.SetParent(bombRoot,false);
            float cr=(float)a.carouselRadius;
            BombShape(bombCarousel,new Vector3(0,.08f,0),new Vector3(cr*2,.08f,cr*2),new Color(.2f,.45f,.75f),PrimitiveType.Cylinder);
            for(int i=0;i<12;i++){
                float ang=i*Mathf.PI*2/12;
                BombShape(bombCarousel,new Vector3(Mathf.Cos(ang)*cr*.55f,.17f,Mathf.Sin(ang)*cr*.55f),new Vector3(.5f,.02f,cr*.95f),i%2==0?Tent2:new Color(.95f,.78f,.25f))
                    .localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg+90,0);
            }
            BombShape(bombCarousel,new Vector3(0,2.2f,0),new Vector3(.5f,2.2f,.5f),new Color(.9f,.72f,.25f),PrimitiveType.Cylinder);
            BombShape(bombCarousel,new Vector3(0,4.4f,0),new Vector3(cr*2.1f,.5f,cr*2.1f),Tent1,PrimitiveType.Sphere);
        }
        foreach(var pad in a.pads){
            BombShape(bombRoot,ArenaPoint(pad.x,pad.z,.12f),new Vector3(2.2f,.12f,2.2f),Color.black,PrimitiveType.Cylinder);
            BombShape(bombRoot,ArenaPoint(pad.x,pad.z,.2f),new Vector3(1.8f,.05f,1.8f),new Color(.15f,.6f,.95f),PrimitiveType.Cylinder);
        }
        // The stands, where players who are out cheer and throw.
        for(int row=0;row<3;row++){
            float r=ring+1.6f+row*1.3f;
            for(int i=0;i<72;i++){
                float ang=i*Mathf.PI*2/72;
                BombShape(bombRoot,new Vector3(Mathf.Cos(ang)*r,.4f+row*.55f,Mathf.Sin(ang)*r),new Vector3(1.3f,.8f+row*1.1f,r*2*Mathf.PI/72+.05f),
                    circus?(row%2==0?new Color(.25f,.12f,.3f):new Color(.32f,.16f,.36f)):new Color(.24f,.27f,.33f)).localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg,0);
            }
        }
        if(circus){
            // Tent poles and string lights.
            for(int i=0;i<8;i++){
                float ang=i*Mathf.PI/4+.2f;float r=ring+6;
                BombShape(bombRoot,new Vector3(Mathf.Cos(ang)*r,6,Mathf.Sin(ang)*r),new Vector3(.5f,6,.5f),new Color(.9f,.72f,.25f),PrimitiveType.Cylinder);
                for(int k=1;k<10;k++){
                    float u=k/10f;var from=new Vector3(Mathf.Cos(ang)*r,11.5f,Mathf.Sin(ang)*r);
                    var at=Vector3.Lerp(from,new Vector3(0,13,0),u)+Vector3.down*Mathf.Sin(u*Mathf.PI)*1.5f;
                    BombShape(bombRoot,at,Vector3.one*.28f,k%3==0?new Color(1,.85f,.3f):k%3==1?new Color(1,.35f,.4f):new Color(.4f,.85f,1),PrimitiveType.Sphere);
                }
            }
        }
        runners=new BombRunner[bomb.match.players.Length];
        for(int i=0;i<runners.Length;i++)runners[i]=new BombRunner(this,bomb.match.players[i].actor,bombRoot);
        bombYaw=0;bombSeen=bomb.match.events.Count>0?bomb.match.events[bomb.match.events.Count-1].seq:0;
        var me=bomb.Place(bomb.me);
        // Face the middle of the ring at the start.
        bombYaw=Mathf.Atan2(-(float)me.x,-(float)me.z)*Mathf.Rad2Deg;
        if(!bombAudio){
            bombAudio=gameObject.AddComponent<AudioSource>();bombAudio.playOnAwake=false;bombAudio.spatialBlend=0;
            // Ticks and laughs come from the Joker's side.
            bombTickAudio=gameObject.AddComponent<AudioSource>();bombTickAudio.playOnAwake=false;bombTickAudio.spatialBlend=0;
            bombArrow=ArrowTexture();
            bombTick=BombClip("Joker tick",BombSounds.Tick());bombLaugh=BombClip("Joker laugh",BombSounds.Laugh());
            bombBoom=BombClip("Joker blast",BombSounds.Boom());bombPass=BombClip("Joker pass",BombSounds.Pass());
            bombSplat=BombClip("Pie",BombSounds.Splat());bombSlide=BombClip("Peel",BombSounds.Slide());bombBoing=BombClip("Trampoline",BombSounds.Boing());
        }
    }
    void ClearBomb(){
        if(runners!=null)foreach(var r in runners)r.Dispose();
        runners=null;
        if(bombRoot){bombRoot.gameObject.SetActive(false);Destroy(bombRoot.gameObject);}
        foreach(var paint in bombPaint.Values)Destroy(paint);
        bombPaint.Clear();bombJokers.Clear();bombPeels.Clear();bombPies.Clear();bombSplats.Clear();bombBits.Clear();bombFlashes.Clear();
        foreach(var mesh in bombMeshes)Destroy(mesh);
        bombMeshes.Clear();
        Destroy(bombGlowBall);Destroy(bombGlowFlat);
        bombCarousel=null;bombOut=99;bombShake=0;
    }
    // Fingers or the mouse, in table units. Cancelled touches are left out, so they let go without a tap.
    void ReadBombPointers(bool alive){
        var d=Display();
        void Read(int id,Vector2 p,bool began,bool ended)=>bombTouch.Pointer(id,(p.x-d.x)/d.scale,(Screen.height-p.y-d.y)/d.scale,began,ended,alive);
        if(Input.touchCount>0){
            bombFingers=true;
            for(int i=0;i<Input.touchCount;i++){
                var finger=Input.GetTouch(i);
                if(finger.phase!=TouchPhase.Canceled)Read(finger.fingerId,finger.position,finger.phase==TouchPhase.Began,finger.phase==TouchPhase.Ended);
            }
        }else if(Input.GetMouseButton(0)||Input.GetMouseButtonUp(0))
            Read(-1,Input.mousePosition,Input.GetMouseButtonDown(0),Input.GetMouseButtonUp(0));
    }
    // A tap from the stands throws at that spot.
    void BombTap(){
        var d=Display();
        var ray=bombCam.ScreenPointToRay(new Vector3((float)bombTouch.tapX*d.scale+d.x,Screen.height-(float)bombTouch.tapY*d.scale-d.y));
        var plane=new Plane(Vector3.up,bombRoot.position);
        if(plane.Raycast(ray,out float hit)){var spot=ray.GetPoint(hit)-bombRoot.position;BombThrow(spot.x,spot.z);}
    }
    void BombThrow(double x,double z){if(bomb.Throw(bombToss,x,z))Tap();}
    partial void UpdateArena(object activity,bool interactive){
        var next=activity as BombScene;
        if(next!=bomb||next!=null&&runners!=null&&runners.Length!=next.match.players.Length){
            ClearBomb();bomb=next;
            if(bomb!=null)BuildBomb();
        }
        if(bomb==null)return;
        float dt=Mathf.Min(.1f,Time.unscaledDeltaTime);
        var me=bomb.Me;
        bombStick=Vector2.zero;
        if(!interactive)bombTouch.Clear();
        else{
            bombTouch.BeginFrame();
            ReadBombPointers(me.alive);
            bombTouch.EndFrame();
            bombYaw+=(float)bombTouch.turn*.18f;
            bombPitch=Mathf.Clamp(bombPitch+(float)bombTouch.tilt*.1f,8,60);
            if(bombTouch.tapped)BombTap();
            if(Input.GetKey(KeyCode.Q))bombYaw-=dt*115;
            if(Input.GetKey(KeyCode.E))bombYaw+=dt*115;
            if(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow))bombStick.y++;
            if(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow))bombStick.y--;
            if(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow))bombStick.x++;
            if(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow))bombStick.x--;
            if(bombStick!=Vector2.zero)bombFingers=false;
            bombStick+=new Vector2((float)bombTouch.x,(float)bombTouch.y);
            if(!me.alive&&Input.GetKeyDown(KeyCode.Alpha1))bombToss="pie";
            if(!me.alive&&Input.GetKeyDown(KeyCode.Alpha2))bombToss="peel";
            if(!me.alive&&Input.GetKeyDown(KeyCode.Space)){
                // Aim at the nearest runner to the middle of the view.
                var aim=bombCam.ScreenPointToRay(new Vector3(Screen.width/2f,Screen.height/2f));
                var plane=new Plane(Vector3.up,bombRoot.position);
                if(plane.Raycast(aim,out float hit)){var spot=aim.GetPoint(hit)-bombRoot.position;BombThrow(spot.x,spot.z);}
            }
        }
        var stick=Vector3.ClampMagnitude(new Vector3(bombStick.x,0,bombStick.y),1);
        var motion=Quaternion.Euler(0,bombYaw,0)*stick;
        bomb.Frame(motion.x,motion.z);
        DrawBombWorld(dt);
    }
    void DrawBombWorld(float dt){
        var m=bomb.match;long now=bomb.Now;
        float t=reduce?0:Time.time;
        if(bombCarousel&&!reduce)bombCarousel.localRotation=Quaternion.Euler(0,-Time.time*.6f*Mathf.Rad2Deg,0);
        // Events since the last frame: blasts, passes, splats and jumps.
        foreach(var e in m.events){
            if(e.seq<=bombSeen)continue;
            bombSeen=e.seq;
            switch(e.kind){
                case "round":ClearScorch();break;
                case "boom":BombBlast(e.a);break;
                case "pass":BombSound(bombPass,e.a==bomb.me||e.b==bomb.me?1:.5f);break;
                case "splat":BombSound(bombSplat,.8f);BombBurst(ArenaPoint(e.x,e.z,.2f),10,new[]{Color.white,new Color(.95f,.8f,.55f)});break;
                case "slip":BombSound(bombSlide,.8f);break;
                case "jump":BombSound(bombBoing,.9f);break;
                case "win":if(e.a==bomb.me)BombBurst(runners[e.a].Position+Vector3.up*2,30,new[]{Gold,Color.white,JokerGreen});break;
            }
        }
        for(int i=0;i<runners.Length;i++){
            var p=m.players[i];var r=runners[i];
            if(p.alive){
                var (x,z)=bomb.Place(i);
                float h=(float)p.Height(now);
                r.Run(new Vector3((float)x,h,(float)z),dt,p.Airborne(now),m.phase=="roundEnd"&&m.winner==i,reduce,now<p.piedUntil);
            }else{
                // Out players stand in the front row, each in a place of their own.
                float ang=(i+.5f)*Mathf.PI*2/runners.Length+.4f;
                float rr=(float)m.arena.ring+1.6f;
                r.Sit(new Vector3(Mathf.Cos(ang)*rr,.85f,Mathf.Sin(ang)*rr),dt,reduce);
            }
        }
        // The Joker above each holder's head, wilder as the fuse burns.
        while(bombJokers.Count<m.jokers.Count)bombJokers.Add(BuildJoker());
        int wildest=0;
        for(int k=0;k<bombJokers.Count;k++){
            bool on=k<m.jokers.Count;
            bombJokers[k].root.gameObject.SetActive(on);
            if(!on)continue;
            var j=m.jokers[k];
            int mood=BombLook.Mood(j.Heat(now));wildest=Mathf.Max(wildest,mood);
            var (x,z)=bomb.Place(j.holder);
            float h=(float)m.players[j.holder].Height(now);
            PoseJoker(bombJokers[k],ArenaPoint(x,z,2.05f+h+(reduce?0:.08f*Mathf.Sin(t*5))),mood,t);
        }
        // Tick faster and laugh louder as the fuse burns, from the side the danger is on.
        if(m.phase=="live"&&m.jokers.Count>0){
            float close=.45f,side=0;
            if(bomb.Holding)close=1;
            else if(NearestThreat(out double bearing,out double near)){close=.25f+.75f*(float)near;side=.85f*Mathf.Sin((float)bearing*Mathf.Deg2Rad);}
            void Joke(AudioClip clip,float volume){if(bombTickAudio&&clip&&!muted&&!privacy.Hidden){bombTickAudio.panStereo=side;bombTickAudio.PlayOneShot(clip,volume);}}
            if(Time.time>=bombTickAt){Joke(bombTick,close);bombTickAt=Time.time+BombSounds.TickGap(wildest);}
            if(wildest>0&&Time.time>=bombLaughAt){Joke(bombLaugh,close*(wildest==1?.6f:1));bombLaughAt=Time.time+(wildest==1?1.9f:1.15f);}
        }
        // Peels, pies in the air and splats.
        BombSync(bombPeels,m.peels.Count,()=>BombShape(bombRoot,Vector3.zero,new Vector3(.7f,.08f,.35f),new Color(1,.88f,.2f),PrimitiveType.Sphere));
        for(int k=0;k<m.peels.Count;k++)bombPeels[k].localPosition=ArenaPoint(m.peels[k].x,m.peels[k].z,.05f);
        BombSync(bombPies,m.pies.Count,()=>{
            var pie=BombShape(bombRoot,Vector3.zero,new Vector3(.55f,.2f,.55f),new Color(.95f,.8f,.55f),PrimitiveType.Cylinder);
            BombShape(pie,new Vector3(0,.9f,0),new Vector3(.9f,.6f,.9f),Color.white,PrimitiveType.Sphere);
            return pie;
        });
        for(int k=0;k<m.pies.Count;k++){
            var pie=m.pies[k];
            var thrower=runners[pie.by].Position;
            float u=Mathf.Clamp01((now-pie.at)/(float)BombRules.PieFlight);
            var target=ArenaPoint(pie.x,pie.z,.1f);
            bombPies[k].localPosition=Vector3.Lerp(thrower,target,u)+Vector3.up*Mathf.Sin(u*Mathf.PI)*4;
            bombPies[k].localRotation=Quaternion.Euler(u*540,0,0);
        }
        TickBombFx(dt);
        // Camera: behind your runner, or high over the ring from the stands.
        var view=bombCam.transform;
        Vector3 focus;
        if(bomb.Me.alive){
            var (x,z)=bomb.Place(bomb.me);
            focus=ArenaPoint(x,z,1.1f+(float)bomb.Me.Height(now));
            view.localRotation=Quaternion.Euler(bombPitch,bombYaw,0);
            // Keep the camera inside the ring wall: near the rim, pull it in
            // along its own line of sight instead of letting it sink into the stands.
            var back=view.localRotation*Vector3.back;
            float boom=6.8f,edge=(float)m.arena.ring-.6f;
            for(int k=0;k<24;k++){
                var at=focus+back*boom;
                if(at.x*at.x+at.z*at.z<=edge*edge||boom<=1.6f)break;
                boom-=.25f;
            }
            view.localPosition=bombEye=focus+back*boom;bombLook=view.localRotation;
        }else BombStandsView(view);
        if(bombShake>0){
            bombShake=Mathf.Max(0,bombShake-dt);
            view.localPosition+=Random.insideUnitSphere*bombShake*.35f;
        }
    }
    // Whether a post or curtain stands between the camera and a point, seen from above.
    bool Hidden(Vector3 from,Vector3 to){
        float dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz;
        if(len<1e-4f)return false;
        foreach(var o in bomb.match.arena.posts){
            float ox=(float)o.x-from.x,oz=(float)o.z-from.z;
            float u=Mathf.Clamp01((ox*dx+oz*dz)/len);
            float cx=from.x+dx*u-(float)o.x,cz=from.z+dz*u-(float)o.z;
            float height=o.curtain?2.5f:2.6f;
            if(u>.02f&&u<.98f&&cx*cx+cz*cz<(float)(o.r*o.r)&&Mathf.Lerp(from.y,to.y,u)<height)return true;
        }
        return false;
    }
    void BombSync(List<Transform> pool,int count,System.Func<Transform> make){
        while(pool.Count<count)pool.Add(make());
        for(int i=0;i<pool.Count;i++)pool[i].gameObject.SetActive(i<count);
    }
    void BombBurst(Vector3 at,int count,Color[] colors){
        if(reduce)count/=3;
        for(int i=0;i<count;i++){
            var bit=BombShape(bombRoot,at,Vector3.one*.22f,colors[i%colors.Length]);
            bombBits.Add((bit,Time.time,.9f,Random.insideUnitSphere*6+Vector3.up*5,.22f));
        }
    }
    partial void DrawArena(ref bool playing){
        if(bomb==null||runners==null)return;
        playing=true;
        var m=bomb.match;long now=bomb.Now;
        // Name tags just over heads (over the Joker for a holder). Nearest first;
        // a tag hidden behind a post or curtain, or that would cover another
        // tag or the score list, is left out.
        var d=Display();
        var camLocal=bombRoot.InverseTransformPoint(bombCam.transform.position);
        var drawn=new List<Rect>{new Rect(1050,74,230,112),new Rect(430,78,420,60)};
        var order=new List<int>();
        for(int i=0;i<runners.Length;i++)order.Add(i);
        order.Sort((a,b)=>(runners[a].Position-camLocal).sqrMagnitude.CompareTo((runners[b].Position-camLocal).sqrMagnitude));
        order.Remove(bomb.me);order.Insert(0,bomb.me);
        foreach(int i in order){
            var p=m.players[i];
            // The camera follows you, so your own tag would only cover the Joker.
            if(i==bomb.me&&p.alive||runners[i].Flying)continue;
            bool holder=m.JokerOf(i)>=0;
            var head=runners[i].Position+Vector3.up*(holder?3.15f:1.75f);
            if(p.alive&&i!=bomb.me&&Hidden(camLocal,head))continue;
            var sp=bombCam.WorldToScreenPoint(bombRoot.TransformPoint(head));
            if(sp.z<0)continue;
            var g=new Vector2((sp.x-d.x)/d.scale,(Screen.height-sp.y-d.y)/d.scale);
            if(g.x<0||g.x>1280||g.y<80||g.y>800)continue;
            string tag=(i==bomb.me?"You":p.name)+(p.wins>0?"   "+p.wins+(p.wins==1?" win":" wins"):"");
            var box=new Rect(g.x-70,g.y-14,140,28);
            bool clash=false;
            foreach(var r in drawn)if(r.Overlaps(box)){clash=true;break;}
            if(clash)continue;
            drawn.Add(box);
            Box(box,new Color(0,0,0,.45f));
            Label(new Rect(g.x-80,g.y-17,160,32),tag,16,holder?new Color(.75f,1,.45f):i==bomb.me?Gold:Color.white);
        }
        Box(new Rect(0,0,1280,72),Ink);
        if(state.arcade&&Button(new Rect(12,12,110,48),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
        if(state.leavePlusOne>0&&Button(new Rect(130,12,150,48),state.options[state.leavePlusOne-1])){Send(state.leavePlusOne-1);return;}
        Label(new Rect(290,4,760,36),bomb.Banner(),21,bomb.Holding?new Color(.75f,1,.45f):Gold);
        Label(new Rect(290,38,760,30),bomb.Me.alive?bombFingers?"Left stick to run   ·   Drag anywhere else to turn":"WASD or arrows to run   ·   Drag or Q / E to turn":
            bombFingers?"Tap the arena to throw   ·   Drag to look around":"Tap the arena to throw   ·   1 pie, 2 banana peel   ·   Space aims at the middle",15,Color.white);
        if(Button(new Rect(1160,12,108,48),Caption("Hide"))){CoverTable();return;}
        // Scores: round wins so far, in the top right under Hide.
        var top=m.Standings();
        Box(new Rect(1060,80,210,102),new Color(0,0,0,.4f));
        for(int k=0;k<Mathf.Min(4,top.Length);k++){
            int s=top[k];
            Label(new Rect(1060,82+k*24,210,24),(s==bomb.me?"You":m.players[s].name)+"   "+m.players[s].wins+" / "+BombRules.WinAt,15,s==bomb.me?Gold:Color.white);
        }
        if(bomb.Holding)DrawBombMood(m.jokers[m.JokerOf(bomb.me)],now);
        else DrawBombDanger();
        if(bomb.Me.alive){
            Box(new Rect(66,549,178,178),new Color(.02f,.06f,.14f,.55f));
            Box(new Rect(132+Mathf.Clamp(bombStick.x,-1,1)*62,615-Mathf.Clamp(bombStick.y,-1,1)*62,46,46),Gold);
        }else if(m.phase=="live"){
            int cool=bomb.ThrowCooldown;
            if(Button(new Rect(BombTouch.PieX,BombTouch.ButtonY,BombTouch.PieW,BombTouch.ButtonH),bombFingers?"Pie":"1   Pie",bombToss=="pie"))bombToss="pie";
            if(Button(new Rect(BombTouch.PeelX,BombTouch.ButtonY,BombTouch.PeelW,BombTouch.ButtonH),bombFingers?"Banana peel":"2   Banana peel",bombToss=="peel"))bombToss="peel";
            Label(new Rect(470,652,500,40),cool>0?"Next throw in "+(cool+999)/1000+" s":"Ready to throw",18,cool>0?Color.white:Gold);
        }
    }
}

// One runner: a roster character that runs, jumps, cheers and sits in the stands.
sealed class BombRunner {
    readonly AvatarRig rig;
    readonly Transform root;
    Vector3 last;
    float face,clock;
    int clip=-1;
    bool placed;
    // Seconds since this runner was blown up, or -1.
    float fly=-1;
    Vector3 flyFrom;
    const float Hold=.22f,Flight=1.1f;
    public bool Flying=>fly>=0;
    public void Launch(Vector3 from){fly=0;flyFrom=from;}
    public Vector3 Position=>root.localPosition;
    public BombRunner(PartyTable table,string id,Transform parent){
        root=new GameObject("Runner "+id).transform;
        root.SetParent(parent,false);
        rig=new AvatarRig(id);
        rig.PreparePreview(id);
        rig.root.SetParent(root,false);
        rig.root.localPosition=Vector3.zero;rig.root.localRotation=Quaternion.identity;
        rig.root.localScale=Vector3.one*(1.42f/1.6f);
    }
    void Pose(int next,float dt,bool calm,float speed=1){
        if(next!=clip){clip=next;clock=0;}
        clock+=calm?0:Mathf.Clamp(dt,0,.1f)*speed;
        rig.ArenaPose(clip,calm?0:clock);
    }
    public void Run(Vector3 at,float dt,bool air,bool cheer,bool calm,bool pied){
        root.gameObject.SetActive(true);
        if(fly>=0){fly=-1;placed=false;}
        if(!placed){last=at;placed=true;}
        var step=at-last;step.y=0;
        float speed=dt>0?step.magnitude/dt:0;
        if(speed>.4f)face=Mathf.LerpAngle(face,Mathf.Atan2(step.x,step.z)*Mathf.Rad2Deg,Mathf.Min(1,dt*14));
        root.localPosition=at;root.localRotation=Quaternion.Euler(0,face,0);
        root.localScale=Vector3.one*(pied&&!calm?.92f:1);
        last=at;
        if(cheer)Pose(2,dt,calm);
        else if(air)Pose(RosterMotion.Jump,dt,calm);
        else if(speed>.5f)Pose(1,dt,calm,Mathf.Clamp(speed/3.2f,.6f,2));
        else Pose(0,dt,calm);
    }
    public void Sit(Vector3 at,float dt,bool calm){
        root.gameObject.SetActive(true);
        if(calm)fly=-1;
        if(fly>=0){
            // A beat of swelling at the blast, then head over heels into the stands.
            fly+=dt;float u=(fly-Hold)/Flight;
            if(u<1){
                Pose(RosterMotion.Jump,dt,false);
                if(u<0)root.localScale=Vector3.one*(1+.35f*fly/Hold);
                else{
                    root.localScale=Vector3.one;
                    root.localPosition=Vector3.Lerp(flyFrom,at,u)+Vector3.up*Mathf.Sin(u*Mathf.PI)*7;
                    root.localRotation=Quaternion.Euler(0,face+u*200,0)*Quaternion.Euler(-720*u,0,0);
                }
                last=root.localPosition;return;
            }
            fly=-1;root.localScale=Vector3.one;
        }
        root.localPosition=at;last=at;
        root.localRotation=Quaternion.LookRotation(new Vector3(-at.x,0,-at.z));
        Pose(2,dt,calm,.5f);
    }
    public void Dispose(){rig.Dispose();if(root)Object.Destroy(root.gameObject);}
}

public partial class AvatarRig {
    // The roster's Idle, Walk, Celebrate and Jump clips, posed in place: the
    // arena moves and sizes the runner itself.
    internal void ArenaPose(int clip,float seconds){
        if(motion==null)return;
        clip=Mathf.Clamp(clip,0,motion.clips.Length-1);
        if(lastClip!=clip)RestPose();
        lastClip=clip;
        float t=Mathf.Repeat(Mathf.Max(0,seconds),motion.duration[clip]);
        if(clip==RosterMotion.Jump)t=Mathf.Min(Mathf.Max(0,seconds),motion.duration[clip]-.001f);
        foreach(var track in motion.clips[clip]){
            var (a,b,u)=track.Window(t);
            var v=track.keys;
            var pivot=pivots[track.node];
            pivot.localPosition=Vector3.Lerp(Position(v,a+1),Position(v,b+1),u);
            pivot.localRotation=Quaternion.Slerp(Rotation(v,a+4),Rotation(v,b+4),u);
            pivot.localScale=Vector3.Lerp(Position(v,a+8),Position(v,b+8),u);
        }
    }
}
#endif
