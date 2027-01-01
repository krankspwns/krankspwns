using System;
using System.Collections.Generic;
using System.Text;

// An offline stand-in for the small Web Audio graphs built by src/audio.js.
// Sources (band-limited oscillators, looped noise) pass through biquad
// filters and gains whose automation follows the Web Audio rules for
// setValueAtTime and linear and exponential ramps. The mix goes through the
// legacy master gain and a soft-knee compressor. Filters use the Web Audio
// biquad formulas; the oscillator shapes and the compressor are close
// approximations, not Chromium's exact wavetables and limiter.
sealed class CrownSynth {
    public const int Rate=44100;
    public const double Nyquist=Rate/2.0;
    public sealed class Mod {
        public string type="sine";
        public Param freq;
        public double depth,start,stop;
    }
    public sealed class Param {
        public double value;
        public readonly List<(int kind,double t,double v)> events=new();
        public Mod mod;
        public Param(double value){this.value=value;}
        public Param Set(double v,double t){events.Add((0,t,v));return this;}
        public Param Linear(double v,double t){events.Add((1,t,v));return this;}
        public Param Exp(double v,double t){events.Add((2,t,v));return this;}
        (int kind,double t,double v)[] sorted;
        // Events keep their insertion order at equal times, as in Web Audio.
        void Sort(){
            if(sorted!=null&&sorted.Length==events.Count)return;
            var list=new List<(int kind,double t,double v,int i)>();
            for(int i=0;i<events.Count;i++)list.Add((events[i].kind,events[i].t,events[i].v,i));
            list.Sort((a,b)=>a.t!=b.t?a.t.CompareTo(b.t):a.i.CompareTo(b.i));
            sorted=list.ConvertAll(e=>(e.kind,e.t,e.v)).ToArray();
        }
        public double At(double t){
            Sort();
            double pt=0,pv=value;
            foreach(var e in sorted){
                if(e.t<=t){pt=e.t;pv=e.v;continue;}
                if(e.kind==0)return pv;
                double k=(t-pt)/(e.t-pt);
                if(e.kind==1)return pv+(e.v-pv)*k;
                return pv==0||pv*e.v<=0?pv:pv*Math.Pow(e.v/pv,k);
            }
            return pv;
        }
        public double End(){Sort();return sorted.Length==0?0:sorted[sorted.Length-1].t;}
    }
    public sealed class Filter {
        public string type;
        public Param freq=new Param(350);
        public double q=1;
    }
    public sealed class Branch {
        public Filter[] filters=new Filter[0];
        public Param level; // null when the source feeds the next gain directly
    }
    public sealed class Bus {
        public Param gain;
        public Bus parent;
    }
    public sealed class Voice {
        public string type; // sine, square, sawtooth, triangle or noise
        public Param freq=new Param(440);
        public double start,stop;
        public int offset;
        public Branch[] branches;
        public Param mouth,env;
        public Bus bus;
    }

    public readonly Func<double> random;
    public readonly float[] noise;
    public readonly Bus master,sfx,music;
    public readonly List<Voice> voices=new();
    public CrownSynth(Func<double> random){
        this.random=random;
        master=new Bus{gain=new Param(.9)};
        sfx=new Bus{gain=new Param(1),parent=master};
        music=new Bus{gain=new Param(.4),parent=master};
        noise=new float[Rate*2];
        for(int i=0;i<noise.Length;i++)noise[i]=(float)(random()*2-1);
    }
    public Bus NewBus(Bus parent,double value=1)=>new Bus{gain=new Param(value),parent=parent};
    public Voice Add(Voice v){voices.Add(v);return v;}
    public double Rnd(double a,double b)=>a+random()*(b-a);

