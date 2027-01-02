#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

// Museum Hide and Seek in 3D: the test rooms or the museum at night, its
// exhibits and treasures, the thieves and guards, torches, camera and HUD.
// Included in the Grand Con and arcade players.
public sealed partial class PartyTable {
    HuntScene hunt;
    Transform huntRoot;
    Camera huntCam;
    readonly Dictionary<(Color,float,float),Material> huntPaint=new();
    readonly List<Object> huntMade=new();
    readonly Dictionary<int,Transform> huntProps=new();
    readonly Dictionary<int,Transform> huntLoot=new();
    readonly List<(Transform beams,int door)> huntLasers=new();
    readonly List<(Transform t,float born,float life,Vector3 v)> huntBits=new();
    readonly Material[] huntPrints=new Material[8];
    HuntGuest[] guests;
    float huntYaw,huntPitch=24,huntBack=5,huntAlarm,huntBeat;
    Vector2 huntStick,huntOld;
    bool huntDragging;
    int huntSeen;
    string huntNews;
    float huntNewsAt;
    AudioSource huntAudio;
    AudioClip huntBell,huntPuff,huntChime,huntCaught,huntHeart,huntZap;
    readonly Vector4[] torchAt=new Vector4[8],torchAim=new Vector4[8],torchRoom=new Vector4[8],lampAt=new Vector4[8],doorAt=new Vector4[12];
    readonly List<HuntTags.Tag> huntTags=new();
    readonly List<(float x,float y,float w,float h)> huntPanels=new();
    static readonly Color HuntGold=new Color(.93f,.7f,.28f),HuntMarble=new Color(.88f,.87f,.9f),HuntNight=new Color(.16f,.19f,.3f),
        HuntWood=new Color(.34f,.2f,.12f),HuntRed=new Color(1,.16f,.12f),HuntThief=new Color(.72f,.5f,1f),HuntGuard=new Color(.36f,.72f,1f);
    static readonly Rect HuntButton=new Rect(880,664,370,84);
    const float HuntWallHeight=3.2f;

