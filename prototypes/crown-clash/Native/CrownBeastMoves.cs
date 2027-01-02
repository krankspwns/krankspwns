using System;
using System.Collections.Generic;

// How each attack creature moves: the web's public/models/crown/moves.js and hounds.js, joint for joint.
// Everything here stays in the web's own space (x forward, y up, z towards the viewer), so the numbers can
// be compared directly. CrownBeast turns the result into a picture.
public struct BeastState {
    public double bite,t,pleased;
    public double rush,charge,shot;                     // dragon
    public double flap,dive;                            // eagle
    public double swim,power,lean,shake;                // shark
    public double rise,reach,squeeze,x,y;               // kraken
    public double cast,wind,rest;                       // ninja
    public double stride,leap,stand;                    // wolf and fox
    public Func<double,double> trail;                   // how far the heading has turned since that many ms ago
}
public struct BeastVec {
    public double x,y,z;
    public BeastVec(double x,double y,double z=0){this.x=x;this.y=y;this.z=z;}
    public static BeastVec operator+(BeastVec a,BeastVec b)=>new BeastVec(a.x+b.x,a.y+b.y,a.z+b.z);
    public static BeastVec operator-(BeastVec a,BeastVec b)=>new BeastVec(a.x-b.x,a.y-b.y,a.z-b.z);
    public static BeastVec operator*(BeastVec a,double k)=>new BeastVec(a.x*k,a.y*k,a.z*k);
    public double Dot(BeastVec b)=>x*b.x+y*b.y+z*b.z;
    public static BeastVec Cross(BeastVec a,BeastVec b)=>new BeastVec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
    public BeastVec Unit(){double l=Math.Sqrt(Dot(this));return l>0?this*(1/l):this;}
}
public sealed class BeastBone {
    public readonly string name;public readonly BeastBone parent;
    public readonly BeastVec at,rest;                   // in the sculpt, and from its parent
    public BeastVec pos,turn,size=new BeastVec(1,1,1);
    BeastVec X,Y,Z;bool based;
    // World matrix, three rows of four.
    public readonly double[] m=new double[12];
    public BeastBone(string name,BeastBone parent,BeastVec at){
        this.name=name;this.parent=parent;this.at=at;
        pos=rest=parent==null?at:at-parent.at;
    }
    public void Size(double k)=>size=new BeastVec(k,k,k);
    public void Turn(double x,double y,double z){turn=new BeastVec(x,y,z);based=false;}
    public void Basis(BeastVec x,BeastVec y,BeastVec z){X=x;Y=y;Z=z;based=true;}
    public void Place(){
        BeastVec a,b,c;
        if(based){a=X;b=Y;c=Z;}else{
            // Turns about x, then y, then z, in the order the web applies them.
            double cx=Math.Cos(turn.x),sx=Math.Sin(turn.x),cy=Math.Cos(turn.y),sy=Math.Sin(turn.y),cz=Math.Cos(turn.z),sz=Math.Sin(turn.z);
            a=new BeastVec(cy*cz,cx*sz+sx*cz*sy,sx*sz-cx*cz*sy);
            b=new BeastVec(-cy*sz,cx*cz-sx*sz*sy,sx*cz+cx*sz*sy);
            c=new BeastVec(sy,-sx*cy,cx*cy);
        }
        a*=size.x;b*=size.y;c*=size.z;
        if(parent==null){Put(0,a);Put(1,b);Put(2,c);Put(3,pos);return;}
        var p=parent.m;
        BeastVec Spin(BeastVec v)=>new BeastVec(p[0]*v.x+p[1]*v.y+p[2]*v.z,p[4]*v.x+p[5]*v.y+p[6]*v.z,p[8]*v.x+p[9]*v.y+p[10]*v.z);
        Put(0,Spin(a));Put(1,Spin(b));Put(2,Spin(c));
        Put(3,Spin(pos)+new BeastVec(p[3],p[7],p[11]));
    }
    void Put(int column,BeastVec v){m[column]=v.x;m[4+column]=v.y;m[8+column]=v.z;}
}
public sealed class BeastRig {
    public readonly string style;public readonly int tier;
    public readonly BeastBone root=new BeastBone("*",null,new BeastVec());
    public readonly List<BeastBone> order=new List<BeastBone>();
    readonly Dictionary<string,BeastBone> b=new Dictionary<string,BeastBone>();
    Action<BeastState> move;
    const double PI=Math.PI,TAU=2*Math.PI;
    static double Sin(double v)=>Math.Sin(v);
    static double Cos(double v)=>Math.Cos(v);
    static double Clamp(double v,double a=0,double c=1)=>Math.Min(c,Math.Max(a,v));
    static double Mix(double a,double c,double k)=>a+(c-a)*k;
    static double Smooth(double v){double k=Clamp(v);return k*k*(3-2*k);}
    static double Ease(double a,double c,double x)=>Smooth((x-a)/(c-a));
    static double Near(double v)=>Math.Atan2(Sin(v),Cos(v));
    static double Hypot(double x,double y)=>Math.Sqrt(x*x+y*y);
    public static (int width,int height,double slit) Frame(string style)=>style switch{
        "ninja"=>(460,400,0),"wolf"=>(500,360,0),"kitsune"=>(500,400,1),"dragon"=>(620,360,1),
        "eagle"=>(500,420,0),"shark"=>(500,360,0),_=>(580,380,0)};

