using System;

readonly struct CrownCannon {
    public const float Enter=.52f,Ignition=Enter+.58f,First=Ignition+.34f;
    public static float Impact(int tier)=>(tier==3?First:Ignition)+.54f;
    public static float Interval(int tier)=>Impact(tier)+1.2f;
    public readonly int index,tier;
    public readonly float age,offset,spin,fuse,shotAge,progress,recoil,sinceHit;
    public bool Visible=>index>=0&&age<Impact(tier)+.9f;
    public int Guns=>tier==1?1:2;
    public bool Opening=>tier==3&&age<First;
    public bool Flying=>Visible&&shotAge>=0&&age<Impact(tier);
    public float Radius=>(Opening?16:tier==3?28:tier==2?23:19)/140f;
    static float Unit(float x)=>Math.Max(0,Math.Min(x,1));
    static float Ease(float x)=>x*x*(3-2*x);
    public CrownCannon(float elapsed,int level,int targets,bool hidden){
        tier=level;
        int n=(int)(elapsed/Interval(level));
        index=hidden||elapsed<0||n>=targets?-1:n;
        age=elapsed-n*Interval(level);
        float entry=1-Ease(Unit(age/Enter)),exit=Unit((age-Impact(level)-.5f)/.4f);
        offset=1.9f*entry+2*exit;
        spin=9*entry-6*exit;
        fuse=age<Ignition?Ease(Unit((age-Enter)/.58f)):0;
        bool opening=level==3&&age<First;
        shotAge=age-(level==3&&!opening?First:Ignition);
        progress=Unit(shotAge/(opening?.34f:.54f));
        recoil=shotAge>=0&&age<Impact(level)?.27f*(float)(Math.Exp(-10*shotAge)*Math.Cos(17*shotAge)):0;
        sinceHit=age-(level==3&&age<Impact(level)?First:Impact(level));
    }
    // Coordinates in the orthographic stage plane. Elevate the near cannon
    // on crowded tables so the barrel cannot cover an edge seat.
    public readonly struct Aim {
        public readonly float side,x,y,dx,dy,size,muzzleX,muzzleY,arc;
        readonly float targetX,targetY;
        public Aim(int tier,int gun,float tx,float ty){
            targetX=tx;targetY=ty;
            side=tier==1?(tx>0?-1:1):(gun==0?-1:1);
            x=side*5.12f;
            y=Math.Abs(tx-x)<1.45f?1.68f:.87f;
            float d=(float)Math.Sqrt((tx-x)*(tx-x)+(ty-y)*(ty-y));
            dx=(tx-x)/d;dy=(ty-y)/d;
            size=Math.Min(1,d*.7f);
            muzzleX=x+.82f*size*dx;muzzleY=y+.82f*size*dy;
            arc=Math.Min(.85f,(d-.82f*size)*.18f);
        }
        public (float x,float y) At(float k)=>(muzzleX+(targetX-muzzleX)*k,
            muzzleY+(targetY-muzzleY)*k+4*arc*k*(1-k));
    }
}