    Material HuntPaint(Color tint,float polish=.15f,float glow=0){
        if(!huntPaint.TryGetValue((tint,polish,glow),out var paint)){
            paint=new Material(Resources.Load<Shader>("Museum/HuntStone")){color=tint,enableInstancing=true};
            paint.SetFloat("_Polish",polish);paint.SetFloat("_Glow",glow);
            huntPaint.Add((tint,polish,glow),paint);
        }
        return paint;
    }
    Transform HuntPart(Transform parent,PrimitiveType type,Vector3 at,Vector3 size,Material paint){
        var o=GameObject.CreatePrimitive(type);
        Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);o.transform.localPosition=at;o.transform.localScale=size;
        o.GetComponent<Renderer>().sharedMaterial=paint;
        return o.transform;
    }
    Transform HuntBlock(Transform parent,Vector3 at,Vector3 size,Color tint,float polish=.15f)=>HuntPart(parent,PrimitiveType.Cube,at,size,HuntPaint(tint,polish));
    Transform HuntRod(Transform parent,Vector3 at,float wide,float tall,Color tint,float polish=.15f)=>HuntPart(parent,PrimitiveType.Cylinder,at,new Vector3(wide,tall/2,wide),HuntPaint(tint,polish));
    Transform HuntBall(Transform parent,Vector3 at,Vector3 size,Color tint,float polish=.15f)=>HuntPart(parent,PrimitiveType.Sphere,at,size,HuntPaint(tint,polish));
    static Vector3 HuntPoint(double x,double z,float y=0)=>new Vector3((float)x,y,(float)z);
    AudioClip HuntClip(string name,float[] s){var c=AudioClip.Create(name,s.Length,1,HuntSounds.Rate,false);c.SetData(s,0);return c;}
    void HuntSound(AudioClip clip,float volume){if(huntAudio&&clip&&!muted&&!privacy.Hidden)huntAudio.PlayOneShot(clip,volume);}

    void BuildHunt(){
        var mu=hunt.match.museum;
        bool grand=mu.id=="museum";
        huntRoot=new GameObject("Museum at night").transform;
        huntRoot.position=new Vector3(0,3000,0);
        huntCam=new GameObject("Museum camera").AddComponent<Camera>();
        huntCam.transform.SetParent(huntRoot,false);
        huntCam.clearFlags=CameraClearFlags.SolidColor;huntCam.depth=cam.depth+1;
        huntCam.fieldOfView=62;huntCam.nearClipPlane=.1f;huntCam.farClipPlane=90;
        huntCam.backgroundColor=new Color(.012f,.018f,.045f);
        // Floors: dark marble slabs at night, chalk-grey squares in the test rooms.
        for(int i=0;i<mu.areas.Length;i++){
            var a=mu.areas[i];
            bool hall=i==mu.hall;
            var tint=grand?(hall?new Color(.34f,.3f,.3f):RoomTone(i)):hall?new Color(.5f,.53f,.58f):new Color(.58f,.6f,.66f);
            var floor=new Material(HuntPaint(tint,grand?.5f:.1f));
            floor.SetFloat("_Tile",grand?1.3f:1);huntMade.Add(floor);
            HuntPart(huntRoot,PrimitiveType.Cube,HuntPoint(a.x,a.z,-.05f),new Vector3((float)(a.x1-a.x0),.1f,(float)(a.z1-a.z0)),floor);
        }
        foreach(var w in mu.walls){
            float wide=(float)(w.x1-w.x0),deep=(float)(w.z1-w.z0);
            var at=HuntPoint((w.x0+w.x1)/2,(w.z0+w.z1)/2);
            HuntBlock(huntRoot,at+Vector3.up*HuntWallHeight/2,new Vector3(wide,HuntWallHeight,deep),grand?new Color(.23f,.27f,.4f):new Color(.66f,.69f,.75f),.08f);
            if(!grand)continue;
            // Dark panelling with a gold rail and a gold edge along the top.
            HuntBlock(huntRoot,at+Vector3.up*.5f,new Vector3(wide+.06f,1,deep+.06f),new Color(.2f,.13f,.12f),.3f);
            HuntBlock(huntRoot,at+Vector3.up*1.03f,new Vector3(wide+.1f,.06f,deep+.1f),HuntGold,.8f);
            HuntBlock(huntRoot,at+Vector3.up*(HuntWallHeight+.04f),new Vector3(wide+.1f,.1f,deep+.1f),HuntGold,.8f);
        }
        for(int k=0;k<mu.doors.Length;k++){
            var d=mu.doors[k];
            var frame=new GameObject("Door").transform;frame.SetParent(huntRoot,false);
            frame.localPosition=HuntPoint(d.x,d.z);
            // Local x runs along the wall.
            frame.localRotation=Quaternion.Euler(0,d.v?90:0,0);
            float half=(float)HuntRules.Door;
            var trim=grand?HuntGold:new Color(.95f,.75f,.3f);
            foreach(int s in new[]{-1,1})HuntBlock(frame,new Vector3(s*(half-.1f),1.3f,0),new Vector3(.12f,2.6f,.4f),trim,.6f);
            HuntBlock(frame,new Vector3(0,2.62f,0),new Vector3(half*2,.14f,.4f),trim,.6f);
            HuntBlock(frame,new Vector3(0,2.95f,0),new Vector3(half*2,.56f,.3f),grand?new Color(.23f,.27f,.4f):new Color(.66f,.69f,.75f),.08f);
            if(d.laser){
                var beams=new GameObject("Lasers").transform;beams.SetParent(frame,false);
                for(int i=0;i<4;i++){
                    float y=.3f+i*.5f;
                    foreach(int s in new[]{-1,1})HuntBlock(frame,new Vector3(s*(half-.2f),y,0),new Vector3(.12f,.12f,.16f),new Color(.1f,.1f,.12f),.5f);
                    HuntPart(beams,PrimitiveType.Cube,new Vector3(0,y,0),new Vector3(half*2-.4f,.035f,.035f),HuntPaint(HuntRed,0,1));
                }
                huntLasers.Add((beams,k));
            }
        }
        for(int i=0;i<mu.rooms;i++){
            var a=mu.areas[i];
            // The plinth each treasure stands on.
            HuntRod(huntRoot,HuntPoint(a.x,a.z,.06f),1.3f,.12f,HuntGold,.8f);
            HuntRod(huntRoot,HuntPoint(a.x,a.z,.42f),.95f,.72f,grand?new Color(.16f,.13f,.2f):HuntMarble,.5f);
            HuntRod(huntRoot,HuntPoint(a.x,a.z,.8f),1.06f,.08f,HuntGold,.8f);
            if(!grand)continue;
            // Moonlight through the skylight, and a hanging lamp over the plinth.
            var moon=HuntBeam("Moonlight",HuntFan(2.3f,.5f),new Color(.55f,.68f,1,.13f),huntRoot);
            moon.localPosition=HuntPoint(a.x+(i%3-1)*1.2+2.4,a.z+(i<3?1.6:-1.6),.02f);
            HuntRod(huntRoot,HuntPoint(a.x,a.z,3.5f),.5f,.18f,HuntGold,.8f);
            HuntPart(huntRoot,PrimitiveType.Sphere,HuntPoint(a.x,a.z,3.36f),new Vector3(.34f,.2f,.34f),HuntPaint(new Color(1,.86f,.55f),0,1));
        }
        if(grand){
            // A long red carpet and columns down the Grand Hall.
            var hall=mu.areas[mu.hall];
            HuntBlock(huntRoot,HuntPoint(hall.x,hall.z,.006f),new Vector3((float)(hall.x1-hall.x0)-2,.012f,1.7f),new Color(.5f,.06f,.1f),0);
            foreach(int s in new[]{-1,1})HuntBlock(huntRoot,HuntPoint(hall.x,hall.z+s*.9,.008f),new Vector3((float)(hall.x1-hall.x0)-2,.014f,.08f),HuntGold,.6f);
            for(int i=0;i<4;i++)foreach(int s in new[]{-1,1}){
                // Half columns set into the wall, outside the walking space.
                var at=HuntPoint(-16.25+i*6.5+(i>=2?6.5:0),s*2.42);
                HuntRod(huntRoot,at+Vector3.up*1.6f,.3f,3.2f,HuntMarble,.5f);
                HuntRod(huntRoot,at+Vector3.up*3.1f,.42f,.2f,HuntGold,.8f);
                HuntRod(huntRoot,at+Vector3.up*.1f,.42f,.2f,HuntGold,.8f);
            }
        }
        guests=new HuntGuest[hunt.match.players.Length];
        for(int i=0;i<guests.Length;i++){
            guests[i]=new HuntGuest(hunt.match.players[i].actor,huntRoot);
            guests[i].torch=HuntTorch(guests[i].root);
            guests[i].beam=HuntBeam("Torch beam",HuntCone(),new Color(1,.93f,.7f,.1f),guests[i].root);
            guests[i].ring=HuntBeam("Team ring",HuntRing(),HuntThief,guests[i].root);
        }
        var me=hunt.Me;
        huntYaw=Mathf.Atan2((float)me.fx,(float)me.fz)*Mathf.Rad2Deg;
        huntBack=5;huntAlarm=0;huntNews=null;
        huntSeen=hunt.match.events.Count>0?hunt.match.events[hunt.match.events.Count-1].seq:0;
        if(!huntAudio){
            huntAudio=gameObject.AddComponent<AudioSource>();huntAudio.playOnAwake=false;huntAudio.spatialBlend=0;
            huntBell=HuntClip("Museum alarm",HuntSounds.Alarm());huntPuff=HuntClip("Disguise",HuntSounds.Puff());
            huntChime=HuntClip("Treasure",HuntSounds.Chime());huntCaught=HuntClip("Caught",HuntSounds.Caught());
            huntHeart=HuntClip("Heartbeat",HuntSounds.Heart());huntZap=HuntClip("Laser",HuntSounds.Zap());
        }
    }
    static Color RoomTone(int room)=>(room%6) switch {
        0=>new Color(.3f,.34f,.4f),1=>new Color(.42f,.24f,.28f),2=>new Color(.24f,.36f,.34f),
        3=>new Color(.32f,.3f,.27f),4=>new Color(.26f,.3f,.44f),_=>new Color(.38f,.3f,.38f)};
    // --- Meshes for soft light. texcoord.y is how bright each corner is. ---
    Mesh HuntMesh(string name,Vector3[] v,Vector2[] uv,int[] tri){
        var mesh=new Mesh{name=name,vertices=v,uv=uv,triangles=tri};
        mesh.RecalculateNormals();mesh.RecalculateBounds();huntMade.Add(mesh);
        return mesh;
    }
    Mesh HuntCone(){
        const int n=20;
        var v=new Vector3[n+1];var uv=new Vector2[n+1];var tri=new int[n*3];
        uv[0]=new Vector2(0,1);
        // One metre long. The rule's cone has a cosine of .88, about half a metre wide per metre.
        for(int i=0;i<n;i++){
            float a=i*Mathf.PI*2/n;
            v[i+1]=new Vector3(Mathf.Cos(a)*.42f,Mathf.Sin(a)*.3f,1);
            tri[i*3]=0;tri[i*3+1]=i+1;tri[i*3+2]=(i+1)%n+1;
        }
        return HuntMesh("Torch cone",v,uv,tri);
    }
    Mesh HuntRing(){
        const int n=28;
        var v=new Vector3[n*2];var uv=new Vector2[n*2];var tri=new int[n*6];
        for(int i=0;i<n;i++){
            float a=i*Mathf.PI*2/n;
            v[i*2]=new Vector3(Mathf.Cos(a)*.42f,0,Mathf.Sin(a)*.42f);v[i*2+1]=new Vector3(Mathf.Cos(a)*.56f,0,Mathf.Sin(a)*.56f);
            uv[i*2]=uv[i*2+1]=new Vector2(0,1);
            int b=(i+1)%n,k=i*6;
            tri[k]=i*2;tri[k+1]=b*2;tri[k+2]=i*2+1;tri[k+3]=i*2+1;tri[k+4]=b*2;tri[k+5]=b*2+1;
        }
        return HuntMesh("Team ring",v,uv,tri);
    }
    // A leaning window of moonlight on the floor, bright in the middle.
    Mesh HuntFan(float size,float lean){
        var v=new List<Vector3>();var uv=new List<Vector2>();var tri=new List<int>();
        for(int gx=0;gx<2;gx++)for(int gz=0;gz<2;gz++){
            int at=v.Count;
            float x0=(gx-1)*size/2+.06f,x1=gx*size/2-.06f,z0=(gz-1)*size*.75f+.06f,z1=gz*size*.75f-.06f;
            foreach(var p in new[]{new Vector2(x0,z0),new Vector2(x1,z0),new Vector2(x1,z1),new Vector2(x0,z1)}){v.Add(new Vector3(p.x+p.y*lean,0,p.y));uv.Add(new Vector2(0,1));}
            tri.AddRange(new[]{at,at+2,at+1,at,at+3,at+2});
        }
        return HuntMesh("Moonlight",v.ToArray(),uv.ToArray(),tri.ToArray());
    }
    Transform HuntBeam(string name,Mesh mesh,Color tint,Transform parent){
        var o=new GameObject(name);
        o.transform.SetParent(parent,false);
        o.AddComponent<MeshFilter>().sharedMesh=mesh;
        var paint=new Material(Resources.Load<Shader>("Museum/HuntBeam")){color=tint};huntMade.Add(paint);
        o.AddComponent<MeshRenderer>().sharedMaterial=paint;
        return o.transform;
    }
    Transform HuntTorch(Transform parent){
        var t=new GameObject("Torch").transform;t.SetParent(parent,false);
        t.localPosition=new Vector3(.36f,.62f,.3f);
        HuntPart(t,PrimitiveType.Cylinder,Vector3.zero,new Vector3(.11f,.16f,.11f),HuntPaint(new Color(.12f,.12f,.15f),.6f)).localRotation=Quaternion.Euler(90,0,0);
        HuntPart(t,PrimitiveType.Sphere,new Vector3(0,0,.18f),new Vector3(.17f,.17f,.08f),HuntPaint(new Color(1,.97f,.82f),0,1));
        return t;
    }
    // --- Exhibits. The id picks the colours, for the real thing and a disguise alike. ---
    Transform HuntExhibit(HuntProp o){
        var t=new GameObject("Exhibit").transform;t.SetParent(huntRoot,false);
        t.localRotation=Quaternion.Euler(0,o.yaw*45,0);
        int look=o.id%4;
        switch(o.kind){
            case 0:{ // A marble figure on a block.
                var stone=look%2==0?HuntMarble:new Color(.72f,.76f,.72f);
                HuntBlock(t,new Vector3(0,.16f,0),new Vector3(.84f,.32f,.84f),new Color(.3f,.3f,.36f),.4f);
                HuntRod(t,new Vector3(0,.7f,0),.5f,.78f,stone,.4f);
                HuntBall(t,new Vector3(0,1.2f,0),new Vector3(.56f,.62f,.4f),stone,.4f);
                HuntBall(t,new Vector3(0,1.68f,0),new Vector3(.3f,.36f,.32f),stone,.4f);
                HuntRod(t,new Vector3(-.28f,1.16f,.06f),.13f,.56f,stone,.4f).localRotation=Quaternion.Euler(0,0,look<2?-16:-40);
                HuntRod(t,new Vector3(.3f,1.34f,.1f),.13f,.56f,stone,.4f).localRotation=Quaternion.Euler(0,0,look<2?130:24);
                break;}
            case 1:{ // A tall painted vase.
                var body=new[]{new Color(.12f,.34f,.62f),new Color(.62f,.2f,.16f),new Color(.12f,.45f,.38f),new Color(.8f,.72f,.5f)}[look];
                HuntRod(t,new Vector3(0,.1f,0),.74f,.2f,new Color(.3f,.3f,.36f),.4f);
                HuntRod(t,new Vector3(0,.3f,0),.34f,.24f,body,.6f);
                HuntBall(t,new Vector3(0,.82f,0),new Vector3(.8f,.98f,.8f),body,.6f);
                HuntRod(t,new Vector3(0,.86f,0),.815f,.1f,HuntGold,.8f);
                HuntRod(t,new Vector3(0,1.36f,0),.3f,.3f,body,.6f);
                HuntRod(t,new Vector3(0,1.52f,0),.46f,.06f,HuntGold,.8f);
                foreach(int s in new[]{-1,1})HuntBall(t,new Vector3(s*.36f,1.2f,0),new Vector3(.1f,.34f,.14f),HuntGold,.8f);
                break;}
            case 2:{ // A framed painting on an easel.
                foreach(int s in new[]{-1,1})HuntBlock(t,new Vector3(s*.3f,.62f,-.06f),new Vector3(.07f,1.3f,.07f),HuntWood).localRotation=Quaternion.Euler(0,0,s*9);
                HuntBlock(t,new Vector3(0,.6f,-.3f),new Vector3(.07f,1.34f,.07f),HuntWood).localRotation=Quaternion.Euler(20,0,0);
                HuntBlock(t,new Vector3(0,.55f,.05f),new Vector3(.8f,.07f,.16f),HuntWood);
                var frame=new GameObject("Picture").transform;frame.SetParent(t,false);
                frame.localPosition=new Vector3(0,1.14f,.02f);frame.localRotation=Quaternion.Euler(-8,0,0);
                HuntBlock(frame,Vector3.zero,new Vector3(1.06f,1.02f,.08f),HuntGold,.8f);
                HuntPart(frame,PrimitiveType.Quad,new Vector3(0,0,.056f),new Vector3(.88f,.84f,1),HuntPrint(look*2%8)).localRotation=Quaternion.Euler(0,180,0);
                HuntBlock(frame,new Vector3(0,0,.041f),new Vector3(.9f,.86f,.02f),new[]{new Color(.13f,.2f,.3f),new Color(.28f,.11f,.15f),new Color(.1f,.24f,.2f),new Color(.24f,.18f,.3f)}[look%4]);
                break;}
            case 3:{ // A suit of armour with a plume.
                var steel=look%2==0?new Color(.62f,.66f,.74f):new Color(.45f,.44f,.5f);
                var plume=new[]{new Color(.75f,.1f,.14f),new Color(.15f,.3f,.7f),new Color(.85f,.65f,.2f),new Color(.2f,.5f,.3f)}[look];
                HuntBlock(t,new Vector3(0,.08f,0),new Vector3(.82f,.16f,.7f),HuntWood);
                foreach(int s in new[]{-1,1}){
                    HuntRod(t,new Vector3(s*.15f,.48f,0),.2f,.66f,steel,.9f);
                    HuntRod(t,new Vector3(s*.38f,1.02f,.04f),.15f,.6f,steel,.9f);
                    HuntBall(t,new Vector3(s*.34f,1.34f,0),Vector3.one*.26f,steel,.9f);
                }
                HuntBall(t,new Vector3(0,1.1f,0),new Vector3(.58f,.68f,.44f),steel,.9f);
                HuntRod(t,new Vector3(0,1.62f,0),.3f,.3f,steel,.9f);
                HuntBlock(t,new Vector3(0,1.62f,.14f),new Vector3(.24f,.04f,.06f),Color.black,0);
                HuntBall(t,new Vector3(0,1.86f,-.05f),new Vector3(.1f,.28f,.36f),plume,0);
                HuntRod(t,new Vector3(.5f,.98f,.12f),.05f,1.8f,HuntWood);
                break;}
            default:{ // A standing globe.
                var sea=new[]{new Color(.16f,.36f,.56f),new Color(.66f,.5f,.3f),new Color(.14f,.42f,.42f),new Color(.3f,.25f,.5f)}[look];
                HuntRod(t,new Vector3(0,.06f,0),.72f,.12f,HuntWood);
                HuntRod(t,new Vector3(0,.4f,0),.14f,.66f,HuntWood);
                HuntBall(t,new Vector3(0,1.14f,0),Vector3.one*.92f,sea,.5f);
                foreach(var land in new[]{new Vector3(.2f,1.3f,.3f),new Vector3(-.26f,1.06f,.26f),new Vector3(.05f,.95f,-.34f),new Vector3(-.2f,1.38f,-.22f)})
                    HuntBall(t,land,new Vector3(.34f,.26f,.24f),new Color(.45f,.55f,.28f),.2f);
                HuntPart(t,PrimitiveType.Cylinder,new Vector3(0,1.14f,0),new Vector3(1.08f,.02f,1.08f),HuntPaint(HuntGold,.8f)).localRotation=Quaternion.Euler(0,0,24);
                break;}
        }
        return t;
    }
    // One cut-out from Gallery's treasure art.
    Material HuntPrint(int kind){
        if(!huntPrints[kind]){
            var paint=new Material(HuntPaint(Color.white,.1f));
            var art=Resources.Load<Texture2D>("Museum/loot");
            if(art)paint.mainTexture=art;
            paint.mainTextureScale=new Vector2(.25f,.5f);paint.mainTextureOffset=new Vector2(kind%4*.25f,kind<4?.5f:0);
            huntPrints[kind]=paint;huntMade.Add(paint);
        }
        return huntPrints[kind];
    }
    Transform HuntTreasure(HuntLoot o){
        var t=new GameObject("Treasure").transform;t.SetParent(huntRoot,false);
        var a=hunt.match.museum.areas[o.room];
        t.localPosition=HuntPoint(a.x,a.z,1.42f);
        var paint=new Material(HuntPrint(o.kind));paint.SetFloat("_Glow",.45f);huntMade.Add(paint);
        HuntPart(t,PrimitiveType.Quad,Vector3.zero,Vector3.one*1.05f,paint);
        return t;
    }
    void ClearHunt(){
        if(guests!=null)foreach(var g in guests)g.Dispose();
        guests=null;
        if(huntRoot){huntRoot.gameObject.SetActive(false);Destroy(huntRoot.gameObject);}
        foreach(var paint in huntPaint.Values)Destroy(paint);
        foreach(var made in huntMade)if(made)Destroy(made);
        huntPaint.Clear();huntMade.Clear();huntProps.Clear();huntLoot.Clear();huntLasers.Clear();huntBits.Clear();
        System.Array.Clear(huntPrints,0,huntPrints.Length);
    }
    // --- Input, relative to where the camera looks ---
    void HuntPointer(Vector2 pos,Vector2 delta,bool down,bool up){
        var d=Display();
        var point=new Vector2((pos.x-d.x)/d.scale,(Screen.height-pos.y-d.y)/d.scale);
        if(point.y<72||HuntButton.Contains(point)&&!huntDragging)return;
        if(point.x<320&&point.y>470&&!huntDragging){huntStick=Vector2.ClampMagnitude(new Vector2(point.x-155,638-point.y)/86,1);return;}
        if(down)huntDragging=true;
        if(huntDragging){
            huntYaw+=delta.x*.18f/d.scale;
            huntPitch=Mathf.Clamp(huntPitch-delta.y*.1f/d.scale,10,58);
        }
        if(up)huntDragging=false;
    }
    void HuntAct(){if(hunt.Act())Tap();}
    partial void UpdateHunt(object activity,bool interactive){
        var next=activity as HuntScene;
        if(next!=hunt||next!=null&&guests!=null&&guests.Length!=next.match.players.Length){
            ClearHunt();hunt=next;
            if(hunt!=null)BuildHunt();
        }
        if(hunt==null)return;
        float dt=Mathf.Min(.1f,Time.unscaledDeltaTime);
        huntStick=Vector2.zero;
        if(interactive){
            foreach(var touch in Input.touches)HuntPointer(touch.position,touch.deltaPosition,touch.phase==TouchPhase.Began,touch.phase==TouchPhase.Ended||touch.phase==TouchPhase.Canceled);
            if(Input.touchCount==0){
                Vector2 pos=Input.mousePosition;
                bool down=Input.GetMouseButtonDown(0),held=Input.GetMouseButton(0),up=Input.GetMouseButtonUp(0);
                if(down||held||up)HuntPointer(pos,down?Vector2.zero:pos-huntOld,down,up);
                else huntDragging=false;
                huntOld=pos;
            }
            if(Input.GetKey(KeyCode.Q))huntYaw-=dt*120;
            if(Input.GetKey(KeyCode.E))huntYaw+=dt*120;
            if(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow))huntStick.y++;
            if(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow))huntStick.y--;
            if(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow))huntStick.x++;
            if(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow))huntStick.x--;
            if(Input.GetKeyDown(KeyCode.Space))HuntAct();
        }else huntDragging=false;
        var stick=Vector3.ClampMagnitude(new Vector3(huntStick.x,0,huntStick.y),1);
        var turn=Quaternion.Euler(0,huntYaw,0);
        var motion=turn*stick;var look=turn*Vector3.forward;
        hunt.Frame(motion.x,motion.z,look.x,look.z);
        DrawHuntWorld(dt);
    }
    void DrawHuntWorld(float dt){
        var m=hunt.match;long now=hunt.Now;
        var me=hunt.Me;
        // Players, each guard with a torch.
        int torches=0;
        var (mx,mz)=hunt.Place(hunt.me);
        for(int i=0;i<guests.Length;i++){
            var p=m.players[i];var g=guests[i];
            bool shown=hunt.Shown(i);
            g.root.gameObject.SetActive(shown);
            if(!shown){g.Forget();continue;}
            var (x,z)=hunt.Place(i);
            bool frozen=now<p.frozenUntil||now<p.caughtUntil;
            bool torch=!p.thief&&now>=p.caughtUntil&&m.phase!="finished";
            var aim=i==hunt.me&&!p.thief?Quaternion.Euler(0,huntYaw,0)*Vector3.forward:new Vector3((float)p.fx,0,(float)p.fz);
            g.Walk(HuntPoint(x,z),dt,torch?aim:Vector3.zero,m.phase=="finished"&&p.team==m.winner||m.phase=="halfEnd"&&p.thief,frozen,reduce);
            g.torch.gameObject.SetActive(torch);g.beam.gameObject.SetActive(torch);
            g.ring.gameObject.SetActive(true);
            bool lit=p.thief&&now<p.litUntil;
            g.Tint(lit?HuntRed:frozen&&!p.thief?new Color(.7f,.9f,1,.5f):p.thief?new Color(HuntThief.r,HuntThief.g,HuntThief.b,.55f):new Color(HuntGuard.r,HuntGuard.g,HuntGuard.b,.45f));
            if(!torch)continue;
            // The beam stops at the first wall, as the light and the rule do.
            float reach=(float)HuntRules.Torch;
            double hit=m.museum.Hit(x,z,x+aim.x*reach,z+aim.z*reach);
            g.beam.localPosition=new Vector3(.36f,.62f,.48f);
            g.beam.localRotation=Quaternion.Euler(3,0,0);
            g.beam.localScale=Vector3.one*Mathf.Max(.4f,(float)System.Math.Min(1,hit)*reach-.5f);
            if(torches<torchAt.Length){
                var a=m.museum.areas[m.museum.AreaOf(x,z)];
                var at=huntRoot.position+HuntPoint(x+aim.x*.2f,z+aim.z*.2f,1.05f);
                torchAt[torches]=new Vector4(at.x,at.y,at.z,reach+1.2f);
                var ray=(aim+Vector3.down*.06f).normalized;
                torchAim[torches]=new Vector4(ray.x,ray.y,ray.z,now<p.frozenUntil?.35f+.3f*Mathf.Abs(Mathf.Sin(Time.time*14)):1);
                torchRoom[torches]=new Vector4((float)a.x0,(float)a.z0,(float)a.x1,(float)a.z1);
                torches++;
            }
        }
        // Exhibits, with any thief pretending to be one.
        foreach(var o in m.props){
            if(!huntProps.TryGetValue(o.id,out var t)){t=HuntExhibit(o);huntProps.Add(o.id,t);}
            var (x,z)=hunt.PropPlace(o);
            t.localPosition=HuntPoint(x,z);
        }
        if(huntProps.Count>m.props.Count)foreach(int id in new List<int>(huntProps.Keys))if(!m.props.Exists(o=>o.id==id)){Destroy(huntProps[id].gameObject);huntProps.Remove(id);}
        foreach(var o in m.loot)if(!huntLoot.ContainsKey(o.id))huntLoot.Add(o.id,HuntTreasure(o));
        if(huntLoot.Count>m.loot.Count)foreach(int id in new List<int>(huntLoot.Keys))if(!m.loot.Exists(o=>o.id==id)){Destroy(huntLoot[id].gameObject);huntLoot.Remove(id);}
        foreach(var (beams,door) in huntLasers)beams.gameObject.SetActive(m.LaserOn(door,now));
        HuntNews(now);
        // Camera: behind the player, never through a wall.
        var back=Quaternion.Euler(huntPitch,huntYaw,0)*Vector3.back;
        float flat=new Vector2(back.x,back.z).magnitude,want=5.4f*flat;
        float room=(float)m.museum.CameraRoom(mx,mz,back.x/flat,back.z/flat,want)/flat;
        huntBack=room<huntBack?room:Mathf.MoveTowards(huntBack,room,dt*5);
        var focus=HuntPoint(mx,mz,1.25f);
        var view=huntCam.transform;
        view.localPosition=focus+back*huntBack;
        view.localRotation=Quaternion.Euler(huntPitch,huntYaw,0);
        // Too close to see past: let the camera look through the player or an exhibit.
        if(huntBack<1.2f)guests[hunt.me].root.gameObject.SetActive(false);
        foreach(var t in huntProps.Values){
            var off=t.localPosition-view.localPosition;
            t.gameObject.SetActive(off.x*off.x+off.z*off.z>.8f*.8f||view.localPosition.y>2.4f);
        }
        foreach(var t in huntLoot.Values){
            t.localRotation=Quaternion.Euler(0,huntYaw,0);
            var at=t.localPosition;at.y=1.42f+(reduce?0:.05f*Mathf.Sin(Time.time*2+at.x));t.localPosition=at;
        }
        HuntLights(torches);
        for(int i=huntBits.Count-1;i>=0;i--){
            var (t,born,life,v)=huntBits[i];
            float age=Time.time-born;
            if(age>life){Destroy(t.gameObject);huntBits.RemoveAt(i);continue;}
            t.localPosition+=(v+Vector3.down*6*age)*dt;t.localScale=Vector3.one*.16f*(1-age/life);
        }
        double dread=HuntSounds.Dread(hunt);
        if(dread>0&&Time.time>=huntBeat){HuntSound(huntHeart,.25f+.75f*(float)dread);huntBeat=Time.time+1.15f-.6f*(float)dread;}
    }
    void HuntLights(int torches){
        var mu=hunt.match.museum;
        int lamps=0,doors=Mathf.Min(doorAt.Length,mu.doors.Length);
        var o=huntRoot.position;
        // A warm pool of light marks each plinth that still holds a treasure.
        foreach(var l in hunt.match.loot)if(lamps<lampAt.Length){var a=mu.areas[l.room];lampAt[lamps++]=new Vector4((float)a.x,o.y+2.6f,(float)a.z,3.9f);}
        for(int k=0;k<doors;k++){
            var d=mu.doors[k];float half=(float)HuntRules.Door-.15f;
            doorAt[k]=new Vector4((float)d.x,(float)d.z,d.v?.3f:half,d.v?half:.3f);
        }
        // Thieves' eyes are used to the dark. Guards rely on their torches.
        bool plain=mu.id=="plain";
        float night=hunt.Me.thief||hunt.match.Over?(plain?.72f:.6f):plain?.42f:.3f;
        var moon=new Color(.72f,.8f,1)*night;
        if(huntAlarm>0){
            huntAlarm-=Time.unscaledDeltaTime;
            float pulse=reduce?.35f:.5f+.5f*Mathf.Sin(huntAlarm*12);
            moon+=new Color(.55f,.03f,.02f)*pulse*Mathf.Clamp01(huntAlarm);
        }
        Shader.SetGlobalVectorArray("_HuntTorch",torchAt);Shader.SetGlobalVectorArray("_HuntAim",torchAim);Shader.SetGlobalVectorArray("_HuntArea",torchRoom);
        Shader.SetGlobalVectorArray("_HuntLamp",lampAt);Shader.SetGlobalVectorArray("_HuntDoor",doorAt);
        Shader.SetGlobalVector("_HuntCount",new Vector4(torches,lamps,doors,0));
        Shader.SetGlobalVector("_HuntMoon",new Vector4(moon.r,moon.g,moon.b,1));
    }
    // What happened since the last frame: a line for the players, a sound and a little show.
    void HuntNews(long now){
        var m=hunt.match;
        foreach(var e in m.events){
            if(e.seq<=huntSeen)continue;
            huntSeen=e.seq;
            string Who(int seat)=>seat==hunt.me?"You":m.players[seat].name;
            string Room(int i)=>i>=0&&i<m.museum.areas.Length?m.museum.areas[i].name:"another room";
            void Say(string text){huntNews=text;huntNewsAt=Time.time;}
            switch(e.kind){
                case "hide":case "drop":
                    if(hunt.Me.thief){HuntBurst(HuntPoint(e.x,e.z,.8f),8,HuntMarble,HuntThief);if(e.a==hunt.me)HuntSound(huntPuff,.9f);}
                    break;
                case "steal":
                    Say((e.a==hunt.me||hunt.Me.thief?Who(e.a):"Someone")+" stole a treasure from the "+Room(e.b));
                    HuntBurst(HuntPoint(e.x,e.z,1.4f),22,HuntGold,Color.white);HuntSound(huntChime,.8f);
                    break;
                case "catch":
                    Say(Who(e.a)+" caught "+(e.b==hunt.me?"you":m.players[e.b].name));
                    HuntBurst(HuntPoint(e.x,e.z,1),18,HuntGuard,Color.white);HuntSound(huntCaught,.9f);
                    break;
                case "wrong":
                    Say("False alarm in the "+Room(m.museum.AreaOf(e.x,e.z))+(e.a==hunt.me?". You're frozen":". "+m.players[e.a].name+" is frozen"));
                    huntAlarm=1.6f;HuntSound(huntBell,e.a==hunt.me?.9f:.45f);
                    break;
                case "laser":
                    if(e.a==hunt.me)Say("You tripped a laser. Guards can see you");
                    else if(!hunt.Me.thief)Say("A laser caught a thief in its light");
                    HuntSound(huntZap,.8f);
                    break;
                case "moved":Say("The guarded treasure was moved out of the "+Room(e.a));break;
                case "go":Say(hunt.Me.thief?"The guards are coming in":"Find the thieves");HuntSound(huntChime,.5f);break;
            }
        }
    }
    void HuntBurst(Vector3 at,int count,Color a,Color b){
        if(reduce)count/=3;
        for(int i=0;i<count;i++)
            huntBits.Add((HuntPart(huntRoot,PrimitiveType.Cube,at,Vector3.one*.16f,HuntPaint(i%2==0?a:b,0,.7f)),Time.time,.7f,Random.insideUnitSphere*3+Vector3.up*3));
    }
    partial void DrawHunt(ref bool playing){
        if(hunt==null||guests==null)return;
        playing=true;
        var m=hunt.match;var me=hunt.Me;long now=hunt.Now;
        var d=Display();
        huntPanels.Clear();
        huntPanels.Add((12,78,250,92));huntPanels.Add((1020,78,248,178));huntPanels.Add((0,470,320,330));
        huntPanels.Add((HuntButton.x,HuntButton.y,HuntButton.width,HuntButton.height));huntPanels.Add((390,76,500,70));
        bool blind=hunt.Blind;
        if(blind){
            // Past the edges too, or a wide window lets a guard peek.
            Box(new Rect(-2000,-1000,5280,2800),new Color(.01f,.015f,.04f,1));
            Label(new Rect(240,300,800,70),"Eyes shut. The thieves are hiding",36,Gold);
            Label(new Rect(240,370,800,90),System.Math.Max(0,(m.deadline-now+999)/1000).ToString(),60,Color.white);
            Label(new Rect(240,470,800,80),"Run into a thief to catch them. Check an exhibit if it looks wrong, but a real one rings the alarm and freezes you.",20,Color.white);
        }else HuntNames(d,now);
        TopBar(72);
        if(state.arcade&&Button(new Rect(12,12,110,48),Caption(menu!=null&&menu.game!="arcade"?"Back":"Games"))&&!waiting){Send(-3);return;}
        if(state.leavePlusOne>0&&Button(new Rect(130,12,150,48),state.options[state.leavePlusOne-1])){Send(state.leavePlusOne-1);return;}
        Label(new Rect(290,4,760,36),ClubWords.Banner(hunt.Banner(),language),21,me.thief?new Color(.85f,.72f,1):new Color(.6f,.85f,1));
        Label(new Rect(290,38,760,30),ClubWords.Say(Application.isMobilePlatform||Input.touchSupported?
            "Left stick to move   ·   Drag to look   ·   Tap the gold button to act":"WASD or arrows to move   ·   Drag or Q / E to look   ·   Space for the gold button",language),15,Color.white);
        if(Button(new Rect(1160,12,108,48),Caption("Hide"))){CoverTable();return;}
        // Treasure so far.
        Shade(new Rect(12,78,250,92),new Color(.02f,.04f,.1f,.72f));
        Label(new Rect(12,80,250,26),ClubWords.Say("Half "+m.half+" of 2",language),15,Color.white);
        for(int k=0;k<2;k++){
            int team=k==0?me.team:1-me.team;
            Label(new Rect(20,104+k*30,234,30),ClubWords.Say(hunt.TeamName(team),language)+"    "+m.score[team],20,k==0?Gold:Color.white);
        }
        HuntMap(now);
        if(huntNews!=null&&Time.time-huntNewsAt<3.2f&&!blind){
            Shade(new Rect(390,80,500,34),new Color(.02f,.04f,.1f,.72f));
            Label(new Rect(390,80,500,34),huntNews,18,Color.white);
        }
        if(me.grab>0&&me.thief){
            Box(new Rect(440,600,400,24),new Color(0,0,0,.6f));
            Box(new Rect(442,602,396*Mathf.Clamp01(me.grab/(float)HuntRules.GrabTime),20),Gold);
            Label(new Rect(440,624,400,30),ClubWords.Say("Taking the treasure",language),18,Color.white);
        }
        if(now<me.frozenUntil||now<me.caughtUntil){
            Box(new Rect(0,72,1280,8),HuntGuard);Box(new Rect(0,792,1280,8),HuntGuard);
        }
        if(m.Over){
            Shade(new Rect(290,300,700,150),new Color(.02f,.04f,.1f,.86f));
            Label(new Rect(300,312,680,56),ClubWords.Say(m.Thieves==0?"Every thief was caught":"The thieves held out",language),32,Gold);
            Label(new Rect(300,372,680,60),ClubWords.Say(hunt.TeamName(me.team),language)+" "+m.score[me.team]+"   /   "+ClubWords.Say(hunt.TeamName(1-me.team),language)+" "+m.score[1-me.team],26,Color.white);
            return;
        }
        StickPad(huntStick);
        var (label,ready)=hunt.Action();
        if(label.Length==0)return;
        if(language.index!=0)label=HuntCaption(label);
        if(ready){if(Button(HuntButton,label,true))HuntAct();}
        else{Shade(HuntButton,new Color(.02f,.06f,.14f,.7f));Label(HuntButton,label,18,Color.white);}
    }
    static readonly string[] HuntPropsCn={"雕像","花瓶","画","盔甲","地球仪"};
    static readonly string[] HuntPropsTw={"雕像","花瓶","畫","盔甲","地球儀"};
    string HuntCaption(string label){
        if(label.StartsWith("Step out of the "))return ClubWords.Say("Step out",language);
        bool copy=label.StartsWith("Hide as a ");
        if(!copy&&!label.StartsWith("Check the "))return ClubWords.Say(label,language);
        var props=language.index==1?HuntPropsCn:HuntPropsTw;
        for(int i=0;i<props.Length;i++)if(label.EndsWith(" "+HuntScene.Called(i)))
            return (copy?language.Pick("","变成","變成"):language.Pick("","检查","檢查"))+props[i];
        return label;
    }
    // Names over the players you can see, and over a hidden friend's exhibit.
    void HuntNames(TableDisplay d,long now){
        var m=hunt.match;
        var eye=huntCam.transform.localPosition;
        huntTags.Clear();
        for(int i=0;i<guests.Length;i++){
            var p=m.players[i];
            bool friend=p.prop!=0&&hunt.Me.thief;
            if(i==hunt.me&&!friend||!friend&&!hunt.Shown(i))continue;
            var (x,z)=hunt.Place(i);
            if(i!=hunt.me&&(HuntRules.Dist(x,z,eye.x,eye.z)>17||!m.museum.Clear(eye.x,eye.z,x,z)))continue;
            var sp=huntCam.WorldToScreenPoint(huntRoot.TransformPoint(HuntPoint(x,z,friend?2.15f:1.75f)));
            if(sp.z<.3f)continue;
            string name=i==hunt.me?"You":p.name;
            huntTags.Add(new HuntTags.Tag{seat=i,x=(sp.x-d.x)/d.scale,y=(Screen.height-sp.y-d.y)/d.scale,depth=sp.z,width=Mathf.Clamp(name.Length*10+26,54,150)});
        }
        HuntTags.Place(huntTags,huntPanels);
        foreach(var t in huntTags){
            if(!t.shown)continue;
            var p=m.players[t.seat];
            Shade(new Rect(t.x-t.width/2,t.y-13,t.width,26),new Color(.01f,.02f,.06f,.62f));
            Label(new Rect(t.x-t.width/2,t.y-15,t.width,30),t.seat==hunt.me?"You":p.name,15,now<p.litUntil?HuntRed:p.thief?new Color(.85f,.72f,1):new Color(.6f,.85f,1));
        }
    }
    // The floor plan. Thieves see treasures and torches; guards see only what their side can see.
    void HuntMap(long now){
        var m=hunt.match;var mu=m.museum;
        Shade(new Rect(1020,78,248,178),new Color(.02f,.04f,.1f,.72f));
        double x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
        foreach(var a in mu.areas){x0=System.Math.Min(x0,a.x0);x1=System.Math.Max(x1,a.x1);z0=System.Math.Min(z0,a.z0);z1=System.Math.Max(z1,a.z1);}
        float k=Mathf.Min(228/(float)(x1-x0),158/(float)(z1-z0));
        float cx=1144-(float)(x0+x1)/2*k,cy=167+(float)(z0+z1)/2*k;
        Rect At(double x,double z,float size)=>new Rect(cx+(float)x*k-size/2,cy-(float)z*k-size/2,size,size);
        int here=mu.AreaOf(hunt.Place(hunt.me).x,hunt.Place(hunt.me).z);
        for(int i=0;i<mu.areas.Length;i++){
            var a=mu.areas[i];
            Box(new Rect(cx+(float)a.x0*k,cy-(float)a.z1*k,(float)(a.x1-a.x0)*k,(float)(a.z1-a.z0)*k),i==here?new Color(.24f,.3f,.48f,.9f):new Color(.12f,.16f,.28f,.9f));
        }
        foreach(var w in mu.walls)Box(new Rect(cx+(float)w.x0*k,cy-(float)w.z1*k,Mathf.Max(1.5f,(float)(w.x1-w.x0)*k),Mathf.Max(1.5f,(float)(w.z1-w.z0)*k)),new Color(.62f,.68f,.82f));
        bool thief=hunt.Me.thief;
        if(hunt.Blind)return;
        if(thief)foreach(var o in m.loot)Box(At(mu.areas[o.room].x,mu.areas[o.room].z,9),Gold);
        for(int i=0;i<m.players.Length;i++){
            var p=m.players[i];
            if(i==hunt.me||!hunt.Shown(i)&&!(thief&&p.prop!=0))continue;
            var (x,z)=hunt.Place(i);
            Box(At(x,z,7),p.thief?HuntThief:HuntGuard);
        }
        var (mx,mz)=hunt.Place(hunt.me);
        Box(At(mx,mz,9),Color.white);
        var ahead=Quaternion.Euler(0,huntYaw,0)*Vector3.forward;
        Box(At(mx+ahead.x*1.5,mz+ahead.z*1.5,4),Color.white);
    }
}

