using System;

// Times measured from the end of the card cascade. The first titan hit
// triggers recoil, but the penalty mark lands only on the second blow.
readonly struct CrownHammer {
    public const float Charge=1.05f,First=Charge+.39f;
    public static float Final(int tier)=>tier==3?First+.46f:First;
    public static float Interval(int tier)=>Final(tier)+.32f+.48f+.65f;
    public readonly int index,tier;
    public readonly float age,flight,spin,yaw,scale,rebound;
    public bool Visible=>index>=0&&age<Final(tier)+1.45f;
    public float SinceHit=>age-(age<Final(tier)?First:Final(tier));
    public float Fracture=>age-Final(tier);
    static float Unit(float x)=>Math.Max(0,Math.Min(1,x));
    public CrownHammer(float elapsed,int level,int targets,bool hidden){
        tier=level;
        float interval=Interval(level);
        int n=(int)(elapsed/interval);
        age=elapsed-n*interval;
        index=hidden||elapsed<0||n>=targets?-1:n;
        float k=Unit(age/Charge),appear=1-Unit(k/.17f),turn=Unit((k-.17f)/.83f);
        spin=turn*turn*(3-2*turn);
        float drop=Unit((age-Charge)/.39f);
        flight=drop*drop;
        float retreat=Unit((age-Final(level)-.32f)/.48f);
        scale=(1-appear*appear*appear)*(1-.07f*flight)*(1-retreat*retreat*retreat);
        rebound=retreat*retreat;
        if(level==3&&age>=First&&age<Final(level)){
            float rise=1-Unit((age-First)/.24f),fall=Unit((age-First-.24f)/.22f);
            rebound=1-rise*rise-fall*fall*fall;
        }
        yaw=(28+27*(float)Math.Sin(turn*2*Math.PI))*(1-flight)+36*rebound;
    }
}
