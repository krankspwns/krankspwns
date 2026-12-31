using System;

// Anchored targets play sequentially. The gap between them is wall time,
// so it includes the freeze and speed ramp after each collapse.
readonly struct CrownBlackHole {
    public const float Impact=1.82f,Interval=Impact+.65f;
    public readonly float age,radius,rotation,after;
    public readonly int tier;
    public int Frame=>(tier-1)*8+((int)Math.Floor(rotation*2.2f+.5f)&7);
    public bool Charging=>age>=.65f&&age<1.6f;
    public int Burst=>46+tier*16;
    public float MaxRadius=>tier==3?92:tier==2?76:62;
    public float Contact=>age-Impact;
    public CrownBlackHole(float elapsed,int tier,int index){
        this.tier=tier;
        age=elapsed-index*Interval;
        float pause=tier==3?.13f:.1f,ramp=pause*1.8f;
        float t=age-Impact-pause,u=Unit(t/ramp);
        after=ramp*(.3f*u+.7f*u*u*u/3)+Math.Max(0,t-ramp);
        rotation=39*(.05f+(tier-1)*.02f);
        radius=0;
        if(age<.65f){
            float k=Unit(age/.65f),v=1-k;
            radius=MaxRadius*(k<.5f?4*k*k*k:1-4*v*v*v);
            rotation*=k;
        }else{
            float k=Unit((age-.65f)/.95f);
            rotation+=57*k*(.07f+k*(.05f+tier*.015f));
            if(age<1.6f)radius=MaxRadius+(4+tier)*(float)Math.Sin(k*22);
            else if(age<Impact){
                float f=Unit((age-1.6f)/.22f);
                radius=(MaxRadius+4)*(1-f*f);
            }
        }
    }
    static float Unit(float x)=>Math.Max(0,Math.Min(1,x));
    public (float scale,float angle,float opacity) Tile(){
        if(!Charging)return (1,0,1);
        // CSS ease-in, cubic-bezier(.42,0,1,1). Invert the time coordinate.
        float lo=0,hi=1,x=(age-.65f)/.95f;
        for(int j=0;j<14;j++){
            float a=(lo+hi)*.5f,b=1-a;
            if(1.26f*a*b*b+a*a*(3-2*a)<x)lo=a;
            else hi=a;
        }
        float k=lo*lo*(3-2*lo);
        if(k<.25f)return (1-.24f*k,-12*k,1-.5f*k);
        if(k<.6f)return (.94f-.12f*(k-.25f)/.35f,-3+20*(k-.25f),1-.5f*k);
        return (.82f-.65f*(k-.6f),4-35*(k-.6f),1-.5f*k);
    }
}
