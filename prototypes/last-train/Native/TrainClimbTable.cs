#if UNITY_5_3_OR_NEWER
using UnityEngine;
using System.Collections.Generic;

public sealed partial class PartyTable {
    TrainClimb run;
    Transform mountain,specter;
    Camera trailCamera;
    readonly Dictionary<Color,Material> paints=new();
    readonly Dictionary<TrainCourse.Block,Transform> pieces=new();
    float heading,trailPitch;
    bool jumpQueued;
    Vector2 stick;
    Transform Shape(Transform parent,Vector3 at,Vector3 size,Color tint,PrimitiveType type=PrimitiveType.Cube){
        var o=GameObject.CreatePrimitive(type);
        Destroy(o.GetComponent<Collider>());
        o.transform.SetParent(parent,false);o.transform.localPosition=at;o.transform.localScale=size;
        if(!paints.TryGetValue(tint,out var paint)){
            paint=new Material(Resources.Load<Shader>("StageMetal")){color=tint};paints.Add(tint,paint);
        }
        o.GetComponent<Renderer>().sharedMaterial=paint;
        return o.transform;
    }
    static Vector3 CoursePoint(double x,double y,double z)=>new Vector3((float)x,(float)y,-(float)z);
    void BuildTrail(){
        mountain=new GameObject("Ghost climb").transform;
        mountain.position=new Vector3(0,1000,0);
        trailCamera=new GameObject("Signal camera").AddComponent<Camera>();
        trailCamera.transform.SetParent(mountain,false);
        trailCamera.clearFlags=CameraClearFlags.SolidColor;trailCamera.depth=cam.depth+1;
        trailCamera.fieldOfView=63;trailCamera.nearClipPlane=.05f;trailCamera.farClipPlane=120;
        trailCamera.backgroundColor=run.course.theme switch{
            "Snowline Pass"=>new Color(.35f,.54f,.72f),"Furnace Line"=>new Color(.38f,.12f,.13f),
            "Desert Express"=>new Color(.78f,.43f,.29f),_=>new Color(.07f,.11f,.26f)};
        Color iron=new Color(.13f,.21f,.3f),copper=new Color(.78f,.32f,.17f),teal=new Color(.06f,.53f,.55f);
        Shape(mountain,new Vector3(-2.5f,-1.45f,0),new Vector3(8,1.9f,2.9f),teal);
        for(int i=0;i<7;i++)Shape(mountain,new Vector3(-5.6f+i,-1.25f,0),new Vector3(.65f,.62f,2.94f),Gold);
        Shape(mountain,new Vector3(0,-2.65f,0),new Vector3(140,.2f,140),Color.Lerp(iron,trailCamera.backgroundColor,.45f));
        foreach(var b in run.course.blocks){
            var anchor=new GameObject(b.kind).transform;anchor.SetParent(mountain,false);
            anchor.localPosition=CoursePoint(b.x,b.y,b.z);pieces[b]=anchor;
            Color tint=b.kind switch{
                "gold" or "peak"=>Gold,"slime"=>Color.green,"ice"=>Color.cyan,
                "lift" or "elevator"=>new Color(.73f,.24f,.5f),"belt"=>Color.black,
                "stone"=>pieces.Count%2==0?copper:teal,_=>iron};
            bool beam=b.kind=="beam";
            Shape(anchor,Vector3.up*(beam?.37f:0),new Vector3((float)b.hx*1.96f,beam?.26f:.98f,(float)b.hz*1.96f),tint);
            if(b.kind=="stone"){
                for(int sign=-1;sign<=1;sign+=2)Shape(anchor,Vector3.right*(.31f*sign),new Vector3(.07f,1,1),Gold);
                Shape(anchor,Vector3.forward*.5f,new Vector3(.24f,.18f,.03f),iron);
            }else if(b.kind=="belt"){
                var arrow=new GameObject("Push").transform;arrow.SetParent(anchor,false);
                arrow.localRotation=Quaternion.LookRotation(CoursePoint(b.bx,0,b.bz));
                for(int sign=-1;sign<=1;sign+=2)
                    Shape(arrow,new Vector3(.14f*sign,.5f,0),new Vector3(.1f,.02f,.5f),Gold).localRotation=Quaternion.Euler(0,-sign*42,0);
            }else if(b.kind=="peak"&&!b.wide){
                Shape(anchor,new Vector3(0,1.8f,0),new Vector3(.1f,2.6f,.1f),iron);
                Shape(anchor,new Vector3(0,3.2f,0),Vector3.one*.6f,Color.green,PrimitiveType.Sphere);
            }else if(b.Moving||b.kind=="slime"){
                for(int i=-1;i<=1;i++)Shape(anchor,new Vector3(.27f*i,.5f,0),new Vector3(.12f,.02f,.7f),Color.white);
            }
        }
        specter=new GameObject("Ghost").transform;specter.SetParent(mountain,false);
        Shape(specter,Vector3.up*.52f,new Vector3(.58f,.85f,.58f),Color.white,PrimitiveType.Sphere);
        for(int i=-1;i<=1;i++){
            Shape(specter,new Vector3(i*.17f,.2f,0),new Vector3(.22f,.32f,.33f),Color.white,PrimitiveType.Sphere);
            if(i!=0)Shape(specter,new Vector3(i*.11f,.62f,.25f),new Vector3(.08f,.14f,.06f),iron,PrimitiveType.Sphere);
        }
        trailPitch=27;AimTrail();
    }
    void AimTrail(){
        var b=run.Next;var p=run.player;
        heading=Mathf.Atan2((float)(b.cx-p.x),(float)(p.z-b.cz))*Mathf.Rad2Deg;
    }
    void TrailPointer(Vector2 pos,Vector2 delta,bool down){
        var d=Display();
        var point=new Vector2((pos.x-d.x)/d.scale,(Screen.height-pos.y-d.y)/d.scale);
        if(point.y<85)return;
        if(point.x<310&&point.y>480)stick=Vector2.ClampMagnitude(new Vector2(point.x-155,638-point.y)/86,1);
        else if(point.x>985&&point.y>510)jumpQueued|=down;
        else{
            heading+=delta.x*.16f/d.scale;
            trailPitch=Mathf.Clamp(trailPitch-delta.y*.12f/d.scale,8,67);
        }
    }
    Vector2 oldPointer;
    partial void UpdateActivity(object activity,bool interactive){
        if(!privateOpen||state?.notebook!=openBook)CloseBook();
        var next=activity as TrainClimb;
        if(next!=run){
            if(mountain){mountain.gameObject.SetActive(false);Destroy(mountain.gameObject);}
            foreach(var paint in paints.Values)Destroy(paint);
            paints.Clear();pieces.Clear();run=next;jumpQueued=false;
            if(run!=null)BuildTrail();
        }
        if(run==null)return;
        if(interactive){
            stick=Vector2.zero;
            foreach(var touch in Input.touches)TrailPointer(touch.position,touch.deltaPosition,touch.phase==TouchPhase.Began);
            if(Input.touchCount==0&&Input.GetMouseButton(0)){
                Vector2 pos=Input.mousePosition;
                TrailPointer(pos,Input.GetMouseButtonDown(0)?Vector2.zero:pos-oldPointer,Input.GetMouseButtonDown(0));
                oldPointer=pos;
            }
            float dt=Mathf.Min(.05f,Time.unscaledDeltaTime);
            if(Input.GetKey(KeyCode.Q))heading-=dt*115;
            if(Input.GetKey(KeyCode.E))heading+=dt*115;
            if(Input.GetKeyDown(KeyCode.R))AimTrail();
            if(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow))stick.y++;
            if(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow))stick.y--;
            if(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow))stick.x++;
            if(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow))stick.x--;
            var motion=Quaternion.Euler(0,heading,0)*Vector3.ClampMagnitude(new Vector3(stick.x,0,stick.y),1);
            int falls=run.falls,steps=Mathf.Max(1,Mathf.CeilToInt(dt*60));
            jumpQueued|=Input.GetKeyDown(KeyCode.Space);
            for(int i=0;i<steps;i++){run.Step(dt/steps,motion.x,-motion.z,jumpQueued);jumpQueued=false;}
            if(falls!=run.falls)AimTrail();
            if(run.summit){Send(state.roomActivity=="climb"?-4:-2);return;}
        }
        foreach(var pair in pieces)if(pair.Key.Moving){
            var b=pair.Key;pair.Value.localPosition=CoursePoint(b.cx,b.cy,b.cz);
        }
        var p=run.player;specter.localPosition=CoursePoint(p.x,p.y,p.z);
        if(p.vx*p.vx+p.vz*p.vz>.01)specter.localRotation=Quaternion.LookRotation(CoursePoint(p.vx,0,p.vz));
        var view=trailCamera.transform;
        view.localRotation=Quaternion.Euler(trailPitch,heading,0);
        view.localPosition=specter.localPosition+Vector3.up*.94f-view.localRotation*Vector3.forward*4.3f;
    }
    partial void DrawActivity(ref bool playing){
        if(privateOpen&&state.notebook!=null&&run==null){playing=true;DrawBook(state.notebook);return;}
        if(run==null)return;
        playing=true;
        Box(new Rect(0,0,1280,85),Ink);
        if(Button(new Rect(15,12,135,58),"Back"))Send(0);
        Label(new Rect(156,6,700,35),run.course.theme+"    /    Next "+run.Next.kind+"    /    Falls "+run.falls,22,Gold);
        Label(new Rect(156,42,700,32),"WASD or arrows    ·    Drag or Q / E to turn    ·    Space to jump",17,Color.white);
        if(Button(new Rect(880,12,190,58),"Face next   R"))AimTrail();
        if(Button(new Rect(1090,12,160,58),"Hide"))CoverTable();
        Box(new Rect(66,549,178,178),new Color(.02f,.06f,.14f,.62f));
        Box(new Rect(132+stick.x*62,615-stick.y*62,46,46),Gold);
        Box(new Rect(1025,566,188,130),Ink);Label(new Rect(1025,566,188,130),"JUMP",28,Gold);
    }
}
#endif
