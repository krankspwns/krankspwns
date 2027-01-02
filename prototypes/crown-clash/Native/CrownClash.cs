using System;

// Full-table ties use a separate presentation clock. Only the burst and
// ring follow the freeze. The two caption animations run in real time.
sealed class CrownClash {
    public const float Lead=.7f, Travel=1.05f, Peace=.65f, End=Travel+Peace+1;
    public readonly int pair,first,last;
    public readonly float ax,ay,bx,by;
    public CrownClash(int round,int row,int count,int firstSeat=0,int lastSeat=-1){
        pair=(round*3+row)%4;
        first=firstSeat;last=lastSeat<0?count-1:lastSeat;
        int columns=Math.Min(4,count);
        float pitch=1188f/columns;
        float middle=48+(pitch-9)/2;
        ax=middle+first%columns*pitch;ay=420+first/columns*112;
        bx=middle+last%columns*pitch;by=420+last/columns*112;
        if(StrikeSpots.spots!=null){ax=StrikeSpots.X(first,ax);ay=StrikeSpots.Y(first,ay)+64;bx=StrikeSpots.X(last,bx);by=StrikeSpots.Y(last,by)+64;}
    }
    static float Unit(float v)=>Math.Min(1,Math.Max(0,v));
    static float Pulse(float k)=>Unit(Math.Min(k/.4f,(1-k)/.6f));
    public float Highlight(int seat,float t){
        float elapsed=t-Travel-Peace;
        if(elapsed>=0)return .85f*Pulse(elapsed/.9f);
        return seat==first||seat==last?.95f*Pulse(t/.8f):0;
    }
    public (float x,float y,float scale,int frame) Agent(bool right,float t){
        float k=Unit(t/Travel),u=1-k;
        float e=k<.5f?4*k*k*k:1-4*u*u*u;
        float x=right?bx:ax,y=right?by:ay;
        return (x+((right?674:606)-x)*e,y+(400-y)*e+10*(float)Math.Sin(k*8+(right?2:0)),
            .5f+.72f*Unit(3*k),Math.Min(9,(int)(k*10)));
    }
    public static float Burst(float t)=>CrownShowdown.Recover(t,Travel,.09f)-Travel;
    public static (float y,float scale,float angle,float opacity) Word(float t){
        float k=Unit((t-Travel)/1.1f);
        float a=Unit(k/.35f),b=Unit((k-.35f)/.4f),c=Unit((k-.75f)/.25f);
        return (310-10*b-20*c,.2f+1.05f*a-.25f*b+.05f*c,-8+4*a+4*c,a-c);
    }
    public static (float y,float scale,float opacity) Hands(float t){
        float k=Unit(t-Travel-Peace),a=Unit(k/.4f),b=Unit((k-.4f)/.6f);
        return (432-20*a-40*b,.2f+a-.2f*b,Pulse(k));
    }
}
