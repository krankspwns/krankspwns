Shader "Vault/HD Beam"
{
 Properties {
    _Tint("Colour",Vector)=(1,1,1,1)
    _Power("Strength",Float)=.4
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
     float4 _Tint;float _Power;
   CBUFFER_END
   // A soft column of light that fades towards the top.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float h:TEXCOORD2; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){Spot o;o.w=TransformObjectToWorld(pos);o.n=TransformObjectToWorldNormal(normal);o.h=pos.y+.5;o.clip=TransformWorldToHClip(o.w);return o;}
   float4 Frag(Spot i):SV_Target {float f=abs(dot(normalize(i.n),normalize(_WorldSpaceCameraPos-i.w)));return float4(Shine(ToScreen(_Tint.rgb)*_Power*f*f*pow(max(1.-i.h,0.),1.6),i.clip),1.);}
   ENDHLSL
  }
 }
}
