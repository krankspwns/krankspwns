using System;
using static System.Math;
using Newtonsoft.Json.Linq;

// Map coordinates throughout. Hits, tackles, combo counts, rewards and respawns stay authoritative.
public sealed class RunnerPhysics {
    public double x,z,y,dx,dz,vy,face;
    double run,load,dashX,dashZ;
    long charge,slide,lastSlide,grounded,dash,buffer,stun,boost,wall,wallUntil;
    long blow,swing,counter;
    readonly int cooldown;
    bool twice,dashed;
    static double Length(double x,double z)=>Sqrt(x*x+z*z);
    public RunnerPhysics(JToken p){
        x=p.Value<double>("x");z=p.Value<double>("z");y=p.Value<double>("y");
        dx=p.Value<double>("dx");dz=p.Value<double>("dz");vy=p.Value<double>("vy");
        blow=p.Value<long>("blow");swing=p.Value<long>("swing");counter=p.Value<long>("counter");
        cooldown=p["robot"]?.Type==JTokenType.String&&!string.IsNullOrEmpty((string)p["robot"])?600:
            p.Value<string>("item") switch {"hammer"=>950,"spear"=>700,_=>500};
        run=p.Value<double>("run");face=p.Value<double>("angle");
        load=p.Value<double>("bag")+p.Value<double>("crown");
        charge=p.Value<long>("charge");slide=p.Value<long>("slide");lastSlide=p.Value<long>("lastSlide");
        grounded=p.Value<long>("grounded");stun=p.Value<long>("stun");boost=p.Value<long>("boost");
        twice=p.Value<long>("double")>0;dashed=p.Value<bool>("dashed");dash=p.Value<long>("dash");
        dashX=p.Value<double>("dashX");dashZ=p.Value<double>("dashZ");buffer=p.Value<long>("buffer");
        wall=p.Value<long>("wall");wallUntil=p.Value<long>("wallUntil");
    }
    public static double FloorAt(double x,double z){
        double a=Abs(x),b=Abs(z);
        if(a>22&&b>22)return .16*Max(Clamp((4.12-Length(a-31,b-31))/.3,0,6),Clamp((4.9-Length(a-38.9,b-38.9))/.3,0,10));
        if(Length(Max(a,b)-14,Min(a,b))<1.44)return 1;
        double d=8.6-Length(Max(0,a-3),Max(0,z+26));
        return .5*(Clamp(d,0,2.8)+Clamp(d-4.4,0,2.8));
    }
    void Ease(double vx,double vz,double change){
        double l=Length(vx-dx,vz-dz),k=l>0?Min(1,change/l):0;
        dx+=(vx-dx)*k;dz+=(vz-dz)*k;
    }
    public void Press(string op,long now){
        if(stun>now)return;
        var speed=Length(dx,dz);
        double floor=FloorAt(x,z);
        switch(op){
            case "jump":
                if(vy<=0&&(y<=floor+.01||grounded>now-110)){vy=7.9;grounded=0;}
                else if(vy<0&&y-floor<.55)buffer=now;
                else if(!twice){twice=true;vy=7.5;grounded=wall=0;}
                else if(dashed)buffer=now;
                else{dash=now;dashed=true;vy=Max(vy,2.7);dashX=speed>.5?dx/speed:Sin(face);dashZ=speed>.5?dz/speed:Cos(face);}
                break;
            case "slide":
                if(blow!=0||y>floor+.05||lastSlide>now-1150)break;
                if(speed<1.5){speed=1;dx=Sin(face);dz=Cos(face);}
                double mult=Max(9.6,speed*1.15)/speed;dx*=mult;dz*=mult;lastSlide=slide=now;charge=0;break;
            case "charge":case "punch":case "smash":
                if(swing>now-cooldown&&counter<=now)break;
                if(op=="charge"){charge=now;break;}
                charge=slide=counter=0;run=0;swing=now;blow=now+80;break;
        }
    }
    static bool Inside(double a,double b){
        a=Abs(a);b=Abs(b);double d=(a+b)*.70710678;
        return Length(a,b)<=29.1||Length(a-31,b-31)<=11.4||(d>=27&&d<=36&&Abs(a-b)*.70710678<=5.65);
    }
    public void Tick(long now,double dt,double ax,double az){
        // Web consumes actions before clearing a due hit on this tick.
        if(blow<=now&&stun<=now)blow=0;
        double floor=FloorAt(x,z),m=Length(ax,az),dist=Length(Abs(x)-31,Abs(z)-31);
        bool moving=m>0,ground=y<=floor+.02,charging=charge>now-3000,walling=false;
        if(stun>now)Ease(0,0,20*dt);
        else{
            double k=m==0?0:4.65*(load>=200?.78:load>=100?.89:1)/m;
            double vx=ax*k,vz=az*k,along=(Abs(x)+Abs(z))*.70710678,forward=Sign(x)*ax+Sign(z)*az;
            bool lane=along>=6&&along<=41&&Abs(Abs(x)-Abs(z))*.70710678<=8&&forward*forward>1.28*m*m;
            double weight=Clamp((dist-3)/8,0,1);
            run=moving&&!charging?Min(1000,run+dt*1000):0;
            double speed=(boost>now?(lane?1.24+1.66*weight:1.75):1+(.24+(lane?1.46*weight:0))*run/1000)*(charging?.72:1);
            if(dash>now-190){dx=dashX*12.5;dz=dashZ*12.5;}
            else if(slide>now-620)Ease(vx*.7,vz*.7,dt*(ground?8.5:4));
            else Ease(vx*speed,vz*speed,dt*(ground?(moving?46:weight<.6?60:38):(moving?15:4)));
            if(!ground&&moving&&y-floor>=.24&&vy<=3&&wallUntil<=now&&dash<=now-190){
                double a=x,b=z;
                if(dist<11.4){a-=Sign(x)*31;b-=Sign(z)*31;}
                double l=Length(a,b);
                if(l>=(dist<11.4?11.4:29.1)-1.15){
                    a/=l;b/=l;double tangent=vz*a-vx*b;
                    if(!Inside(x+a*1.3,z+b*1.3)&&Abs(tangent)>=1.7){
                        if(wall==0)wall=now;
                        if(now-wall>=850)wallUntil=now+1000;
                        else{walling=true;dx=-b*Sign(tangent)*8+a*.9;dz=a*Sign(tangent)*8+b*.9;vy=.18;}
                    }
                }
            }
        }
        if(!walling)wall=0;
        bool follow=vy==0&&y<=floor+.01;
        x+=dx*dt;z+=dz*dt;floor=FloorAt(x,z);
        vy-=(Abs(vy)<1.5?16:vy<0?28:21)*dt;
        y=follow?floor:y+vy*dt;
        if(y<=floor){
            y=floor;vy=0;grounded=now;twice=dashed=false;
            if(buffer>now-140&&stun<=now){buffer=0;vy=7.9;grounded=0;}
        }
    }
    public void Separate(JToken q,bool boss){
        if(q.Value<bool>("departed")||q.Value<bool>("out")||q.Value<int>("hp")<=0)return;
        double a=x-q.Value<double>("x"),b=z-q.Value<double>("z"),d=Length(a,b),gap=boss?1.82:.98;
        if(d>=gap||(boss?y>FloorAt(x-a,z-b)+3:Abs(y-q.Value<double>("y"))>1.52))return;
        a=d==0?1:a/d;b=d==0?0:b/d;
        double shift=(gap-d)*(boss?1:.5),inward=Min(0,dx*a+dz*b);
        x+=a*shift;z+=b*shift;dx-=inward*a;dz-=inward*b;
    }
    public static void Verify(string json){
        var fixtures=JObject.Parse(json);
        foreach(var test in fixtures["cases"]){
            var p=new RunnerPhysics(test["base"]);double ax=0,az=0;
            long start=fixtures.Value<long>("start"),last=start;int k=0;
            foreach(var sample in test["samples"]){
                while(k<(int)sample[0]){
                    long now=start+(long)Round(++k*1000d/60);
                    var change=test["turns"][k.ToString()];
                    if(change!=null){
                        ax=(double)change[0];az=(double)change[1];p.face=0;
                        if(((JArray)change).Count>2)p.Press((string)change[2],now);
                    }
                    p.Tick(now,(now-last)/1000d,ax,az);last=now;
                }
                int j=0;
                foreach(double value in new[]{p.x,p.z,p.y,p.dx,p.dz,p.vy})
                    if(Abs(value-(double)sample[++j])>.002)throw new Exception($"Motion mismatch {test["name"]} tick {k} axis {j} expected {sample[j]} actual {value}");
            }
        }
    }
}
