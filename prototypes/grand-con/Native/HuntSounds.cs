using System;

// Museum Hide and Seek's sounds, made from numbers so no audio files ship with the player.
public static class HuntSounds {
    public const int Rate=44100;
    static float[] Make(double seconds,Func<double,double> f){
        var s=new float[(int)(seconds*Rate)];
        for(int i=0;i<s.Length;i++)s[i]=(float)Math.Max(-1,Math.Min(1,f(i/(double)Rate)));
        return s;
    }
    static double Sin(double hz,double t)=>Math.Sin(2*Math.PI*hz*t);
    // Two-tone museum alarm.
    public static float[] Alarm()=>Make(1.4,t=>{
        double hz=t%.35<.175?880:660;
        return (Sin(hz,t)+.35*Sin(hz*2,t))*.28*Math.Min(1,(1.4-t)*5);
    });
    // A soft puff as a thief changes shape.
    public static float[] Puff(){
        var rng=new HuntRng(5);double lp=0;
        return Make(.28,t=>{lp+=(rng.Next()*2-1-lp)*.12;return lp*Math.Sin(Math.PI*t/.28)*1.5;});
    }
    // A bright rising chime for a stolen treasure.
    public static float[] Chime()=>Make(.9,t=>{
        double v=0;
        for(int k=0;k<4;k++){double at=t-k*.09;if(at>0)v+=Sin(new double[]{784,988,1175,1568}[k],at)*Math.Exp(-at*6);}
        return v*.22;
    });
    // A caught thief: a quick clap of a cage and a falling note.
    public static float[] Caught()=>Make(.6,t=>Sin(520-420*t,t)*Math.Exp(-t*4)*.35+Sin(140,t)*Math.Exp(-t*22)*.5);
    // One heartbeat, louder as a guard gets closer.
    public static float[] Heart()=>Make(.42,t=>Sin(58,t)*Math.Exp(-t*18)*.9+(t>.17?Sin(52,t-.17)*Math.Exp(-(t-.17)*20)*.7:0));
    public static float[] Zap()=>Make(.35,t=>Math.Sign(Sin(190+900*t,t))*Math.Exp(-t*9)*.18+Sin(1800,t)*Math.Exp(-t*16)*.12);
    // 0 with no guard near, 1 with one right beside you.
    public static double Dread(HuntScene scene){
        if(!scene.Me.thief||scene.match.phase!="live")return 0;
        double near=9;
        for(int i=0;i<scene.match.players.Length;i++){
            if(scene.match.players[i].thief)continue;
            var (x,z)=scene.Place(i);
            near=Math.Min(near,HuntRules.Dist(x,z,scene.Me.x,scene.Me.z));
        }
        return near>=8?0:1-near/8;
    }
}
