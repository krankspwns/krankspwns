Shader "Vault/HD Light"
{
 Properties {
    _Wave("Arrows bob",Float)=0
    _Toned("Film curve",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Wave,_Toned;
   CBUFFER_END
   struct Corner { float3 pos:POSITION; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 c:TEXCOORD0; float3 w:TEXCOORD1; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);float wave=pow(max(0.,cos(_HdTime*5.2-i.uv.x*1.4)),3.);
      world.y+=_Wave*.066*wave;o.w=Web(world);o.c=lerp(i.tint.rgb,lerp(float3(.0024,.7991,1.),1.,wave*.94),_Wave);o.clip=TransformWorldToHClip(world);return o;
   }
   float4 Frag(Spot i):SV_Target {return float4(Fogged(_Toned>.5?Film(i.c):saturate(i.c),i.w),1.);}
   ENDHLSL
  }
 }
}
