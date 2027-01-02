using System;

// The 110 ms scrap hold overlaps the 120 ms hit pause. Integrate the
// subsequent 216 ms speed ramp (0.3 + 0.7*t*t) independently of frame rate.
readonly struct CrownShark {
    public const float Interval=.45f,Breach=2.03f,First=3.11f,Pause=.12f,Ramp=.216f;
    const float Lost=Ramp*(1-.3f-.7f/3);
    public const float Pull=Pause+Lost+.16f,Step=Pull+.28f;
    public static float Release(int cards)=>First+(cards-1)*Step+Pull+.26f;
    public static float Bite(int card,int cards,int direction)=>First+(direction>0?card:cards-1-card)*Step;
    // Web freezes the shared effects clock on each bite. Each shark already
    // handles its own bites. Only add holds from the other targets here.
    // Adjacent cards and targets are offset by 440 and 450 ms, so bites on
    // the same diagonal share a hold instead of stacking their pauses.
    public const float Hold=Pause+Lost;
    public static float TableBite(int index)=>First+index*(Interval+Hold);
    public static float TableTime(float wall,int index,int targets,int cards){
        float local=wall;
        for(int wave=0;wave<targets+cards-1;wave++){
            if(wave>=index&&wave<index+cards)continue;
            int lead=Math.Min(wave,targets-1);
            float since=wall-TableBite(lead)-(wave-lead)*Step;
            if(since<=0)break;
            float ramp=Unit((since-Pause)/Ramp);
            local-=Math.Min(Pause,since)+Ramp*.7f*(ramp-ramp*ramp*ramp/3);
        }
        return local;
    }
    public static int Direction(int seat,int columns)=>seat%columns<(columns+1)/2?1:-1;
    public readonly float age,water,fin,finAlpha,sink,x,y,angle,size,jaw,scrap,power,lean,shake;
    public readonly int direction,tier;
    public readonly bool visible,body;
    public int Fins=>visible&&age<1.69f?tier:0;
    public int Frame=>(int)(age/.082f)%8;
    public int JawPose=>(int)(jaw*3+.5f);
    // The waterline, never lower than the felt can show.
    public static float Sea(float cy)=>Math.Min(StrikeSpots.Down(310,9999),cy+105);
    static float Unit(float k)=>Math.Max(0,Math.Min(1,k));
    static float Ease(float k)=>k<.5f?4*k*k*k:1-4*(1-k)*(1-k)*(1-k);
    static float Sin(float k)=>(float)Math.Sin(k*Math.PI);
    static float Progress(float t){
        float k=Unit((t-Pause)/Ramp);
        return Unit((Ramp*(.3f*k+.7f*k*k*k/3)+Math.Max(0,t-Pause-Ramp))/.16f);
    }
    // Coordinates use the 1280 x 800 board. The mouth sits at (112,13)
    // in the illustrated shark, and the first card center is (cx,cy).
    public CrownShark(float elapsed,int index,int level,int cards,int dir,float cx,float cy){
        this=default;
        tier=level;direction=dir;age=elapsed-index*Interval;
        float release=Release(cards),exit=age-release;
        visible=age>=0&&exit<1.06f;
        if(!visible)return;
        water=Unit(3*age/1.15f)*(1-Unit((exit-.56f)/.5f));
        fin=340*(1-Ease(Unit(age/1.15f)));
        sink=Unit((age-1.39f)/.3f);
        finAlpha=Unit(5*age/1.15f)*(1-sink);
        body=age>=Breach&&exit<.56f;
        if(!body)return;
        const float scale=61*.28f/27;
        float sea=Sea(cy);
        float firstX=cx+(dir>0?0:44*(cards-1))-dir*(42*.2f+112*scale);
        float biteY=cy-61*.06f-13*scale;
        size=scale;
        if(age<First-.23f){
            float k=Unit((age-Breach)/.85f),e=Ease(k),rise=Sin(k);
            float start=640-dir*124;
            x=start+(firstX-dir*45*scale-start)*e;
            y=sea+38+(biteY-sea-38)*e-rise*75;
            if(StrikeSpots.spots!=null){float clear=StrikeSpots.Down(174,0);y=Math.Max(y,clear+(biteY-clear)*k*k*k*k*k);}
            size+=(1.08f+.07f*tier-scale)*(1-k*k*k);
            angle=dir*(-47*(1-e)+rise*16);
            jaw=Unit(k*2.3f);
            power=1-.55f*rise;lean=Sin(Math.Min(1,k*1.15f));lean*=.42f*lean;
            return;
        }
        int bite=0;
        while(bite+1<cards&&age>=First+bite*Step+Pull)bite++;
        float t=age-(First+bite*Step);
        x=firstX+dir*44*bite;y=biteY;
        if(t<0){
            float k=Unit(1+(t+.08f)/(bite==0?.15f:.2f));
            x-=dir*(bite==0?45*scale:44+54*scale)*(1-k*k);
            if(bite>0)y-=13*scale*(1-k*k);
            jaw=Unit(-t/.08f);
            power=t<-.08f?.45f+.55f*k*k:jaw;
            return;
        }
        float pull=Progress(t);
        x-=dir*54*scale*pull;y-=13*scale*pull;
        if(bite+1<cards)jaw=pull;
        scrap=1-jaw;
        if(t<Pull)return;
        if(exit<0){
            float k=Unit((t-Pull)/.26f);
            angle=Sin(k*4)*7*(1-k);x+=Sin(k*4)*6*scale;shake=Sin(k*4)*Sin(k)*1.2f;
        }else{
            float k=Unit(exit/.56f);
            x-=dir*150*scale*k;
            y+=(sea+140*scale-y)*k*k-Sin(k)*30*scale;
            angle=dir*34*k*k;
            power=k;lean=Sin(k);lean*=-.35f*lean;
        }
    }
}
