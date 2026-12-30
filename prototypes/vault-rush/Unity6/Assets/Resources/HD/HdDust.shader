Shader "Vault/HD Dust"
{
 Properties {
    _Tone("Colour",Vector)=(1,1,1,0)
    _Kind("Garden",Float)=0
    _Arrival("Someone near",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+5" }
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
     float4 _Tone;float _Kind,_Arrival;
   CBUFFER_END
   // Cards that face the camera. Corner x and y are the card's own, z and w pick the entry.
   struct Corner { float3 at:POSITION; float4 form:TEXCOORD0; float2 card:TEXCOORD1; };
   struct Spot { float4 clip:SV_POSITION; float3 uv:TEXCOORD0; };
   Spot Vert(Corner i){
      Spot o;float3 q=Web(i.at);float seed=q.y*73.,age=frac(q.y+_HdTime*(_Kind>2.5?.29:.115));q.y=(_Kind>1.5&&_Kind<2.5?1.-age:age)*8.;
      q.xz+=float2(sin(_HdTime+seed),cos(.72*_HdTime+seed))*(.41+.62*_Arrival);
      if(_Kind>.5&&_Kind<1.5){float s=sin(age*3.),c=cos(age*3.);q.xz=float2(c*q.x-s*q.z,s*q.x+c*q.z);}
      float4 v=mul(UNITY_MATRIX_V,float4(TransformObjectToWorld(Web(q)),1.));o.uv=float3(i.card*2.,sin(age*3.14159)*(.76+.24*sin(seed+_HdTime*3.))*(1.-smoothstep(46.,79.,length(v.xyz))));
      o.clip=mul(UNITY_MATRIX_P,v);o.clip.xy+=i.card*2.*clamp((135.+112.*_Arrival)/max(-v.z,1.),1.,18.)/_ScaledScreenParams.xy*o.clip.w;return o;
   }
   float4 Frag(Spot i):SV_Target {
      float2 q=abs(i.uv.xy);float d=_Kind>.5&&_Kind<1.5?q.x+q.y+4.*q.x*q.y:length(q),a=1.-smoothstep(.06,1.,d);
      return float4(Shine(ToScreen(lerp(_Tone.rgb,1.,.63*a*a))*max(0.,i.uv.z*a),i.clip),1.);
   }
   ENDHLSL
  }
 }
}
