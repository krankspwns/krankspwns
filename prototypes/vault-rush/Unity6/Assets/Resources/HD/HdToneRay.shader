Shader "Vault/HD Tone Ray"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+14" }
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
   // Many small shapes that only add light. Each corner carries its own colour, and its alpha is the strength.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float4 c:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float4 tint:COLOR){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.c=tint;o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {return float4(Shine(ToScreen(saturate(i.c.rgb))*saturate(i.c.a),i.clip),1.);}
   ENDHLSL
  }
 }
}
