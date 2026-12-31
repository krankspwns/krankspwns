using System;

// A traveller may cross a seam locally. Only a confirmed room or practice
// step changes the door used by the UI and the night rules.
sealed class TrainWalk {
    readonly TrainBay[] frames=new TrainBay[7];
    int size,door=-1,bay;
    double vx,vz;
    public double along,depth,pace,angle;
    public int Bay=>bay;
    public int Request {get;private set;}
    public (double x,double z) Position=>frames[3+bay].Point(along,depth);
    public void Clear(){door=-1;Request=0;}
    void Center(){
        along=vx=vz=pace=0;depth=.87;bay=0;angle=160;
    }
    public bool Sync(int count,int at){
        if(count==size&&door==at)return false;
        bool confirmed=count==size&&Request!=0&&bay==Request&&TrainBay.Travel(door,at,count)==Request;
        if(confirmed)bay-=Request;
        else Center();
        size=count;door=at;Request=0;
        for(int i=-3;i<=3;i++)frames[i+3]=new TrainBay(size,door,i);
        return confirmed;
    }
    static double Edge(TrainBay b,int side,double z){
        double end=side>0?b.right:b.left;
        return side*2.2+(end-side*2.2)*z/TrainBay.Depth;
    }
    static (double along,double depth) Local(TrainBay b,double x,double z){
        double c=Math.Cos(b.yaw),s=Math.Sin(b.yaw);
        return ((x-b.x)*c-(z-b.z)*s,-(x-b.x)*s-(z-b.z)*c);
    }
    public bool Open(double x,double z){
        int index=3+bay;
        for(int n=0;n<6&&index>=0&&index<frames.Length;n++){
            var f=frames[index];
            var q=Local(f,x,z);
            if(q.along>Edge(f,1,q.depth)+1e-6)index++;
            else if(q.along<Edge(f,-1,q.depth)-1e-6)index--;
            else return q.depth>.3&&q.depth<3.5;
        }
        return false;
    }
    public double Clearance(double x,double z,double yaw){
        double dx=-Math.Sin(yaw),dz=-Math.Cos(yaw),room=0;
        for(int i=1;i<=33;i++){
            double d=i*.1;
            if(!Open(x+dx*d,z+dz*d))break;
            room=d;
        }
        return room;
    }
    // Screen right and back projected onto the current bay's axes.
    public static (double along,double away) Steering(double right,double back,double heading){
        double c=Math.Cos(heading),s=Math.Sin(heading);
        return (right*c-back*s,right*s+back*c);
    }
    public static double Straighten(double yaw,double dt){
        double target=Math.Sign(yaw)*(Math.PI/2-.1);
        return Math.Abs(target-yaw)<.75?yaw+(target-yaw)*(1-Math.Exp(-2.6*dt)):yaw;
    }
    public int Move(double dt,double horizontal,double away,bool hidden){
        if(Request!=0)return 0;
        if(hidden){
            Center();
            Request=Math.Abs(horizontal)>.15?Math.Sign(horizontal):0;
            return Request;
        }
        dt=Math.Clamp(dt,0,.05);
        double speed=5.4/Math.Max(1,Math.Sqrt(horizontal*horizontal+away*away));
        double k=1-Math.Exp(-10*dt);
        vx+=(horizontal*speed-vx)*k;vz+=(away*speed-vz)*k;
        var before=Position;
        along+=vx*dt;
        depth=Math.Clamp(depth+vz*dt,.62,3.3);
        var f=frames[3+bay];
        int dir=along>Edge(f,1,depth)?1:along<Edge(f,-1,depth)?-1:0;
        if(dir!=0){
            var point=Position;
            bay+=dir;
            f=frames[3+bay];
            (along,depth)=Local(f,point.x,point.z);
            depth=Math.Clamp(depth,.62,3.3);
            along=Math.Clamp(along,Edge(f,-1,depth),Edge(f,1,depth));
        }
        var after=Position;
        double dx=after.x-before.x,dz=after.z-before.z;
        pace=Math.Min(1,Math.Sqrt(dx*dx+dz*dz)/Math.Max(.0001,3*dt));
        if(pace>.05)angle=Math.Atan2(-vx,vz)*180/Math.PI;
        if(bay!=0&&bay*(along-Edge(f,-bay,depth))>.4)Request=bay;
        return Request;
    }
    public void Reject(){Request=0;Center();}
}
