using System;
using Bus=CrownSynth.Bus;
using Param=CrownSynth.Param;

// The named sounds of src/audio.js, ported call for call. Each recipe keeps
// the legacy order of random draws, so a shared test sequence reproduces the
// exact Web Audio graph (Tests/sound.cjs). Names: the keys of the legacy R
// table, "charge:<style>:<tier>:<ms>", "cast:<style>:<tier>",
// "voice:<style>:<tier>", "aftermath:<style>:<tier>" and "music".
sealed partial class CrownSound {
    readonly CrownSynth s;
    CrownSound(CrownSynth synth){s=synth;}
    Bus Sfx=>s.sfx;
    double Rnd(double a,double b)=>s.Rnd(a,b);

    // ---- building blocks ----
    void Tone(double f=440,double f2=0,string type="sine",double at=0,double dur=.15,double vol=.2,double attack=.005,Bus bus=null,double lp=0){
        double t=at;
        var v=new CrownSynth.Voice{type=type,start=t,stop=t+dur+.05,bus=bus??Sfx};
        v.freq.Set(f,t);
        if(f2!=0)v.freq.Exp(f2,t+dur);
        v.env=new Param(1).Set(.0001,t).Exp(vol,t+attack).Exp(.0001,t+dur);
        v.branches=new[]{new CrownSynth.Branch{filters=lp!=0?new[]{Low(lp)}:new CrownSynth.Filter[0]}};
        s.Add(v);
    }
    static CrownSynth.Filter Low(double f)=>new CrownSynth.Filter{type="lowpass",freq=new Param(f)};
    void Noise(double at=0,double dur=.1,double vol=.2,string type="bandpass",double f=2000,double f2=0,double q=1,double attack=.003,Bus bus=null){
        double t=at;
        var fl=new CrownSynth.Filter{type=type,q=q};
        fl.freq.Set(f,t);if(f2!=0)fl.freq.Exp(f2,t+dur);
        var v=new CrownSynth.Voice{type="noise",start=t,stop=t+dur+.05,bus=bus??Sfx,
            branches=new[]{new CrownSynth.Branch{filters=new[]{fl}}},
            env=new Param(1).Set(.0001,t).Exp(vol,t+attack).Exp(.0001,t+dur)};
        v.offset=(int)(s.random()*1.5*CrownSynth.Rate);
        s.Add(v);
    }
    static CrownSynth.Branch Formant(double f,double level,double q){
        var fl=new CrownSynth.Filter{type="bandpass",freq=new Param(f),q=q};
        return new CrownSynth.Branch{filters=new[]{fl},level=new Param(level)};
    }
    void Vowel(double f=220,double f2=0,double at=0,double dur=.12,double vol=.2,double a=800,double b=1300,double attack=.012,Bus bus=null){
        double t=at;
        var v=new CrownSynth.Voice{type="sawtooth",start=t,stop=t+dur+.05,bus=bus??Sfx,
            branches=new[]{Formant(a,1,6),Formant(b,.6,6)},
            env=new Param(1).Set(.0001,t).Exp(vol,t+attack).Exp(.0001,t+dur)};
        v.freq.Set(f,t);if(f2!=0)v.freq.Exp(f2,t+dur);
        s.Add(v);
    }
    void Bell(double f=880,double at=0,double dur=.6,double vol=.1,Bus bus=null){
        Tone(f:f,at:at,dur:dur,vol:vol,type:"sine",bus:bus);
        Tone(f:f*2.01,at:at,dur:dur*.6,vol:vol*.35,type:"sine",bus:bus);
        Tone(f:f*3.02,at:at,dur:dur*.3,vol:vol*.15,type:"sine",bus:bus);
    }

