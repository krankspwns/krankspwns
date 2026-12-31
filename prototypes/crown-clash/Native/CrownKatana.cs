using System;

// The first opponent gets the ceremonial draw. Each later attack starts
// 160 ms after the previous release, partway through its recovery ramp.
readonly struct CrownKatana {
    public const float Draw=1.285f;
    const float Pause=.105f,Ramp=Pause*1.8f,Gap=.16f;
    public readonly float age,clock,sinceHit;
    public readonly int tier,axis;
    public static int Cuts(int tier)=>tier==3?4:tier;
    static float Duration(int tier)=>.255f+(Cuts(tier)-1)*.185f+.265f;
    static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    static float Ease(float k)=>k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
    static float Recovery(float t){
        float k=Unit((t-Pause)/Ramp);
        return Ramp*(.3f*k+.7f*k*k*k/3)+Math.Max(0,t-Pause-Ramp);
    }
    public static float Impact(int tier,int index){
        float loss=Pause+Ramp*(1-.3f-.7f/3)+Recovery(Gap);
        return Draw+Duration(tier)+index*(Duration(tier)+loss);
    }
    public CrownKatana(float elapsed,int tier,int index,int axis){
        this.tier=tier;
        this.axis=axis;
        age=elapsed;
        sinceHit=elapsed-Impact(tier,index);
        float t=index==0?elapsed-Draw:elapsed-Impact(tier,index-1)-Gap;
        clock=index==0||t<0?t:Recovery(t+Gap)-Recovery(Gap);
    }
    public float Lift=>1-(float)Math.Pow(1-Unit(age/.42f),3);
    public float DrawProgress=>Unit((age-.42f)/.56f);
    public float Retreat=>Unit((age-1.15f)/.135f);
    public float Pull=>age<.98f?(float)Math.Sin(Math.PI*DrawProgress):Retreat;
    public float Angle(int i)=>axis*(i==0?-.52f:i==1?.65f:i==2?-.08f:1.32f);
    public float Time(int i)=>clock-(i==0?0:.255f+.185f*(i-1));
    public float Swipe(int i)=>(Time(i)-.048f)/.54f;
    public float Progress(int i)=>Unit(Time(i)/(i==0?.255f:.185f));
    public float Swing(int i)=>Ease(Progress(i));
    public float Alpha(int i)=>Math.Min(1,Math.Min(6*Progress(i),4*(1-Progress(i))));
    public float Split{
        get{
            if(sinceHit>=0||clock<.1275f)return 0;
            float k=Unit((sinceHit+Duration(tier)-.1275f)/.29f);
            return 1-(1-k)*(1-k);
        }
    }
    public float BurstAge=>Recovery(sinceHit);
}
