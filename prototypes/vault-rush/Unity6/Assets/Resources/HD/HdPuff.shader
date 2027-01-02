Shader "Vault/HD Puff"
{
 Properties {
    _Tint("Heat to ash",Vector)=(1,1,1,1)
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+31" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Back
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint;
   CBUFFER_END
   // One rolling ball of fire that cools to smoke.
   struct Spot { float4 clip:SV_POSITION; float3 n:TEXCOORD0; float3 p:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;o.p=Web(pos);float curl=sin(o.p.x*7.+_Tint.g*4.)*sin(o.p.y*6.+o.p.z*5.);
      o.n=mul((float3x3)UNITY_MATRIX_V,mul((float3x3)UNITY_MATRIX_M,normal));o.clip=TransformWorldToHClip(TransformObjectToWorld(pos*(1.+.14*curl)));return o;}
   float4 Frag(Spot i):SV_Target {
      float3 n=normalize(i.n),ink=_Tint.rgb;float edge=pow(max(1.-abs(n.z),0.),2.),curl=sin(6.*i.p.x+4.*i.p.y+ink.g*3.)*sin(8.*i.p.z-4.*i.p.y);
      float hot=saturate(.54*ink.r+.46*ink.g),heat=smoothstep(.04,.52,ink.r),band=hot+.24*curl-.26*n.y-.22*edge;
      float3 flame=lerp(float3(.46,.012,.003),float3(1.,.14,.004),smoothstep(.23,.27,band));flame=lerp(flame,float3(1.,.64,.025),smoothstep(.50,.56,band));flame=lerp(flame,float3(1.,1.,.71),smoothstep(.74,.79,band));
      float3 c=ink*(.76+.24*n.y)+edge*lerp(float3(.08,.05,.1),float3(1.,.36,.04),heat);
      return float4(Out(saturate(lerp(c*(.83+.17*curl),flame,heat))),1.);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   Cull Back
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint;
   CBUFFER_END
   // One rolling ball of fire that cools to smoke.
   struct Spot { float4 clip:SV_POSITION; float3 n:TEXCOORD0; float3 p:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;o.p=Web(pos);float curl=sin(o.p.x*7.+_Tint.g*4.)*sin(o.p.y*6.+o.p.z*5.);
      o.n=mul((float3x3)UNITY_MATRIX_V,mul((float3x3)UNITY_MATRIX_M,normal));o.clip=TransformWorldToHClip(TransformObjectToWorld(pos*(1.+.14*curl)));return o;}
   float4 Frag(Spot i):SV_Target {
      float3 n=normalize(i.n),ink=_Tint.rgb;float edge=pow(max(1.-abs(n.z),0.),2.),curl=sin(6.*i.p.x+4.*i.p.y+ink.g*3.)*sin(8.*i.p.z-4.*i.p.y);
      float hot=saturate(.54*ink.r+.46*ink.g),heat=smoothstep(.04,.52,ink.r),band=hot+.24*curl-.26*n.y-.22*edge;
      float3 flame=lerp(float3(.46,.012,.003),float3(1.,.14,.004),smoothstep(.23,.27,band));flame=lerp(flame,float3(1.,.64,.025),smoothstep(.50,.56,band));flame=lerp(flame,float3(1.,1.,.71),smoothstep(.74,.79,band));
      float3 c=ink*(.76+.24*n.y)+edge*lerp(float3(.08,.05,.1),float3(1.,.36,.04),heat);
      return float4(Out(saturate(lerp(c*(.83+.17*curl),flame,heat))),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
