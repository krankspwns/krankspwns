// The Classic map's gems, lit as the web lights them (public/vault/treasure.js prism).
Shader "Vault/Classic Gem" {
 Properties { _Tint("Tint",Vector)=(1,1,1,1) }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Cull Off
  HLSLINCLUDE
  #pragma target 3.5
  #include "HD/HdCommon.hlsl"
  CBUFFER_START(UnityPerMaterial)
   float4 _Tint;
  CBUFFER_END
  struct Spot{float4 clip:SV_POSITION;float3 p:TEXCOORD0;float4 cut:TEXCOORD1;};
  Spot Vert(float3 pos:POSITION,float4 cut:TEXCOORD0){Spot o;float3 w=TransformObjectToWorld(pos);o.p=TransformWorldToView(w);o.cut=cut;o.clip=TransformWorldToHClip(w);return o;}
  half4 Nothing():SV_Target{return 0;}
  ENDHLSL
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   float4 Frag(Spot i):SV_Target{
      float3 n=normalize(cross(ddx(i.p),ddy(i.p)));if(dot(n,i.p)>0.)n=-n;
      float3 ray=reflect(normalize(i.p),n),tint=_Tint.rgb,near=smoothstep(0.,.69*fwidth(i.cut.yzw),i.cut.yzw);float cut=i.cut.x;
      float rim=1.-min(near.x,min(near.y,near.z)),bounce=abs(sin(ray.x*5.+ray.y*2.+cut*4.));
      float flash=pow(bounce,9.)*.74+pow(max(0.,dot(ray,normalize(float3(-.52,.81,.25)))),14.);
      float3 rgb=lerp(lerp(float3(.013,.046,.31),float3(.37,.009,.046),tint.r),tint*1.16,smoothstep(.12,.91,cut*.8+bounce*.48));
      rgb+=tint*tint*.25*cut+float3(.035,.022,.12)*(1.-cut)+flash*(.34+.66*cut)+rim*(.035+.32*cut);
      return float4(saturate(rgb),1);
   }
   ENDHLSL
  }
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Nothing
   ENDHLSL
  }
  Pass {
   Name "ShadowCaster" ColorMask 0
   Tags { "LightMode"="ShadowCaster" }
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Nothing
   ENDHLSL
  }
 }
}