    public BeastRig(string style,int tier,IEnumerable<(string name,string parent,BeastVec at)> joints){
        this.style=style;this.tier=tier;
        foreach(var j in joints){
            var q=new BeastBone(j.name,string.IsNullOrEmpty(j.parent)?root:b[j.parent],j.at);
            b[j.name]=q;order.Add(q);
        }
        move=style switch{"dragon"=>Dragon(),"eagle"=>Eagle(),"shark"=>Shark(),"kraken"=>Kraken(),"ninja"=>Ninja(),_=>Hound(style=="kitsune")};
    }
    public BeastBone this[string name]=>b[name];
    public double fierce,blink,charge;
    public void Pose(BeastState s){
        // Determined on the way in, fierce at the strike, pleased afterwards.
        double push=style=="ninja"?Ease(.2,.5,s.cast)*(1-Ease(.88,1,s.cast)):Math.Max(s.bite,Math.Max(s.dive,s.squeeze));
        double calm=style=="kitsune"?.8:style=="kraken"?.1:.42;
        fierce=(calm+(1-calm)*Ease(.1,.7,push))*(1-.85*s.pleased);
        double beat=(s.t+500)%2700;blink=push>.4?0:Math.Max(0,1-Math.Abs(beat-90)/90);
        charge=Clamp(style=="kraken"?s.squeeze:s.bite);
        if(b.ContainsKey("browl"))foreach(int side in sides){
            var q=b[side>0?"browl":"browr"];double tilt=-.10+.42*fierce;
            if(style=="kraken")q.turn.z=side*tilt;else if(style=="ninja")q.turn.x=side*-tilt;else q.turn.z=-tilt;
            q.pos.y=q.rest.y-2.6*fierce+2*s.pleased;
        }
        move(s);
        root.Place();foreach(var q in order)q.Place();
    }
    static readonly int[] sides={1,-1};
    static double Still(double ms)=>0;
    void Crowned(){if(b.TryGetValue("crown",out var c))c.Size(tier>=2?1:.001);}

