#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// The Joker's head, its blast and the danger arrow in the Joker Bomb arena.
public sealed partial class PartyTable {
    static readonly Color JokerSkin=new Color(.97f,.94f,.88f),JokerAngry=new Color(1,.72f,.6f),JokerBlow=new Color(1,.36f,.26f),
        JokerInk=new Color(.1f,.05f,.12f),JokerRed=new Color(.86f,.1f,.14f),JokerGold=new Color(1,.8f,.25f);
    // Meshes made here, released with the arena.
    readonly List<Mesh> bombMeshes=new();
    readonly List<(Transform t,Renderer r,Color tint,float born,float life,float from,float to,Vector3 v)> bombFlashes=new();
    Material bombGlowBall,bombGlowFlat;
    Mesh bombRing,bombDisc;
    MaterialPropertyBlock bombFade;
    AudioSource bombTickAudio;
    Texture2D bombArrow;
    // Seconds since my own blast. Past the flight, the stands view is settled.
    float bombOut=99;
    const float OutFlight=1.45f,OutTurn=.7f;

    sealed class JokerHead {
        public Transform root,hat,spark;
        public readonly Transform[] faces=new Transform[3];
    }
    // Join a head's pieces by colour, so each one costs a few draws and not fifty.
    void BombMerge(Transform root){
        var groups=new Dictionary<Material,List<CombineInstance>>();
        var old=new List<GameObject>();
        foreach(var f in root.GetComponentsInChildren<MeshFilter>()){
            var paint=f.GetComponent<Renderer>().sharedMaterial;
            if(!groups.TryGetValue(paint,out var list))groups.Add(paint,list=new());
            list.Add(new CombineInstance{mesh=f.sharedMesh,transform=root.worldToLocalMatrix*f.transform.localToWorldMatrix});
            old.Add(f.gameObject);
        }
        foreach(var o in old){o.SetActive(false);Destroy(o);}
        foreach(var g in groups){
            var mesh=new Mesh{name="Joker part",indexFormat=UnityEngine.Rendering.IndexFormat.UInt32};
            mesh.CombineMeshes(g.Value.ToArray());bombMeshes.Add(mesh);
            var part=new GameObject("Part");part.transform.SetParent(root,false);
            part.AddComponent<MeshFilter>().sharedMesh=mesh;
            part.AddComponent<MeshRenderer>().sharedMaterial=g.Key;
        }
    }
    Transform BombGroup(string name,Transform parent){
        var g=new GameObject(name).transform;g.SetParent(parent,false);return g;
    }
    // A jester: the face looks along -z, towards the camera. Calm, angry and
    // about to blow each have their own face under one hat.
    JokerHead BuildJoker(Transform under=null){
        var j=new JokerHead{root=BombGroup("Joker",under?under:bombRoot)};
        const PrimitiveType Ball=PrimitiveType.Sphere;
        for(int mood=0;mood<3;mood++){
            var f=j.faces[mood]=BombGroup("Face "+BombLook.Moods[mood],j.root);
            BombShape(f,Vector3.zero,new Vector3(.74f,.72f,.68f),mood==0?JokerSkin:mood==1?JokerAngry:JokerBlow,Ball);
            foreach(int side in new[]{-1,1}){
                float eye=mood==2?1.25f:1;
                BombShape(f,new Vector3(side*.145f,.07f,-.285f),new Vector3(.19f,.25f,.1f)*eye,mood==2?JokerGold:JokerGreen,Ball);
                BombShape(f,new Vector3(side*.14f,.065f,-.33f),new Vector3(.12f,.16f,.08f)*eye,Color.white,Ball);
                BombShape(f,new Vector3(side*.125f,.055f,-.37f),Vector3.one*(mood==2?.045f:.07f),JokerInk,Ball);
                // Brows: raised when calm, pulled down hard when angry.
                BombShape(f,new Vector3(side*.15f,mood==0?.235f:.2f,-.33f),new Vector3(.18f,.04f,.05f),JokerInk)
                    .localRotation=Quaternion.Euler(0,0,side*(mood==0?-12:mood==1?24:34));
                BombShape(f,new Vector3(side*.26f,-.08f,-.23f),new Vector3(.13f,.11f,.06f),JokerRed,Ball);
            }
            BombShape(f,new Vector3(0,-.03f,-.38f),Vector3.one*.13f,JokerRed,Ball);
            if(mood<2){
                // A grin that widens with its temper.
                int n=mood==0?9:11;float wide=mood==0?.17f:.22f;
                for(int i=0;i<n;i++){
                    float u=i/(n-1f)*2-1;
                    float x=u*wide,y=-.2f+u*u*.09f;
                    float z=-Mathf.Sqrt(Mathf.Max(.01f,.125f-x*x-y*y));
                    BombShape(f,new Vector3(x,y,z),new Vector3(.065f,.07f+.03f*mood*(1-u*u),.05f),JokerInk,Ball);
                    if(mood==1&&i>1&&i<n-2)BombShape(f,new Vector3(x,y+.012f,z-.025f),new Vector3(.036f,.045f,.02f),Color.white);
                }
            }else{
                // Roaring with laughter.
                BombShape(f,new Vector3(0,-.18f,-.27f),new Vector3(.38f,.27f,.16f),JokerInk,Ball);
                BombShape(f,new Vector3(0,-.25f,-.32f),new Vector3(.2f,.09f,.08f),JokerRed,Ball);
                for(int i=-2;i<=2;i++)BombShape(f,new Vector3(i*.058f,-.095f-.006f*i*i,-.335f+.008f*i*i),new Vector3(.046f,.055f,.03f),Color.white);
            }
            BombMerge(f);f.gameObject.SetActive(mood==0);
        }
        j.hat=BombGroup("Hat",j.root);
        foreach(int side in new[]{-1,1}){
            var tint=side<0?JokerPurple:JokerGreen;
            BombShape(j.hat,new Vector3(side*.12f,.24f,.05f),new Vector3(.54f,.4f,.68f),tint,Ball);
            // A floppy horn on each side, drooping to a gold bell.
            for(int i=0;i<9;i++){
                float u=i/8f,a=u*2.5f;
                BombShape(j.hat,new Vector3(side*(.2f+.3f*Mathf.Sin(a*.75f)+.1f*u),.36f+.26f*Mathf.Sin(a)-.06f*u,.06f),Vector3.one*(.3f-.19f*u),tint,Ball);
            }
            BombShape(j.hat,new Vector3(side*.59f,.4f,.06f),Vector3.one*.14f,JokerGold,Ball);
        }
        for(int i=0;i<11;i++){
            float ang=Mathf.PI*(i/10f);
            BombShape(j.hat,new Vector3(-Mathf.Cos(ang)*.35f,.19f+.03f*Mathf.Sin(ang),-.02f-Mathf.Sin(ang)*.29f),Vector3.one*.095f,JokerGold,Ball);
        }
        BombShape(j.hat,new Vector3(0,.52f,.04f),new Vector3(.05f,.14f,.05f),JokerInk,PrimitiveType.Cylinder);
        BombMerge(j.hat);
        j.spark=BombShape(j.root,new Vector3(0,.72f,.04f),Vector3.one*.16f,new Color(1,.9f,.45f),Ball);
        return j;
    }
    void PoseJoker(JokerHead j,Vector3 at,int mood,float t){
        for(int i=0;i<3;i++)j.faces[i].gameObject.SetActive(i==mood);
        // Always face the camera, so the mood reads from anywhere in the ring.
        var away=at-bombCam.transform.localPosition;away.y=0;
        var face=away.sqrMagnitude>.01f?Quaternion.LookRotation(away):Quaternion.identity;
        float temper=mood==0?.2f:mood==1?.6f:1;
        float rock=reduce?0:Mathf.Sin(t*(4+temper*16))*(3+temper*9);
        j.root.localPosition=at;
        j.root.localRotation=face*Quaternion.Euler(0,0,rock);
        j.root.localScale=Vector3.one*((1+.3f*temper)*(reduce?1:1+.1f*temper*Mathf.Sin(t*(6+temper*18))));
        j.spark.localScale=Vector3.one*(.13f+.1f*temper)*(reduce?1:.8f+.4f*Mathf.PerlinNoise(t*14,at.x));
    }

