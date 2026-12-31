using System;
using System.Linq;
using System.Collections.Generic;
using static System.Math;

sealed partial class TrainCourse {
    public sealed class Runner {
        public double x,y=.5,z,vx,vy,vz;
        public Block ground,landed;
        public bool jumped,bounced;
        double coyote;
        readonly List<Block> near=new();
        readonly TrainCourse course;
        public Runner(TrainCourse course){
            this.course=course;
            foreach(var b in course.blocks)b.Reset();
        }
        public void Place(double a,double h,double c){
            x=a;y=h+.05;z=c;vx=vy=vz=0;ground=null;
        }
        bool Hit(Block b,double gap=0)=>Abs(x-b.cx)<b.hx+.3&&Abs(z-b.cz)<b.hz+.3&&y<b.cy+.5-gap&&y+.95>b.cy-.5+gap;
        public void Step(double dt,double seconds,double mx,double mz,bool jump){
            foreach(var b in course.blocks){
                if(!b.Moving)continue;
                double phase=seconds*6.283/b.period+b.phase;
                double oldX=b.cx,oldY=b.cy,oldZ=b.cz;
                if(b.kind=="lift"){
                    double offset=Sin(phase)*1.4;
                    b.cx=b.x+b.ax*offset;b.cz=b.z+b.az*offset;
                }else b.cy=b.y+3*Min(1,Max(0,(1-Cos(phase))*.6-.1));
                if(b==ground){x+=b.cx-oldX;y+=b.cy-oldY;z+=b.cz-oldZ;}
            }
            if(ground?.kind=="belt"){x+=ground.bx*dt;z+=ground.bz*dt;}
            double grip=ground==null?9:ground.kind=="ice"?2.4:16;
            vx+=(mx*4.4-vx)*Min(1,dt*grip);vz+=(mz*4.4-vz)*Min(1,dt*grip);
            coyote=ground==null?coyote-dt:.12;
            jumped=jump&&coyote>0;
            if(jumped){vy=9.2;coyote=0;}
            vy=Max(-30,vy-26*dt);
            near.Clear();
            foreach(var b in course.blocks)
                if(Abs(b.cx-x)<3+b.hx&&Abs(b.cz-z)<3+b.hz&&Abs(b.cy-y)<4.5)near.Add(b);
            ground=landed=null;bounced=false;y+=vy*dt;
            foreach(var b in near)if(Hit(b)){
                if(vy<=0){
                    y=b.cy+.5;vy=0;ground=landed=b;
                    if(b.kind=="slime"){vy=14;ground=null;bounced=true;}
                }else{y=b.cy-.5-.95-.001;vy=0;}
            }
            x+=vx*dt;
            foreach(var b in near)if(Hit(b,.02)){x=vx>0?b.cx-b.hx-.301:b.cx+b.hx+.301;vx=0;}
            z+=vz*dt;
            foreach(var b in near)if(Hit(b,.02)){z=vz>0?b.cz-b.hz-.301:b.cz+b.hz+.301;vz=0;}
            if(y< -2.5){y=-2.5;vy=0;}
        }
    }
    // Validate every segment with the same collision model used during play.
    bool CanReach(Block a,Block b){
        for(int start=0;start<=(a.Moving||b.Moving?12:0);start++)
        foreach(double offset in new[]{0,.3,.45})
        foreach(double jump in new[]{3,2.7,2.4,2.1,1.8,1.5,1.2,.9})
        foreach(double wait in b.Moving&&!a.Moving?new[]{0,1.8,2.2}:new[]{0d}){
            var r=new Runner(this);double t=start*.4;
            r.Step(0,t,0,0,false);
            double dx=b.cx-a.cx,dz=b.cz-a.cz,len=Sqrt(dx*dx+dz*dz);
            if(len==0)len=1;
            r.Place(a.cx+dx/len*offset,a.cy+.5,a.cz+dz/len*offset);
            if(a.kind=="slime")r.vy=14;
            for(int i=0;i<240;i++){
                t+=1d/60;dx=b.cx-r.x;dz=b.cz-r.z;len=Sqrt(dx*dx+dz*dz);
                bool go=len>.05&&(wait==0||r.ground==null||len<wait);
                r.Step(1d/60,t,go?dx/len:0,go?dz/len:0,r.ground!=null&&go&&len<jump);
                if(r.landed==b||b.kind=="slime"&&r.bounced)return true;
                if(r.y<Min(a.y,b.y)-3||r.y<=-2.5)break;
            }
        }
        return false;
    }
    bool Playable(){
        if(bad)return false;
        Block prev=blocks.First(b=>b.x==1&&b.z==0&&b.kind=="roof");
        foreach(var b in route){
            if(!CanReach(prev,b))return false;
            prev=b;
        }
        return true;
    }
    public static TrainCourse Select(uint seed){
        for(uint i=0;i<16;i++){
            var c=new TrainCourse(unchecked(seed+i*7919));
            if(c.Playable()){foreach(var b in c.blocks)b.Reset();return c;}
        }
        return new TrainCourse(seed);
    }
}

sealed class TrainClimb {
    public readonly TrainCourse course;
    public readonly TrainCourse.Runner player;
    public int safe=-1,reached=-1,falls;
    public bool summit;
    public double elapsed;
    double buffer;
    public TrainClimb(uint seed){
        course=TrainCourse.Select(seed);player=new TrainCourse.Runner(course);
    }
    public TrainCourse.Block Next=>course.route[Min(reached+1,course.route.Length-1)];
    public void Step(double dt,double x,double z,bool jump){
        if(summit)return;
        if(jump)buffer=.16;
        elapsed+=dt;
        player.Step(dt,elapsed,x,z,buffer>0);
        buffer=player.jumped?0:buffer-dt;
        var b=player.landed;
        if(b!=null){
            int index=b.wide?Array.FindIndex(course.route,q=>q.y==b.y&&Abs(q.x-b.x)+Abs(q.z-b.z)==1):Array.IndexOf(course.route,b);
            reached=Max(index,reached);
            if(b.kind=="gold")safe=Max(safe,index);
            if(b.kind=="peak")summit=true;
        }
        if(player.y<=-2.5){
            falls++;reached=safe;
            if(safe<0)player.Place(0,.5,0);
            else{var q=course.route[safe];player.Place(q.x,q.y+.5,q.z);}
        }
    }
}
