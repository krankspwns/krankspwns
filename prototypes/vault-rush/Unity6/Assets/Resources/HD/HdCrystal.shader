Shader "Vault/HD Crystal"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   struct Corner { float4 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 deep:TEXCOORD4; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos.xyz);
      o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,i.normal));o.c=i.tint.rgb*i.tint.rgb;
      o.p=0;
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   float4 Frag(Spot i):SV_Target {
      float3 vW=i.w,vC=i.c,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;
      float3 N=normalize(i.n),V=normalize(HdCamera()-vW);float nv=max(dot(N,V),0.),f=pow(1.-nv,3.),warm=step(1.6,vC.r/max(vC.b,.01));float3 q=(vW-V*.35)*4.5+N*1.7;float vein=sin(q.x+sin(q.y*1.7+q.z))*sin(q.z*1.3+sin(q.x*.8))*.5+.5,thru=pow(max(dot(-V,uSun),0.),2.);
      float3 inner=lerp(vC*vC,vC,.35)*lerp(1.5,.72,smoothstep(.1,.9,nv))*(.75+.5*vein),sheen=lerp(lerp(vC,1.,.25),float3(1.,.55,.18),warm);
      float3 o=inner*(.62+.75*max(dot(N,uSun),0.)+1.1*thru)+sheen*(pow(vein,5.)*.4+f*.8+warm*1.3+(1.-warm)*.18*smoothstep(1.3,.0,vW.y))*(.88+.12*sin(_HdTime*1.4+vW.x))+SkyAt(reflect(-V,N),2.)*(.05+.55*f)+uSunColor*pow(max(dot(N,normalize(uSun+V)),0.),90.);
      o=lerp(o,float3(1.45,.24,.012)*(.70+.55*vein+.12*sin(_HdTime*2.3+vW.x*2.)),step(40.,vC.r/max(vC.b,.01))); // coals
      return float4(Finish(Air(o,vW)),1.);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   struct Corner { float4 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 deep:TEXCOORD4; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos.xyz);
      o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,i.normal));o.c=i.tint.rgb*i.tint.rgb;
      o.p=0;
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   float4 Frag(Spot i):SV_Target {
      float3 vW=i.w,vC=i.c,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;
      float3 N=normalize(i.n),V=normalize(HdCamera()-vW);float nv=max(dot(N,V),0.),f=pow(1.-nv,3.),warm=step(1.6,vC.r/max(vC.b,.01));float3 q=(vW-V*.35)*4.5+N*1.7;float vein=sin(q.x+sin(q.y*1.7+q.z))*sin(q.z*1.3+sin(q.x*.8))*.5+.5,thru=pow(max(dot(-V,uSun),0.),2.);
      float3 inner=lerp(vC*vC,vC,.35)*lerp(1.5,.72,smoothstep(.1,.9,nv))*(.75+.5*vein),sheen=lerp(lerp(vC,1.,.25),float3(1.,.55,.18),warm);
      float3 o=inner*(.62+.75*max(dot(N,uSun),0.)+1.1*thru)+sheen*(pow(vein,5.)*.4+f*.8+warm*1.3+(1.-warm)*.18*smoothstep(1.3,.0,vW.y))*(.88+.12*sin(_HdTime*1.4+vW.x))+SkyAt(reflect(-V,N),2.)*(.05+.55*f)+uSunColor*pow(max(dot(N,normalize(uSun+V)),0.),90.);
      o=lerp(o,float3(1.45,.24,.012)*(.70+.55*vein+.12*sin(_HdTime*2.3+vW.x*2.)),step(40.,vC.r/max(vC.b,.01))); // coals
      return float4(Finish(Air(o,vW)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
