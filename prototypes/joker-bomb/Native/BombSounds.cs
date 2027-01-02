using System;

// Joker Bomb's sounds, made from numbers like the table's card sounds, so no
// audio files ship with the player.
public static class BombSounds {
    public const int Rate=44100;
    static float[] Make(double seconds,Func<double,int,double> f){
        var s=new float[(int)(seconds*Rate)];
        for(int i=0;i<s.Length;i++)s[i]=(float)Math.Max(-1,Math.Min(1,f(i/(double)Rate,i)));
        return s;
    }
    // A dry clock tick.
    public static float[] Tick()=>Make(.05,(t,i)=>Math.Sin(2*Math.PI*2400*t)*Math.Exp(-t*160)*.5+Math.Sin(2*Math.PI*1200*t)*Math.Exp(-t*90)*.25);
    // "Ha-ha-ha", a cartoon laugh that rises at the end.
    public static float[] Laugh(){
        return Make(.9,(t,i)=>{
            int syl=(int)(t/.15);double u=t-syl*.15;
            if(u>.11)return 0;
            double pitch=420+syl*35+Math.Sin(t*40)*18;
            double env=Math.Sin(Math.PI*u/.11);
            double voice=Math.Sin(2*Math.PI*pitch*t)+.55*Math.Sin(2*Math.PI*pitch*2*t)+.3*Math.Sin(2*Math.PI*pitch*3.1*t);
            return voice*env*.28;
        });
    }
    // A blast: filtered noise with a low thump.
    public static float[] Boom(){
        var rng=new BombRng(7);double lp=0;
        return Make(1.2,(t,i)=>{
            double n=rng.Next()*2-1;lp+=(n-lp)*(.08+.5*Math.Exp(-t*6));
            return (lp*1.4+Math.Sin(2*Math.PI*(70-30*t)*t)*.9)*Math.Exp(-t*3.2)*.6;
        });
    }
    // A quick rising swish when the Joker changes hands.
    public static float[] Pass()=>Make(.22,(t,i)=>Math.Sin(2*Math.PI*(500+t*5200)*t)*Math.Sin(Math.PI*t/.22)*.3);
    // A wet splat for a pie, and a slide for a peel.
    public static float[] Splat(){
        var rng=new BombRng(11);double lp=0;
        return Make(.3,(t,i)=>{double n=rng.Next()*2-1;lp+=(n-lp)*.2;return lp*Math.Exp(-t*14)*1.2;});
    }
    public static float[] Slide()=>Make(.5,(t,i)=>Math.Sin(2*Math.PI*(900-1300*t)*t)*Math.Exp(-t*4)*.3);
    // A whoosh for a dodge, and a dull thump for a Pass that caught nobody.
    public static float[] Whoosh(){
        var rng=new BombRng(5);double lp=0;
        return Make(.32,(t,i)=>{double n=rng.Next()*2-1,u=t/.32;lp+=(n-lp)*(.05+.3*Math.Sin(Math.PI*u));return lp*Math.Sin(Math.PI*u)*1.1;});
    }
    public static float[] Thump()=>Make(.28,(t,i)=>Math.Sin(2*Math.PI*(150-210*t)*t)*Math.Exp(-t*13)*.8);
    // The countdown's beeps.
    public static float[] Beep(double pitch,double long_)=>Make(long_,(t,i)=>(Math.Sin(2*Math.PI*pitch*t)+.3*Math.Sin(4*Math.PI*pitch*t))*Math.Min(1,t*200)*Math.Exp(-t*9/long_*.4)*Math.Min(1,(long_-t)*60)*.3);
    // The abilities: a shield's rising chime, a puff of smoke, a spring let go, ice
    // spreading and breaking, a bright ping for a return, and a card on the table.
    public static float[] Chime()=>Make(.7,(t,i)=>{double s=0;for(int k=0;k<4;k++){double u=t-k*.07;if(u>0)s+=Math.Sin(2*Math.PI*new[]{523.25,659.25,783.99,1046.5}[k]*u)*Math.Exp(-u*7);}return s*.2;});
    public static float[] Poof(){
        var rng=new BombRng(21);double lp=0;
        return Make(.45,(t,i)=>{double n=rng.Next()*2-1;lp+=(n-lp)*(.06+.4*Math.Exp(-t*12));return lp*Math.Exp(-t*8)*1.3+Math.Sin(2*Math.PI*(900+900*t)*t)*Math.Exp(-t*16)*.08;});
    }
    public static float[] Spring()=>Make(.5,(t,i)=>Math.Sin(2*Math.PI*(240+420*t)*t+3*Math.Sin(2*Math.PI*24*t))*Math.Exp(-t*6)*.4);
    public static float[] Cold(){
        var rng=new BombRng(33);double hp=0,was=0;
        return Make(.8,(t,i)=>{double n=rng.Next()*2-1;hp=.86*(hp+n-was);was=n;return hp*Math.Exp(-t*6)*.28+(Math.Sin(2*Math.PI*(2100-900*t)*t)+Math.Sin(2*Math.PI*(3170-1100*t)*t))*Math.Exp(-t*5)*.13;});
    }
    public static float[] Shatter(){
        var rng=new BombRng(37);double hp=0,was=0;
        return Make(.4,(t,i)=>{double n=rng.Next()*2-1;hp=.8*(hp+n-was);was=n;return hp*Math.Exp(-t*15)*(.4+.35*Math.Sin(2*Math.PI*37*t))+Math.Sin(2*Math.PI*2600*t)*Math.Exp(-t*22)*.16;});
    }
    public static float[] Ping()=>Make(.6,(t,i)=>(Math.Sin(2*Math.PI*1318.5*t)+.6*Math.Sin(2*Math.PI*1975.5*t)+.25*Math.Sin(2*Math.PI*3951*t))*Math.Exp(-t*7)*.28);
    public static float[] Flick(){
        var rng=new BombRng(41);double lp=0;
        return Make(.09,(t,i)=>{double n=rng.Next()*2-1;lp+=(n-lp)*.45;return lp*Math.Exp(-t*55)*.7;});
    }
    // A trampoline boing.
    public static float[] Boing()=>Make(.45,(t,i)=>Math.Sin(2*Math.PI*(180+260*t)*t+Math.Sin(2*Math.PI*9*t)*2)*Math.Exp(-t*5)*.45);
    // How often the Joker ticks in each mood: slow at first, frantic near the end.
    public static float TickGap(int mood)=>mood>=2?.2f:mood==1?.45f:.85f;
}
