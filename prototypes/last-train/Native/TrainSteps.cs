using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

// No walker IDs or role data are needed. The same filtered sightings drive
// both the strip and the directional cue, including when the player hides.
sealed class TrainFootfalls {
    public const int Rate=24000;
    double nextWarning,steps;
    public static float[] Sound(){
        var samples=new float[Rate*90/1000];
        var rng=new System.Random(537);
        double low=0,phase=0;
        for(int i=0;i<samples.Length;i++){
            double t=(double)i/Rate,u=t/.09;
            low+=(rng.NextDouble()*2-1-low)*(1-Math.Exp(-2*Math.PI*610/Rate));
            phase+=2*Math.PI*117*Math.Pow(60d/117,u)/Rate;
            double noise=.055*low*Math.Max(0,1-t/.075);
            double heel=.04*Math.Sin(phase)*(1-u);
            samples[i]=(float)((heel+noise)*Math.Min(t/.003,1)*Math.Exp(-3*u));
        }
        samples[samples.Length-1]=0;
        return samples;
    }
    public void Reset(){steps=nextWarning=0;}
    public bool Own(double dt,double speed){
        if(speed<=.4)return false;
        steps+=Math.Clamp(dt,0,.05)*2.05*1.35*speed;
        if(steps<.5)return false;
        steps-=.5;
        return true;
    }
    public float? Nearby(TrainPatrol p,double now,double offset,double yaw){
        if(p==null||p.inside||now<nextWarning)return null;
        foreach(var f in p.figures){
            double gap=f.offset-offset;
            if(f.ally!=null||Math.Abs(gap)>=1.6)continue;
            nextWarning=now+.9;
            return (float)Math.Clamp(.65*gap*Math.Cos(yaw),-1,1);
        }
        return null;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed class TrainSteps : MonoBehaviour {
    readonly TrainFootfalls pulses=new TrainFootfalls();
    AudioSource boots,warning;
    AudioClip clip;
    // The corridor can be built while it is switched off, and Unity holds Awake back until it is shown.
    void Awake()=>Ready();
    void Ready(){
        if(boots)return;
        if(!UnityEngine.Object.FindAnyObjectByType<AudioListener>())gameObject.AddComponent<AudioListener>();
        var samples=TrainFootfalls.Sound();
        clip=AudioClip.Create("Carpet footfall",samples.Length,1,TrainFootfalls.Rate,false);
        clip.SetData(samples,0);
        boots=gameObject.AddComponent<AudioSource>();
        warning=gameObject.AddComponent<AudioSource>();
        boots.playOnAwake=warning.playOnAwake=false;
        boots.spatialBlend=warning.spatialBlend=0;
        boots.clip=warning.clip=clip;
    }
    public void Silence(){
        pulses.Reset();
        if(boots)boots.Stop();
        if(warning)warning.Stop();
    }
    void OnDisable()=>Silence();
    void OnDestroy(){if(clip)Destroy(clip);}
    internal void Tick(TrainPatrol p,TrainWalk walk,float yaw,bool muted,bool moving){
        if(muted||p.inside){Silence();return;}
        Ready();
        if(pulses.Own(Time.unscaledDeltaTime,p.hidden?0:moving?1:walk.pace))boots.Play();
        var pan=pulses.Nearby(p,Time.unscaledTimeAsDouble,walk.Bay+walk.along/TrainBay.Width,yaw*Mathf.Deg2Rad);
        if(pan.HasValue){warning.panStereo=pan.Value;warning.Play();}
    }
}
#endif
