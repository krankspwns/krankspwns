using System;
#if UNITY_5_3_OR_NEWER
using UnityEngine;
#endif

readonly struct TablePreferences {
    public readonly bool calm,muted;
    public TablePreferences(bool calm,bool muted){this.calm=calm;this.muted=muted;}
    public int Encode()=>(calm?1:0)|(muted?2:0);
    public static TablePreferences Decode(int flags)=>flags<0||flags>3?default:
        new TablePreferences((flags&1)!=0,(flags&2)!=0);
    public bool Audible(bool hidden)=>!muted&&!hidden;
    public const int Rate=24000;
    // Short, damped tap with a softer release. No file or network dependency.
    public static float[] Tap(){
        var samples=new float[Rate/20];
        var noise=new System.Random(43);
        double filtered=0;
        for(int i=0;i<samples.Length;i++){
            double t=(double)i/Rate;
            filtered=.72*filtered+.28*(2*noise.NextDouble()-1);
            samples[i]=(float)(filtered*.36*Math.Min(1,i/18.0)*Math.Exp(-135*t)*
                Math.Min(1,(samples.Length-1-i)/64.0));
        }
        return samples;
    }
}

#if UNITY_5_3_OR_NEWER
public sealed partial class PartyTable {
    const string PreferencesKey="party.table.options.v1";
    bool muted,checkingOptions;
    float originalVolume;
    AudioSource tapSource;
    AudioClip tapClip;

    void InitOptions(){
        originalVolume=AudioListener.volume;
        var options=TablePreferences.Decode(PlayerPrefs.GetInt(PreferencesKey,0));
        reduce=options.calm;
        muted=options.muted;
        if(!UnityEngine.Object.FindAnyObjectByType<AudioListener>())gameObject.AddComponent<AudioListener>();
        var samples=TablePreferences.Tap();
        tapClip=AudioClip.Create("Table tap",samples.Length,1,TablePreferences.Rate,false);
        tapClip.SetData(samples,0);
        tapSource=gameObject.AddComponent<AudioSource>();
        tapSource.playOnAwake=false;
        tapSource.spatialBlend=0;
        tapSource.clip=tapClip;
        ApplySound();
    }
    void ApplySound(){
        if(!tapSource)return; // Focus events can precede Start and the original volume snapshot.
        var options=new TablePreferences(reduce,muted);
        bool audible=options.Audible(privacy.Hidden);
        AudioListener.volume=audible?originalVolume:0;
        if(!audible)tapSource.Stop();
    }
    void SaveOptions(){
        ApplySound();
        if(checkingOptions)return;
        try{
            PlayerPrefs.SetInt(PreferencesKey,new TablePreferences(reduce,muted).Encode());
            PlayerPrefs.Save();
        }catch(PlayerPrefsException){
            UnityEngine.Debug.LogWarning("Table options apply for this session only.");
        }
    }
    void Tap(){
        if(tapSource&&!muted&&!privacy.Hidden&&!checkingOptions)tapSource.Play();
    }
    void DrawOptions(){
        if(Button(new Rect(12,10,128,42),Caption(reduce?"Motion off":"Motion on"))){
            reduce=!reduce;SaveOptions();
        }
        if(Button(new Rect(148,10,128,42),Caption(muted?"Effects off":"Effects on"))){
            muted=!muted;SaveOptions();
            if(!muted)Tap();
        }
    }
    void DisposeOptions(){
        if(tapSource)AudioListener.volume=originalVolume;
        if(tapClip)Destroy(tapClip);
    }
}
#endif