    public double Length(){
        double end=0;
        foreach(var v in voices)end=Math.Max(end,v.stop);
        return end;
    }
    static double Blep(double p,double dt){
        if(p<dt){p/=dt;return p+p-p*p-1;}
        if(p>1-dt){p=(p-1)/dt;return p*p+p+p+1;}
        return 0;
    }
    static double Wave(string type,double p,double dt){
        switch(type){
            case "square":{
                double s=p<.5?1:-1;
                return s+Blep(p,dt)-Blep((p+.5)%1,dt);
            }
            case "sawtooth":{
                double q=(p+.5)%1;
                return 2*q-1-Blep(q,dt);
            }
            case "triangle":return p<.25?4*p:p<.75?2-4*p:4*p-4;
            default:return Math.Sin(2*Math.PI*p);
        }
    }
    // Web Audio biquad coefficients (Audio EQ Cookbook, Q in dB for the
    // lowpass and highpass types).
    struct Biquad {
        double b0,b1,b2,a1,a2,x1,x2,y1,y2;
        public void Tune(string type,double f,double q){
            f=Math.Max(0,Math.Min(Nyquist,f));
            double w=2*Math.PI*f/Rate,c=Math.Cos(w),s=Math.Sin(w);
            double a0;
            if(type=="bandpass"){
                double alpha=s/(2*q);
                b0=alpha;b1=0;b2=-alpha;a0=1+alpha;a1=-2*c;a2=1-alpha;
            }else{
                double alpha=s/(2*Math.Pow(10,q/20));
                if(type=="highpass"){b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2;}
                else{b0=(1-c)/2;b1=1-c;b2=(1-c)/2;}
                a0=1+alpha;a1=-2*c;a2=1-alpha;
            }
            b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;
        }
        public double Run(double x){
            double y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2;
            x2=x1;x1=x;y2=y1;y1=y;
            return y;
        }
    }
    readonly Dictionary<Bus,float[]> busCurves=new();
    float[] Curve(Bus bus,int length){
        if(bus==null)return null;
        if(busCurves.TryGetValue(bus,out var c)&&c.Length>=length)return c;
        var parent=Curve(bus.parent,length);
        c=new float[length];
        for(int i=0;i<length;i++)c[i]=(float)(Value(bus.gain,(double)i/Rate,0)*(parent==null?1:parent[i]));
        busCurves[bus]=c;
        return c;
    }
    // A modulator's phase is integrated in Render; the value here is the
    // intrinsic automation only.
    static double Value(Param p,double t,double mod)=>p.At(t)+mod;
    sealed class ModState {
        public Mod mod;public double phase;
        public double Step(double t){
            if(mod==null||t<mod.start||t>=mod.stop)return 0;
            double v=mod.depth*Math.Sin(2*Math.PI*phase);
            phase+=mod.freq.At(t)/Rate;
            return v;
        }
    }
    public float[] Render(double seconds=-1){
        int length=(int)Math.Ceiling(Rate*(seconds>0?seconds:Length()+.02));
        busCurves.Clear();
        var mix=new double[length];
        foreach(var v in voices){
            int from=Math.Max(0,(int)Math.Ceiling(v.start*Rate)),to=Math.Min(length,(int)Math.Ceiling(v.stop*Rate));
            if(to<=from)continue;
            var curve=Curve(v.bus,length);
            var filters=new Biquad[v.branches.Length][];
            for(int b=0;b<filters.Length;b++)filters[b]=new Biquad[v.branches[b].filters.Length];
            var fm=new ModState{mod=v.freq.mod};
            var am=new ModState{mod=v.mouth?.mod};
            double phase=0;
            for(int i=from;i<to;i++){
                double t=(double)i/Rate;
                double src;
                if(v.type=="noise")src=noise[(v.offset+i-from)%noise.Length];
                else{
                    double f=Math.Max(-Nyquist,Math.Min(Nyquist,v.freq.At(t)+fm.Step(t)));
                    double dt=Math.Abs(f)/Rate;
                    src=Wave(v.type,phase,Math.Max(1e-9,Math.Min(.5,dt)));
                    phase+=f/Rate;phase-=Math.Floor(phase);
                }
                double sum=0;
                for(int b=0;b<filters.Length;b++){
                    var branch=v.branches[b];
                    double x=src;
                    for(int k=0;k<filters[b].Length;k++){
                        var fl=branch.filters[k];
                        if(i==from||((i-from)&15)==0)filters[b][k].Tune(fl.type,fl.freq.At(t),fl.q);
                        x=filters[b][k].Run(x);
                    }
                    sum+=x*(branch.level==null?1:branch.level.At(t));
                }
                if(v.mouth!=null)sum*=v.mouth.At(t)+am.Step(t);
                mix[i]+=sum*v.env.At(t)*curve[i];
            }
        }
        return Compress(mix);
    }
    // Soft-knee compressor after the legacy master: threshold -14 dB, knee
    // 30 dB (the Web Audio default), ratio 4, attack 4 ms, release 180 ms,
    // with the Web Audio style make-up gain. No look-ahead.
    public const double Threshold=-14,Knee=30,Ratio=4,Attack=.004,Release=.18;
    public static double Curve(double db){
        double x=db-Threshold;
        if(x<=0)return db;
        if(x<Knee)return db+(1/Ratio-1)*x*x/(2*Knee);
        return Threshold+Knee*(1+1/Ratio)/2+(x-Knee)/Ratio;
    }
    public static readonly double MakeUp=Math.Pow(1/Math.Pow(10,Curve(0)/20),.6);
    public static float[] Compress(double[] mix){
        var output=new float[mix.Length];
        double attack=Math.Exp(-1/(Attack*Rate)),release=Math.Exp(-1/(Release*Rate)),reduction=0;
        for(int i=0;i<mix.Length;i++){
            double level=Math.Abs(mix[i]),db=level>1e-9?20*Math.Log10(level):-180;
            double want=db-Curve(db); // positive reduction in dB
            double k=want>reduction?attack:release;
            reduction=want+(reduction-want)*k;
            output[i]=(float)(mix[i]*Math.Pow(10,-reduction/20)*MakeUp);
        }
        return output;
    }