    // A flat mark with a radius of one metre: bright at one edge, gone at the other.
    Mesh BombFlat(string name,float inner,float atInner,float atOuter){
        const int n=48;
        var v=new Vector3[n*2];var normal=new Vector3[n*2];var uv=new Vector2[n*2];var tri=new int[n*6];
        for(int i=0;i<n;i++){
            float a=i*Mathf.PI*2/n;var d=new Vector3(Mathf.Cos(a),0,Mathf.Sin(a));
            v[i*2]=d;v[i*2+1]=d*inner;normal[i*2]=normal[i*2+1]=Vector3.up;
            uv[i*2]=new Vector2(0,atOuter);uv[i*2+1]=new Vector2(0,atInner);
            int p=i*2,q=(i+1)%n*2,k=i*6;
            tri[k]=p;tri[k+1]=p+1;tri[k+2]=q;tri[k+3]=q;tri[k+4]=p+1;tri[k+5]=q+1;
        }
        var mesh=new Mesh{name=name,vertices=v,normals=normal,uv=uv,triangles=tri};bombMeshes.Add(mesh);return mesh;
    }
    // Dark in the middle, gone at the rim.
    Mesh BombDisc=>bombDisc?bombDisc:bombDisc=BombFlat("Disc",0,1,0);
    void BombTint(Renderer r,Color tint){bombFade.SetColor("_Color",tint);r.SetPropertyBlock(bombFade);}
    Renderer BombGlow(string name,Mesh flat,Vector3 at,Color tint){
        if(!bombGlowBall){
            var shader=Resources.Load<Shader>("BombGlow");
            bombGlowBall=new Material(shader);bombGlowFlat=new Material(shader);bombGlowFlat.SetFloat("_Soft",0);
            bombFade=new MaterialPropertyBlock();
        }
        Transform t;
        if(flat){
            t=BombGroup(name,bombRoot);t.localPosition=at;
            t.gameObject.AddComponent<MeshFilter>().sharedMesh=flat;t.gameObject.AddComponent<MeshRenderer>();
        }else t=BombShape(bombRoot,at,Vector3.one,Color.white,PrimitiveType.Sphere);
        var r=t.GetComponent<Renderer>();r.sharedMaterial=flat?bombGlowFlat:bombGlowBall;
        BombTint(r,tint);return r;
    }
    void BombGrow(Renderer r,Color tint,float life,float from,float to,Vector3 v=default){
        r.transform.localScale=Vector3.one*from;bombFlashes.Add((r.transform,r,tint,Time.time,life,from,to,v));
    }
    // The blast: a flash, a shock ring, fire and smoke, confetti, a scorch mark
    // and the holder thrown into the stands.
    void BombBlast(int seat){
        var at=runners[seat].Position;
        bool mine=seat==bomb.me;
        runners[seat].Launch(at);
        // Look from where your own place in the stands is in view, so you see yourself throw.
        if(mine){bombOut=0;bombYaw=90-OutSeat(bomb.me,runners.Length)*Mathf.Rad2Deg-OutView;}
        BombSound(bombBoom,1);
        float d=mine?0:(at-bombCam.transform.localPosition).magnitude;
        if(!reduce)bombShake=Mathf.Lerp(.85f,.25f,Mathf.Clamp01((d-4)/18));
        // The scorch stays until the round ends, and turns with the carousel.
        bool deck=bombCarousel&&at.x*at.x+at.z*at.z<bomb.match.arena.carouselRadius*bomb.match.arena.carouselRadius;
        float floor=deck?.2f:.02f;
        if(!bombRing)bombRing=BombFlat("Shock",.8f,0,1);
        var scorch=BombGlow("Scorch",BombDisc,new Vector3(at.x,floor,at.z),new Color(.12f,.07f,.07f,.85f)).transform;
        scorch.localScale=Vector3.one*1.9f;
        if(deck)scorch.SetParent(bombCarousel,true);
        bombSplats.Add(scorch);
        var middle=new Vector3(at.x,at.y+1.5f,at.z);
        if(reduce){BombBurst(middle,24,new[]{JokerPurple,JokerGreen,JokerGold});return;}
        var light=new Color(1,.97f,.82f,1);
        BombGrow(BombGlow("Flash",null,middle,light),light,.3f,2,7);
        var shock=new Color(1,.97f,.85f,.9f);
        BombGrow(BombGlow("Shock",bombRing,new Vector3(at.x,floor+.03f,at.z),shock),shock,.55f,.5f,7.5f);
        // Fire first, then smoke that outlives it.
        Color[] fire={new Color(1,.86f,.35f,1),new Color(1,.55f,.12f,1),new Color(.95f,.27f,.1f,1)};
        Color[] smoke={new Color(.3f,.2f,.34f,.8f),new Color(.42f,.2f,.55f,.8f),new Color(.24f,.2f,.24f,.8f)};
        for(int i=0;i<26;i++){
            bool hot=i>=10;
            var tint=hot?fire[i%3]:smoke[i%3];
            var way=Random.onUnitSphere;way.y=Mathf.Abs(way.y);
            BombGrow(BombGlow(hot?"Fire":"Smoke",null,middle+way*.5f,tint),tint,hot?Random.Range(.35f,.65f):Random.Range(.8f,1.3f),
                hot?1.1f:.9f,hot?Random.Range(2,3.2f):Random.Range(2.6f,3.8f),way*(hot?Random.Range(3,6f):Random.Range(1.5f,3))+Vector3.up*(hot?1:1.6f));
        }
        BombBurst(middle,60,new[]{JokerPurple,JokerGreen,JokerGold,JokerRed,Color.white});
    }
    void TickBombFx(float dt){
        for(int k=bombFlashes.Count-1;k>=0;k--){
            var f=bombFlashes[k];float u=(Time.time-f.born)/f.life;
            if(u>=1){Destroy(f.t.gameObject);bombFlashes.RemoveAt(k);continue;}
            f.t.localScale=Vector3.one*Mathf.Lerp(f.from,f.to,1-(1-u)*(1-u));
            f.t.localPosition+=f.v*((1-u)*dt);
            var tint=f.tint;tint.a*=1-u*u;BombTint(f.r,tint);
        }
        for(int k=bombBits.Count-1;k>=0;k--){
            var b=bombBits[k];float age=Time.time-b.born;
            if(age>b.life||!b.t){if(b.t)Destroy(b.t.gameObject);bombBits.RemoveAt(k);continue;}
            b.t.localPosition+=(b.v+Vector3.down*9.8f*age)*dt;
            b.t.localScale=Vector3.one*b.size*(1-age/b.life);
        }
        bombOut+=dt;
    }
    void ClearScorch(){foreach(var s in bombSplats)if(s)Destroy(s.gameObject);bombSplats.Clear();}
    // From your own blast: hold still and watch yourself fly, then rise to the stands view.
    void BombStandsView(Transform view){
        var turn=Quaternion.Euler(41,bombYaw,0);
        // Over the front row: high enough to aim across the whole ring, near enough to see yourself throw,
        // and inside the tent poles, which stand 6 m out.
        float ring=(float)bomb.match.arena.ring;
        var eye=Quaternion.Euler(0,bombYaw,0)*new Vector3(0,4.2f+ring*.5f,-ring-5.4f);
        if(reduce||bombOut>=OutFlight+OutTurn){view.localRotation=turn;view.localPosition=eye;return;}
        if(bombOut<OutFlight){
            var watch=runners[bomb.me].Position+Vector3.up-bombEye;
            if(watch.sqrMagnitude>.01f)bombLook=Quaternion.Slerp(bombLook,Quaternion.LookRotation(watch),1-Mathf.Exp(-Time.unscaledDeltaTime*7));
            view.localRotation=bombLook;view.localPosition=bombEye;return;
        }
        float u=Mathf.SmoothStep(0,1,(bombOut-OutFlight)/OutTurn);
        view.localRotation=Quaternion.Slerp(bombLook,turn,u);view.localPosition=Vector3.Lerp(bombEye,eye,u);
    }
    // Where the camera was while I was still in, before any shake.
    Vector3 bombEye;
    Quaternion bombLook;

