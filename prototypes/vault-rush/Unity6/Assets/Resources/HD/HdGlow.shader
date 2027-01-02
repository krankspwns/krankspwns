Shader "Vault/HD Glow"
{
 Properties {
    _Tint("Colour",Vector)=(1,.5,.1,0)
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+20" }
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
     float4 _Tint;
   CBUFFER_END
   // Cards that face the camera. Corner x and y are the card's own, z and w pick the entry.
   struct Corner { float3 at:POSITION; float4 form:TEXCOORD0; float2 card:TEXCOORD1; };
   struct Spot { float4 clip:SV_POSITION; float3 uv:TEXCOORD0; };
   Spot Vert(Corner i){
      Spot o;float4 v=mul(UNITY_MATRIX_V,float4(TransformObjectToWorld(i.at),1.));float d=length(v.xyz);
      v.xyz*=1.-.35/max(d,.6);v.xy+=i.card*i.form.x;o.uv=float3(i.card*2.,smoothstep(1.,3.5,d)*(1.-smoothstep(38.,70.,d)));o.clip=mul(UNITY_MATRIX_P,v);return o;
   }
   float4 Frag(Spot i):SV_Target {float g=pow(max(1.-length(i.uv.xy),0.),2.6);return float4(Shine(_Tint.rgb*g*i.uv.z*(.30+.42*_HdLamp)*lerp(1.,.68,saturate(_RushQuality)),i.clip),1.);}
   ENDHLSL
  }
 }
}
