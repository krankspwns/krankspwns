using System;

// The spear strikes first. The hand stays encased until the glacier shatters.
readonly struct CrownIce {
    public const float Draw=.22f,Flight=.35f,Growth=.86f,Hold=.145f,Scatter=.74f;
    public static float Formation(int i)=>i==0?.76f:.41f;
    public static float Shatter(int i)=>Formation(i)+Draw+Flight+Growth+Hold;
    public static float Start(int i)=>i==0?0:Shatter(0)+Scatter+(i-1)*(Shatter(1)+Scatter);
    public readonly int index,tier;
    public readonly float age,build,grow,pull,flight,frost,sinceHit;
    public bool Visible=>index>=0;
    public int Satellites=>2+tier;
    public int Peaks=>4+2*tier;
    public int Fragments=>tier==3?26:16;
    public float Length=>grow*(1-.37f*flight)*Unit(1-frost/.63f);
    public float Peak(int i)=>Unit((frost-.25f*((i/2+.5f)/(Peaks/2)))*2.5f);
    static float Unit(float n)=>Math.Max(0,Math.Min(n,1));
    static float Ease(float k)=>k*k*(3-2*k);
    public CrownIce(float elapsed,int level,int targets,bool hidden){
        tier=level;
        int n=0;
        while(n<targets&&elapsed>=Start(n+1))n++;
        index=hidden||elapsed<0||n>=targets?-1:n;
        age=elapsed-Start(n);
        float formation=Formation(n);
        build=Unit(age/formation);
        grow=1-(1-build)*(1-build)*(1-build);
        float t=Unit((age-formation-Draw)/Flight);
        pull=Ease(Unit((age-formation)/Draw))-Ease(t);
        flight=t*t;
        frost=Unit((age-formation-Draw-Flight)/Growth);
        sinceHit=age-Shatter(n);
    }
}
