using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using System;

public partial class Encounter
{
    static bool Arg(string option)=>Array.IndexOf(Environment.GetCommandLineArgs(),option)>=0;
    static readonly string preset=Environment.GetEnvironmentVariable("VAULT_PROFILE")??(Arg("-ultra")?"ultra":Arg("-balanced")?"balanced":"high");
    static readonly bool Requested=Environment.GetEnvironmentVariable("VAULT_PROFILE")!=null;
    // The Settings sheet's Graphics (VaultOptions.Graphics, play.js optGraphics). Launch flags, VAULT_PROFILE, lab runs
    // and the pilot keep the look they ask for, so Mac lab and pilot runs don't change with a player's pick.
    static bool LookFixed=>LabMode||Requested||automation!=""||Arg("-ultra")||Arg("-balanced");
    static string GraphicsLook=>LookFixed||VaultOptions.Graphics=="auto"?preset:VaultOptions.Graphics;
    bool autoHigh; // what the start picks for Auto: high on a computer, the Balanced look on a phone (Encounter.cs)
    // Performance and Balanced are the Balanced look, Ultra the high look with Ultra's extras, Auto the start's pick.
    bool StartLook(bool quality){autoHigh=quality;return LookFixed||VaultOptions.Graphics=="auto"?quality:VaultOptions.Graphics=="ultra";}
    void ApplyGraphics(){
        if(!Polished||livePipeline==null||LookFixed)return;
        Configure(VaultOptions.Graphics=="auto"?autoHigh:VaultOptions.Graphics=="ultra");
    }
    public static bool Refined=>Polished && (LabMode?Requested:!OldLight);
    static readonly bool OldLight=Arg("-polished");
    Volume exposure;Vignette rim;VaultFinish finish;
    ReflectionProbe courtProbe;
    void ProbeCourt(){
        if(courtProbe||!ultra||Arg("-noProbe"))return;
        var anchor=new GameObject("Treasury reflection");
        anchor.transform.position=new Vector3(0,4,12);
        courtProbe=anchor.AddComponent<ReflectionProbe>();
        courtProbe.mode=ReflectionProbeMode.Realtime;
        courtProbe.refreshMode=ReflectionProbeRefreshMode.ViaScripting;
        courtProbe.timeSlicingMode=ReflectionProbeTimeSlicingMode.NoTimeSlicing;
        courtProbe.resolution=128;
        courtProbe.size=new Vector3(68,30,68);
        courtProbe.RenderProbe();
    }
    bool ultra;
    void Daylight(Light sun){
        ultra=high && GraphicsLook=="ultra";
        sun.color=new Color(1,.985f,.949f);
        sun.intensity=1.12f;
        sun.shadowNormalBias=high ? .21f : .24f;
        // Tighten contact on High and restore the pipeline defaults on a quality switch.
        livePipeline.shadowDepthBias=high ? .85f : 1f;
        livePipeline.shadowNormalBias=high ? .72f : 1f;
        livePipeline.cascade2Split=high ? .34f : .25f;
        if(ultra){
            livePipeline.mainLightShadowmapResolution=4096;
            livePipeline.shadowDistance=60;
            livePipeline.shadowCascadeCount=4;
        }else livePipeline.mainLightShadowmapResolution=2048;
        // The web's own finishing step takes the place of URP's (VaultFinish.cs).
        finish??=new VaultFinish(view);finish.On=high&&!Arg("-noBloom");
        bool old=Arg("-oldFinish");if(old)finish.On=false;
        if(!exposure&&old){
            exposure=gameObject.AddComponent<Volume>();
            exposure.isGlobal=true;
            var bloom=exposure.profile.Add<Bloom>();
            bloom.threshold.Override(1.04f);
            bloom.clamp.Override(4f);
            bloom.scatter.Override(.42f);
            bloom.intensity.Override(.15f);
            // HD materials already apply Film(). Keep the display transform single-pass.
            var grade=exposure.profile.Add<ColorAdjustments>();
            grade.postExposure.Override(-.09f);
            grade.contrast.Override(6f);
            grade.saturation.Override(-2f);
            var edge=rim=exposure.profile.Add<Vignette>();
            edge.intensity.Override(.095f);
            edge.smoothness.Override(.38f);
        }
        bool post=high&&!Arg("-noBloom");
        post&=old;if(exposure)exposure.enabled=post;
        view.allowHDR=true;
        var cameraData=view.GetUniversalAdditionalCameraData();
        cameraData.renderPostProcessing=post;
        cameraData.requiresColorTexture=high;
        cameraData.requiresDepthTexture=high;
        livePipeline.supportsCameraOpaqueTexture=high;
        livePipeline.supportsCameraDepthTexture=high;
        Shader.SetGlobalFloat("_RushAO",Arg("-noAO")||GraphicsLook=="performance"?0:1); // Performance also drops ambient occlusion
        Shader.SetGlobalFloat("_RushQuality",ultra?2:high?1:0);
        HdDaylight(sun);
        if(ultra&&boss!=null)ProbeCourt();
        Debug.Log($"Daylight {preset} high={high} ultra={ultra} post={post}");
    }
}