    // ---- one continuous rise that follows the wind-up ----
    void Charge(string style="seal",int tier=1,double ms=700){
        double t=0,dur=Math.Max(.12,ms/1000),end=t+dur;
        var bus=s.NewBus(Sfx);
        bus.gain.Set(.001,t).Linear(.42,t+Math.Min(.06,dur*.18)).Linear(.92,Math.Max(t+.07,end-.025)).Linear(.0001,end+.03);
        double pitch=1+(tier-1)*.08;
        void Glide(Param p,double from,double to){p.Set(Math.Max(20,from),t);p.Exp(Math.Max(20,to*pitch),end);}
        void Layer(CrownSynth.Voice v,double vol){v.start=t;v.stop=end+.035;v.env=new Param(vol);v.bus=bus;s.Add(v);}
        void Hum(double from,double to,double vol,string type="triangle",double lp=0){
            var v=new CrownSynth.Voice{type=type,branches=new[]{new CrownSynth.Branch{filters=lp!=0?new[]{Low(lp)}:new CrownSynth.Filter[0]}}};
            Glide(v.freq,from,to);Layer(v,vol);
        }
        void Rush(double from,double to,double vol,double q=1){
            var fl=new CrownSynth.Filter{type="bandpass",q=q};
            Glide(fl.freq,from,to);
            Layer(new CrownSynth.Voice{type="noise",branches=new[]{new CrownSynth.Branch{filters=new[]{fl}}}},vol);
        }
        void Sparks(int count,double freq,double vol=.30){
            for(int i=0;i<count;i++)Noise(bus:bus,at:dur*Math.Sqrt((i+.25)/count),dur:.075,f:freq*Rnd(.75,1.3),f2:1200,vol:vol,q:.8);
        }
        void Shimmer(double @base,double vol=.18){
            double[] ratio={1,1.5,2,2.5},when={.04,.34,.58,.78};
            for(int i=0;i<4;i++)Bell(bus:bus,at:dur*when[i],f:@base*ratio[i]*pitch,vol:vol,dur:.48);
        }
        switch(style){
            case "dragon":Rush(300,2700,.34,.9);Hum(115,520,.20,"sawtooth",1400);Hum(68,175,.18,"sine");Sparks(9,3600,.30);break;
            case "cannon":Rush(1050,4200,.28,1.1);Hum(82,235,.20,"sawtooth",900);Sparks(13,4600,.32);break;
            case "ice":Rush(950,4600,.24,2.4);Hum(440,980,.16,"sine");Hum(660,1480,.09,"triangle");Shimmer(660,.20);break;
            case "kitsune":Rush(520,2900,.22,1.8);Hum(220,680,.18,"sine");Hum(330,1020,.11,"triangle");Shimmer(494,.20);break;
            case "katana":case "ninja":case "swords":{
                double b=style=="katana"?540:style=="ninja"?740:390;
                Rush(720,5200,.26,1.8);Hum(b,b*1.58,.17,"triangle");
                Hum(b*2.5,b*3.1,.09,"sine");
                if(style=="swords")Shimmer(b,.18);
                if(style=="ninja")Sparks(7,5200,.26);
                if(style=="katana")Bell(bus:bus,at:dur*.06,f:1480*pitch,vol:.16,dur:.55);
                break;
            }
            case "thunder":Hum(68,285,.22,"sawtooth",950);Rush(340,2200,.34,.9);Sparks(12,5200,.34);break;
            case "ufo":{
                var fl=new CrownSynth.Filter{type="lowpass"};
                var v=new CrownSynth.Voice{type="sawtooth",branches=new[]{new CrownSynth.Branch{filters=new[]{fl}}}};
                Glide(v.freq,190,960);
                v.freq.mod=new CrownSynth.Mod{freq=new Param(440).Set(7,t).Linear(19,end),depth=38,start=t,stop=end+.03};
                Glide(fl.freq,700,3200);
                Layer(v,.18);
                Hum(182,990,.14,"sine");Rush(600,3800,.20,2.2);
                break;
            }
            case "blackhole":Rush(3000,280,.36,1.1);Hum(460,62,.24,"sawtooth",1200);Hum(125,680,.14,"sine");break;
            case "shark":case "kraken":
                Rush(180,1550,.40,.85);Hum(78,style=="shark"?340:210,.22,"triangle");
                for(int i=0;i<6;i++)Tone(bus:bus,at:dur*i/7,f:Rnd(260,520),f2:1050,vol:.14,dur:.16);
                break;
            case "wolf":
                Vowel(bus:bus,f:205,f2:560,a:560,b:1220,dur:dur,attack:dur*.5,vol:.26);
                Hum(165,510,.18,"triangle");Rush(360,1750,.22);break;
            case "cards":Rush(750,2800,.26,1.3);Sparks(10,2600,.28);Hum(310,920,.15,"triangle");Shimmer(523,.14);break;
            case "fist":Rush(180,1350,.36,.85);Hum(78,250,.25,"sawtooth",800);Hum(55,130,.18,"sine");break;
            case "eagle":Rush(580,3800,.32,1.2);Hum(420,1280,.16,"triangle");Bell(bus:bus,at:dur*.25,f:1180*pitch,vol:.12,dur:.35);break;
            case "meteors":Rush(280,2300,.36,.9);Hum(85,380,.20,"sawtooth",1100);Sparks(10,2700,.30);break;
            case "comet":Rush(440,3600,.34,1.1);Hum(175,980,.17,"triangle");Shimmer(587,.14);break;
            default:Hum(196,392,.16,"sine");Shimmer(392,.18);break;
        }
    }

