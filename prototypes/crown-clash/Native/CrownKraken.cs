using System;

sealed class CrownKraken {
    public const float Charge=.9f,Crush=.41f,Interval=.45f;
    public readonly int tier;
    public readonly float scale;
    public readonly Strike[] strikes;
    readonly float pause;
    public int Back=>tier==3?4:2;
    public int Count=>2+tier*2;
    public int Ink=>38+tier*14;
    public int Spray=>26+tier*10;
    public CrownKraken(int tier,int[] targets,int seats){
        this.tier=tier;
        scale=.96f+tier*.05f;
        pause=tier==3?.115f:.09f;
        int columns=Math.Min(4,seats);
        float pitch=1188f/columns;
        strikes=new Strike[targets.Length];
        for(int i=0;i<targets.Length;i++){
            int seat=targets[i];
            strikes[i]=new Strike(StrikeSpots.X(seat,48+seat%columns*pitch+(pitch-9)/2),StrikeSpots.Y(seat,356+seat/columns*112),i);
        }
    }
    public float Impact(int i)=>strikes[i].hit+i*pause*1.84f;
    public float Extra=>.44f+.78f+pause*1.84f;
    public float Clock(float elapsed){
        foreach(var s in strikes){
            if(elapsed<=s.hit)break;
            elapsed=CrownShowdown.Recover(elapsed,s.hit,pause);
        }
        return elapsed;
    }
    public readonly struct Strike {
        public readonly float x,y,start,hit;
        public Strike(float x,float y,int index){
            this.x=x;this.y=y;start=index*Interval;hit=start+Charge+Crush;
        }
    }
    // Root and vertical offsets are in boss units. Horizontal handles and
    // resting tips use fractions of the 202-unit spread.
    readonly struct Arm {
        public readonly float rx,ry,ax,ay,bx,by,tx,ty,width,phase;
        public Arm(float rx,float ry,float ax,float ay,float bx,float by,float tx,float ty,float width,float phase){
            this.rx=rx;this.ry=ry;this.ax=ax;this.ay=ay;this.bx=bx;this.by=by;
            this.tx=tx;this.ty=ty;this.width=width;this.phase=phase;
        }
    }
    Arm Spec(int i){
        if(i<Back){
            if(tier<3)return i==0?new Arm(-34,12,-.88f,-52,-.98f,-136,-.54f,-114,16+tier,.6f)
                                  :new Arm(34,12,.92f,-60,.96f,-142,.50f,-118,16+tier,2.4f);
            return i switch {
                0=>new Arm(-32,12,-.92f,-58,-1.04f,-145,-.58f,-124,18,.4f),
                1=>new Arm(32,12,.96f,-64,1.02f,-152,.54f,-128,18,2.1f),
                2=>new Arm(-46,15,-1.06f,-16,-.98f,-94,-.66f,-70,15,3.6f),
                _=>new Arm(46,15,1.06f,-22,.96f,-100,.68f,-74,15,5)
            };
        }
        if(tier==1)return i==Back?new Arm(-38,16,-.95f,20,-.84f,88,-.14f,42,18,1.2f)
                                 :new Arm(38,16,.98f,26,.80f,94,.16f,48,18,4.1f);
        return (i-Back) switch {
            0=>new Arm(-40,16,-1,16,-.88f,84,-.14f,38,tier==3?20:18,1),
            1=>new Arm(40,16,1.02f,22,.84f,90,.16f,44,tier==3?20:18,3.7f),
            2=>new Arm(-18,18,-.78f,66,-.46f,118,.10f,72,tier==3?16:15,2.3f),
            _=>new Arm(18,18,.78f,62,.44f,114,-.08f,66,tier==3?16:15,5.2f)
        };
    }
    static float Ease(float k){
        k=Math.Min(1,Math.Max(0,k));
        return k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
    }
    public readonly struct Pose {
        public readonly float rise,reach,squeeze,alpha,x,y,joy;
        public readonly Strike strike;
        public Pose(Strike strike,float clock){
            this.strike=strike;
            float k=(clock-strike.start)/Charge;
            alpha=1-Math.Min(1,Math.Max(0,(clock-strike.hit)/.44f));
            rise=Ease(k*1.55f)*alpha;
            reach=Ease((k-.14f)/.76f)*alpha;
            squeeze=Ease((clock-strike.start-Charge)/Crush);
            joy=Math.Min(1,(1-alpha)*3);
            x=640+(strike.x-640)*(.10f+squeeze*.26f);
            float sea=StrikeSpots.Down(226,400);
            y=sea+(strike.y-sea)*squeeze*.24f;
        }
        public (float x,float y) Point(CrownKraken boss,int index,int step,float elapsed){
            var a=boss.Spec(index);
            float u=step*reach/16,v=1-u,s=boss.scale,w=202*s,q=squeeze;
            float dx=strike.x-x,dy=strike.y-y;
            float px=v*v*v*a.rx*s+3*v*v*u*a.ax*w*(1-q*.14f)
                +3*v*u*u*(a.bx*w*(1-q*.45f)+q*dx*.76f)
                +u*u*u*(a.tx*w*(1-q*.96f)+dx*q*.96f);
            float py=v*v*v*a.ry*s+3*v*v*u*a.ay*s+3*v*u*u*(a.by*s+q*dy*.67f)
                +u*u*u*(a.ty*s*(1-q*.96f)+(dy+Math.Sign(a.rx)*10)*q*.96f);
            float sway=(float)Math.Sin(elapsed*11+u*5.2f+a.phase)*9*u*(1-q*.45f);
            return (x+px+sway,y+py+sway*.45f);
        }
    }
    public float Width(int i)=>Spec(i).width;
}
