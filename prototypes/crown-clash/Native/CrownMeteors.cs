using System;

// One deterministic shower per displayed loser. Visual variation must never
// consume the deck's random stream or change when a frame is sampled twice.
readonly struct CrownMeteors {
    public const float Interval=.45f;
    public static float Impact(int tier)=>tier==2?1.96f:2;
    public readonly int tier,index;
    public readonly float age,sinceHit;
    public readonly bool Visible;
    public int Small=>tier==3?28:tier==2?20:13;
    public int Count=>Small+(tier==2?2:1);
    public CrownMeteors(float elapsed,int level,int target,int count,bool hidden){
        tier=level;index=target;
        age=elapsed-target*Interval;
        sinceHit=age-Impact(level);
        Visible=!hidden&&target<count&&age>=0&&sinceHit<1.3f;
    }
    public readonly struct Rock {
        public readonly float x,y,size,launch,duration,phase;
        public readonly bool giant,final;
        public Rock(int id,int tier,int index,int small){
            uint seed=(uint)(1+id+index*31+tier*101);
            float Next(){
                seed=unchecked(seed*1664525u+1013904223u);
                return (seed>>8)/16777216f;
            }
            Next();
            phase=.78f+.4f*Next();
            giant=id>=small;
            final=giant&&(tier!=2||id==small+1);
            if(!giant){
                x=Next()*380-190;y=Next()*310-140;
                launch=1.2f*id/small+.045f*Next();
                duration=.34f+.14f*Next();
                size=.5f+(.4f+.08f*tier)*Next();
            }else{
                x=tier!=2?0:final?12:-16;y=0;
                (launch,duration,size)=tier switch {
                    1=>(1.30f,.70f,1.75f),
                    2 when !final=>(1.22f,.66f,1.70f),
                    2=>(1.28f,.68f,2f),
                    _=>(1.24f,.76f,2.45f)
                };
            }
        }
        public float Hit=>launch+duration;
        public float Remaining(float age)=>1-(float)Math.Pow(Math.Min(1,Math.Max(0,(age-launch)/duration)),1.5);
        public int Frame(float age)=>(int)Math.Floor(age/.064f+phase*8+.5f)&7;
    }
    public Rock At(int id)=>new Rock(id,tier,index,Small);
}