    // The graph as a list of source-to-output paths, in the format the
    // Node parity check builds from the recorded Web Audio calls.
    public string Describe(){
        var sb=new StringBuilder("[");
        bool first=true;
        foreach(var v in voices){
            foreach(var branch in v.branches){
                if(!first)sb.Append(',');first=false;
                sb.Append('[');
                if(v.type=="noise")sb.Append("{\"n\":\"noise\",\"start\":").Append(N(v.start)).Append(",\"stop\":").Append(N(v.stop)).Append('}');
                else sb.Append("{\"n\":\"osc\",\"type\":\"").Append(v.type).Append("\",\"f\":").Append(P(v.freq))
                    .Append(",\"start\":").Append(N(v.start)).Append(",\"stop\":").Append(N(v.stop)).Append('}');
                foreach(var f in branch.filters)
                    sb.Append(",{\"n\":\"biquad\",\"type\":\"").Append(f.type).Append("\",\"f\":").Append(P(f.freq)).Append(",\"q\":").Append(N(f.q)).Append('}');
                if(branch.level!=null)sb.Append(",{\"n\":\"gain\",\"g\":").Append(P(branch.level)).Append('}');
                if(v.mouth!=null)sb.Append(",{\"n\":\"gain\",\"g\":").Append(P(v.mouth)).Append('}');
                sb.Append(",{\"n\":\"gain\",\"g\":").Append(P(v.env)).Append('}');
                for(var b=v.bus;b!=null;b=b.parent)sb.Append(",{\"n\":\"gain\",\"g\":").Append(P(b.gain)).Append('}');
                sb.Append(']');
            }
        }
        return sb.Append(']').ToString();
    }
    static string N(double v)=>v.ToString("R",System.Globalization.CultureInfo.InvariantCulture);
    static string P(Param p){
        var sb=new StringBuilder("{\"v\":").Append(N(p.value)).Append(",\"e\":[");
        for(int i=0;i<p.events.Count;i++){
            if(i>0)sb.Append(',');
            var e=p.events[i];
            sb.Append('[').Append(e.kind).Append(',').Append(N(e.t)).Append(',').Append(N(e.v)).Append(']');
        }
        sb.Append(']');
        if(p.mod!=null)sb.Append(",\"m\":{\"type\":\"").Append(p.mod.type).Append("\",\"f\":").Append(P(p.mod.freq))
            .Append(",\"d\":").Append(N(p.mod.depth)).Append(",\"start\":").Append(N(p.mod.start)).Append(",\"stop\":").Append(N(p.mod.stop)).Append('}');
        return sb.Append('}').ToString();
    }
}