    Action<BeastState> Dragon(){
        Crowned();
        return s=>{
            double R=Smooth(s.rush),C=Smooth(s.charge)*(1-Smooth(s.shot)),S=Smooth(s.shot),t=s.t,bite=s.bite;
            var trail=s.trail??Still;
            root.Turn(0,-.34+.10*Sin(t*.0021),0);
            double x=36-5*C,y=-2*C,z=0;
            for(int i=0;i<15;i++){
                double u=i/14.0,w=i*.56-t*.0062,neck=Math.Max(0,1-i/5.0);
                double a=.22*(1-.5*R)+1.22*(1-.30*R)*Sin(w+.5)*Math.Min(1,.25+u*1.5)*(1-.55*C*neck)+C*1.05*Sin(i*.95+.35)*Math.Min(1,neck*1.6)-S*.25*neck+trail(40+i*26)*.85;
                double c=.62*Cos(w*.8)*Math.Min(1,u*2);
                var q=b["s"+i];q.pos=new BeastVec(x,y,z);
                var X=new BeastVec(Cos(a)*Cos(c),Sin(a)*Cos(c),-Sin(c));
                var Z=new BeastVec(Sin(c)*.8,.10*Sin(w),1);Z=(Z-X*Z.Dot(X)).Unit();
                q.Basis(X,BeastVec.Cross(Z,X),Z);
                x-=X.x*24;y-=X.y*24;z-=X.z*24;
            }
            var head=b["head"];
            head.pos=new BeastVec(41-3*C+3*S,5+1.6*Sin(t*.006)*(1-R),0);
            head.Turn(.06*Sin(t*.004),.05*Sin(t*.005),.10+.14*bite-.03*Sin(t*.006)+.10*C-.12*S);head.Size(1.36);
            b["jaw"].turn.z=.08-.44*Math.Max(0,bite-.1);
            foreach(var (k,g) in new[]{("l",0.0),("r",1.7)}){
                foreach(var (n,lag) in new[]{("arm",0.0),("leg",1.4)}){
                    double v=Sin(t*.0068-g-lag),r=R*(n=="arm"?1:.9);
                    b[n+k].turn.z=Mix(.25+.50*v,-1.35+.10*v,r);
                    b[n+k+"2"].turn.z=Mix(-.15-.35*v,-.35-.08*v,r);
                    b[n+k+"3"].turn.z=Mix(.1-.4*v,-.55,r);
                }
                for(int j=0;j<5;j++){
                    var q=b["wh"+k+j];
                    q.turn.z=(j>0?-.05:.34-.25*R)+(.20-.08*R)*Sin(t*.0072-j*.9+g)+Clamp(trail(60+j*45)-trail(20+j*45),-.4,.4)*.6;
                    q.turn.y=(k=="l"?1:-1)*(j>0?-.08:.55-.2*R)+.12*Sin(t*.006-j+g);
                }
            }
        };
    }
    // One wing beat: a quick push down, then a slower lift. 1 is wings high, -1 wings low.
    const double Down=.38;
    static double Beat(double flap){double p=flap/TAU-Math.Floor(flap/TAU);return p<Down?Cos(PI*p/Down):-Cos(PI*(p-Down)/(1-Down));}
    Action<BeastState> Eagle(){
        Crowned();
        return s=>{
            double flap=s.flap,dive=s.dive,t=s.t;
            double p=flap/TAU-Math.Floor(flap/TAU),high=Beat(flap),late=Beat(flap-.55),tip=Beat(flap-.95),open=1-.80*Smooth(dive*1.3);
            double up=p>Down?Sin(PI*(p-Down)/(1-Down)):0,fold=up*up*open,talons=Smooth((dive-.45)/.5),tuck=Smooth(dive*1.3);
            root.Turn(.10+.16*Sin(t*.003),-.62,.08*dive);
            b["root"].pos.y=-9*Beat(flap-.7)*open;b["root"].turn.z=.08*late*open-.16*tuck+.30*talons;
            b["neck"].turn.z=-.05*late*open+.16*tuck-.16*talons;b["head"].turn.z=-.04*late*open+.06*dive-.10*talons;b["head"].Size(1.36);
            b["jaw"].turn.z=-.08-.45*Math.Max(s.bite,talons);
            foreach(int side in sides){
                string k=side>0?"l":"r";
                b["wing"+k].Turn(-side*(.28+.80*high*open+.45*tuck),side*(.62*tuck+.26*fold),0);
                b["wing"+k+"2"].Turn(-side*(.55*(late-high)*open-.06),-side*(.50*tuck+.52*fold),0);
                b["wing"+k+"3"].Turn(-side*(.62*(tip-late)*open),side*(.95*tuck+.80*fold),0);
                b["leg"+k].turn.z=-1.25-.15*tuck*(1-talons)+2.15*talons+.06*late;b["foot"+k].turn.z=-.4+.95*talons;
            }
            b["tail"].Turn(.12*Sin(t*.004),0,.10*tip*open+.10*tuck-.38*talons);
        };
    }
    Action<BeastState> Shark()=>s=>{
        double w=s.swim,H=1+.7*s.power,held=s.shake,t=s.t;var trail=s.trail??Still;
        root.Turn(.07*Sin(t*.005)+s.lean,-.36-.10*Sin(w)*(1-.5*s.power)+.10*held,.05*s.bite);
        b["mid"].turn.y=.13*H*Sin(w-.7)-.26*held;b["back"].turn.y=.27*H*Sin(w-1.5)-.34*held;b["tail"].turn.y=.44*H*Sin(w-2.4)-.30*held;
        b["mid"].turn.z=Clamp(trail(70),-.45,.45)*.55;b["back"].turn.z=Clamp(trail(150)-trail(70),-.45,.45)*.8;b["tail"].turn.z=Clamp(trail(240)-trail(150),-.45,.45);
        b["jaw"].turn.z=.05-.42*s.bite;b["jaw"].pos.x=46+3*s.bite;b["helm"].Size(tier>=2?1:.001);
        b["finl"].Turn(.16*Sin(t*.006)-.30*s.lean,.30*s.power,0);b["finr"].Turn(-.16*Sin(t*.006)-.30*s.lean,-.30*s.power,0);
    };

