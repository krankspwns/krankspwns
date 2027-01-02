Shader "Vault/Rapids" {
 Properties { _Pool("Still water",Float)=0 }
 SubShader {
  Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent-40" "RenderType"="Transparent"}
  Pass {
   ZWrite Off Cull Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   #include "RushSurface.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareOpaqueTexture.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareDepthTexture.hlsl"
   float _Pool;
   float4 _WebFog;
   struct OutVR {float4 pos:SV_POSITION; float3 p:TEXCOORD0;float2 uv:TEXCOORD1;float3 tint:COLOR;};
   OutVR Vert(float3 pos:POSITION,float2 uv:TEXCOORD0,float4 tint:COLOR) {
      OutVR o;
      o.p=TransformObjectToWorld(pos);
      o.pos=TransformWorldToHClip(o.p);
      o.uv=uv;
      o.tint=tint.rgb;
      return o;
   }
   half4 Frag(OutVR i):SV_Target {
      float3 p=i.p;
      float t=_RushTime;
      float lava=step(i.tint.b,i.tint.r);
      float3 froth=lerp(float3(.84,.99,1.),float3(1.,.64,.035),lava);
      float2 offset=currents(p.xz*.13+t*.024)-.5;
      float3 rgb;
      float alpha;
      if (_Pool>.5){
        float2 q=p.xz-float2(38.25,-38.25);
        float2 flow=currents(q*.3+offset*.2-t*.034);
        float ripple=pow(saturate(.5+.5*sin(length(q)*16.-t*6.+flow.r*3.)),6.)*exp(-length(q)*.55);
        float depth=saturate(1.-length(q)*.32);
        rgb=lerp(float3(.14,.85,.78),float3(.008,.23,.38),depth)+ripple*.44+flow.g*.081;
        alpha=.64+.24*depth;
      }else{
        float2 uv=i.uv;
        float speed=lerp(1.3,.34,lava);
        float2 stripe=float2(uv.x*2.7+offset.x*.16,p.y*.042+t*.14*speed);
        float2 a=currents(stripe);
        float2 b=currents(stripe*float2(2.3,1.66)+a*.07+float2(0.,t*.107*speed));
        float mask=smoothstep(0.,.07,min(uv.x,1.-uv.x)+.06*(a.y-.42));
        float nearPool=lerp(step(1.,p.y),smoothstep(.36,1.56,p.y+.24*(a.y-.5)),_Refine);
        float plume=nearPool*(1.-smoothstep(1.56,2.01,p.y-.33*b.y));
        float foam=smoothstep(.5,.84,.55*a.x+.45*b.y)*.84+plume*.79+.48*smoothstep(.87,1.,uv.y+a.y*.06);
        float3 deep=i.tint*lerp(.42,1.15,a.y);
        rgb=lerp(deep,froth,saturate(foam));
        alpha=mask*lerp(.66,.99,saturate(foam+a.x*.47+lava))*smoothstep(-21.,-5.,p.y);
      }
      if(_Refine>.5){
        if(lava>.5 && _Pool<.5){
           rgb=magmaVR(p,t);
           if(_RushQuality>.5){
             float2 uvScreen=GetNormalizedScreenSpaceUV(i.pos);
             float3 shimmer=SampleSceneColor(saturate(uvScreen+.008*offset));
             rgb=lerp(rgb,shimmer,.14*(1.-alpha));
           }
        }
        else{
           float3 eye=GetWorldSpaceNormalizeViewDir(p);
           float3 N=normalize(float3(offset.x,.98,offset.y));
           float f=pow(1.-abs(dot(eye,N)),4.);
           float2 swirl=currents(p.xz*.42+.32*offset+t*.045);
           if(_Pool>.5){
              if(_RushQuality>.5){
                 float2 uvScreen=GetNormalizedScreenSpaceUV(i.pos);
                 float bottom=LinearEyeDepth(SampleSceneDepth(uvScreen),_ZBufferParams);
                 float depth=max(0.,bottom-LinearEyeDepth(i.pos.z,_ZBufferParams));
                 float3 bottomTint=SampleSceneColor(saturate(uvScreen+.019*offset*saturate(depth*3.)));
                 rgb=lerp(rgb,bottomTint*float3(.45,.85,.97),.27*exp(-depth*1.3));
                 rgb+=.29*(1.-smoothstep(.014,.14,depth))*(.4+swirl.g);
              }
              float shore=smoothstep(1.91,2.76,length(p.xz-float2(38.25,-38.25))+.44*swirl.r);
              rgb=lerp(rgb,skyReflection(reflect(-eye,N)),.13+.43*f)+shore*smoothstep(.53,.81,swirl.g)*.41;
           }else{
              float ice=step(p.x,-20.)*step(20.,p.z);
              // Keep an opaque backing under the ice. Vary depth with
              // advected ribbons rather than revealing the terrain behind it.
              float2 ribbon=currents(float2(i.uv.x*1.18+.036*swirl.r,p.y*.028+t*.082));
              float3 blue=lerp(float3(.045,.28,.57),float3(.39,.86,1.),smoothstep(.24,.72,ribbon.r));
              float spray=smoothstep(.59,.81,ribbon.g+.14*swirl.r);
              rgb=lerp(rgb,blue,ice*.46*(1.-smoothstep(.65,.95,rgb.r)))+.05*swirl.r+ice*spray*.16;
              float veil=smoothstep(.18,.77,ribbon.r+.18*(swirl.r-.5));
              rgb*=lerp(1.,.54+.58*veil,ice);
              rgb+=ice*float3(.21,.29,.32)*smoothstep(.52,.83,ribbon.g)*veil;
              alpha=lerp(alpha,smoothstep(.0,.39,alpha),.72+.26*ice);
           }
        }
      }
      if(_Refine>.5){
        float far=length(p-_WorldSpaceCameraPos)*.0105;float3 seen=saturate(rgb);seen=seen<=.0031308?seen*12.92:1.055*pow(max(seen,1e-6),1./2.4)-.055;
        seen=lerp(seen,_WebFog.rgb,1.-exp(-far*far));return half4(seen<=.04045?seen/12.92:pow(max((seen+.055)/1.055,1e-6),2.4),alpha);
      }
      return half4(lerp(rgb,float3(.64,.78,1),distanceVeil(p)),alpha);
   }
   ENDHLSL
  }
 }
}
