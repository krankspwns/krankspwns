Shader "Vault/HD Mist"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+10" }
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
   // Cards that face the camera. Corner x and y are the card's own, z and w pick the entry.
   struct Corner { float3 at:POSITION; float4 form:TEXCOORD0; float2 card:TEXCOORD1; };
   struct Spot { float4 clip:SV_POSITION; float4 uv:TEXCOORD0; float2 up:TEXCOORD1; };
   Spot Vert(Corner i){
      // Round the arena slowly. The cloud positions are kept in the web map's axes.
      Spot o;float a=_HdTime*.0035;float3 p=i.at;p.xz=float2(cos(a)*p.x+sin(a)*p.z,cos(a)*p.z-sin(a)*p.x);p.y+=sin(_HdTime*.11+i.form.w)*.5;
      float4 v=mul(UNITY_MATRIX_V,float4(Web(p),1.));float d=length(v.xyz);v.xy+=i.card*i.form.x*float2(1.,i.form.y);
      o.uv=float4(i.card*2.,i.form.w,i.form.w*1.7);o.up=float2(i.form.z*smoothstep(9.,24.,d),i.card.y+.5);o.clip=mul(UNITY_MATRIX_P,v);return o;
   }
   float4 Frag(Spot i):SV_Target {
      float r=dot(i.uv.xy,i.uv.xy);if(r>1.)discard;float2 q=i.uv.xy*float2(2.3,1.5)+i.uv.zw+float2(_HdTime*.02,0.);
      float d=Noise2(q)*.55+Noise2(q*2.3+3.1)*.30+Noise2(q*5.1)*.15,a=smoothstep(.16,.78,d*(1.-r*r)+.32*(1.-r)-.10)*(1.-r)*1.25;
      float3 c=lerp(_HdAir.rgb*.92+_HdUp.rgb*.10,_HdAir.rgb+_HdSunColor.rgb*.17,clamp(i.up.y*.7+d*.6-.15,0.,1.));
      return Veil(Finish(c),clamp(a*i.up.x,0.,.9),i.clip);
   }
   ENDHLSL
  }
 }
}
