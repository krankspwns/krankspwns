using System;
using System.Collections.Generic;
using System.Linq;

partial class Parity {
    static readonly string[] SoundStyles="dragon eagle thunder comet meteors shark ninja blackhole fist ice cannon ufo katana kitsune wolf cards kraken swords".Split(' ');
    // The mulberry32 sequence Tests/sound.cjs installs as Math.random.
    static Func<double> Mulberry(uint a)=>()=>{
        a+=0x6D2B79F5;
        uint t=(a^(a>>15))*(1|a);
        t=(t+(t^(t>>7))*(61|t))^t;
        return (t^(t>>14))/4294967296.0;
    };
    static IEnumerable<string> SoundCases(){
        foreach(var n in CrownSound.Names)yield return n;
        foreach(var style in SoundStyles.Append("seal"))
            for(int tier=1;tier<=3;tier++)yield return "charge:"+style+":"+tier+":"+(tier==2?"1350":tier==3?"90":"700");
        foreach(var style in SoundStyles)for(int tier=1;tier<=3;tier++){
            yield return "cast:"+style+":"+tier;
            yield return "aftermath:"+style+":"+tier;
        }
        foreach(var style in CrownSound.Voiced)for(int tier=1;tier<=3;tier++)yield return "voice:"+style+":"+tier;
        yield return "music";
    }
    static void CheckSound(){
        uint seed=7;
        foreach(var name in SoundCases()){
            Check(CrownSound.Known(name));
            var synth=CrownSound.Build(name,Mulberry(seed));
            Console.WriteLine("{\"soundCase\":\""+name+"\",\"seed\":"+seed+(name=="music"?",\"steps\":"+CrownSound.Steps:"")+",\"paths\":"+synth.Describe()+"}");
            seed=seed*31+11;
        }
        foreach(var bad in new[]{"","nope","voice:cannon:1","cast:dragon:4","charge:dragon:1","music:1","emo_gg:1"})Check(!CrownSound.Known(bad)&&CrownSound.Build(bad,Mulberry(1))==null);
        // Rendered buffers: finite, audible, inside the output range and
        // faded out at the end (the music loop instead wraps around).
        int rendered=0;
        foreach(var name in SoundCases().Where(n=>!n.StartsWith("charge:")||n.EndsWith(":1:700"))){
            var b=CrownSound.Render(name,3);
            Check(b!=null&&b.Length>CrownSynth.Rate/50);
            double peak=0,sum=0;
            foreach(float x in b){Check(!float.IsNaN(x)&&!float.IsInfinity(x));peak=Math.Max(peak,Math.Abs(x));sum+=x*x;}
            Check(peak>.002&&peak<1.6);
            if(name!="music"){
                int tail=CrownSynth.Rate/100;
                double end=0;for(int i=b.Length-tail;i<b.Length;i++)end=Math.Max(end,Math.Abs(b[i]));
                Check(end<peak*.06);
                var synth=CrownSound.Build(name,new Random(3).NextDouble);
                Check(Math.Abs(b.Length-Math.Ceiling(CrownSynth.Rate*(synth.Length()+.02)))<=1);
            }else Check(b.Length==(int)Math.Round(CrownSound.Steps*CrownSound.Eighth*CrownSynth.Rate));
            rendered++;
        }
        Check(rendered>=200);
        // Envelope shapes of a few simple recipes.
        float[] tick=CrownSound.Render("tick"),round=CrownSound.Render("round"),rise=CrownSound.Render("charge:dragon:1:700");
        Check(Math.Abs(tick.Length-CrownSynth.Rate*(.05+.05+.02))<=1);
        Check(Window(tick,0,.01)>Window(tick,.03,.05)*3);
        Check(Window(round,.0,.2)>Window(round,1.0,1.2)*2&&Window(round,1.0,1.2)>Window(round,1.5,1.6));
        Check(Window(rise,.55,.68)>Window(rise,.02,.1)*1.3); // the wind-up grows louder until the release
        // Exponential and linear automation follow the Web Audio formulas.
        var p=new CrownSynth.Param(1).Set(.0001,0).Exp(.2,.005).Exp(.0001,.15);
        Check(Math.Abs(p.At(.005)-.2)<1e-12&&Math.Abs(p.At(.0025)-Math.Sqrt(.0001*.2))<1e-12&&p.At(.2)==.0001&&p.At(-1)==1);
        var l=new CrownSynth.Param(0).Set(.001,0).Linear(.42,.06).Linear(.92,.675);
        Check(Math.Abs(l.At(.03)-(.001+.42)/2)<1e-12&&l.At(.7)==.92);
        Check(Math.Abs(CrownSynth.Curve(-20)+20)<1e-12&&CrownSynth.Curve(0)<0&&Math.Abs(CrownSynth.Curve(30)-8.25)<1e-12&&CrownSynth.MakeUp>1);
    }
    static double Window(float[] b,double from,double to){
        int a=(int)(from*CrownSynth.Rate),z=Math.Min(b.Length,(int)(to*CrownSynth.Rate));
        double s=0;for(int i=a;i<z;i++)s+=b[i]*b[i];
        return Math.Sqrt(s/Math.Max(1,z-a));
    }
}
