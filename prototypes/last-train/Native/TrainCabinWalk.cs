using System;
using System.Collections.Generic;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Walking round your own cabin at night, after public/last-train-cabin.js: the same furniture,
// speeds and shoulder camera. Numbers are the web version's, with the window at -z and the door at +z.
sealed class TrainCabinWalk {
    const double W=2.9,D=2.3,R=.27;
    static readonly double[][] Solid={
        new[]{-1.72,1.72,-2.3,-1.52,1.0},new[]{-2.9,-1.8,-2.3,-1.52,.9},new[]{1.8,2.9,-2.3,-1.52,1.1},
        new[]{-2.9,-2.12,-.52,1.24,.95},new[]{-2.0,-1.57,.2,.64,.5},new[]{1.86,2.9,-1.12,1.44,1.1},
        new[]{-2.72,-.98,1.56,2.3,2.5},new[]{1.22,2.28,1.58,2.3,1.0}};
    static readonly double[] Shelf={2.2,2.9,-1.05,1.35,2.5,1.95};
    // The server numbers hiding places in this order.
    public static readonly (string name,double x,double y,double z,string found)[] Spots={
        ("Hat box",-2.05,2.15,1.86,"Empty. It smells of cedar."),("Coat",-1.9,1.15,1.8,"Only a button and old lint."),("Boots",-2.3,.4,1.9,"Still warm. Nothing inside."),
        ("Books",-2.68,1.62,.55,"A pressed flower, nothing more."),("Clock",-2.82,1.72,-.62,"Three minutes slow."),("Letters",-2.2,.72,.35,"Blank paper and dry ink."),
        ("Lamp",-2.28,1.1,-1.9,"Warm brass. Nothing hidden."),("Curtain",-1.36,1.6,-2.1,"Only the moon outside."),("Seat",0,.5,-1.7,"A lost coin. Not yours."),
        ("Tin",1.4,1,1.8,"Biscuit crumbs."),("Teapot",1.88,1,1.85,"Cold tea."),("Tray",1.64,.4,1.9,"Just a sugar cube."),
        ("Shelf",2.76,1.62,-.8,"Dust and a spare blanket."),("Bag",2.3,.85,.98,"Socks. Many socks."),("Blanket",2.3,.72,.35,"Cosy, but empty.")};
    public double x,z,yaw,pitch,face,dist,pace;
    public (double x,double y,double z) eye,aim;
    public double inputX,inputY;
    public bool looking;
    public int near=-1;
    public readonly HashSet<int> done=new();
    double vx,vz;
    public TrainCabinWalk(){Wake();}
    public void Wake(){done.Clear();Place(.1,.3,.3);}
    public void Return()=>Place(0,1.2,.25);
    void Place(double px,double pz,double tilt){
        (x,z)=Inside(px,pz);yaw=0;pitch=tilt;face=Math.PI;vx=vz=pace=0;dist=1.4;near=-1;inputX=inputY=0;looking=false;
    }
    public override string ToString()=>$"{x:0.00},{z:0.00} yaw {yaw:0.00} pitch {pitch:0.00} near {(near<0?"-":Spots[near].name)} done {done.Count}";
    public void Turn(double dx,double dy){yaw-=dx;pitch=Math.Clamp(pitch+dy,-.38,.75);}
    public static (double x,double z) Inside(double x,double z){
        for(int i=0;i<3;i++){
            x=Math.Clamp(x,-W+.1+R,W-.1-R);z=Math.Clamp(z,-D+.1+R,D-.12-R);
            foreach(var s in Solid){
                double nx=Math.Clamp(x,s[0],s[1]),nz=Math.Clamp(z,s[2],s[3]),dx=x-nx,dz=z-nz,q=Math.Sqrt(dx*dx+dz*dz);
                if(q>=R)continue;
                if(q>1e-5){x=nx+dx/q*R;z=nz+dz/q*R;continue;}
                double a=x-s[0]+R,b=s[1]-x+R,c=z-s[2]+R,d=s[3]-z+R,m=Math.Min(Math.Min(a,b),Math.Min(c,d));
                if(m==a)x-=a;else if(m==b)x+=b;else if(m==c)z-=c;else z+=d;
            }
        }
        return (x,z);
    }
    // Pull the camera in when a wall or tall furniture is behind you.
    static double Clear(double ox,double oy,double oz,double dx,double dy,double dz,double best){
        void Wall(double o,double d,double a,double b){if(d>1e-5)best=Math.Min(best,(b-o)/d);else if(d<-1e-5)best=Math.Min(best,(a-o)/d);}
        Wall(ox,dx,-W+.16,W-.16);Wall(oz,dz,-D+.2,D-.2);Wall(oy,dy,.2,2.8);
        for(int i=0;i<=Solid.Length;i++){
            var s=i<Solid.Length?Solid[i]:Shelf;
            double lo=0,hi=best;
            void Slab(double o,double v,double m,double n){
                if(Math.Abs(v)<1e-6){if(o<m||o>n)hi=-1;return;}
                double p=(m-o)/v,q=(n-o)/v;lo=Math.Max(lo,Math.Min(p,q));hi=Math.Min(hi,Math.Max(p,q));
            }
            Slab(ox,dx,s[0]-.14,s[1]+.14);Slab(oz,dz,s[2]-.14,s[3]+.14);Slab(oy,dy,i<Solid.Length?0:1.9,s[4]+.12);
            if(hi>lo&&lo>0)best=Math.Min(best,lo);
        }
        return Math.Max(.35,best);
    }
    static double Wrap(double a)=>Math.Atan2(Math.Sin(a),Math.Cos(a));
    public void Step(double dt){
        dt=Math.Clamp(dt,0,.1);
        double go=Math.Min(1,Math.Sqrt(inputX*inputX+inputY*inputY)),a=Math.Atan2(inputX,-inputY);
        double dirx=Math.Sin(a)*Math.Cos(yaw)-Math.Cos(a)*Math.Sin(yaw),dirz=-Math.Sin(a)*Math.Sin(yaw)-Math.Cos(a)*Math.Cos(yaw),k=1-Math.Exp(-dt*11);
        vx+=(dirx*go*2.05-vx)*k;vz+=(dirz*go*2.05-vz)*k;
        double px=x,pz=z;
        (x,z)=Inside(x+vx*dt,z+vz*dt);
        double sp=Math.Sqrt((x-px)*(x-px)+(z-pz)*(z-pz))/Math.Max(dt,1e-4);
        if(go>.08)face+=Wrap(Math.Atan2(vx,vz)-face)*(1-Math.Exp(-dt*12));
        if(go>.3&&Math.Abs(inputX)>.25&&!looking)yaw-=inputX*dt*.75;
        pace+=(Math.Min(1,sp/1.4)-pace)*(1-Math.Exp(-dt*12));
        double cp=Math.Cos(pitch),lx=x+Math.Cos(yaw)*.26,ly=.98,lz=z-Math.Sin(yaw)*.26,dx=Math.Sin(yaw)*cp,dy=Math.Sin(pitch),dz=Math.Cos(yaw)*cp;
        double room=Clear(lx,ly,lz,dx,dy,dz,2.25);
        dist+=(room-dist)*(1-Math.Exp(-dt*(room<dist?18:4)));
        // With your back to the door the shortest camera arm would reach into the door itself.
        eye=(Math.Clamp(lx+dx*dist,-W+.3,W-.3),ly+dy*dist,Math.Clamp(lz+dz*dist,-D+.3,D-.42));
        aim=(lx-.7*dx,1.02+(dist<1?(1-dist)*.35:0)-Math.Sin(pitch)*.4,lz-.7*dz);
        near=Nearest();
    }
    // Closest to you and nearest the middle of the view. The current pick is held while the camera settles.
    int Nearest(){
        int best=-1;double score=9;
        double fx=aim.x-eye.x,fy=aim.y-eye.y,fz=aim.z-eye.z,fl=Math.Sqrt(fx*fx+fy*fy+fz*fz);
        for(int i=0;i<Spots.Length;i++){
            if(done.Contains(i))continue;
            var p=Spots[i];double d=Math.Sqrt((p.x-x)*(p.x-x)+(p.z-z)*(p.z-z));
            if(d>1.12)continue;
            double ax=p.x-eye.x,ay=p.y-eye.y,az=p.z-eye.z,al=Math.Sqrt(ax*ax+ay*ay+az*az);
            double off=Math.Acos(Math.Clamp((ax*fx+ay*fy+az*fz)/Math.Max(1e-6,al*fl),-1,1)),s=d*.4+off*1.8-(i==near?.3:0);
            if(s<score){score=s;best=i;}
        }
        return best;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    readonly TrainCabinWalk cabinWalk=new TrainCabinWalk();
    string cabinNight;
    bool cabinAway;
    int cabinThumb=-1,cabinEye=-1,rummaging=-1;
    Vector2 cabinFrom,cabinMouse;
    float rummageAt,foundUntil;
    string foundText;
    static readonly int cabinHint="Train cabin".GetHashCode();
    bool InCabin=>PracticeCabin||state!=null&&state.trainPhase=="night"&&state.localRoom&&!(state.activity is TrainPatrol)&&state.trainCallAt<=0;
    bool CabinOpen=>InCabin&&(state.localRoom?state.phase==state.trainPhase:PracticeCabinOpen)&&!privacy.Hidden&&!privateOpen&&!guide.Open&&!leave.Open&&sheet==null&&openTools==null;
    void WalkCabin(float dt){
        bool practice=state!=null&&!state.localRoom&&state.trainPhase is "moves" or "special" or "responses";
        if(state?.trainPhase!="night"&&!practice){cabinNight=null;cabinAway=false;rummaging=-1;foundText=null;return;}
        var s=RoomWeb.Current?.state;
        string key=practice?"practice "+state.trainRound:s?.Text("code")+":"+s?.Int("match")+":"+s?.Int("round");
        if(cabinNight!=key){cabinNight=key;cabinWalk.Wake();rummaging=-1;foundText=null;}
        if(!InCabin){cabinAway=true;cabinThumb=cabinEye=-1;return;}
        if(cabinAway){cabinAway=false;cabinWalk.Return();}
        Vector2 stick=Vector2.zero;
        if(CabinOpen&&GUIUtility.keyboardControl==0){
            stick.x=(Input.GetKey(KeyCode.D)||Input.GetKey(KeyCode.RightArrow)?1:0)-(Input.GetKey(KeyCode.A)||Input.GetKey(KeyCode.LeftArrow)?1:0);
            stick.y=(Input.GetKey(KeyCode.S)||Input.GetKey(KeyCode.DownArrow)?1:0)-(Input.GetKey(KeyCode.W)||Input.GetKey(KeyCode.UpArrow)?1:0);
        }
        if(stickHeld&&CabinOpen)stick=stickMouse;
        bool walking=false,turning=GUIUtility.hotControl!=0&&cabinEye==-2;
        float unit=Mathf.Min(Screen.width/844f,Screen.height/390f);
        for(int i=0;i<Input.touchCount&&CabinOpen;i++){
            var t=Input.GetTouch(i);
            if(t.phase==TouchPhase.Ended||t.phase==TouchPhase.Canceled)continue;
            // The left thumb walks and the right thumb looks around. The top row and the buttons keep their taps.
            if(t.phase==TouchPhase.Began&&t.position.y<Screen.height*.8f){
                if(t.position.x<Screen.width*.45f){cabinThumb=t.fingerId;cabinFrom=t.position;}else cabinEye=t.fingerId;
            }
            if(t.fingerId==cabinThumb){var d=(t.position-cabinFrom)/(46*unit);stick=Vector2.ClampMagnitude(new Vector2(d.x,-d.y),1);walking=true;}
            else if(t.fingerId==cabinEye){LookCabin(new Vector2(t.deltaPosition.x,-t.deltaPosition.y)/unit);turning=true;}
        }
        if(!walking)cabinThumb=-1;
        if(!turning)cabinEye=-1;
        cabinWalk.looking=turning;cabinWalk.inputX=rummaging<0?stick.x:0;cabinWalk.inputY=rummaging<0?stick.y:0;
        cabinWalk.Step(dt);
        if(rummaging>=0&&Time.unscaledTime-rummageAt>(state.trainSearch!=null?2.05f:reduce?.5f:1.5f)){
            cabinWalk.done.Add(rummaging);foundText=state.trainFound?.Invoke(rummaging)??TrainCabinWalk.Spots[rummaging].found;foundUntil=Time.unscaledTime+2.3f;rummaging=-1;
        }
    }
    void LookCabin(Vector2 d)=>cabinWalk.Turn(d.x*3.4/844,d.y*3.4/844*.7);
    // Drawn with the cabin's own buttons. Returns the line shown under your name, when there is news.
    string CabinControls(){
        var e=Event.current;
        NightStick(new Vector2(78,312),55,new Vector2((float)cabinWalk.inputX,(float)cabinWalk.inputY));
        int near=cabinWalk.near;
        string send="Search "+(near+1);
        bool receiver=state.localRoom&&Array.Exists(state.options,o=>o.StartsWith("Search "));
        bool tried=near>=0&&(receiver&&FindChoice(send)<0||state.trainMaySearch?.Invoke(near)==false);
        if(near>=0&&rummaging<0&&!waiting&&!tried&&CabinOpen){
            bool key=e.type==EventType.KeyDown&&e.keyCode==KeyCode.E&&GUIUtility.keyboardControl==0;
            if(Signal(655,206,58,LENS,TrainCabinWalk.Spots[near].name)||key){
                if(key)e.Use();
                if(receiver){TrainPlay("rummage");Send(FindChoice(send));}
                else TrainPlay("rummage");
                if(!receiver&&(state.trainSearch==null||state.trainSearch(near))){rummaging=near;rummageAt=Time.unscaledTime;}
            }
        }
        return rummaging>=0?"Searching…":foundText!=null&&Time.unscaledTime<foundUntil?foundText:null;
    }
    // After every button has had its turn, a drag on the room itself looks around.
    void CabinLook(){
        var e=Event.current;int id=GUIUtility.GetControlID(cabinHint,FocusType.Passive);
        if(Input.touchCount>0)return;
        switch(e.GetTypeForControl(id)){
            case EventType.MouseDown:if(e.button==0&&GUIUtility.hotControl==0&&CabinOpen){GUIUtility.hotControl=id;cabinEye=-2;cabinMouse=e.mousePosition;e.Use();}break;
            case EventType.MouseDrag:if(GUIUtility.hotControl==id){LookCabin(e.mousePosition-cabinMouse);cabinMouse=e.mousePosition;e.Use();}break;
            case EventType.MouseUp:if(GUIUtility.hotControl==id){GUIUtility.hotControl=0;cabinEye=-1;e.Use();}break;
        }
    }
}
#endif
