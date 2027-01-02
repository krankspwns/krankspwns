using System;

// Cloud formation and each wind-up use engine time. Inter-strike waits,
// release and the small arcs on the hand use wall time.
sealed class CrownThunder {
    public readonly int tier;
    public readonly Storm[] storms;
    readonly float pause;
    public int Arcs=>8+tier*4;
    public int Count=>tier==3?7:tier==2?5:4;
    public float Wind=>tier==3?.095f:.12f;
    public float Wait=>tier==3?.19f:.26f;
    public sealed class Storm {
        public readonly float x,y,cx,cy,left,top,width,start;
        public readonly float[] times,clocks;
        public float Final=>times[times.Length-1];
        public float Release=>Final+.2f;
        public Storm(int seat,int index,int columns,int cards,int count){
            float pitch=1188f/columns;
            left=48+seat%columns*pitch;top=304+seat/columns*112;width=pitch-9;
            x=left+29+22*(cards-1);y=top+38;
            if(StrikeSpots.spots!=null){x=StrikeSpots.X(seat,x);y=StrikeSpots.Y(seat,y);width=150;left=x-75;top=y-52;}
            cx=(left+width/2)*.35f+416;
            cy=Math.Max(48,top+52-344);
            // On the card table the vortex opens in the free half, away from the hand it strikes.
            if(StrikeSpots.spots!=null){
                float webX=422+(x-640)*StrikeSpots.Loose,webY=195+(y-323)*StrikeSpots.Loose;
                cx=StrikeSpots.Across(webX*.35f+274,0);cy=StrikeSpots.Down(webY<225?265:Math.Max(112,webY-168),0);
            }
            start=index*.45f;
            times=new float[count];clocks=new float[count];
        }
        public float Appearance(float clock){
            float k=Math.Min(1,Math.Max(0,(clock-start)/.76f));
            return k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
        }
        public float Source(int i)=>cx+(i*37%91)-45;
        public float Target(int i)=>x+(i*13%37)-18;
    }
    public CrownThunder(int tier,int[] targets,string[][] cards){
        this.tier=tier;
        pause=tier==3?.115f:.085f;
        storms=new Storm[targets.Length];
        for(int n=0;n<storms.Length;n++){
            var storm=new Storm(targets[n],n,Math.Min(cards.Length,4),cards[targets[n]].Length,Count);
            // Earlier finales can interrupt a later target's wind-up or land
            // during its wall-time wait. Invert only the completed schedules.
            float t=storm.start;
            for(int i=0;i<Count;i++){
                float desired=Clock(t)+(i==0?.98f:Wind);
                float lo=t,hi=t+2;
                for(int j=0;j<24;j++){
                    float mid=(lo+hi)*.5f;
                    if(Clock(mid)<desired)lo=mid;else hi=mid;
                }
                storm.times[i]=hi;
                storm.clocks[i]=desired;
                t=hi+Wait;
            }
            storms[n]=storm;
        }
    }
    public float Clock(float elapsed){
        foreach(var s in storms){
            if(s==null||elapsed<=s.clocks[Count-1])break;
            elapsed=CrownShowdown.Recover(elapsed,s.clocks[Count-1],pause);
        }
        return elapsed;
    }
    public float ArcAge(Storm s,float clock,int i)=>clock-Clock(s.Release+i*.065f);
    public float Recoil(float elapsed,out int target){
        float last=-1;target=-1;
        for(int n=0;n<storms.Length;n++)foreach(float hit in storms[n].times)
            if(hit<=elapsed&&hit>last&&elapsed-hit<.42f){last=hit;target=n;}
        return target<0?-1:elapsed-last;
    }
}