    // ---- the element-matched release whoosh ----
    void Cast(string style="dragon",int tier=1){
        double pitch=1+(tier-1)*.09,boost=1+(tier-1)*.12,t=0,dur=.36,end=t+dur;
        var bus=s.NewBus(Sfx);
        bus.gain.Set(.001,t).Linear(.92*boost,t+.03).Linear(.68*boost,t+dur*.58).Linear(.0001,end);
        void SweepNoise(double f0,double f1,double vol,double q=1,string type="bandpass",double d=-1){
            if(d<0)d=dur;
            var fl=new CrownSynth.Filter{type=type,q=q};
            fl.freq.Set(Math.Max(40,f0),t).Exp(Math.Max(40,f1),t+d);
            var v=new CrownSynth.Voice{type="noise",start=t,stop=t+d+.03,bus=bus,env=new Param(vol),
                branches=new[]{new CrownSynth.Branch{filters=new[]{fl}}}};
            v.offset=(int)(s.random()*CrownSynth.Rate);
            s.Add(v);
        }
        void SweepTone(double f0,double f1,double vol,string type="triangle",double d=-1,double lp=0){
            if(d<0)d=dur*.9;
            var v=new CrownSynth.Voice{type=type,start=t,stop=t+d+.03,bus=bus,env=new Param(vol),
                branches=new[]{new CrownSynth.Branch{filters=lp!=0?new[]{Low(lp)}:new CrownSynth.Filter[0]}}};
            v.freq.Set(Math.Max(25,f0),t).Exp(Math.Max(25,f1),t+d);
            s.Add(v);
        }
        switch(style){
            case "dragon":case "meteors":case "comet":
                SweepNoise(360,3100*pitch,.46,.8);
                SweepTone(210*pitch,64,.32,"sawtooth",dur*.85,1100);
                SweepNoise(2800,1100,.24,.7,"highpass",.18);
                break;
            case "cannon":SweepNoise(2100,140,.50,.7,"lowpass",.34);SweepTone(155*pitch,40,.42,"sine",.34);break;
            case "ice":
                SweepNoise(1200,5600*pitch,.38,1.6);
                SweepTone(1180*pitch,2480*pitch,.22,"sine",.28);
                Bell(bus:bus,f:1760*pitch,at:.02,dur:.3,vol:.24);
                break;
            case "katana":case "ninja":case "swords":
                SweepNoise(1400,6200*pitch,.44,1.4);
                SweepTone(1180*pitch,440,.26,"triangle",.24);
                SweepTone(2240*pitch,1520,.14,"sine",.22);
                break;
            case "thunder":SweepNoise(3200,750,.48,.7,"highpass",.26);SweepTone(880*pitch,125,.32,"sawtooth",.28,2600);break;
            case "ufo":
                SweepTone(980*pitch,210,.30,"sawtooth",.32,3000);
                SweepTone(1480*pitch,340,.20,"sine",.30);
                SweepNoise(2600,720,.30,1.6);
                break;
            case "blackhole":SweepNoise(2600,160,.48,.9);SweepTone(320,44,.38,"sawtooth",.36,800);break;
            case "shark":case "kraken":SweepNoise(240,2300,.50,.7);SweepTone(150,58,.32,"triangle",.32);break;
            case "kitsune":
                SweepNoise(850,3800,.36,1.3);
                SweepTone(580*pitch,1180*pitch,.20,"sine",.28);
                Bell(bus:bus,f:880*pitch,dur:.34,vol:.24);
                Bell(bus:bus,f:1320*pitch,at:.04,dur:.30,vol:.18);
                break;
            case "cards":
                SweepNoise(1600,5200,.42,1.2);
                for(int i=0;i<3;i++)Noise(bus:bus,at:i*.04,dur:.10,vol:.36,type:"bandpass",f:1800+i*600,f2:4600,q:1.4);
                SweepTone(680*pitch,1480*pitch,.22,"triangle",.24);
                break;
            case "fist":SweepNoise(1900,220,.50,.7,"lowpass",.34);SweepTone(190,54,.38,"triangle",.34);break;
            default:SweepNoise(420,3600*pitch,.46,.9);SweepTone(540*pitch,175,.26,"triangle",.28);break;
        }
    }

    // ---- each creature's own call ----
    public static readonly string[] Voiced={"dragon","wolf","kitsune","eagle","shark","kraken","ninja","thunder","blackhole"};
    void Voice(string style="dragon",int tier=1){
        double low=1-(tier-1)*.10,big=1+(tier-1)*.10;
        void Call(double[,] pts,double a,double b,double vol,double at=0,string type="sawtooth",double wobble=0,double rate=6,double rasp=0,double q=5){
            double t=at;int n=pts.GetLength(0);double dur=pts[n-1,0];
            var v=new CrownSynth.Voice{type=type,start=t,stop=t+dur+.05,bus=Sfx,branches=new[]{Formant(a,1,q),Formant(b,.55,q)},mouth=new Param(1)};
            v.freq.Set(pts[0,1]*low,t);
            for(int i=1;i<n;i++)v.freq.Exp(pts[i,1]*low,t+pts[i,0]);
            CrownSynth.Mod Sway(double hz,double depth)=>new CrownSynth.Mod{freq=new Param(hz),depth=depth,start=t,stop=t+dur+.05};
            if(wobble!=0)v.freq.mod=Sway(rate,wobble);
            if(rasp!=0)v.mouth.mod=Sway(27,rasp);
            double loud=vol*big,rise=Math.Min(.09,dur*.22);
            v.env=new Param(1).Set(.0001,t).Exp(loud,t+rise).Set(loud,t+dur*.6).Exp(.0001,t+dur);
            s.Add(v);
        }
        void Bubble(double at,double f,double vol=.2)=>Tone(at:at,f:f*low,f2:f*2.3*low,dur:.085,vol:vol,type:"sine",attack:.008);
        switch(style){
            case "dragon":
                Call(new double[,]{{0,92},{.28,158},{.62,132},{1.05,78}},430,1050,.95,rasp:.5,wobble:5,rate:9);
                Call(new double[,]{{0,184},{.28,318},{1.0,158}},620,1500,.34,rasp:.35);
                Noise(dur:.95,vol:.13,type:"bandpass",f:500,f2:1500,q:.8,attack:.2);
                {double[] fs={523,784,1047};for(int i=0;i<3;i++)Bell(at:.18+i*.11,f:fs[i],vol:.09,dur:.7);}
                break;
            case "wolf":
                Call(new double[,]{{0,250},{.24,505},{.72,480},{1.15,330}},500,980,.34,wobble:9,rate:5.5,type:"triangle",q:2.4);
                Call(new double[,]{{0,250},{.24,505},{.72,480},{1.15,330}},560,1250,.16,wobble:9,rate:5.5);
                Noise(dur:.9,vol:.05,type:"bandpass",f:900,f2:1500,q:1.2,attack:.2);
                break;
            case "kitsune":
                foreach(var (at,k) in new[]{(0.0,1.0),(.17,1.16)})
                    Call(new double[,]{{0,560*k},{.05,1080*k},{.14,690*k}},1050,2300,.85,at:at,q:3);
                for(int i=0;i<7;i++)Noise(at:.30+i*.075,dur:.10,vol:.17-i*.016,type:"bandpass",f:1100+(i%2)*500,f2:2600,q:1.1,attack:.03);
                Bell(at:.30,f:1319,vol:.10,dur:.6);
                break;
            case "eagle":
                Call(new double[,]{{0,1500},{.07,2350},{.32,2050},{.62,1320}},2100,3300,.60,rasp:.4,q:2);
                Call(new double[,]{{0,750},{.07,1175},{.32,1025},{.62,660}},1250,2300,.32,rasp:.3,q:2);
                break;
            case "shark":
                {double[] ats={0,.19};for(int i=0;i<2;i++){
                    Noise(at:ats[i],dur:.06,vol:.80,type:"bandpass",f:1500-i*250,q:1.6);
                    Tone(at:ats[i],f:330*low,f2:120,dur:.13,vol:.58,type:"triangle");
                }}
                Call(new double[,]{{0,130},{.09,230},{.2,105}},420,850,1.3,at:.38,q:3);
                Bubble(.60,420);Bubble(.70,560,.15);
                break;
            case "kraken":
                for(int i=0;i<8;i++)Bubble(i*.055+Rnd(0,.02),250+i*48+Rnd(-20,20),.24);
                {double[] ats={0,.13,.26,.40};for(int i=0;i<4;i++)
                    Call(new double[,]{{0,350-i*14},{.04,450-i*18},{.11,300-i*12}},640,1150,.62,at:.42+ats[i],type:"triangle",q:2);}
                Bubble(.98,480,.16);Bubble(1.06,640,.12);
                break;
            case "ninja":
                Call(new double[,]{{0,270},{.05,390},{.15,230}},720,1250,1.7,q:3);
                Noise(at:.12,dur:.40,vol:.50,type:"lowpass",f:2200,f2:260,q:.6,attack:.02);
                Noise(at:.02,dur:.22,vol:.28,type:"bandpass",f:2400,f2:6000,q:1.6);
                break;
            case "thunder":
                {double[] ats={0,.27,.56,.88};for(int i=0;i<4;i++)
                    Noise(at:ats[i],dur:.60,vol:(.42-i*.07)*big,type:"lowpass",f:520-i*70,f2:90,q:.8,attack:.10);}
                Call(new double[,]{{0,62},{.4,88},{1.4,44}},170,340,.58,wobble:7,rate:3.6,q:1.4);
                Noise(dur:1.25,vol:.09,type:"bandpass",f:420,f2:1100,q:2.5,attack:.35);
                break;
            case "blackhole":
                Call(new double[,]{{0,210},{.5,96},{1.25,46}},260,620,.75,wobble:8,rate:4.4,q:1.6);
                Noise(dur:1.15,vol:.20,type:"bandpass",f:1900,f2:150,q:1.6,attack:.25);
                Bell(at:.12,f:392,vol:.09,dur:1.0);
                break;
        }
    }

