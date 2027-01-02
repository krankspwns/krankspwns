using System;

// The orbit, trails and slam use the shared effects clock. The rotating
// seal and the face on the large card keep moving during impact pauses.
sealed class CrownTarot {
    public const float Orbit=.76f,Slam=.30f,Interval=.45f;
    public readonly int tier;
    public readonly float sourceX,sourceY;
    public readonly Hand[] hands;
    readonly float pause;
    public int Count=>4+2*tier;
    public int Cuts=>2*tier;
    public CrownTarot(int tier,int leader,int[] targets,string[][] cards){
        this.tier=tier;
        pause=tier==3?.115f:.085f;
        int columns=Math.Min(4,cards.Length);
        float pitch=1188f/columns;
        float X(int seat)=>StrikeSpots.X(seat,48+seat%columns*pitch+29+22*(cards[seat].Length-1));
        float Y(int seat)=>StrikeSpots.Y(seat,342+seat/columns*112);
        sourceX=tier==1?X(leader):640;
        sourceY=tier==1?Y(leader):288;
        hands=new Hand[targets.Length];
        for(int i=0;i<targets.Length;i++)hands[i]=new Hand(X(targets[i]),Y(targets[i]),i);
    }
    public float Impact(int index)=>hands[index].hit+index*pause*1.84f;
    public float Extra=>.36f+.78f+pause*1.84f;
    public float Clock(float elapsed){
        foreach(var hand in hands){
            if(elapsed<=hand.hit)break;
            elapsed=CrownShowdown.Recover(elapsed,hand.hit,pause);
        }
        return elapsed;
    }
    public readonly struct Hand {
        public readonly float x,y,start,hit;
        public Hand(float x,float y,int index){
            this.x=x;this.y=y;start=Interval*index;hit=start+Orbit+Slam;
        }
    }
    static float Unit(float k)=>Math.Min(1,Math.Max(0,k));
    static float Ease(float k)=>k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
    static float Fall(float age){
        float k=Unit((age-Orbit)/Slam);
        return k*k;
    }
    public readonly struct Pose {
        public readonly float alpha,ring,hero,x,y,scale,fall;
        public Pose(Hand hand,float age,int tier){
            float k=Unit(age/Orbit);
            alpha=1-Unit((age-Orbit-Slam)/.36f);
            ring=Unit(k*1.9f)*alpha;
            hero=Unit((k-.24f)/.56f);
            fall=Fall(age);
            x=640+(hand.x-640)*fall;
            y=384+(hand.y-384)*fall;
            scale=(.55f+.45f*Ease(hero))*(tier==3?1.06f:tier==2?.96f:.88f)*(1+.16f*fall);
        }
    }
    public (float x,float y,float angle,float width) Card(Hand hand,float age,int index){
        float k=Unit(age/Orbit);
        bool outer=tier==1||index%2==0;
        float a=index*6.283f/Count-(float)Math.PI/2+k*4.2f*(outer?1:-1);
        float radius=outer?144:144*.66f;
        float dx=(float)Math.Cos(a)*radius,dy=(float)Math.Sin(a)*radius*.86f;
        if(age>=Orbit){
            float remaining=1-Fall(age);
            return (hand.x+dx*remaining,hand.y+dy*remaining,(float)(Math.Atan2(-dy,-dx)+Math.PI/2),1);
        }
        float e=Ease(Unit((k-.28f*index/Count)/.68f));
        return (sourceX+(hand.x+dx-sourceX)*e,sourceY+(hand.y+dy-sourceY)*e,
            a+(float)Math.PI/2,(float)Math.Cos(Math.Sin(k*7+index)*.55));
    }
}
