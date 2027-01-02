using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using static UnityEngine.Mathf;

public partial class Encounter
{
    static readonly bool OriginalRequested=System.Array.IndexOf(System.Environment.GetCommandLineArgs(),"-classic")>=0;
    static bool Polished => LabMode ? modeLab=="mobile" || modeLab=="tour" || modeLab=="polished" || modeLab=="capturePolished" || modeLab=="captureJourney" || modeLab=="captureAction" || modeLab=="inspect" :
        !OriginalRequested;
    Feedback fx;
    bool high;
    float sceneTime, cameraYaw, cameraRange, cameraLift;
    static bool quietCamera=>VaultOptions.Gentle; // reduced motion; VaultOptions starts it from -reducedMotion
    float shoulder=1, shoulderAngle;
    bool returning;
    Vector3 cameraFocus;
    void Configure(bool quality)
    {
        if(livePipeline==null)quality=StartLook(quality); // the first call is the start: the Settings sheet's Graphics (Refinement.cs)
        high=quality;
        Shader.SetGlobalFloat("_RushQuality",quality?1:0);
        var key=RenderSettings.sun;
        key.color=new Color(1,.949f,.866f);
        key.intensity=1.16f;
        key.shadowBias=.28f;key.shadowNormalBias=.32f;
        key.transform.rotation=Quaternion.LookRotation(new Vector3(5,-10,6));
        key.shadows=quality?LightShadows.Soft:LightShadows.Hard;
        // Use a transient copy. Never dirty the Mac's two verified pipeline assets.
        if(livePipeline==null){
            livePipeline=Instantiate((UniversalRenderPipelineAsset)GraphicsSettings.currentRenderPipeline);
            savedPipeline=QualitySettings.renderPipeline;
            QualitySettings.renderPipeline=livePipeline;
        }
        livePipeline.shadowDistance=quality?48:32;
        livePipeline.shadowCascadeCount=quality?2:1;
        // A phone's browser goes without, as the web does on sharp screens: it can then copy the depth it drew.
#if UNITY_WEBGL && !UNITY_EDITOR
        livePipeline.msaaSampleCount=Application.isMobilePlatform?1:quality?4:2;
#else
        livePipeline.msaaSampleCount=quality?4:2;
#endif
        livePipeline.useSRPBatcher=true;
        view.nearClipPlane=.19f;
        if(Refined)Daylight(key);
    }

    UniversalRenderPipelineAsset livePipeline;
    RenderPipelineAsset savedPipeline;
    void OnDestroy(){
        finish?.Dispose();stage?.Dispose();paint3?.Dispose();items?.Dispose();classicLooks?.Dispose();hd?.Dispose();paint?.Dispose();sound?.Dispose();
        if(silhouette)Destroy(silhouette);
        if(Online)ExitRoom();
        if(livePipeline!=null){QualitySettings.renderPipeline=savedPipeline;Destroy(livePipeline);}
        Shader.SetGlobalFloat("_BossHit",0);Shader.SetGlobalVector("_SightTarget",Vector4.zero);
    }

    VaultModel marked;
    Material silhouette;
    void Mark(VaultModel local){
        if(local==marked)return;
        marked?.Highlight(null);
        marked=local;
        if(local==null)return;
        if(!silhouette)silhouette=new Material(Resources.Load<Shader>("LocalSilhouette"));
        local.Highlight(silhouette);
    }

    void Chase(Vector3 p,float dt)
    {
        if(Refined)Mark(overview?null:party[active]);
        if(overview){
            ShowMap();
            returning=true;
            Shader.SetGlobalVector("_SightTarget",Vector4.zero);
            return;
        }
        chased=Time.frameCount;
        float travel=SmoothStep(0,1,InverseLerp(3,10,p.magnitude));
        float damping=1-Exp(-13*dt);
        Vector3 focus=p+Vector3.up*Lerp(1.27f,1.06f,travel);
        if(returning){shoulderAngle=0;cameraFocus=focus;cameraYaw=orbit;returning=false;}
        cameraFocus=Vector3.Lerp(cameraFocus,focus,damping);
        cameraYaw=LerpAngle(cameraYaw,orbit,1-Exp(-16*dt));
        Vector3 back=Quaternion.Euler(0,cameraYaw,0)*Vector3.back;
        Vector3 toBoss=center-p;toBoss.y=0;
        float depth=Vector3.Dot(back,toBoss);
        float obstruction=SmoothStep(0,1,InverseLerp(2.8f,.65f,(toBoss-back*depth).magnitude))
            *Clamp01(depth)*Clamp01((10-depth)/2);
        cameraLift=Lerp(cameraLift,obstruction,1-Exp(-11*dt));
        if(Refined){
            float side=Vector3.Dot(toBoss,Vector3.Cross(Vector3.up,back));
            // Choose the clear side before the obstruction builds. Hold the
            // choice through a crossing and ease back without flipping the view.
            if(cameraLift<.05f && Abs(side)>.08f)shoulder=side>0?-1:1;
            float turn=shoulder*cameraLift*(quietCamera?12:34);
            shoulderAngle=MoveTowards(shoulderAngle,turn,dt*(quietCamera?55:115));
            back=Quaternion.Euler(0,shoulderAngle,0)*back;
        }
        Vector3 offset=back*Lerp(8.8f,6.4f,travel)+Vector3.up*(3.85f+(Refined?.72f:4.9f)*cameraLift);
        float range=offset.magnitude;
        if(Physics.SphereCast(cameraFocus,.28f,offset.normalized,out var hitInfo,range,1<<8,QueryTriggerInteraction.Ignore))
            range=Max(.82f,hitInfo.distance-.22f);
        cameraRange=cameraRange<.1f?range:Min(range,Lerp(cameraRange,range,1-Exp(-6*dt)));
        Transform eye=view.transform;
        eye.position=cameraFocus+offset.normalized*cameraRange;
        eye.LookAt(cameraFocus);
        if(Refined&&!quietCamera)eye.position+=eye.up*(.092f*impact*impact*Sin(26*impact)+.021f*stagger*Sin(19*stagger));
        view.fieldOfView=Lerp(42,54,travel)+Clamp01((3-cameraRange)/2)*16;
        Shader.SetGlobalVector("_SightTarget",new Vector4(p.x,p.y+.8f,p.z,1));
    }

    void DrawPolish(float dt,float t,bool crowd)
    {
        Shader.SetGlobalFloat("_RushTime",t);
        Shader.SetGlobalVector("_Runner",party[active].root.position);
        Shader.SetGlobalFloat("_BossHit",crowd?0:Clamp01(flash/.13f));
        fx.Begin();
        var players=crowd?cast:party;
        foreach(var actor in players){
            if(actor==null||!actor.root.gameObject.activeSelf)continue;
            var at=actor.root.position;
            float above=Max(0,at.y-ClassicFootY(at));
            at.y=ClassicFootY(at)+.025f;
            fx.Contact(at,.57f+above*.08f,.55f/(1+above));
        }
        var mark=center;mark.y=.06f;
        fx.Contact(mark,2.15f,.63f);
        if(crowd){
            Shader.SetGlobalVector("_SightTarget",Vector4.zero);
            var other=giants[1].root.position;other.y=.06f;
            fx.Contact(other,2.15f,.63f);
            float force=Clamp01(1-(Repeat(t,4)-3.29f)*2.5f);
            if(Repeat(t,4)>=3.29f){fx.Wave(mark,force);fx.Wave(other,force);}
        }else fx.Wave(mark,impact);
        fx.Finish(view,dt,t,high);
    }
}