    // ---- the dying-down tail on the struck cards ----
    void Aftermath(string style="dragon",int tier=1){
        double pitch=1+(tier-1)*.08;
        switch(style){
            case "dragon":case "cannon":case "meteors":case "comet":case "fist":Effect("embers");break;
            case "ice":
                for(int i=0;i<5;i++)Bell(at:.12+i*.13+Rnd(0,.03),f:(1180+i*240)*pitch,vol:.19-i*.024,dur:.46);
                Noise(at:.10,dur:.85,vol:.18,type:"bandpass",f:3800,f2:1600,q:1.4);
                break;
            case "thunder":case "ufo":
                for(int i=0;i<8;i++)Noise(at:.10+i*.09+Rnd(0,.04),dur:.065,vol:.26-i*.024,type:"highpass",f:Rnd(2400,5400));
                Tone(at:.10,f:(style=="ufo"?540:190)*pitch,f2:75,dur:.65,vol:.18,type:"sawtooth",lp:1050);
                break;
            case "katana":case "ninja":case "swords":
                Bell(at:.08,f:1320*pitch,vol:.22,dur:.85);
                Bell(at:.16,f:1980*pitch,vol:.14,dur:.70);
                Noise(at:.08,dur:.55,vol:.14,type:"bandpass",f:3400,f2:1400,q:1.8);
                break;
            case "shark":case "kraken":
                Noise(at:.10,dur:.90,vol:.24,type:"bandpass",f:1500,f2:320,q:.75);
                for(int i=0;i<5;i++)Tone(at:.16+i*.12,f:Rnd(240,420),f2:Rnd(620,960),vol:.15,dur:.14);
                break;
            case "kitsune":case "blackhole":
                Tone(at:.10,f:style=="blackhole"?145:440*pitch,f2:style=="blackhole"?42:220,dur:.90,vol:.22,type:"sine");
                Bell(at:.18,f:(style=="blackhole"?660:880)*pitch,vol:.18,dur:.78);
                break;
            default:
                Noise(at:.10,dur:.72,vol:.20,type:"bandpass",f:1900,f2:450,q:1.0);
                Bell(at:.16,f:988*pitch,vol:.15,dur:.55);
                break;
        }
    }

