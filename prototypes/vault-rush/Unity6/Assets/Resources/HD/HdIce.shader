Shader "Vault/HD Ice"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent-22" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Blend SrcAlpha OneMinusSrcAlpha ZWrite Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {
      float3 V=normalize(HdCamera()-i.w),n=float3(0.,1.,0.),c=float3(.4233,.8148,1.),H=normalize(_HdSun.xyz+V),f0=lerp(.04,c,.25);float nv=max(V.y,.001),nh=H.y;
      float a2=.06*.06;a2*=a2;float den=nh*nh*(a2-1.)+1.;float3 E=f0+(.94-f0)*pow(1.-nv,5.);
      float3 o=c*.75*(_HdSunColor.rgb/.86*_HdSun.y*.3183+_HdUp.rgb/1.02*.207+SkyAt(float3(0.,1.,0.),7.)*.68)+SkyAt(reflect(-V,n),.4)*E*.68+_HdSunColor.rgb/.86*_HdSun.y*f0*min(a2/(3.14159*den*den),40.)*.25;
      return Veil(Fogged(Film(o),i.w),.78,i.clip);
   }
   ENDHLSL
  }
 }
}