    // The nearest Joker that could be passed to you, for the ticking's side and loudness.
    bool NearestThreat(out double bearing,out double near){
        bearing=0;near=-1;
        var m=bomb.match;var me=bomb.Place(bomb.me);
        foreach(var j in m.jokers){
            if(!BombLook.Threatens(m,j,bomb.me,bomb.Now))continue;
            var (x,z)=bomb.Place(j.holder);
            var d=BombLook.Danger(me.x,me.z,x,z,bombYaw);
            if(d.near>near){near=d.near;bearing=d.bearing;}
        }
        return near>=0;
    }
    const float OutView=164;
    // What you throw from the stands. In the hand until the arm comes over, then through the air.
    Transform BombPie(){
        var pie=BombGroup("Pie",bombRoot);
        BombShape(pie,Vector3.zero,new Vector3(.68f,.07f,.68f),new Color(.86f,.62f,.34f),PrimitiveType.Cylinder);
        BombShape(pie,new Vector3(0,.1f,0),new Vector3(.6f,.3f,.6f),Color.white,PrimitiveType.Sphere);
        BombShape(pie,new Vector3(0,.27f,0),Vector3.one*.14f,Tent1,PrimitiveType.Sphere);
        BombMerge(pie);return pie;
    }
    Transform BombPeel(){
        var peel=BombGroup("Peel",bombRoot);
        var skin=new Color(1,.85f,.15f);
        for(int i=0;i<4;i++){
            var turn=Quaternion.Euler(0,i*90+20,0);
            var strip=BombShape(peel,turn*new Vector3(0,.13f,.2f),new Vector3(.2f,.07f,.46f),skin,PrimitiveType.Sphere);
            strip.localRotation=turn*Quaternion.Euler(32,0,0);
        }
        BombShape(peel,new Vector3(0,.28f,0),new Vector3(.15f,.26f,.15f),skin,PrimitiveType.Sphere);
        BombShape(peel,new Vector3(0,.42f,0),new Vector3(.07f,.1f,.07f),new Color(.35f,.22f,.08f),PrimitiveType.Sphere);
        BombMerge(peel);return peel;
    }
    // Where a thrown thing is now. Lands at "at" when its flight ends.
    void BombToss(Transform thing,int by,Vector3 at,long land,long now){
        if(by<0&&now<land){BombDrop(thing,at,(land-now)/(float)BombRules.RainFall);return;}
        float gone=(now-(land-BombRules.PieFlight))/1000f,air=BombRules.PieFlight/1000f-BombRunner.Wind;
        if(now>=land||by<0||by>=runners.Length){thing.localPosition=at;thing.localRotation=Quaternion.Euler(0,at.x*97,0);return;}
        if(gone<BombRunner.Wind){BombInHand(thing,by);return;}
        float u=Mathf.Clamp01((gone-BombRunner.Wind)/air);
        var from=runners[by].Release;
        thing.localPosition=BombArc(from,at,u);
        var way=at-from;way.y=0;
        thing.localRotation=way.sqrMagnitude<.01f?Quaternion.identity:Quaternion.LookRotation(way)*Quaternion.Euler(u*720,0,0);
    }
    void BombInHand(Transform thing,int by){
        thing.localPosition=runners[by].Hand;thing.localRotation=runners[by].Facing;
    }
    // My own pie or peel, ready in my hand, or wound up until the room answers.
    Transform bombMyPie,bombMyPeel;
    string bombThrown;
    void HoldThrow(){
        var m=bomb.match;var me=runners[bomb.me];
        bool waiting=me.Waiting,ready=!bomb.Me.alive&&m.phase=="live"&&!me.Flying&&(waiting||bomb.ThrowCooldown==0);
        string kind=!ready?null:waiting?bombThrown:bombToss;
        void Show(ref Transform thing,bool on,System.Func<Transform> make){
            if(on&&!thing)thing=make();
            if(!thing)return;
            thing.gameObject.SetActive(on);
            if(on)BombInHand(thing,bomb.me);
        }
        me.Armed=ready;
        Show(ref bombMyPie,kind=="pie",BombPie);Show(ref bombMyPeel,kind=="peel",BombPeel);
    }
    // The joystick: a round pad with four arrows, and the gold button the thumb drags.
    Texture2D bombStickRing,bombStickKnob;
    static Texture2D StickTexture(bool knob){
        const int n=256;
        var t=new Texture2D(n,n,TextureFormat.RGBA32,true){wrapMode=TextureWrapMode.Clamp};
        var px=new Color[n*n];
        for(int y=0;y<n;y++)for(int x=0;x<n;x++){
            float u=(x+.5f)/n*2-1,v=(y+.5f)/n*2-1,r=Mathf.Sqrt(u*u+v*v);
            float Band(float from,float to)=>Mathf.Clamp01((r-from)*n/2+.5f)*Mathf.Clamp01((to-r)*n/2+.5f);
            Color c;
            if(knob){
                // Lit from above, with a darker rim and a dished middle.
                float lit=.86f+.16f*v-.1f*Band(0,.56f)+.1f*Band(.56f,.62f);
                c=Color.Lerp(new Color(.45f,.27f,.05f),new Color(1,.8f,.36f)*lit,Band(0,.9f));c.a=Band(0,.98f);
            }else{
                // Arrowheads at the four sides.
                float side=Mathf.Max(Mathf.Abs(u),Mathf.Abs(v)),off=Mathf.Min(Mathf.Abs(u),Mathf.Abs(v));
                float arrow=Mathf.Clamp01((side-.7f)*n/2)*Mathf.Clamp01((.84f-side-off*.95f)*n/2);
                float line=Mathf.Max(Band(.93f,.985f)*.85f,arrow*.8f);
                c=Color.Lerp(new Color(.03f,.06f,.15f),Color.white,line);c.a=Mathf.Max(.5f*Band(0,.985f),line);
            }
            px[y*n+x]=c;
        }
        t.SetPixels(px);t.Apply(true,true);return t;
    }
    void DrawBombStick(){
        const float ring=BombTouch.Radius,knob=54;
        bool held=bombTouch.running;
        // Keys move the button too, so it always shows where you are going.
        var push=held?new Vector2((float)bombTouch.knobX,(float)bombTouch.knobY):Vector2.ClampMagnitude(bombStick,1);
        float x=(float)bombTouch.baseX,y=(float)bombTouch.baseY;
        GUI.color=new Color(1,1,1,held?1:.78f);
        GUI.DrawTexture(new Rect(x-ring,y-ring,ring*2,ring*2),bombStickRing);
        float size=held?knob*1.08f:knob;
        x+=push.x*(ring-20);y-=push.y*(ring-20);
        GUI.color=new Color(0,0,0,.3f);GUI.DrawTexture(new Rect(x-size,y-size+6,size*2,size*2),bombStickKnob);
        GUI.color=Color.white;GUI.DrawTexture(new Rect(x-size,y-size,size*2,size*2),bombStickKnob);
    }
    // A round button: lit and raised when a press counts, faint when it would not.
    void BombButton(float x,float y,float r,bool on,bool pulse,string label,int font,string under=null){
        float size=r*(on?pulse&&!reduce?1.04f+.04f*Mathf.Sin(Time.time*11):1.04f:.9f);
        var spot=new Rect(x-size,y-size,size*2,size*2);
        if(on){GUI.color=new Color(0,0,0,.3f);GUI.DrawTexture(new Rect(spot.x,spot.y+7,spot.width,spot.height),bombStickKnob);}
        GUI.color=on?Color.white:new Color(.22f,.28f,.45f,.72f);GUI.DrawTexture(spot,bombStickKnob);
        GUI.color=Color.white;
        var ink=on?new Color(.16f,.07f,.02f):new Color(1,1,1,.8f);
        Label(new Rect(x-90,y-(under==null?24:38),180,48),label,font,ink);
        if(under!=null)Label(new Rect(x-90,y+2,180,40),under,24,Color.white);
    }
    float BombHit(float r)=>Time.unscaledTime-bombPassHit<.12f?r*.92f:r;
    // Pass: faint while nobody is close, lit when a press would pass it.
    void DrawBombPass(){
        bool on=bomb.PassTo>=0;
        BombButton((float)bombTouch.right-BombTouch.PassX,BombTouch.PassY,BombHit(BombTouch.PassR),on,true,"Pass",on?34:27);
    }
    // Dodge, in the same place for runners without the Joker. It throbs when a holder is close.
    void DrawBombDodge(){
        int cool=bomb.DodgeCooldown;bool on=cool==0;
        bool close=on&&NearestThreat(out _,out double near)&&near>.7;
        BombButton((float)bombTouch.right-BombTouch.PassX,BombTouch.PassY,BombHit(BombTouch.PassR),on,close,"Dodge",on?32:25,on?null:(cool+999)/1000+" s");
    }
    void BombRoll(int seat){
        runners[seat].Dodge();BombSound(bombWhoosh,seat==bomb.me?.9f:.45f);
        BombBurst(runners[seat].Position+Vector3.up*.15f,6,new[]{Sand,Tent2});
    }
    // One line of news in the middle of the screen: who dodged, whose pie did it, the last two.
    string bombSay;
    float bombSayAt=-9;
    bool bombSayMine;
    Color bombSayTint;
    static readonly Rect BombSayBox=new Rect(360,150,560,50);
    bool BombSaying=>bombSay!=null&&Time.time-bombSayAt<2.4f;
    void BombSay(string line,Color tint,bool mine){
        // News about you is never pushed out by news about others.
        if(BombSaying&&bombSayMine&&!mine)return;
        bombSay=line;bombSayAt=Time.time;bombSayMine=mine;bombSayTint=tint;
    }
    void DrawBombSay(){
        if(!BombSaying)return;
        float age=Time.time-bombSayAt,show=Mathf.Clamp01((2.4f-age)/.3f),pop=reduce?0:Mathf.Clamp01(1-age/.15f)*8;
        Box(new Rect(BombSayBox.x-pop,BombSayBox.y-pop/2,BombSayBox.width+pop*2,BombSayBox.height+pop),new Color(.05f,.03f,.1f,.78f*show));
        Label(BombSayBox,bombSay,25,new Color(bombSayTint.r,bombSayTint.g,bombSayTint.b,show));
    }
    string BombName(int seat)=>bomb.match.players[seat].name;
    void BombMissed(BombEvent e){
        bool mine=e.a==bomb.me,dodged=e.b==bomb.me;
        BombSound(bombThump,mine||dodged?.9f:.4f);
        if(mine)BombSay(e.b>=0?BombName(e.b)+" dodged it!":"Missed!",AimRed*.4f+Color.white*.6f,true);
        else if(dodged){BombSay("You dodged "+BombName(e.a)+"!",JokerGreen,true);Cheer(.8f);}
    }
    void BombAssist(BombEvent e){
        string thing=e.x>.5?" peel":" pie",who=e.b==bomb.me?"you":BombName(e.b);
        bool mine=e.a==bomb.me;
        BombSay((mine?"Your":BombName(e.a)+"'s")+thing+" got "+who+"!"+(mine?"   +1 point":""),mine?Gold:Color.white,mine||e.b==bomb.me);
        Cheer(.7f);
    }
    // The ring wall, in sixty pieces.
    void BombWall(Transform parent){
        float ring=(float)bomb.match.arena.ring;bool circus=bomb.match.arena.id=="circus";
        for(int i=0;i<60;i++){
            float ang=i*Mathf.PI*2/60;
            BombShape(parent,new Vector3(Mathf.Cos(ang)*(ring+.25f),.35f,Mathf.Sin(ang)*(ring+.25f)),new Vector3(.35f,.7f,ring*2*Mathf.PI/60+.05f),
                circus?(i%2==0?Tent1:Tent2):Chalk).localRotation=Quaternion.Euler(0,-ang*Mathf.Rad2Deg,0);
        }
    }
    // For the last two a second wall slides in from the first, and the floor behind it goes dark.
    Mesh bombDark;
    Renderer bombDarkness;
    Vector3[] bombDarkAt;
    void CloseRing(){
        float ring=(float)bomb.match.arena.ring,edge=(float)bomb.match.edge;
        bool on=edge<ring-.01f;
        if(on&&!bombClosing){
            bombClosing=BombGroup("Closing wall",bombRoot);BombWall(bombClosing);BombMerge(bombClosing);
            bombDark=BombFlat("Closed floor",.5f,1,1);bombDark.MarkDynamic();bombDark.bounds=new Bounds(Vector3.zero,Vector3.one*99);bombDarkAt=bombDark.vertices;
            bombDarkness=BombGlow("Closed floor",bombDark,Vector3.up*.3f,new Color(.1f,.03f,.14f,.74f));
        }
        if(!bombClosing)return;
        bombClosing.gameObject.SetActive(on);bombDarkness.gameObject.SetActive(on);
        if(!on)return;
        bombClosing.localScale=new Vector3(edge/ring,1.02f,edge/ring);
        for(int i=0;i<bombDarkAt.Length;i++)bombDarkAt[i]=bombDarkAt[i].normalized*(i%2==0?ring+.1f:edge+.3f);
        bombDark.vertices=bombDarkAt;
    }
    // The Throw pad, in the joystick's place, and the choice of pie or peel under the other thumb.
    void DrawBombThrow(){
        int cool=bomb.ThrowCooldown;bool on=cool==0&&!bombTouch.cancelling;
        const float ring=BombTouch.ThrowR;
        float right=(float)bombTouch.right,x=(float)bombTouch.baseX,y=(float)bombTouch.baseY;
        GUI.color=new Color(1,1,1,bombTouch.running?1:.78f);
        GUI.DrawTexture(new Rect(x-ring,y-ring,ring*2,ring*2),bombStickRing);
        BombButton(x+(float)bombTouch.knobX*(ring-30),y-(float)bombTouch.knobY*(ring-30),68,on,!bombTouch.running,bombTouch.cancelling?"Cancel":"Throw",on?32:24,cool==0?null:(cool+999)/1000+" s");
        BombButton(right-BombTouch.PickX,BombTouch.PieY,BombTouch.PickR,bombToss=="pie",false,"Pie",24);
        BombButton(right-BombTouch.PickX,BombTouch.PeelY,BombTouch.PickR,bombToss=="peel",false,"Peel",24);
    }
    // The path of a throw: higher the further it goes.
    static Vector3 BombArc(Vector3 from,Vector3 to,float u){
        var flat=to-from;flat.y=0;
        return Vector3.Lerp(from,to,u)+Vector3.up*(Mathf.Sin(u*Mathf.PI)*(1.2f+.15f*flat.magnitude));
    }
    // While you aim: a dotted path from your hand to a ring as wide as what it will hit.
    const int AimDots=18,DotSides=12,DotPoints=DotSides+1;
    Material bombAimPaint;
    Transform bombAimRing;
    Renderer bombAimEdge,bombAimFill,bombAimPath;
    Mesh bombAimMesh;
    Vector3[] bombAimAt;
    void DrawAim(){
        var me=runners[bomb.me];
        bool on=bombAiming&&!me.Flying&&bombOut>=OutFlight;
        me.Look=on?bombAim:(Vector3?)null;
        if(on&&!bombAimRing)BuildAim();
        if(!bombAimRing)return;
        bombAimRing.gameObject.SetActive(on);bombAimPath.gameObject.SetActive(on);
        if(!on)return;
        bool ready=bomb.ThrowCooldown==0;
        var tint=ready?AimRed:new Color(.25f,.2f,.3f,.55f);
        float wide=(float)(bombToss=="pie"?BombRules.PieRadius:BombRules.PeelRadius);
        bombAimRing.localPosition=bombAim+Vector3.up*(BombFloor(bombAim.x,bombAim.z)+.05f);
        bombAimRing.localScale=Vector3.one*(wide*(ready&&!reduce?1+.05f*Mathf.Sin(Time.time*6):1));
        BombTint(bombAimEdge,tint);BombTint(bombAimFill,new Color(tint.r,tint.g,tint.b,tint.a*.3f));BombTint(bombAimPath,tint);
        // Dots face the camera and march towards the target.
        var from=me.Position+Vector3.up*1.7f;var view=bombCam.transform.localRotation;
        float march=ready&&!reduce?Mathf.Repeat(Time.time*1.6f,1):0;
        for(int i=0;i<AimDots;i++){
            float u=(i+march)/AimDots,size=.13f*Mathf.Clamp01(u*8);
            var at=BombArc(from,bombAimRing.localPosition,u);
            bombAimAt[i*DotPoints]=at;
            for(int k=0;k<DotSides;k++){float a=k*Mathf.PI*2/DotSides;bombAimAt[i*DotPoints+k+1]=at+view*new Vector3(Mathf.Cos(a)*size,Mathf.Sin(a)*size,0);}
        }
        bombAimMesh.vertices=bombAimAt;
    }
    static readonly Color AimRed=new Color(.93f,.07f,.25f,.95f);
    void BuildAim(){
        bombAimRing=BombGroup("Aim",bombRoot);
        bombAimEdge=BombGlow("Edge",BombFlat("Aim edge",.84f,1,1),Vector3.zero,AimRed);bombAimEdge.transform.SetParent(bombAimRing,false);
        bombAimFill=BombGlow("Fill",BombFlat("Aim fill",0,1,1),Vector3.zero,AimRed);bombAimFill.transform.SetParent(bombAimRing,false);
        bombAimAt=new Vector3[AimDots*DotPoints];
        var up=new Vector3[bombAimAt.Length];var uv=new Vector2[bombAimAt.Length];var tri=new int[AimDots*DotSides*3];
        for(int i=0;i<up.Length;i++){up[i]=Vector3.up;uv[i]=Vector2.up;}
        for(int i=0;i<AimDots;i++)for(int k=0;k<DotSides;k++){int p=(i*DotSides+k)*3,c=i*DotPoints;tri[p]=c;tri[p+1]=c+1+(k+1)%DotSides;tri[p+2]=c+1+k;}
        bombAimMesh=new Mesh{name="Aim path",vertices=bombAimAt,normals=up,uv=uv,triangles=tri,bounds=new Bounds(Vector3.zero,Vector3.one*99)};
        bombAimMesh.MarkDynamic();bombMeshes.Add(bombAimMesh);
        bombAimPath=BombGlow("Path",bombAimMesh,Vector3.zero,AimRed);
        // Shows through curtains and the pole, so you never lose your aim.
        if(!bombAimPaint){bombAimPaint=new Material(bombGlowFlat){renderQueue=3010};bombAimPaint.SetFloat("_Test",(float)UnityEngine.Rendering.CompareFunction.Always);}
        bombAimEdge.sharedMaterial=bombAimFill.sharedMaterial=bombAimPath.sharedMaterial=bombAimPaint;
    }
    // One soft shadow per runner. Drawn right after the solid scenery: a
    // see-through pass of their own would cost more than the shadows do.
    Material bombShade;
    Transform BombShade(){
        if(!bombShade){bombShade=new Material(Resources.Load<Shader>("BombGlow")){color=new Color(.1f,.04f,.06f,.55f),renderQueue=2450};bombShade.SetFloat("_Soft",0);}
        if(!bombShadeMesh)bombShadeMesh=BombFlat("Shadow",0,1,0);
        var t=BombGroup("Shadow",bombRoot);
        t.gameObject.AddComponent<MeshFilter>().sharedMesh=bombShadeMesh;t.gameObject.AddComponent<MeshRenderer>().sharedMaterial=bombShade;
        return t;
    }
    Mesh bombShadeMesh;
    // The height of whatever stands at this spot: a trampoline, the carousel's deck or the sand.
    float BombFloor(double x,double z){
        var a=bomb.match.arena;
        if(bomb.match.twist!="tracks")foreach(var pad in a.pads)if((x-pad.x)*(x-pad.x)+(z-pad.z)*(z-pad.z)<1)return .25f;
        return a.carousel&&x*x+z*z<a.carouselRadius*a.carouselRadius?.18f:0;
    }
    static Texture2D ArrowTexture(){
        const int n=96;
        var t=new Texture2D(n,n,TextureFormat.RGBA32,false){wrapMode=TextureWrapMode.Clamp};
        var px=new Color[n*n];
        for(int y=0;y<n;y++)for(int x=0;x<n;x++){
            // A broad arrowhead pointing up, with a shallow notch below.
            float u=Mathf.Abs((x+.5f)/n-.5f)*2,v=(y+.5f)/n;
            float outer=(1-v)*.95f-u,notch=(.24f-v)*2.4f-u;
            float a=Mathf.Clamp01(outer*n*.35f)*(1-Mathf.Clamp01(notch*n*.35f));
            px[y*n+x]=new Color(1,1,1,a);
        }
        t.SetPixels(px);t.Apply(false,true);return t;
    }
    // An arrow towards each Joker you cannot see, growing as it closes in.
    void DrawBombDanger(){
        var m=bomb.match;
        if(!bomb.Me.alive)return;
        var me=bomb.Place(bomb.me);
        foreach(var j in m.jokers){
            if(!BombLook.Threatens(m,j,bomb.me,bomb.Now)||Unlit(j.holder))continue;
            var (x,z)=bomb.Place(j.holder);
            var seen=bombCam.WorldToViewportPoint(bombRoot.TransformPoint(ArenaPoint(x,z,1.6f)));
            if(seen.z>0&&seen.x>.02f&&seen.x<.98f&&seen.y>.02f&&seen.y<.9f)continue;
            var (bearing,near)=BombLook.Danger(me.x,me.z,x,z,bombYaw);
            float a=(float)bearing*Mathf.Deg2Rad,n=(float)near;
            float size=Mathf.Lerp(62,120,n)*(reduce?1:1+.12f*n*Mathf.Sin(Time.time*(5+12*n)));
            var at=new Vector2(640+Mathf.Sin(a)*400,430-Mathf.Cos(a)*235);
            // Never under the thumb.
            var stick=new Vector2((float)bombTouch.baseX,(float)bombTouch.baseY);var off=at-stick;float clear=BombTouch.Radius+size*.72f;
            if(off.magnitude<clear)at=stick+(off.sqrMagnitude>1?off.normalized:Vector2.up)*clear;
            var old=GUI.matrix;
            GUI.matrix=old*Matrix4x4.TRS(at,Quaternion.Euler(0,0,(float)bearing),Vector3.one);
            GUI.color=new Color(.08f,.03f,.1f,.9f);GUI.DrawTexture(new Rect(-size/2-9,-size/2-11,size+18,size+18),bombArrow);
            GUI.color=Color.Lerp(new Color(1,.82f,.25f,1),new Color(1,.2f,.14f,1),n);GUI.DrawTexture(new Rect(-size/2,-size/2,size,size),bombArrow);
            GUI.color=Color.white;GUI.matrix=old;
        }
    }
    // The holder's fuse: three lamps and a word, never a countdown.
    void DrawBombMood(BombJoker j,long now){
        int mood=BombLook.Mood(j.Heat(now));
        bool caught=now<j.passedAt+BombRules.CatchFreeze;
        Color[] lamp={JokerGreen,new Color(1,.68f,.2f),new Color(1,.25f,.15f)};
        bool blink=mood==2&&!reduce&&Mathf.Repeat(Time.time*5,1)>.55f;
        Box(new Rect(446,80,388,58),new Color(0,0,0,.5f));
        for(int i=0;i<3;i++)Box(new Rect(454+i*126,86,120,16),i<=mood?blink?Color.white:lamp[mood]:new Color(1,1,1,.16f));
        Label(new Rect(446,104,388,32),caught?"Caught! Hold on…":BombLook.Moods[mood],20,caught?Color.white:lamp[mood]);
    }
}
#endif