// One visitor: a roster character that walks, cheers and carries a torch.
sealed class HuntGuest {
    readonly AvatarRig rig;
    public readonly Transform root;
    public Transform torch,beam,ring;
    Vector3 last;
    float face,clock;
    int clip=-1;
    bool placed;
    Color tint;
    public HuntGuest(string id,Transform parent){
        root=new GameObject("Visitor "+id).transform;
        root.SetParent(parent,false);
        rig=new AvatarRig(id);
        rig.PreparePreview(id);
        rig.root.SetParent(root,false);
        rig.root.localPosition=Vector3.zero;rig.root.localRotation=Quaternion.identity;
        rig.root.localScale=Vector3.one*(1.42f/1.6f);
        // Light the character with the museum's torches instead of its studio light.
        var shader=Resources.Load<Shader>("Museum/HuntVisitor");
        foreach(var part in rig.root.GetComponentsInChildren<Renderer>(true))if(part.sharedMaterial)part.sharedMaterial.shader=shader;
    }
    void Pose(int next,float dt,bool calm,float speed=1){
        if(next!=clip){clip=next;clock=0;}
        clock+=calm?0:Mathf.Clamp(dt,0,.1f)*speed;
        rig.HuntPose(clip,calm?0:clock);
    }
    // Out of sight: start fresh when seen again, instead of sliding across the room.
    public void Forget()=>placed=false;
    public void Tint(Color next){
        if(next==tint)return;
        tint=next;ring.GetComponent<Renderer>().sharedMaterial.color=next;
    }
    public void Walk(Vector3 at,float dt,Vector3 aim,bool cheer,bool held,bool calm){
        if(!placed){last=at;if(aim!=Vector3.zero)face=Mathf.Atan2(aim.x,aim.z)*Mathf.Rad2Deg;placed=true;}
        var step=at-last;
        float speed=dt>0?step.magnitude/dt:0;
        // Guards face where the torch points; thieves face where they run.
        var way=aim!=Vector3.zero?aim:speed>.4f?step:Vector3.zero;
        if(way!=Vector3.zero)face=Mathf.LerpAngle(face,Mathf.Atan2(way.x,way.z)*Mathf.Rad2Deg,Mathf.Min(1,dt*(aim!=Vector3.zero?22:14)));
        root.localPosition=at;root.localRotation=Quaternion.Euler(0,face,0);
        ring.localPosition=Vector3.up*.03f;
        last=at;
        if(cheer)Pose(2,dt,calm);
        else if(speed>.5f&&!held)Pose(1,dt,calm,Mathf.Clamp(speed/3.2f,.6f,2));
        else Pose(0,dt,calm);
    }
    public void Dispose(){rig.Dispose();Object.Destroy(root.gameObject);}
}

public partial class AvatarRig {
    // The roster's Idle, Walk and Celebrate clips, posed in place: the museum
    // moves and sizes the visitor itself.
    internal void HuntPose(int clip,float seconds){
        if(motion==null)return;
        clip=Mathf.Clamp(clip,0,motion.clips.Length-1);
        if(lastClip!=clip)RestPose();
        lastClip=clip;
        float t=Mathf.Repeat(Mathf.Max(0,seconds),motion.duration[clip]);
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
