using System;

sealed class CrownDragon {
    public readonly int tier;
    public readonly float sourceX,sourceY,boost,head;
    public readonly Flight[] flights;
    readonly float pause;
    static float Distance(float x,float y)=>(float)Math.Sqrt(x*x+y*y);
    static float Unit(float x)=>Math.Min(1,Math.Max(0,x));
    static float Sin(float a)=>(float)Math.Sin(a);
    static float Cos(float a)=>(float)Math.Cos(a);
    static float Angle(float x,float y)=>(float)Math.Atan2(y,x);
    static (float x,float y) Mouth(float x,float y,float a,float s,int face)=>
        (x+s*(62*Cos(a)-face*12*Sin(a)),y+s*(62*Sin(a)+face*12*Cos(a)));
    public readonly struct Flight {
        public readonly float start,x,y,hx,hy,aim,entry,lx,ly,distance,duration,hit;
        public readonly int face;
        public Flight(CrownDragon d,int i,float x,float y){
            this.x=x;this.y=y;start=.45f*i;
            hx=Math.Max(StrikeSpots.Across(85,85),Math.Min(StrikeSpots.Across(759,1195),x+(x>640?-285:285)));
            hy=Math.Max(d.tier>=2?StrikeSpots.Down(175,111):StrikeSpots.Down(135,71),y-190);
            // Too close for a side shot: breathe upwards from below the hand.
            if(StrikeSpots.spots!=null&&Distance(hx-x,hy-y)<166*d.boost)hy=Math.Min(y+180*d.boost,StrikeSpots.Down(318,0));
            face=hx<x?1:-1;
            aim=Angle(x-hx,y-hy);
            float travel=Distance(hx-d.sourceX,hy-d.sourceY)*1.1f;
            entry=(float)Math.Floor(.5+Math.Min(1600,Math.Max(d.tier>=2?920:1150,travel)))/1000;
            (lx,ly)=Mouth(hx,hy,aim,.76f*d.boost*d.head,face);
            distance=Distance(x-lx,y-ly);
            duration=Math.Min(.5f,.3f+distance*.00055f);
            hit=start+entry+.5f+duration;
        }
    }
    public CrownDragon(int tier,int leader,int[] targets,string[][] hands){
        this.tier=tier;pause=.052f+.01f*tier;
        boost=tier==3?1.24f:tier==2?1.13f:1;
        head=1.32f+.08f*tier;
        int columns=Math.Min(4,hands.Length);
        float X(int seat)=>StrikeSpots.X(seat,48+seat%columns*(1188f/columns)+29+22*(hands[seat].Length-1));
        float Y(int seat)=>StrikeSpots.Y(seat,342+seat/columns*112);
        sourceX=tier==1?X(leader):640;
        sourceY=tier==1?Y(leader):288;
        flights=new Flight[targets.Length];
        for(int i=0;i<targets.Length;i++)flights[i]=new Flight(this,i,X(targets[i]),Y(targets[i]));
    }
    public float Impact(int i)=>flights[i].hit+i*pause*1.84f;
    public float Clock(float elapsed){
        foreach(var f in flights)elapsed=CrownShowdown.Recover(elapsed,f.hit,pause);
        return elapsed;
    }
    public readonly struct Pose {
        public readonly float x,y,angle,scale,alpha,mouth,ox,oy,radius,bearing,trail,charge,shot,joy;
        public readonly int frame;
        public Pose(CrownDragon d,Flight f,float clock){
            this=default;
            float t=clock-f.start,k=Unit(t/f.entry),b=Unit((t-f.entry)*2),exit=Unit((clock-f.hit)/.95f);
            frame=(int)Math.Floor(.5+7*k+4*b+4*exit);
            alpha=Unit(k*4.5f)*Unit((1-exit)*2.5f);
            float dx=f.hx-d.sourceX,dy=f.hy-d.sourceY,arc=f.hx>d.sourceX?.22f:-.22f;
            float e=.5f-.5f*Cos(k*(float)Math.PI);
            float tangent=Angle(dx+2*arc*dy*(1-2*e),dy-2*arc*dx*(1-2*e));
            float grow=b<.5f?4*b*b*b:1-4*(1-b)*(1-b)*(1-b);
            scale=(.34f+.34f*Unit(k*2.1f)+.08f*grow)*d.boost;
            mouth=.1f+.9f*grow;
            if(k<1){
                x=d.sourceX+dx*e+2*arc*dy*e*(1-e);
                y=d.sourceY+dy*e-2*arc*dx*e*(1-e);
                angle=tangent;
                return;
            }
            float r=34*d.boost;
            if(b<1){
                charge=Unit(b*1.6f);shot=Math.Max(0,(b-.72f)/.28f);
                float pull=Sin((float)Math.PI*Unit(b/.92f));
                pull*=pull*30*d.boost;
                x=f.hx-pull*Cos(f.aim);y=f.hy-pull*Sin(f.aim);
                float turn=f.aim-.22f*f.face*(1-grow)-tangent;
                angle=tangent+Angle(Cos(turn),Sin(turn))*Unit(b*3);
                (ox,oy)=Mouth(x,y,angle,scale*d.head,Cos(angle)<0?-1:1);
                bearing=Angle(f.x-ox,f.y-oy);
                radius=r*(.08f+.92f*grow)*(1+.05f*Sin(b*15));
                return;
            }
            float fly=Unit(1+(clock-f.hit)/f.duration),u=fly*(.36f+.64f*fly);
            joy=fly;charge=1-fly;shot=1-fly*fly;
            dx=f.x-f.lx;dy=f.y-f.ly;
            float bend=Math.Min(56,Math.Min(f.distance*.17f,Math.Max(0,Math.Min(f.ly,f.y)-r)));
            ox=f.lx+dx*u;oy=f.ly+dy*u-4*bend*u*(1-u);
            bearing=Angle(dx,dy-4*bend*(1-2*u));
            trail=Math.Min(1.55f,f.distance*u/(r*3.6f));
            radius=clock<f.hit?r*(1+.18f*fly):0;
            float recoil=Sin((float)Math.PI*fly)*(1-fly);
            x=f.hx-32*dx/f.distance*recoil+exit*exit*f.face*440;
            y=f.hy-20*dy/f.distance*recoil-exit*exit*400;
            mouth=1-.7f*fly;
            angle=f.aim-f.face*1.32f*exit;
        }
    }
}
