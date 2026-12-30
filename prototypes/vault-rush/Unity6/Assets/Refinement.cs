using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using System;

public partial class Encounter
{
    static bool Arg(string option)=>Array.IndexOf(Environment.GetCommandLineArgs(),option)>=0;
    static readonly string preset=Environment.GetEnvironmentVariable("VAULT_PROFILE")??(Arg("-ultra")?"ultra":Arg("-balanced")?"balanced":"high");
    static readonly bool Requested=Environment.GetEnvironmentVariable("VAULT_PROFILE")!=null;
    public static bool Refined=>Polished && (LabMode?Requested:!OldLight);
    static readonly bool OldLight=Arg("-polished");
    Volume exposure;
    bool ultra;
    void Daylight(Light sun){
        ultra=high && preset=="ultra";
        sun.color=new Color(1,.985f,.949f);
        sun.intensity=1.12f;
        sun.shadowNormalBias=.24f;
        if(ultra){
            livePipeline.mainLightShadowmapResolution=4096;
            livePipeline.shadowDistance=60;
            livePipeline.shadowCascadeCount=4;
        }else livePipeline.mainLightShadowmapResolution=2048;
        if(!exposure){
            exposure=gameObject.AddComponent<Volume>();
            exposure.isGlobal=true;
            var bloom=exposure.profile.Add<Bloom>();
            bloom.threshold.Override(1.04f);
            bloom.clamp.Override(4f);
            bloom.scatter.Override(.52f);
            bloom.intensity.Override(.22f);
        }
        bool post=high&&!Arg("-noBloom");
        exposure.enabled=post;
        view.allowHDR=true;
        view.GetUniversalAdditionalCameraData().renderPostProcessing=post;
        Shader.SetGlobalFloat("_RushAO",Arg("-noAO")?0:1);
        Shader.SetGlobalFloat("_RushQuality",ultra?2:high?1:0);
        Debug.Log($"Daylight {preset} high={high} ultra={ultra} post={post}");
    }
}
