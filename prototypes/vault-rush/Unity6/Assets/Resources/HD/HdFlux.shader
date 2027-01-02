Shader "Vault/HD Flux"
{
 Properties {
    _Dome("0 floor ring, 1 dome",Float)=0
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
     float _Dome;
   CBUFFER_END
   // The magnet's pull: two opposite poles sweeping inwards over the floor, under a low dome.
   struct Spot { float4 clip:SV_POSITION; float3 p:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION){Spot o;o.p=Web(pos);o.clip=TransformWorldToHClip(TransformObjectToWorld(pos));return o;}
   float4 Frag(Spot i):SV_Target {
      float clock=_HdStill>.5?0.:_HdTime*4.; // world.js:686: the flux holds still with reduced motion
      if(_Dome<.5){
        float2 p=float2(i.p.x,-i.p.z);float r=length(p),phase=clock+5.*r,pole=dot(p/max(r,.001),float2(cos(phase),sin(phase)));
        float ray=pow(abs(pole),12.)*smoothstep(.19,.62,r),edge=smoothstep(.976,.988,r);
        float3 c=lerp(float3(.96,.045,.28),float3(.025,.88,1.),smoothstep(-.4,.4,pole));
        return Veil(c+.28*edge,max(edge*.78,ray*.72),i.clip);
      }
      float h=i.p.y,a=atan2(i.p.z,i.p.x)+h*3.-clock*.68,wave=.5+.5*cos(19.*h-clock*2.),streak=pow(abs(cos(a*3.)),16.)*pow(max(wave,0.),3.);
      float3 c=lerp(float3(1.,.046,.37),float3(.03,.82,1.),.5+.5*cos(a));
      return Veil(c+.42*streak,(.032+.52*streak+.38*pow(max(1.-h,0.),18.))*(1.-smoothstep(.68,1.,h)),i.clip);
   }
   ENDHLSL
  }
 }
}
