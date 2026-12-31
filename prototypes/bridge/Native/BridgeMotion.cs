using System;

// A flight holds only a public starting position and the time of the play.
// Opponents always play from their score plate, never a private hand index.
readonly struct BridgeFlight {
    public readonly float x,y;
    readonly long start;
    public BridgeFlight(float x,float y,long start){
        this.x=x;this.y=y;this.start=start;
    }
    public static float Pitch(int count)=>Math.Min(75f,756f/Math.Max(1,count));
    public static float HandCenter(int index,int count)=>436+(index+.5f-count*.5f)*Pitch(count);
    // Legacy 420 ms timing. Solve the Bezier x coordinate before evaluating y.
    public static float Ease(long ms,float x1,float y1,float x2){
        if(ms<=0)return 0;
        if(ms>=420)return 1;
        float Curve(float t,float a,float b){
            float u=1-t;
            return 3*u*u*t*a+3*u*t*t*b+t*t*t;
        }
        float lo=0,hi=1;
        for(int i=0;i<12;i++){
            float mid=(lo+hi)*.5f;
            if(Curve(mid,x1,x2)<ms/420f)lo=mid;else hi=mid;
        }
        return Curve((lo+hi)*.5f,y1,1);
    }
    public float Progress(long now,bool calm)=>calm||y==0?1:Ease(now-start,.25f,.8f,.3f);
    public static float Deal(long elapsed,int index,bool calm)=>calm?1:Ease(elapsed-index*55,.2f,.8f,.2f);
}
