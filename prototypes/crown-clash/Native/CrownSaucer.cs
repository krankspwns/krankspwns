using System;

// Scan for a second, lift the hand during charge and release it on impact.
readonly struct CrownSaucer {
    public const float Entry=.76f,Lock=Entry+1,Charge=1.1f,Impact=Lock+Charge;
    public const float Exit=Impact+.30f,End=Exit+.52f,Interval=End+.40f;
    public readonly int index,tier;
    public readonly float age,arrival,scan,focus,power,departure,sinceHit;
    public bool Visible=>index>=0&&age<End;
    public int Ships=>tier==3?3:1;
    public int Rays=>!Visible||sinceHit<0||sinceHit>=.30f?0:tier>1&&sinceHit<.28f?3:1;
    public float Beam=>Unit(scan*6)*(1-departure);
    public float Size=>1+.16f*(tier-1);
    static float Unit(float v)=>Math.Max(0,Math.Min(1,v));
    static float Ease(float v)=>v*v*(3-2*v);
    public CrownSaucer(float elapsed,int level,int targets,bool hidden){
        tier=level;
        int n=(int)(elapsed/Interval);
        index=hidden||elapsed<0||n>=targets?-1:n;
        age=elapsed-Interval*n;
        sinceHit=age-Impact;
        arrival=Ease(Unit(age/Entry));
        scan=Unit(age-Entry);
        focus=age>=Lock?1:Unit((scan-.72f)/.28f);
        departure=Unit((age-Exit)/.52f);
        power=Unit(((age-Lock)/Charge-.35f)/.65f)*(1-departure);
    }
    public float Aim(float x){
        float offset=(float)Math.Sin(scan*9)*1.26f*(1-focus);
        return Math.Max(-5.16f,Math.Min(5.16f,x+offset));
    }
    public float HullX(float x){
        float side=x>0?-1:1;
        float limit=tier==3?3.75f:4.48f;
        float goal=Math.Max(-limit,Math.Min(limit,x+side*1.45f));
        return goal+side*(4.77f*(1-arrival)+11.36f*departure*departure);
    }
    public static (float height,float tilt) Lift(float untilHit){
        if(untilHit<=0||untilHit>=Charge)return (0,0);
        float k=Ease(1-untilHit/Charge);
        if(k<.2f)return (k*2.5f,-20*k);
        if(k<.6f)return (.5f+1.25f*(k-.2f),-4+25*(k-.2f));
        return (1-.2f*(k-.6f),6-27.5f*(k-.6f));
    }
}
