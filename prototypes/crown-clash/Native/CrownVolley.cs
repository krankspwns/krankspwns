using System;

// Seconds after the last card starts turning. Each victim receives one fan and a final plunge.
readonly struct CrownVolley {
    public const float Charge=.62f,Rain=.66f,Plunge=.46f,Impact=Charge+Rain+Plunge;
    public const float Fade=.46f,Interval=Impact+Fade+.52f;
    public readonly int index,count;
    public readonly float age;
    public bool Visible=>index>=0&&age<Impact+Fade;
    public CrownVolley(float elapsed,int tier,int targets,bool reduced){
        count=3+2*tier;
        int n=(int)(elapsed/Interval);
        index=reduced||elapsed<0||n>=targets?-1:n;
        age=elapsed-n*Interval;
    }
    static float Clamp(float p)=>Math.Max(0,Math.Min(1,p));
    static float Ease(float p)=>p*p*(3-2*p);
    public float Spread(int i)=>2f*i/(count-1)-1;
    public float Draw(float spread)=>Clamp(Ease(Clamp(age/Charge))*1.45f-Math.Abs(spread)*.45f);
    public float Flight(float spread)=>Clamp(((age-Charge)/Rain-Math.Abs(spread)*.36f)/.54f);
    public float Summon=>Ease(Clamp((age-Charge)*1.6f/Rain));
    public float Dive=>Clamp((age-Charge-Rain)/Plunge);
    public float Recovery=>Clamp((age-Impact)/Fade);
    public float Spark(float spread)=>Clamp((age-Charge-Rain*(.54f+.36f*Math.Abs(spread)))/.22f);
}
