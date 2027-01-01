using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// Unroll the loop around the current door. Positive depth in the web hall
// points towards the lounge, so it becomes negative Unity Z.
readonly struct TrainBay {
    public const double Width=4.4,Depth=3.8;
    public readonly double x,z,yaw,left,right;
    public TrainBay(int size,int door,int offset){
        bool Bend(int n){
            int seat=((n%size)+size)%size+1;
            return seat==(size+1)/2||seat==size;
        }
        double Joint(int n)=>Bend(n)||Bend(n+1)?.53:0;
        double a=0,u=0,v=0;
        int dir=Math.Sign(offset);
        for(int k=0;k!=offset;k+=dir){
            double b=a+dir*Joint(door+k+(dir<0?-1:0));
            u+=dir*Width*.5*(Math.Cos(a)+Math.Cos(b));
            v-=dir*Width*.5*(Math.Sin(a)+Math.Sin(b));
            a=b;
        }
        x=u;z=v;yaw=a;
        left=-Width/2+Depth*Math.Tan(Joint(door+offset-1)/2);
        right=Width/2-Depth*Math.Tan(Joint(door+offset)/2);
    }
    public (double x,double z) Point(double along,double depth)=>
        (x+along*Math.Cos(yaw)-depth*Math.Sin(yaw),z-along*Math.Sin(yaw)-depth*Math.Cos(yaw));
    public static int Travel(int from,int to,int size){
        if((from+1)%size==to)return 1;
        if((from+size-1)%size==to)return -1;
        return 0;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyStage {
    Transform hall,compartment;
    Camera hallCamera;
    TrainSteps footsteps;
    internal float PatrolYaw=>look;
    internal void QuietPatrol(){if(footsteps)footsteps.Silence();}
    readonly Transform[] walls=new Transform[7],backs=new Transform[7],shadows=new Transform[12];
    int lastDoor=-1,direction;
    // Facing down the corridor with the doors on the left, as the web version starts.
    const float AHEAD=69;
    float crossed,look=AHEAD,fromLook=AHEAD,arm=1.6f;
    void BuildHall(){
        hall=TrainGroup("Sleeper corridor");
        hall.position=new Vector3(0,500,0);
        // On its own object: the hall itself stays asleep while the 3D rooms are up.
        footsteps=new GameObject("Footsteps").AddComponent<TrainSteps>();
        footsteps.stage=hall;
        hallCamera=TrainGroup("Patrol camera").gameObject.AddComponent<Camera>();
        hallCamera.transform.SetParent(hall,false);
        hallCamera.nearClipPlane=.04f;hallCamera.farClipPlane=22;
        hallCamera.clearFlags=CameraClearFlags.SolidColor;
        hallCamera.backgroundColor=dark;hallCamera.fieldOfView=46;
        var cream=new Color(.98f,.88f,.61f);
        const PrimitiveType cube=PrimitiveType.Cube,sphere=PrimitiveType.Sphere;
        for(int i=0;i<walls.Length;i++){
            var bay=walls[i]=TrainGroup("Sleeper bay");
            bay.SetParent(hall,false);
            Prop(bay,cube,0,1.55f,.09f,4.41f,3.1f,.18f,wood);
            Prop(bay,cube,0,-.06f,-1.9f,4.41f,.12f,3.84f,dark);
            Prop(bay,cube,0,3.13f,-1.9f,4.41f,.1f,3.84f,wood);
            Prop(bay,cube,0,1.26f,-.04f,1.66f,2.52f,.12f,brass);
            Prop(bay,cube,0,1.22f,-.11f,1.51f,2.44f,.08f,accent);
            Prop(bay,cube,0,1.82f,-.16f,1.08f,.71f,.04f,glass);
            Prop(bay,cube,0,.56f,-.16f,1.06f,.69f,.05f,wood);
            Prop(bay,sphere,.56f,1.14f,-.25f,.16f,.16f,.19f,brass);
            foreach(int side in new[]{-1,1}){
                Prop(bay,cube,side*1.5f,1.59f,-.04f,.93f,1.31f,.13f,dark);
                Prop(bay,cube,side*1.5f,1.59f,-.12f,.79f,1.17f,.06f,glass);
                Prop(bay,cube,side*1.5f,1.59f,-.16f,.79f,.06f,.04f,brass);
                Prop(bay,sphere,side*1.5f,2.53f,-.13f,.25f,.36f,.25f,cream);
            }
            // Brass rails, inset wainscoting and a runner keep the route visible at night.
            Prop(bay,cube,0,.006f,-1.95f,4.41f,.01f,1.68f,new Color(.34f,.055f,.09f));
            foreach(int sign in new[]{-1,1}){
                Prop(bay,cube,0,.014f,-1.95f+sign*.77f,4.41f,.01f,.042f,brass);
                Prop(bay,cube,sign*1.5f,.56f,-.07f,1.16f,.72f,.09f,accent);
                Prop(bay,cube,sign*1.5f,.95f,-.15f,1.28f,.055f,.08f,brass);
                Prop(bay,cube,sign*1.5f,1.59f,-.17f,.04f,1.15f,.04f,brass);
                Prop(bay,cube,sign*1.5f,2.33f,-.15f,.29f,.05f,.22f,brass);
            }
            Prop(bay,cube,0,2.86f,-.08f,4.4f,.065f,.09f,brass);
            backs[i]=Prop(bay,cube,0,1.55f,-3.8f,1,3.1f,.1f,accent);
        }
        for(int i=0;i<shadows.Length;i++){
            var s=shadows[i]=TrainGroup("Anonymous figure");
            s.SetParent(hall,false);
            Prop(s,sphere,0,1.49f,0,.43f,.48f,.43f,dark);
            Prop(s,PrimitiveType.Capsule,0,.95f,0,.53f,.49f,.37f,dark);
            foreach(int side in new[]{-1,1})Prop(s,cube,side*.13f,.34f,0,.18f,.68f,.21f,dark);
        }
        compartment=TrainGroup("Private sleeper");
        compartment.SetParent(hall,false);
        compartment.localPosition=new Vector3(0,0,50);
        Prop(compartment,cube,0,1.5f,.1f,18,4,.2f,wood);
        Prop(compartment,cube,0,-.1f,-2,18,.2f,5,dark);
        Prop(compartment,cube,0,1.62f,-.06f,2.6f,1.46f,.12f,glass);
        Prop(compartment,cube,0,1.62f,-.15f,.08f,1.46f,.08f,brass);
        for(int i=0;i<6;i++)foreach(int side in new[]{-1,1})
            Prop(compartment,cube,side*(1.14f+i*.12f),1.62f,-.22f,.13f,2.19f,.16f+i%2*.1f,accent);
        foreach(int side in new[]{-1,1}){
            Prop(compartment,cube,side*3.8f,1.4f,-.08f,3.6f,2.58f,.1f,accent);
            Prop(compartment,cube,side*3.8f,1.12f,-.17f,3.6f,.075f,.1f,brass);
            Prop(compartment,cube,side*2.47f,1.55f,-.23f,.08f,.78f,.16f,brass);
            Prop(compartment,sphere,side*2.47f,1.96f,-.28f,.43f,.51f,.43f,cream);
        }
        Prop(compartment,cube,0,2.49f,-.31f,3.76f,.08f,.13f,brass);
        Prop(compartment,cube,0,1.66f,-.15f,2.4f,.045f,.07f,brass);
        Prop(compartment,cube,1.44f,.28f,-.86f,2.85f,.56f,1.34f,wood);
        Prop(compartment,cube,1.44f,.64f,-.86f,2.8f,.18f,1.31f,cream);
        Prop(compartment,sphere,2.41f,.82f,-.86f,.72f,.31f,1.2f,cream);
        Prop(compartment,cube,1.02f,.74f,-.86f,1.92f,.12f,1.35f,accent);
    }
    internal void Patrol(TrainPatrol p,AvatarRig[] seats,float scale,bool calm,Rect viewport,float depth,float turn,TrainWalk walk,bool confirmed,bool muted){
        if(p==null){
            if(lastDoor>=0){
                hall.gameObject.SetActive(false);
                seats[0].root.gameObject.SetActive(true);
                RestoreTraveller(seats,0,scale);
                lastDoor=-1;look=AHEAD;arm=1.6f;
            }
            return;
        }
        if(!hall)BuildHall();
        hall.gameObject.SetActive(true);
        hallCamera.depth=depth+1;hallCamera.pixelRect=viewport;
        if(lastDoor!=p.door){
            direction=confirmed||lastDoor<0?0:TrainBay.Travel(lastDoor,p.door,p.size);
            lastDoor=p.door;crossed=Time.unscaledTime;
            fromLook=look+(float)new TrainBay(p.size,p.door,-direction).yaw*Mathf.Rad2Deg;
            if(direction!=0&&!calm)look=direction*AHEAD;
            for(int i=0;i<7;i++){
                var f=new TrainBay(p.size,p.door,i-3);
                walls[i].localPosition=new Vector3((float)f.x,0,(float)f.z);
                walls[i].localRotation=Quaternion.Euler(0,(float)f.yaw*Mathf.Rad2Deg,0);
                backs[i].localPosition=new Vector3((float)(f.left+f.right)/2,1.55f,-3.8f);
                backs[i].localScale=new Vector3((float)(f.right-f.left)+.02f,3.1f,.1f);
            }
        }
        for(int i=0;i<shadows.Length;i++){
            bool shown=!p.inside&&i<p.figures.Length;
            shadows[i].gameObject.SetActive(shown);
            if(!shown)continue;
            var f=p.figures[i];
            shadows[i].position=walls[3+f.offset].TransformPoint(new Vector3(f.dir*.41f,0,-1.55f));
        }
        look=Mathf.Clamp(look+turn,-110,110);
        float u=calm||direction==0||p.hidden||p.inside?1:Mathf.SmoothStep(0,1,(Time.unscaledTime-crossed)/.2f);
        footsteps.Tick(p,walk,look,muted,u<1);
        var past=walls[3-direction];
        var local=p.inside?(0d,-.87):walk.Position;
        var origin=Vector3.Lerp(past.TransformPoint(new Vector3(0,0,-.87f)),
            hall.position+new Vector3((float)local.Item1,0,(float)local.Item2),u);
        var actor=seats[0];
        float stride=calm||p.inside||p.hidden?0:u<1?Mathf.Sin(u*2*Mathf.PI)*28:
            Mathf.Sin(Time.unscaledTime*15)*(float)walk.pace*28;
        actor.root.localScale=Vector3.one;
        actor.root.position=p.inside?compartment.position+new Vector3(-.76f,0,-1.15f):
            p.hidden?hall.position+new Vector3(-.64f,0,-3.33f):origin+Vector3.up*(Mathf.Abs(stride)*.002f);
        actor.root.rotation=Quaternion.Euler(0,p.inside?0:p.hidden?180:u<1?-direction*90:(float)walk.angle+walls[3+walk.Bay].localEulerAngles.y,0);
        actor.Joint("Leg_L").localRotation=Quaternion.Euler(stride,0,0);
        actor.Joint("Leg_R").localRotation=Quaternion.Euler(-stride,0,0);
        var camera=hallCamera.transform;
        if(p.inside)camera.position=compartment.position+new Vector3(0,1.35f,-3.8f);
        else if(p.hidden)camera.position=hall.position+new Vector3(.15f,1.64f,-3.52f);
        else{
            float yaw=Mathf.LerpAngle(fromLook,look,u)+walls[3+walk.Bay].localEulerAngles.y;
            var heading=Quaternion.Euler(0,yaw,0);
            var shoulder=origin-hall.position+heading*Vector3.right*.34f;
            if(!walk.Open(shoulder.x,shoulder.z))shoulder=origin-hall.position;
            float room=(float)walk.Clearance(shoulder.x,shoulder.z,yaw*Mathf.Deg2Rad);
            arm=calm?room:Mathf.Min(room,Mathf.Lerp(arm,room,1-Mathf.Exp(-4*Time.unscaledDeltaTime)));
            actor.root.gameObject.SetActive(arm>.75f);
            camera.position=hall.position+shoulder+Vector3.up*(1.5f+arm*.16f)-heading*Vector3.forward*arm;
            camera.rotation=Quaternion.Euler(11,yaw,0);
            return;
        }
        actor.root.gameObject.SetActive(true);
        camera.rotation=Quaternion.Euler(9,p.inside?0:look,0);
    }
}
#endif
