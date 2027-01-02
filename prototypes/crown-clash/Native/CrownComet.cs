using System;

// Non-anchored strikes overlap. Only the first explosion releases the hand.
readonly struct CrownComet {
    public const float Flight=1.70f,Impact=Flight+.11f,Interval=.45f,Echo=.22f;
    public readonly int tier;
    public readonly float progress,distance,size,sinceHit;
    public readonly bool Visible;
    public bool Flying=>Visible&&sinceHit<-.11f;
    public bool Supernova=>Visible&&tier==3&&sinceHit>=Echo&&sinceHit<Echo+.54f;
    public CrownComet(float elapsed,int level,int index,int count,bool hidden){
        float age=elapsed-Interval*index;
        tier=level;
        sinceHit=age-Impact;
        Visible=!hidden&&index<count&&age>=0&&sinceHit<1.3f;
        progress=Math.Min(1,Math.Max(0,age/Flight));
        distance=(float)Math.Pow(progress,1.7);
        size=(.5f+.9f*distance)*(tier==3?1.42f:tier==2?1.22f:1);
    }
}
