Shader "Vault/HD Tone Veil"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+13" }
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
     float _Idle;
   CBUFFER_END
   // Many small see-through shapes in one mesh. Each corner carries its own colour, and its alpha is the strength.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float4 c:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float4 tint:COLOR){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.c=tint;o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {return Veil(Fogged(saturate(i.c.rgb),i.w),saturate(i.c.a),i.clip);}
   ENDHLSL
  }
 }
}
