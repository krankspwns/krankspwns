Shader "Vault/HD Spark"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+15" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Blend One One ZWrite Off Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   // Soft light sprites round the bank. Tint alpha is the strength.
   struct Corner { float3 at:POSITION; float4 tint:COLOR; float2 size:TEXCOORD0; float2 card:TEXCOORD1; };
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; float4 c:TEXCOORD1; };
   Spot Vert(Corner i){Spot o;float4 v=mul(UNITY_MATRIX_V,float4(TransformObjectToWorld(i.at),1.));v.xy+=i.card*i.size;o.uv=i.card*2.;o.c=i.tint;o.clip=mul(UNITY_MATRIX_P,v);return o;}
   float4 Frag(Spot i):SV_Target {float g=max(0.,1.-length(i.uv));return float4(Shine(ToScreen(i.c.rgb)*g*g*i.c.a,i.clip),1.);}
   ENDHLSL
  }
 }
}
