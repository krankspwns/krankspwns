Shader "Vault/HD Scar"
{
 Properties {
    _Map("Cracks",2D)="white" {}
    _Power("Opacity",Float)=1
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+12" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Power;
   CBUFFER_END
   TEXTURE2D(_Map); SAMPLER(sampler_Map);
   // Glowing cracks left in the floor by a slam.
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION,float2 uv:TEXCOORD0){Spot o;o.uv=uv;o.clip=TransformWorldToHClip(TransformObjectToWorld(pos));return o;}
   float4 Frag(Spot i):SV_Target {float4 c=SAMPLE_TEXTURE2D(_Map,sampler_Map,i.uv);return Veil(c.rgb,c.a*_Power,i.clip);}
   ENDHLSL
  }
 }
}
