using System;

// All foxes share one engine clock. Starts are 450 ms apart in wall time
// and even the third fox launches before the first impact can pause play.
sealed class CrownKitsune {
    public readonly int tier;
    public readonly float sourceX,sourceY;
    public readonly Flight[] flights;
    readonly float pause;
    public int Count=>2+tier*2;
    public CrownKitsune(int tier,int leader,int[] targets,string[][] hands){
        this.tier=tier;
        pause=tier==3?.115f:.085f;
        int columns=Math.Min(4,hands.Length);
        float pitch=1188f/columns;
        sourceX=tier==1?StrikeSpots.X(leader,48+leader%columns*pitch+29+22*(hands[leader].Length-1)):640;
        sourceY=tier==1?StrikeSpots.Y(leader,342+leader/columns*112):288;
        flights=new Flight[targets.Length];
        for(int i=0;i<targets.Length;i++){
            int seat=targets[i];
            flights[i]=new Flight(i,sourceX,sourceY,StrikeSpots.X(seat,48+seat%columns*pitch+(pitch-9)/2),StrikeSpots.Y(seat,356+seat/columns*112));
        }
    }
    public float Impact(int index)=>flights[index].hit+index*pause*1.84f;
    public float Clock(float elapsed){
        foreach(var f in flights){
            if(elapsed<=f.hit)break;
            elapsed=CrownShowdown.Recover(elapsed,f.hit,pause);
        }
        return elapsed;
    }
    public float Delay(int i)=>.62f*.42f*i/Count;
    public float Land(int i)=>Delay(i)+.62f*.54f;
    public static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    public readonly struct Flight {
        public readonly float x,y,start,leap,hit;
        public Flight(int index,float sx,float sy,float x,float y){
            this.x=x;this.y=y;
            start=index*.45f;
            double d=Math.Sqrt((sx-x)*(sx-x)+(sy-y)*(sy-y));
            leap=(float)Math.Floor(Math.Min(860,Math.Max(660,.78*d))+.5)/1000;
            hit=start+leap+.62f;
        }
        public float Jump(float clock)=>Unit((clock-start)/leap);
        public float Fade(float clock)=>Unit((clock-hit)/.46f);
        public float Open(float clock)=>Unit((Jump(clock)-.14f)/.62f)*(1-Fade(clock));
    }
    public (float x,float y) Fox(Flight f,float clock){
        float k=f.Jump(clock),v=1-k,e=k<.5f?4*k*k*k:1-4*v*v*v;
        float px=Math.Min(StrikeSpots.Across(736,1172),Math.Max(StrikeSpots.Across(176,176),f.x+24)),py=Math.Max(StrikeSpots.Down(206,0),f.y+4);
        float wave=3*(float)Math.Sin(2*Math.PI*Unit((clock-f.start-f.leap)/.62f));
        return (sourceX+(px-sourceX)*e,sourceY+(py-sourceY)*e-52*(float)Math.Sin(Math.PI*e)+wave-96*f.Fade(clock));
    }
    public (float x,float y) Wisp(Flight f,float clock,int i){
        float cast=clock-f.start-f.leap;
        float delay=Delay(i),hold=Math.Min(cast,delay);
        var fox=Fox(f,Math.Min(clock,f.start+f.leap+delay));
        float angle=i*6.283f/Count-.5f+4.5f*Math.Min(clock-f.start,f.leap)+6*Math.Max(0,hold);
        float r=(96+i%2*20)*Unit(f.Jump(clock)*1.9f);
        float x=fox.x-16+(float)Math.Cos(angle)*r,y=fox.y+(float)Math.Sin(angle)*r*.68f;
        float k=Unit((cast-delay)/(.62f*.54f)),e=k*k*(3-2*k);
        float bend=(i%2==0?-1:1)*(52+i*37%57);
        return (x+(f.x-x)*e+2*(1-e)*e*bend,y+(f.y-y)*e-84*(1-e)*e);
    }
}