    // ---- the R table ----
    public static readonly string[] Names={"tap","place","lift","return","flip","shuffle","ready","unready","allready","join","leave","kick","error","tear",
        "emo_laugh","emo_wow","emo_cry","emo_cool","emo_fire","emo_gg","emo_ez","emo_gl","emo_wp","emo_rip","emo_angry","emo_think","emo_heart","emo_trophy",
        "emo_oof","emo_faster","emo_aiyo","emo_steady","tick","whistle","embers","crackle","sizzle","beep","throw","splat","boom","pop","chime",
        "prime_top","prime_pair","prime_straight","prime_flush","prime_triple","prime_sflush","prime_royal","roar","swoop","thunder","clash","impact",
        "balloons","gulp","boing","morph","safe","tie","names","youlose","whoosh","round","final"};
    bool Effect(string name){
        switch(name){
            case "tap":Tone(f:1500,f2:1100,dur:.035,vol:.045,type:"triangle");break;
            case "place":Noise(dur:.07,vol:.24,type:"lowpass",f:1400,q:.7);Tone(f:190,f2:80,dur:.1,vol:.32);break;
            case "lift":Noise(dur:.06,vol:.1,type:"highpass",f:3000,f2:5000);Tone(f:520,f2:900,dur:.07,vol:.06,type:"triangle");break;
            case "return":Noise(dur:.08,vol:.13,type:"bandpass",f:2600,f2:1200,q:1.2);Tone(f:700,f2:380,dur:.09,vol:.08,type:"triangle");break;
            case "flip":Noise(dur:.14,vol:.22,type:"bandpass",f:1000,f2:4200,q:1.1);Tone(f:2400,f2:1800,at:.12,dur:.03,vol:.06,type:"square",lp:4000);break;
            case "shuffle":
                for(int i=0;i<16;i++)Noise(at:i*.038+Rnd(0,.01),dur:.05,vol:Rnd(.09,.16),type:"bandpass",f:Rnd(2200,4700),q:1.5);
                Tone(f:170,f2:90,at:.66,dur:.1,vol:.22);Noise(at:.66,dur:.06,vol:.18,type:"lowpass",f:1300);
                break;
            case "ready":Tone(f:659,dur:.12,vol:.16,type:"triangle");Tone(f:988,at:.09,dur:.22,vol:.16,type:"triangle");Tone(f:1976,at:.09,dur:.3,vol:.04);break;
            case "unready":Tone(f:620,f2:380,dur:.16,vol:.14,type:"triangle");break;
            case "allready":
                {double[] fs={523,659,784,1046,1318};for(int i=0;i<5;i++)Tone(f:fs[i],at:i*.07,dur:.5,vol:.13,type:"triangle");}
                Tone(f:130.8,dur:.9,vol:.18);Tone(f:196,dur:.9,vol:.1);Noise(at:.3,dur:.5,vol:.05,type:"highpass",f:6000);
                break;
            case "join":Tone(f:520,f2:820,dur:.1,vol:.13);Tone(f:1040,f2:1640,at:.04,dur:.08,vol:.04);break;
            case "leave":Tone(f:520,f2:300,dur:.14,vol:.12);break;
            case "kick":Tone(f:200,f2:70,dur:.25,vol:.3,type:"sawtooth",lp:700);Noise(dur:.15,vol:.15,type:"lowpass",f:900);break;
            case "error":Tone(f:190,dur:.11,vol:.14,type:"square",lp:900);Tone(f:150,at:.13,dur:.16,vol:.14,type:"square",lp:800);break;
            case "tear":
                Noise(dur:.55,vol:.34,type:"highpass",f:4200,f2:900,q:.6);
                for(int i=0;i<9;i++)Noise(at:.03+i*.055+Rnd(0,.02),dur:.03,vol:.14,type:"bandpass",f:Rnd(1500,5000),q:3);
                Tone(f:90,f2:55,at:.05,dur:.35,vol:.18,type:"sawtooth",lp:400);
                break;
            case "emo_laugh":
                {double[] ats={0,.12,.24,.36,.48};for(int i=0;i<5;i++){
                    Noise(at:ats[i],dur:.035,vol:.1,type:"bandpass",f:2600,q:1.5);
                    Vowel(f:330-i*14,f2:290-i*16,at:ats[i]+.012,dur:.1,vol:1.1-i*.14,a:780,b:1250);
                }}
                Vowel(f:250,f2:200,at:.62,dur:.22,vol:.3,a:700,b:1100,attack:.05);
                break;
            case "emo_wow":Tone(f:260,f2:980,dur:.38,vol:.2,type:"sine");Tone(f:520,f2:1960,at:.02,dur:.34,vol:.08,type:"triangle");break;
            case "emo_cry":
                {double[,] p={{620,480},{540,360}};for(int i=0;i<2;i++){
                    Tone(f:p[i,0],f2:p[i,1],at:i*.32,dur:.3,vol:.09,type:"sine");
                    Tone(f:p[i,0]*1.01,f2:p[i,1]*1.01,at:i*.32+.02,dur:.3,vol:.05,type:"sine");
                }}
                break;
            case "emo_cool":Tone(f:330,f2:392,dur:.18,vol:.1,type:"triangle",lp:1500);Tone(f:494,at:.18,dur:.38,vol:.1,type:"triangle",lp:1500);break;
            case "emo_fire":
                Noise(dur:.6,vol:.14,type:"bandpass",f:600,f2:3500,q:.7);
                for(int i=0;i<8;i++)Noise(at:.05+i*.06+Rnd(0,.02),dur:.03,vol:.12,type:"highpass",f:4500);
                Tone(f:110,f2:70,dur:.4,vol:.12,type:"sawtooth",lp:400);
                break;
            case "emo_gg":{double[] fs={523,784,1047};for(int i=0;i<3;i++)Tone(f:fs[i],at:i*.1,dur:.3,vol:.09,type:"triangle");break;}
            case "emo_ez":{double[] fs={392,523,659,784};for(int i=0;i<4;i++)Tone(f:fs[i],at:i*.07,dur:.16,vol:.09,type:"sawtooth",lp:1800);break;}
            case "emo_gl":{double[] fs={784,988,1175,1568};for(int i=0;i<4;i++){
                Tone(f:fs[i],at:i*.08,dur:.28,vol:.07,type:"sine");Tone(f:fs[i]*2,at:i*.08,dur:.2,vol:.025,type:"sine");}break;}
            case "emo_wp":for(int i=0;i<11;i++)Noise(at:i*.045+Rnd(0,.02),dur:.05,vol:.22,type:"bandpass",f:Rnd(1200,3200),q:1.2);break;
            case "emo_rip":{double[] fs={196,185,175,147};for(int i=0;i<4;i++)
                Tone(f:fs[i],f2:fs[i]*(i==3?.9:1),at:i*.2,dur:i==3?.5:.18,vol:.1,type:"sawtooth",lp:700);break;}
            case "emo_angry":
                Tone(f:95,f2:70,dur:.5,vol:.22,type:"sawtooth",lp:500);Noise(dur:.45,vol:.16,type:"lowpass",f:700);
                for(int i=0;i<6;i++)Tone(f:190,at:i*.07,dur:.05,vol:.09,type:"square",lp:500);
                break;
            case "emo_think":Tone(f:220,f2:232,dur:.5,vol:.14,type:"sine");Tone(f:330,f2:392,at:.5,dur:.22,vol:.13,type:"triangle");break;
            case "emo_heart":
                foreach(double at in new[]{0,.15})Tone(f:110,f2:55,at:at,dur:.16,vol:.22,type:"sine");
                {double[] fs={659,784,988,1319};for(int i=0;i<4;i++)Bell(f:fs[i],at:.38+i*.11,dur:i==3?.9:.5,vol:.075);}
                Tone(f:330,at:.38,dur:.9,vol:.05,type:"triangle",lp:900);
                break;
            case "emo_trophy":{double[] fs={523,659,784,1047};for(int i=0;i<4;i++)Tone(f:fs[i],at:i*.11,dur:i==3?.5:.14,vol:.09,type:"square",lp:2200);break;}
            case "emo_oof":Tone(f:220,f2:70,dur:.22,vol:.32,type:"triangle");Noise(dur:.1,vol:.22,type:"lowpass",f:600);break;
            case "emo_faster":foreach(double at in new[]{0,.16,.3,.41,.5,.58,.65})Tone(f:1500,at:at,dur:.04,vol:.07,type:"square",lp:2600);break;
            case "emo_aiyo":Tone(f:720,f2:520,dur:.2,vol:.1,type:"sine");Tone(f:460,f2:330,at:.22,dur:.32,vol:.1,type:"sine");break;
            case "emo_steady":for(int i=0;i<2;i++)Tone(f:i!=0?330:247,at:i*.2,dur:.2,vol:.11,type:"triangle",lp:1400);break;
            case "tick":Tone(f:1250,dur:.05,vol:.07,type:"square",lp:2500);break;
            case "whistle":Tone(f:500,f2:2600,dur:.7,vol:.07,type:"triangle");break;
            case "embers":
                Noise(at:.17,dur:.98,vol:.13,f:1850,f2:360,attack:.14);
                for(int i=0;i<10;i++)Noise(at:.22+i*.08+Rnd(0,.05),dur:.07,vol:.19-i*.014,type:"highpass",f:Rnd(1700,4200));
                break;
            case "crackle":for(int i=0;i<9;i++)Noise(at:i*.045+s.random()*.03,dur:.04,vol:.12,type:"highpass",f:3000+s.random()*3000);break;
            case "sizzle":Noise(dur:.9,vol:.1,type:"highpass",f:5000,f2:9000);Tone(f:2200,f2:3400,dur:.9,vol:.025,type:"sawtooth");break;
            case "beep":Tone(f:880,dur:.1,vol:.12,type:"square",lp:2200);break;
            case "throw":Noise(dur:.3,vol:.12,type:"bandpass",f:500,f2:2600,q:1.2);break;
            case "splat":Noise(dur:.2,vol:.22,type:"lowpass",f:1800,f2:300);Tone(f:170,f2:60,dur:.2,vol:.2);break;
            case "boom":Noise(dur:.85,vol:.34,type:"lowpass",f:1050,f2:65);Tone(f:112,f2:30,dur:.72,vol:.38);Tone(f:58,f2:26,dur:.55,vol:.24);break;
            case "pop":Tone(f:520,f2:1150,dur:.1,vol:.12,type:"triangle");Noise(dur:.12,vol:.12,type:"highpass",f:4000);Tone(f:880,at:.1,dur:.22,vol:.08,type:"triangle");break;
            case "chime":{double[] fs={784,1046,1318};for(int i=0;i<3;i++)Tone(f:fs[i],at:i*.09,dur:.45,vol:.1,type:"triangle");break;}
            case "prime_top":{double[] fs={1046,1318,1568,2093};for(int i=0;i<4;i++)Tone(f:fs[i],at:i*.07,dur:.3,vol:.09,type:"triangle");
                Tone(f:3136,at:.28,dur:.25,vol:.04,type:"sine");break;}
            case "prime_pair":Tone(f:880,dur:.18,vol:.09,type:"sine");Tone(f:1175,at:.1,dur:.26,vol:.09,type:"sine");break;
            case "prime_straight":{double[] fs={659,784,988};for(int i=0;i<3;i++)Tone(f:fs[i],at:i*.1,dur:.22,vol:.09,type:"triangle");break;}
            case "prime_flush":{Noise(dur:.5,vol:.05,type:"bandpass",f:1500,f2:5200,q:1.2);
                double[] fs={880,1319,1760};for(int i=0;i<3;i++)Tone(f:fs[i],at:.06+i*.08,dur:.3,vol:.07,type:"sine");break;}
            case "prime_triple":{foreach(double f in new double[]{523,659,784})Tone(f:f,dur:.5,vol:.08,type:"triangle",lp:2600);
                Tone(f:1046,at:.12,dur:.4,vol:.08,type:"triangle");Tone(f:131,dur:.3,vol:.14);break;}
            case "prime_sflush":{double[] a={523,659,784,1046,1319},b={2349,2794,3136};
                for(int i=0;i<5;i++)Tone(f:a[i],at:i*.07,dur:.4,vol:.08,type:"triangle");
                for(int i=0;i<3;i++)Tone(f:b[i],at:.35+i*.07,dur:.2,vol:.04,type:"sine");
                Noise(at:.25,dur:.5,vol:.04,type:"highpass",f:6000);break;}
            case "prime_royal":{Tone(f:98,dur:.5,vol:.18);
                double[] a={523,659,784,1046,1319,1568},b={1046,1319,1568},c={2093,2637,3136,3951};
                for(int i=0;i<6;i++)Tone(f:a[i],at:i*.075,dur:.55,vol:.085,type:"triangle");
                foreach(double f in b)Tone(f:f,at:.5,dur:.7,vol:.07,type:"triangle",lp:3000);
                for(int i=0;i<4;i++)Tone(f:c[i],at:.55+i*.07,dur:.22,vol:.04,type:"sine");
                Noise(at:.45,dur:.7,vol:.05,type:"highpass",f:6500);break;}
            case "roar":Noise(dur:.9,vol:.14,type:"lowpass",f:700,f2:120);Tone(f:110,f2:55,dur:.85,vol:.2,type:"sawtooth",lp:500);Tone(f:190,f2:90,at:.05,dur:.6,vol:.08,type:"sawtooth",lp:700);break;
            case "swoop":Noise(dur:.7,vol:.12,type:"bandpass",f:500,f2:3200,q:1.1);Tone(f:900,f2:400,at:.45,dur:.25,vol:.06,type:"triangle");break;
            case "thunder":Noise(dur:1.1,vol:.2,type:"lowpass",f:1500,f2:60);Noise(at:.02,dur:.12,vol:.2,type:"highpass",f:4000);Tone(f:70,f2:38,dur:.9,vol:.2);break;
            case "clash":{Noise(dur:.22,vol:.22,type:"highpass",f:2500);double[] fs={880,1320,1760};
                for(int i=0;i<3;i++)Tone(f:fs[i],at:i*.01,dur:.5,vol:.09,type:"sawtooth",lp:3600);Tone(f:120,f2:50,dur:.35,vol:.25);break;}
            case "impact":Noise(dur:.35,vol:.2,type:"lowpass",f:1600,f2:150);Tone(f:130,f2:50,dur:.3,vol:.28);break;
            case "balloons":{Noise(dur:1.6,vol:.07,type:"bandpass",f:350,f2:1600,q:.9);
                double[] a={0,.18,.37,.55,.8,1.05},b={.5,.7,.95,1.2,1.45};
                for(int i=0;i<6;i++)Tone(f:640+(i*137)%420,f2:980+(i*91)%380,at:a[i],dur:.12,vol:.05,type:"sine");
                for(int i=0;i<5;i++)Tone(f:2100+i*260,at:b[i],dur:.16,vol:.035,type:"triangle");break;}
            case "gulp":
                foreach(var (at,k) in new[]{(.18,1.0),(.46,.92),(.74,.85)}){
                    Tone(f:230*k,f2:85*k,at:at,dur:.13,vol:.24,lp:700);
                    Tone(f:110*k,f2:260*k,at:at+.09,dur:.06,vol:.12,lp:900);
                    Noise(at:at+.02,dur:.1,vol:.07,type:"lowpass",f:900,f2:250);
                }
                Tone(f:2500,at:1.02,dur:.22,vol:.045,type:"triangle");Tone(f:3700,at:1.03,dur:.16,vol:.025,type:"sine");
                break;
            case "boing":Tone(f:300,f2:700,dur:.14,vol:.09,type:"triangle");Tone(f:700,f2:420,at:.12,dur:.12,vol:.06,type:"triangle");break;
            case "morph":{double[] fs={660,830,988,1244,1568,1976};for(int i=0;i<6;i++)Tone(f:fs[i],at:i*.07,dur:.22,vol:.07,type:"triangle");
                Noise(at:.05,dur:.5,vol:.05,type:"bandpass",f:3000,f2:9000,q:2);Tone(f:2637,at:.45,dur:.4,vol:.06);break;}
            case "safe":Tone(f:880,dur:.18,vol:.1);Tone(f:1320,at:.06,dur:.22,vol:.08);break;
            case "tie":Tone(f:392,dur:.18,vol:.11,type:"triangle");Tone(f:392,at:.2,dur:.25,vol:.11,type:"triangle");break;
            case "names":Tone(f:330,f2:300,dur:.5,vol:.16);Tone(f:660,dur:.4,vol:.05);Noise(dur:.08,vol:.1,type:"lowpass",f:800);break;
            case "youlose":
                Tone(f:220,f2:38,dur:1.1,vol:.5);Tone(f:164,f2:82,dur:1,vol:.16,type:"sawtooth",lp:500);
                Tone(f:233,f2:116,at:.05,dur:.9,vol:.1,type:"sawtooth",lp:600);Noise(dur:.6,vol:.22,type:"lowpass",f:1800,f2:200);
                break;
            case "whoosh":Noise(dur:.35,vol:.15,type:"bandpass",f:300,f2:2600,q:.9);Noise(at:.3,dur:.4,vol:.12,type:"bandpass",f:2600,f2:400,q:.9);break;
            case "round":{double[,] p={{392,.16},{784.8,.065},{1184,.03}};
                for(int i=0;i<3;i++)Tone(f:p[i,0],dur:1.6-i*.4,vol:p[i,1]);Tone(f:98,dur:1.4,vol:.18);break;}
            case "final":{double[] fs={392,523,659,784};for(int i=0;i<4;i++){
                Tone(f:fs[i],at:i*.13,dur:.7,vol:.12,type:"triangle");Tone(f:fs[i]/2,at:i*.13,dur:.7,vol:.07);}
                Tone(f:1046,at:.55,dur:1.2,vol:.1);Tone(f:1318,at:.62,dur:1.1,vol:.08);Noise(at:.5,dur:.9,vol:.06,type:"highpass",f:7000);break;}
            default:return false;
        }
        return true;
    }

