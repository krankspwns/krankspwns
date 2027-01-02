using System;

// Per-target animation clock. Stars and giant blades use engine time, while
// the final cuts and damage use wall time just like the legacy timeouts.
public readonly struct CrownNinja {
    public const float Interval=.45f,SlashStart=3.0128f;
    public readonly float clock,age;
    public readonly int tier;
    public int Count=>4+tier*6;
    public int Giants=>clock>=2.36f&&clock<2.70f?(tier==1?1:2):0;
    public bool Visible=>age>=0&&age<SlashStart+.46f+.11f*tier;
    public static float Impact(int tier)=>SlashStart+(tier==1?.18f:tier==2?.25f:.34f);
    public static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    static float Slow(float t,float at,float pause){
        if(t<=at)return t;
        float r=pause*1.8f,k=Unit((t-at-pause)/r);
        return at+r*(.3f*k+.7f*k*k*k/3)+Math.Max(0,t-at-pause-r);
    }
    public CrownNinja(float elapsed,int tier,int index){
        this.tier=tier;
        age=elapsed-index*Interval;
        clock=Slow(Slow(age,1.54f,.06f),2.36f,.11f);
    }
    public float Launch(int i)=>.68f+i*.32f/Count;
    public float StarAlpha=>Unit((3.56f-clock)/.4f);
    public (float x,float y) Offset(int i){
        bool odd=i%2!=0;
        float angle=6.2831853f*i/Count;
        float spin=clock<Launch(i)+.4f?0:Math.Max(0,Math.Min(clock,2.16f)-.9f)*2.8f*(tier>=2&&odd?-1:1);
        float radius=odd?(tier==1?138:176):118;
        float k=Unit((clock-2.16f)/.2f);
        k*=k;
        return ((float)(Math.Cos(angle+spin)*radius*(1-k)+16*Math.Cos(angle)*k),
                (float)(Math.Sin(angle+spin)*radius*.8f*(1-k)+16*Math.Sin(angle)*k));
    }
    static readonly (float angle,float offset)[][] cuts={
        new[]{(-.9f,-22f),(.9f,22f),(-1.57f,0f)},
        new[]{(-.9f,-28f),(.9f,28f),(0f,0f),(-1.57f,0f),(-.45f,-18f)},
        new[]{(-.95f,-34f),(.95f,34f),(0f,-14f),(-1.57f,14f),(-.45f,26f),(.45f,-26f),(1.2f,0f)}
    };
    public (float angle,float offset) Cut(int i)=>cuts[tier-1][i];
    public float Fade(int i){
        float t=age-SlashStart-i*.055f;
        return t<0?0:Unit(1-t/.46f);
    }
}