    Action<BeastState> Kraken(){
        Crowned();
        const double Wrap=3.7,Sharp=1.3;                // how far an arm goes round, and the most one link may bend
        var P=new BeastVec[9];var loose=new BeastVec[9];var shut=new BeastVec[9];
        var turns=new[]{0,.55,.30,.80};
        return s=>{
            double t=s.t,reach=s.reach,squeeze=s.squeeze;
            double g0=Sin(PI*Clamp((reach-.25)/.75)),gather=g0*g0*(1-squeeze),grip=Sin(PI*Math.Min(1,squeeze*1.15));
            root.Size(Math.Max(.01,s.rise));
            var head=b["head"];
            head.Turn(.05*Sin(t*.004)+.10*squeeze-.08*gather,.16*Sin(t*.0032),.05*Sin(t*.0026));head.pos.y=10+5*Sin(t*.006)-7*gather+4*grip;
            double breath=1+.025*Sin(t*.006)+.11*gather-.06*grip;head.size=new BeastVec(breath,1/breath,breath);
            b["beak"].size=new BeastVec(1+.08*squeeze,1+.75*squeeze+.06*Sin(t*.01),1);
            for(int n=0;n<8;n++){
                int a=n<4?-1:1,i=n%4;double wait=turns[i]+(a>0?.20:0);
                bool on=!((tier==1&&i==1)||(tier<3&&i==3));
                double theta=t*.0052+i*1.4+a,own=Clamp(reach*1.8-wait*.8);
                double Out(double u)=>Smooth(own*(1+.45*u)-.45*u*(1-own))*Math.Pow(own,u*.9);
                if(i<2){
                    for(int hold=0;hold<2;hold++)for(int j=0;j<9;j++){
                        double u=j/8.0,k=u*(hold>0?1:.32),sway=Sin(theta-u*2.4)*15*u;
                        (hold>0?shut:loose)[j]=new BeastVec(a*(26+(138-i*38+sway)*Sin(k*2.15)+26*Sin(k*7)*k),-9-26*Sin(k*6)+k*(122-i*51+sway)-34*Math.Pow(k,6),-25-i*16+8*Sin(theta+k*3));
                    }
                }else{
                    double f=i==2?1:-1;
                    double Deep(double u,double k)=>(36+f*18+14*Sin(theta+k*5))*Math.Min(1,u*1.6)+u*31;
                    for(int j=0;j<9;j++){
                        double u=j/8.0,k=u*.32,sway=Sin(theta-u*2.4)*15*u;
                        loose[j]=new BeastVec(a*(14+(138+sway)*Sin(u*2.5)*.52),-14-(38+f*18)*Sin(u*3.5)+sway*u,Deep(u,k));
                    }
                    double cx=s.x,cy=s.y+f*14,off=Hypot(cx,cy+14);if(off==0)off=1;
                    double ux=cx/off,uy=(cy+14)/off,vx=a*uy,vy=-a*ux,from=1.75+f*.15;
                    for(int j=4;j<9;j++){
                        double u=j/8.0,at=from-(u-.5)*Wrap*2,ring=Mix(56,37,Smooth(squeeze*1.35-.35*u));
                        shut[j]=new BeastVec(cx+ring*(ux*Cos(at)+vx*Sin(at)),cy+ring*(uy*Cos(at)+vy*Sin(at)),Deep(u,u));
                    }
                    var E=shut[4];double len=.38*Hypot(E.x-a*14,E.y+14);
                    double c1x=a*48+ux*len*.4,c1y=-56-f*12+uy*len*.4,c2x=E.x-(ux*Sin(from)-vx*Cos(from))*len,c2y=E.y-(uy*Sin(from)-vy*Cos(from))*len;
                    for(int d=0;d<17;d++){
                        double v=d/16.0,w=1-v,b0=w*w*w,b1=3*w*w*v,b2=3*w*v*v,b3=v*v*v,sway=Sin(theta-v*1.2)*9*Sin(PI*v);
                        dotX[d]=b0*a*14+b1*c1x+b2*c2x+b3*E.x+a*sway;dotY[d]=b0*-14+b1*c1y+b2*c2y+b3*E.y+sway;
                        run[d]=d==0?0:run[d-1]+Hypot(dotX[d]-dotX[d-1],dotY[d]-dotY[d-1]);
                    }
                    for(int j=0,d=1;j<4;j++){
                        double want=run[16]*j/4;while(run[d]<want)d++;
                        double span=run[d]-run[d-1],k=(want-run[d-1])/(span==0?1:span);
                        shut[j]=new BeastVec(Mix(dotX[d-1],dotX[d],k),Mix(dotY[d-1],dotY[d],k),Deep(j/8.0,j/8.0));
                    }
                }
                // Each link turns from loose to closed. Sliding the points instead would drag an arm through itself.
                double was0=-PI/2,was1=-PI/2,held=0;
                P[0]=loose[0];
                for(int j=1;j<9;j++){
                    double r=Out((j-.5)/8);
                    var A0=loose[j]-loose[j-1];var A1=shut[j]-shut[j-1];
                    was0+=Near(Math.Atan2(A0.y,a*A0.x)-was0);was1+=Near(Math.Atan2(A1.y,a*A1.x)-was1);
                    double want=Mix(was0,was1,r),turn=j>1?held+Clamp(want-held,-Sharp,Sharp):want,far=Mix(Hypot(A0.x,A0.y),Hypot(A1.x,A1.y),r);
                    held=turn;
                    P[j]=new BeastVec(P[j-1].x+a*Cos(turn)*far,P[j-1].y+Sin(turn)*far,P[j-1].z+Mix(A0.z,A1.z,r));
                }
                var before=new BeastVec();
                for(int j=0;j<9;j++){
                    var q=b["a"+n+"_"+j];q.pos=P[j];
                    var X=(P[Math.Min(8,j+1)]-P[Math.Min(7,j)]).Unit();if(j>0)X=(X+before*.8).Unit();
                    var Y=new BeastVec(i<2?-a*.25:0,.15,-1);Y=(Y-X*Y.Dot(X)).Unit();before=X;
                    q.Basis(X,Y,BeastVec.Cross(X,Y));q.Size(on?1:.001);if(!on)q.pos=new BeastVec(0,0,-20);
                }
            }
        };
    }
    readonly double[] dotX=new double[17],dotY=new double[17],run=new double[17];