    // ---- background music: an 8-bar jazzy lounge loop ----
    public const double Eighth=60.0/88/2;
    public const int Steps=64;
    static readonly (int bass,int[] chord)[] Prog={(45,new[]{60,64,67}),(50,new[]{60,65,69}),(43,new[]{59,65,67}),(48,new[]{59,64,67}),
        (41,new[]{57,60,64}),(47,new[]{57,62,65}),(40,new[]{56,59,62}),(45,new[]{60,64,67})};
    static double Mtof(double m)=>440*Math.Pow(2,(m-69)/12);
    void MusicStep(int i,double t){
        double rel=Math.Max(0,t);
        int bar=i/8%8,st=i%8;var (bass,chord)=Prog[bar];var bus=s.music;
        if(st==0||st==4)Tone(f:120,f2:46,at:rel,dur:.22,vol:.34,bus:bus);
        if(st==0)Tone(f:Mtof(bass),at:rel,dur:Eighth*3.4,vol:.34,bus:bus,lp:500,attack:.012);
        if(st==4)Tone(f:Mtof(bass+7),at:rel,dur:Eighth*2.6,vol:.26,bus:bus,lp:500,attack:.012);
        if(st==0)foreach(int n in chord)Tone(f:Mtof(n),at:rel,dur:Eighth*7.5,vol:.05,bus:bus,attack:.25);
        if(st==2||st==5)foreach(int n in chord)Tone(f:Mtof(n+12),type:"triangle",at:rel,dur:.5,vol:.06,bus:bus,lp:1800);
        Noise(at:rel,dur:.035,vol:st%2!=0?.035:.055,type:"highpass",f:7000,bus:bus);
        if((st==3||st==6)&&s.random()<.5)Tone(f:Mtof(chord[(int)Math.Floor(s.random()*3)]+24),at:rel,dur:.9,vol:.05,bus:bus);
    }

