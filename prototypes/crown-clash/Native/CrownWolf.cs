using System;

// All three targets start before the first bite. Each freeze delays the
// remaining lunges, but the claw timers keep running in wall time.
sealed class CrownWolf {
    public const float Rise=.76f,Dive=.39f,Interval=.45f;
    public readonly int tier;
    public readonly float sourceX,sourceY,boost;
    public readonly Strike[] strikes;
    readonly float pause;
    public CrownWolf(int tier,int leader,int[] targets,string[][] hands){
        this.tier=tier;
        pause=tier==3?.12f:.09f;
        boost=1+tier*.065f;
        int columns=Math.Min(4,hands.Length);
        float pitch=1188f/columns;
        float CardX(int seat)=>StrikeSpots.X(seat,48+seat%columns*pitch+29+22*(hands[seat].Length-1));
        float CardY(int seat)=>StrikeSpots.Y(seat,342+seat/columns*112);
        sourceX=tier==1?CardX(leader):640;
        sourceY=tier==1?CardY(leader):288;
        strikes=new Strike[targets.Length];
        for(int i=0;i<targets.Length;i++)
            strikes[i]=new Strike(CardX(targets[i]),CardY(targets[i]),boost,i);
    }
    public float Impact(int index)=>strikes[index].hit+index*pause*1.84f;
    public float Clock(float elapsed){
        foreach(var s in strikes){
            if(elapsed<=s.hit)break;
            elapsed=CrownShowdown.Recover(elapsed,s.hit,pause);
        }
        return elapsed;
    }
    public float ClawAge(float clock,int index,int claw)=>clock-Clock(Impact(index)+.045f*claw);
    public int Claws=>tier+2;
    public int Offset(int i)=>tier==3?(i-2)*21:tier==1?(i-1)*26:i==0?-34:i==1?-12:i==2?12:34;
    public readonly struct Strike {
        public readonly int facing;
        public readonly float x,y,apexX,apexY,pitch,snap,endX,endY,start,hit;
        public Strike(float x,float y,float boost,int index){
            this.x=x;this.y=y;
            // The felt centers our hand on a half pixel. Resolve the midpoint as the web does.
            facing=x>=StrikeSpots.Across(421.5f,640)?1:-1;
            apexX=640-facing*62;
            apexY=Math.Min(StrikeSpots.Down(214.5f,376),Math.Max(StrikeSpots.Down(152,88),y-120));
            float dx=x-apexX,dy=y-apexY;
            pitch=(float)Math.Atan2(dy,Math.Abs(dx));
            snap=Math.Min(1,(float)Math.Sqrt(dx*dx+dy*dy)/192)*boost;
            endX=x-facing*109*snap;
            endY=y-(109*(float)Math.Sin(pitch*.58f)-14)*snap;
            start=index*Interval;
            hit=start+Rise+Dive;
        }
    }
    static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    static float Ease(float k)=>k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
    public readonly struct Pose {
        public readonly float x,y,scale,rotation,moon,alpha,stride,bite,leap,joy;
        public readonly int frame;
        public Pose(CrownWolf pack,Strike s,float clock){
            float t=clock-s.start;
            float k=Unit(t/Rise),e=Ease(k),d=Unit((t-Rise)/Dive),q=d*d;
            float fade=Unit((clock-s.hit)/.44f);
            alpha=1-fade;
            moon=Unit(k*1.55f)*alpha;
            float aim=-.88f*e+(s.pitch+.88f)*Ease(Unit(d*2.2f));
            rotation=aim*.58f*s.facing;
            scale=(.28f+.78f*Unit(k*2.4f))*pack.boost*(1-q)+s.snap*q;
            float ax=pack.sourceX+(s.apexX-pack.sourceX)*e;
            float ay=pack.sourceY+(s.apexY-pack.sourceY)*e-38*(float)Math.Sin(Math.PI*e);
            x=ax+(s.endX-ax)*q+90*s.facing*fade;
            y=ay+(s.endY-ay)*q-64*fade;
            stride=2*(float)Math.PI*(-.12f+1.4f*k+.14f*Unit(d*3)+.7f*fade);
            bite=d>0?Math.Max(0,Math.Min(1,Math.Min(.56f+2*d,(1-d)*7))):.56f*e;
            leap=Unit(d*2.6f)*(1-Unit(fade*2.2f));joy=Math.Max(0,d*3-2);
            frame=(int)Math.Floor(9*k+6*d+4*fade+.5f);
        }
    }
}
