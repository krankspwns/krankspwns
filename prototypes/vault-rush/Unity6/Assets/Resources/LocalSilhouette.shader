Shader "Vault/LocalSilhouette" {
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent-30" "RenderType"="Transparent" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   // Only pixels where the Guardian won the depth test. Consume the
   // stencil bit once so layered clothing never doubles the brightness.
   Stencil { Ref 1 ReadMask 1 WriteMask 1 Comp Equal Pass Zero }
   ZTest Greater ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   struct Out { float4 pos:SV_POSITION; float rim:TEXCOORD0; };
   Out Vert(float3 p:POSITION,float3 normal:NORMAL){
     Out o;
     float3 world=TransformObjectToWorld(p);
     o.pos=TransformWorldToHClip(world);
     o.rim=1.-saturate(abs(dot(TransformObjectToWorldNormal(normal),GetWorldSpaceNormalizeViewDir(world))));
     return o;
   }
   half4 Frag(Out i):SV_Target {
     return half4(lerp(float3(.03,.48,.67),float3(.67,1.,1.),i.rim),.61+.36*i.rim);
   }
   ENDHLSL
  }
 }
}