    public static bool Known(string name){
        var p=name.Split(':');
        if(p[0]=="music")return p.Length==1;
        if(p[0]=="charge")return p.Length==4&&int.TryParse(p[2],out int a)&&a>=1&&a<=3&&double.TryParse(p[3],System.Globalization.NumberStyles.Float,System.Globalization.CultureInfo.InvariantCulture,out _);
        if(p[0]=="cast"||p[0]=="voice"||p[0]=="aftermath")
            return p.Length==3&&int.TryParse(p[2],out int b)&&b>=1&&b<=3&&(p[0]!="voice"||Array.IndexOf(Voiced,p[1])>=0);
        return p.Length==1&&Array.IndexOf(Names,name)>=0;
    }
    // Builds the graph of one sound. Returns null for an unknown name.
    public static CrownSynth Build(string name,Func<double> random){
        if(!Known(name))return null;
        var synth=new CrownSynth(random);
        var sound=new CrownSound(synth);
        var p=name.Split(':');
        switch(p[0]){
            case "music":for(int i=0;i<Steps;i++)sound.MusicStep(i,i*Eighth);break;
            case "charge":sound.Charge(p[1],int.Parse(p[2]),double.Parse(p[3],System.Globalization.CultureInfo.InvariantCulture));break;
            case "cast":sound.Cast(p[1],int.Parse(p[2]));break;
            case "voice":sound.Voice(p[1],int.Parse(p[2]));break;
            case "aftermath":sound.Aftermath(p[1],int.Parse(p[2]));break;
            default:sound.Effect(name);break;
        }
        return synth;
    }
    // Mono float samples at CrownSynth.Rate. The music loop folds its tail
    // back onto its start, so the clip can loop without a seam.
    public static float[] Render(string name,int seed=1){
        var rng=new Random(seed);
        var synth=Build(name,rng.NextDouble);
        if(synth==null)return null;
        if(name!="music")return synth.Render();
        int loop=(int)Math.Round(Steps*Eighth*CrownSynth.Rate);
        var full=synth.Render(Math.Max(synth.Length(),Steps*Eighth)+.05);
        var wrapped=new float[loop];
        for(int i=0;i<full.Length;i++)wrapped[i%loop]+=full[i];
        return wrapped;
    }
}
