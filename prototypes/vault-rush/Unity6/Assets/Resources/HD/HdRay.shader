Shader "Vault/HD Ray"
{
 Properties {
    _Tint("Colour",Vector)=(1,1,1,1)
    _Power("Opacity",Float)=.4
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+13" }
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
     float4 _Tint;float _Power;
   CBUFFER_END
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {return float4(Shine(ToScreen(saturate(_Tint.rgb))*_Power,i.clip),1.);}
   ENDHLSL
  }
 }
}