    Action<BeastState> Ninja(){
        Crowned();
        foreach(string k in new[]{"l","r"}){b["hand"+k].Size(1.55);b["foot"+k].Size(1.45);b["arm"+k].size=new BeastVec(1.18,1,1.18);b["leg"+k].size=new BeastVec(1.16,1,1.16);}
        return s=>{
            double t=s.t,cast=s.cast;
            double Part(double from,double to)=>Smooth((cast-from)/(to-from));
            double up=Smooth(s.wind),ease=1-.55*Smooth(s.rest),sway=Sin(t*.005);
            double hips=Part(.42,.74),chest=Part(.48,.80),arm=Part(.52,.84),hb=up*(1-hips),cb=up*(1-chest),ab=up*(1-arm);
            root.Turn(0,-.46+(.34*hips-.24*hb)*ease,.06*sway);
            var body=b["root"];body.turn.z=-.10+(-.28*hips+.24*hb)*ease;body.pos.y=4*sway+5*hb-5*hips*ease;body.pos.x=-7*hb+8*hips*ease;
            b["chest"].Turn(0,(-.60*cb+.62*chest)*ease,(-.18*chest+.14*cb)*ease);
            b["head"].Turn(0,(.62*cb-.62*chest)*ease-.12,.08-.04*chest);b["head"].Size(1.62);
            b["arml"].Turn(.30*ab+.1,-.2*arm,-.35*(1-up)-2.62*ab-4.55*arm-.35*arm*Smooth(s.rest));
            b["armr"].Turn(-.30,0,.55+.65*cb-.75*chest*ease);b["armr2"].turn.z=.75-.45*cb+.6*chest;b["handr"].turn.z=.2;
            b["legl"].Turn(.12,0,1.35+.10*sway+.15*hb-.45*hips*ease);b["legl2"].turn.z=-2.0+.65*hips*ease;
            b["legr"].Turn(-.12,0,-.35-.12*sway+.15*hb-.35*hips*ease);b["legr2"].turn.z=-1.25-.25*sway+.55*hips*ease;b["footl"].turn.z=-.5;b["footr"].turn.z=-.75;
            foreach(string k in new[]{"l","r"})for(int j=0;j<6;j++){
                var q=b["scarf"+k+j];double o=k=="l"?0:1.1;
                q.turn.z=(j>0?-.02:-.42+(o>0?.28:0))+(.12+.035*j)*Sin(t*.0085-j*.85+o)+.16*Smooth((cast-.5-j*.05)/.3)*(1-Smooth(s.rest));
                q.turn.y=.16*Sin(t*.0068-j*.7+o*2);
            }
        };
    }

