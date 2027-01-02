Shader "Vault/HD Bubble"
{
 Properties {
    _Cracked("Nearly broken",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+14" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Cracked;
   CBUFFER_END
   // The shield: an opal shell, brightest at its rim.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){Spot o;o.w=TransformObjectToWorld(pos);o.n=normal;o.clip=TransformWorldToHClip(o.w);return o;}
   float4 Frag(Spot i):SV_Target {
      float3 n=normalize(i.n),view=normalize(_WorldSpaceCameraPos-i.w);float rim=1.-saturate(abs(dot(n,view)));n=Web(n);
      float3 ice=lerp(float3(.08,.68,1.),float3(.72,1.,.94),smoothstep(.42,.93,rim));float wave=sin((_HdStill>.5?0.:_HdTime*3.)+n.y*10.+n.x*2.),sheen=smoothstep(.91,1.,wave)*smoothstep(.06,.55,rim);
      float3 opal=lerp(float3(.32,.1,.93),ice,smoothstep(-.7,.65,n.y+.3*wave));float glint=pow(max(0.,dot(n,normalize(float3(-.6,.7,.4)))),32.);
      if(_Cracked>.5){float3 c=abs(frac(n*2.6+.06*sin(n.yzx*29.))-.5);float seam=1.-smoothstep(.006,.025,min(c.x,min(c.y,c.z)));opal=lerp(opal,float3(1.,.46,.13),.32+seam*.55);sheen+=seam*1.8;}
      return Veil(opal+float3(.48,.62,.5)*sheen+glint,saturate(.04+.84*rim*rim+.18*sheen+.24*glint),i.clip);
   }
   ENDHLSL
  }
 }
}
