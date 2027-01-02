using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.RenderGraphModule;
using UnityEngine.Rendering.Universal;

// Draws the web's finishing step (Resources/Finish.shader) over the scene and under the HUD, on both maps.
sealed class VaultFinish : ScriptableRenderPass, System.IDisposable
{
    readonly Camera eye; readonly Material look; public bool On=true;
    static readonly int From=Shader.PropertyToID("_From"),Deep=Shader.PropertyToID("_Deep"),Nook=Shader.PropertyToID("_Nook"),Spill=Shader.PropertyToID("_Spill"),Px=Shader.PropertyToID("_Px"),Lens=Shader.PropertyToID("_Lens"),First=Shader.PropertyToID("_First");
    sealed class Work { public TextureHandle scene,depth,plain,nook,done; public readonly TextureHandle[] glow=new TextureHandle[4]; public Material look; public int w,h; public Vector4 lens; }

    public VaultFinish(Camera eye)
    {
        this.eye=eye;look=new Material(Resources.Load<Shader>("Finish"));
        renderPassEvent=RenderPassEvent.BeforeRenderingPostProcessing;requiresIntermediateTexture=true;
        ConfigureInput(ScriptableRenderPassInput.Depth);
        RenderPipelineManager.beginCameraRendering+=Join;
    }
    void Join(ScriptableRenderContext _,Camera camera){if(On&&camera==eye)camera.GetUniversalAdditionalCameraData().scriptableRenderer.EnqueuePass(this);}
    public void Dispose(){RenderPipelineManager.beginCameraRendering-=Join;Object.Destroy(look);}

    public override void RecordRenderGraph(RenderGraph graph,ContextContainer frame)
    {
        var made=frame.Get<UniversalResourceData>();var lens=frame.Get<UniversalCameraData>();
        if(made.isActiveTargetBackBuffer||!made.cameraDepthTexture.IsValid())return;
        using var step=graph.AddUnsafePass<Work>("Vault finish",out var work);
        var size=lens.cameraTargetDescriptor;int w=size.width,h=size.height;
        TextureHandle New(string name,int x,int y,bool hdr=false)=>graph.CreateTexture(new TextureDesc(Mathf.Max(2,x),Mathf.Max(2,y)){name=name,format=hdr?size.graphicsFormat:UnityEngine.Experimental.Rendering.GraphicsFormat.R8G8B8A8_UNorm,filterMode=FilterMode.Bilinear,wrapMode=TextureWrapMode.Clamp,clearBuffer=false});
        work.look=look;work.w=w;work.h=h;work.scene=made.activeColorTexture;work.depth=made.cameraDepthTexture;
        work.plain=New("Vault plain",w,h);work.nook=New("Vault nook",w/2,h/2);work.done=New("Vault done",w,h,true);
        for(int i=0;i<4;i++)work.glow[i]=New("Vault glow "+i,w>>(i+2),h>>(i+2));
        float tall=Mathf.Tan(eye.fieldOfView*Mathf.Deg2Rad*.5f);work.lens=new Vector4(tall*w/h,tall,.5f/tall,(float)w/h);
        step.UseTexture(work.scene);step.UseTexture(work.depth);
        foreach(var t in new[]{work.plain,work.nook,work.done})step.UseTexture(t,AccessFlags.ReadWrite);
        foreach(var t in work.glow)step.UseTexture(t,AccessFlags.ReadWrite);
        step.AllowPassCulling(false);step.AllowGlobalStateModification(true);
        step.SetRenderFunc((Work x,UnsafeGraphContext context)=>Paint(x,CommandBufferHelpers.GetNativeCommandBuffer(context.cmd)));
        made.cameraColor=work.done;
    }
    static void Paint(Work x,CommandBuffer cmd)
    {
        void Draw(TextureHandle from,TextureHandle to,int pass,float w,float h,RenderBufferLoadAction keep=RenderBufferLoadAction.DontCare){
            cmd.SetGlobalTexture(From,from);cmd.SetGlobalVector(Px,new Vector4(1/w,1/h));
            cmd.SetRenderTarget(to,keep,RenderBufferStoreAction.Store);cmd.DrawProcedural(Matrix4x4.identity,x.look,pass,MeshTopology.Triangles,3);
        }
        int W(int i)=>Mathf.Max(2,x.w>>(i+2));
        int H(int i)=>Mathf.Max(2,x.h>>(i+2));
        cmd.SetGlobalTexture(Deep,x.depth);cmd.SetGlobalVector(Lens,x.lens);
        Draw(x.scene,x.plain,0,x.w,x.h);
        Draw(x.plain,x.nook,3,x.w,x.h);
        for(int i=0;i<4;i++){cmd.SetGlobalFloat(First,i==0?1:0);Draw(i==0?x.plain:x.glow[i-1],x.glow[i],1,i==0?x.w:W(i-1),i==0?x.h:H(i-1));}
        for(int i=3;i>0;i--)Draw(x.glow[i],x.glow[i-1],2,W(i),H(i),RenderBufferLoadAction.Load);
        cmd.SetGlobalTexture(Nook,x.nook);cmd.SetGlobalTexture(Spill,x.glow[0]);
        Draw(x.plain,x.done,4,x.w,x.h);
    }
}