    // ---- wolf and fox: a rotary gallop with planted paws, a leap, and for the fox a stand on its perch ----
    sealed class Leg {
        public string n;public bool fore;public BeastVec r2,r3;public double l1,l2,toeX,toeY,land;
        public double[] leap,stand;
    }
    Action<BeastState> Hound(bool fox){
        double duty=fox?.23:.27,step=fox?48:60,ground=fox?-63:-72,bob=fox?6:5,lean=.11,bend=fox?.30:.26;const double lift=13;
        var grow=fox?new BeastVec(.98,.98,1.02):new BeastVec(1.06,1.06,1.16);
        int tails=fox?tier*3:1;
        var pick=tails==3?new[]{1,4,7}:tails==6?new[]{0,2,3,5,6,8}:new[]{0,1,2,3,4,5,6,7,8};
        var land=fox?new[]{.55,.46,0,.05}:new[]{.59,.47,0,.11};
        var leaps=fox?new[]{new[]{70,-15,.5},new[]{61,-33,.25},new[]{-70,-35,-1.15},new[]{-60,-50,-1.05}}:new[]{new[]{76,-16,.5},new[]{66,-36,.25},new[]{-72,-36,-1.15},new[]{-62,-52,-1.05}};
        var stands=new[]{new[]{3,ground,0},new[]{30,ground+24,-.45},new[]{-7,ground,0},new[]{6,ground,0}};
        var legs=new Leg[4];string[] names={"forel","forer","hindl","hindr"};
        for(int i=0;i<4;i++){
            var l=legs[i]=new Leg{n=names[i],fore=i<2,r2=b[names[i]+"2"].rest,r3=b[names[i]+"3"].rest,toeX=i<2?8:9,toeY=i<2?-17:-24,land=land[i],leap=leaps[i],stand=stands[i]};
            l.l1=Hypot(l.r2.x,l.r2.y);l.l2=Hypot(l.r3.x,l.r3.y);
        }
        double PitchAt(double p)=>lean*Cos(TAU*(p-.15));
        double BendAt(double p)=>Cos(TAU*(p-.93));
        (double x,double y,double turn) Run(Leg l,double p){
            double u=p-l.land;u-=Math.Floor(u);double half=step/2,centre=l.fore?5:-1;
            if(u<duty){
                double q=u/duty;
                return (centre+half-step*q,ground,l.fore?-.75*Smooth((q-.6)/.4):-.7*Smooth((q-.5)/.5));
            }
            double k=(u-duty)/(1-duty),s=-step*(1-duty)/duty*.22,k2=k*k,k3=k2*k;
            double x=(2*k3-3*k2+1)*-half+(k3-2*k2+k)*s+(3*k2-2*k3)*half+(k3-k2)*s,off=l.fore?-.75:-.7;
            return (centre+x,ground+(l.fore?1.35:1)*lift*Math.Pow(Math.Max(0,Sin(PI*k)),1.5),Mix(off-(l.fore?.45:.1)*Sin(PI*Math.Min(1,k*1.5)),0,Smooth((k-.2)/.75)));
        }
        return st=>{
            double t=st.t,bite=st.bite,p=st.stride/TAU,P=Smooth(st.stand),L=Smooth(st.leap)*(1-P),go=(1-L)*(1-P);
            double breath=Sin(t*.0045),flex=BendAt(p)*bend*go-.16*L+.05*P,pitch=PitchAt(p)*go+(fox?.10:.02)*L+(.05+.012*breath)*P;
            BeastBone body=b["root"],hips=b["hips"],chest=b["chest"],neck=b["neck"],head=b["head"];
            root.Turn(0,-.52+.06*Sin(t*.003),0);
            double back=fox?14:4;
            hips.pos.x=hips.rest.x+back+9*flex;b["helm"].Size(tier>=2?1:.001);
            body.turn.z=pitch;body.turn.x=(fox?.03:.05)*Sin(TAU*(p-.1))*go;
            body.pos.y=(fox?0:-3)+bob*Cos(2*TAU*(p-.42))*go+3*L+(1.6*breath-1)*P;
            hips.turn.z=flex;chest.turn.z=-.72*flex;
            double tilt=pitch+chest.turn.z,gaze=fox?Mix(-.02,.10,P):-.10+.10*L;
            neck.turn.z=gaze+.10*bite-.50*tilt;
            head.Turn(.07*Sin(t*.005),.10*Sin(t*.0021)*P,-.38*tilt+.16*bite-.04+.03*breath*P);
            head.Size(fox?1.56:1.34);b["jaw"].turn.z=.02-.42*Math.Max(0,bite-.12);
            foreach(var l in legs){
                var part=l.fore?chest:hips;var q=b[l.n];var r=Run(l,p);
                double wave=l.n=="forer"?5*Sin(t*.008)*P:0;
                double tx=r.x*go+l.leap[0]*L+l.stand[0]*P,ty=r.y*go+l.leap[1]*L+(l.stand[1]+wave)*P,tp=r.turn*go+l.leap[2]*L+l.stand[2]*P;
                q.pos.x=q.rest.x+(l.fore?.14:.05)*tx;
                double up=body.turn.z,turn=up+part.turn.z,px=part.pos.x,py=part.pos.y;
                double hx=px*Cos(up)-py*Sin(up)+q.pos.x*Cos(turn)-q.pos.y*Sin(turn),hy=body.pos.y+px*Sin(up)+py*Cos(up)+q.pos.x*Sin(turn)+q.pos.y*Cos(turn);
                double fx=q.rest.x+part.rest.x+(l.fore?0:back)+tx-hx,fy=ty-hy;
                q.size=grow;
                // Two bones and a paw held at its own angle have one exact answer.
                double size=grow.x,c=Cos(tp),s=Sin(tp);
                double ax=fx-size*(l.toeX*c-l.toeY*s),ay=fy-size*(l.toeX*s+l.toeY*c),far=Hypot(ax,ay),full=size*(l.l1+l.l2),knee=full*.94;
                double d=Math.Max(size*Math.Abs(l.l1-l.l2)*1.05,far>knee?knee+full*.055*(1-Math.Exp(-(far-knee)/(full*.055))):far)/size;
                double inner=Math.Acos(Clamp((l.l1*l.l1+d*d-l.l2*l.l2)/(2*l.l1*d),-1,1)),fold=Math.Acos(Clamp((l.l1*l.l1+l.l2*l.l2-d*d)/(2*l.l1*l.l2),-1,1));
                double side=l.fore?-1:1,a1=Math.Atan2(ay,ax)+side*inner,a2=a1-side*(PI-fold);
                double a=Near(a1-Math.Atan2(l.r2.y,l.r2.x)-turn),b2=Near(a2-Math.Atan2(l.r3.y,l.r3.x)-turn-a);
                q.turn.z=a;b[l.n+"2"].turn.z=b2;b[l.n+"3"].turn.z=Near(tp-turn-a-b2);
            }
            foreach(var (k,lag) in new[]{("l",0.0),("r",.55)})
                b["ear"+k].turn.z=(fox?.10:.42)+.20*bite-1.1*PitchAt(p-.10)*go+.24*L+.07*Sin(t*.009+lag*3)*(.35+.65*P);
            for(int i=0;i<(fox?9:1);i++){
                int found=Array.IndexOf(pick,i);bool on=!fox||found>=0;
                double slot=fox?(tails==9?i:found):0,u=fox&&tails>1?slot/(tails-1)*2-1:0;
                if(fox)b["tail"+i+"_0"].Size(on?1:.001);
                for(int j=0;j<5;j++){
                    var q=b["tail"+i+"_"+j];
                    double late=p-.09-j*.085-(fox?Math.Abs(u)*.05:0),wave=Sin(t*.0045-j*.75+i*1.3);
                    double drag=-(PitchAt(late)*1.5+BendAt(late)*bend*.55)*go*(.45+j*.22),sway=wave*(.05+.06*P)*(.5+j*.28);
                    q.turn.z=(fox?(j==0?-.72-.62*u:-.13*u*(j<3?1:-1.2)):j==0?-.18-.14*L:.05)+drag*(fox?.6:1)+sway+.05*L*(j>0?1:0);
                    q.turn.y=(fox&&j==0?.42*u:0)+.09*Sin(t*.004-j*.7+i*2.1);
                }
            }
        };
    }
}
