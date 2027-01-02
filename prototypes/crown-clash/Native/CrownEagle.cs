using System;

sealed class CrownEagle {
    public readonly int tier;
    public readonly float sourceX,sourceY,boost,bank;
    public readonly Flight[] flights;
    readonly float pause;
    public readonly struct Flight {
        public readonly float start,hit,duration,x,y,midX,midY,tileX,tileY;
        public Flight(int i,float x,float y,float tileX,float tileY,float sx,float sy){
            this.x=x;this.y=y;this.tileX=tileX;this.tileY=tileY;
            float d=(float)Math.Sqrt((x-sx)*(x-sx)+(y-sy)*(y-sy));
            start=i*.45f;
            duration=(float)Math.Floor(Math.Min(1300,Math.Max(1050,d*.92f))+.5)/1000;
            hit=start+duration;
            midX=(x+sx)/2+(x>=sx?1:-1)*Math.Min(82,d*.15f);
            midY=Math.Max(StrikeSpots.Down(228,164),(y+sy)/2-112);
        }
    }
    public CrownEagle(int tier,int leader,int[] targets,string[][] hands){
        this.tier=tier;
        pause=tier==3?.115f:.095f;
        boost=tier==3?1.24f:tier==2?1.12f:1;
        bank=tier==3?.38f:tier==2?.32f:.25f;
        int columns=Math.Min(4,hands.Length);
        float pitch=1188f/columns;
        float X(int seat)=>StrikeSpots.X(seat,48+seat%columns*pitch+29+22*(hands[seat].Length-1));
        float Y(int seat)=>StrikeSpots.Y(seat,342+seat/columns*112);
        sourceX=tier==1?X(leader):640;
        sourceY=tier==1?Y(leader):288;
        flights=new Flight[targets.Length];
        for(int i=0;i<targets.Length;i++){
            int seat=targets[i];
            flights[i]=new Flight(i,X(seat),Y(seat),StrikeSpots.X(seat,48+seat%columns*pitch+(pitch-9)/2),Y(seat)+14,sourceX,sourceY);
        }
    }
    public float Clock(float elapsed){
        foreach(var f in flights){
            if(elapsed<=f.hit)break;
            elapsed=CrownShowdown.Recover(elapsed,f.hit,pause);
        }
        return elapsed;
    }
    // The first cut and bank begin 95 ms into the pause. On the fixed
    // board the bank completes before the next target freezes the clock.
    public float Impact(int i)=>flights[i].hit+i*pause*1.84f;
    public float Release(int i)=>Impact(i)+pause*1.84f+bank;
    static readonly (float angle,int offset)[][] cuts={
        new[]{(-.7f,-26),(-.95f,4),(-.45f,30)},
        new[]{(-.8f,-32),(.75f,-10),(-.5f,16),(.5f,34),(-.95f,2)},
        new[]{(-.85f,-42),(.85f,-24),(-.55f,0),(.55f,18),(-1.05f,-10),(.15f,34),(-.35f,-30)}
    };
    public int Count=>cuts[tier-1].Length;
    public (float angle,int offset) Cut(int i)=>cuts[tier-1][i];
    public float CutTime(int i,int j)=>Impact(i)+.095f+j*(tier==3?.052f:tier==2?.062f:.065f);
    public float Recoil(float elapsed,out int target){
        target=-1;
        float last=-1;
        for(int i=0;i<flights.Length;i++)for(int j=0;j<Count;j++){
            float t=CutTime(i,j);
            if(t<=elapsed&&t>last&&elapsed-t<.42f){last=t;target=i;}
        }
        return target<0?-1:elapsed-last;
    }
    static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    public readonly struct Pose {
        public readonly float x,y,angle,altitude,scale,dive,alpha,flap,joy;
        public readonly int frame;
        public Pose(CrownEagle bird,Flight f,float clock){
            float k=Unit((clock-f.start)/f.duration);
            float e=k<.65f?k*.8f:.52f+.48f*(float)Math.Pow((k-.65f)/.35f,1.45),u=1-e;
            float dx=u*(f.midX-bird.sourceX)+e*(f.x-f.midX);
            float dy=u*(f.midY-bird.sourceY)+e*(f.y-30-f.midY);
            angle=(float)Math.Atan2(dy,dx);
            float b=Unit((clock-f.hit)/bird.bank),exit=Unit((clock-f.hit-bird.bank)/.48f);
            float px=u*u*bird.sourceX+2*u*e*f.midX+e*e*f.x;
            float py=u*u*bird.sourceY+2*u*e*f.midY+e*e*(f.y-30);
            x=px+260*(float)Math.Cos(angle)*(.45f*b+.8f*exit);
            y=py+(140*(float)Math.Sin(angle)-200)*.45f*b-240*exit;
            alpha=1-exit;
            flap=k*(float)Math.PI*3.5f+b*bird.bank*21+exit*9;joy=Unit(b*2);
            altitude=clock<f.hit?(float)Math.Sin(Math.PI*e)*145:40+90*b;
            float tuck=Unit((k-.58f)/.36f);
            dive=Math.Max(0,tuck-2*b);
            scale=(.18f+.86f*Unit(k*3.1f)-.18f*tuck)*bird.boost*(StrikeSpots.spots==null?.96f:.93f)*(1+.2f*exit);
            frame=(int)Math.Floor(15*k+6*b+8*exit+.5f);
        }
    }
}
