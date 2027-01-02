Shader "Vault/HD Light"
{
 Properties {
    _Wave("Arrows bob",Float)=0
    _Toned("Film curve",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Wave,_Toned;
   CBUFFER_END
   struct Corner { float3 pos:POSITION; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 c:TEXCOORD0; float3 w:TEXCOORD1; };
   // boost.js:56-68. uv.x is the arrow (0-2), uv.y its pad. _HdLanes[pad].x is the boost still to run (1 just taken, 0 idle).
   float4 _HdLanes[8];
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);float still=step(.5,_HdStill),wave=(1.-still)*pow(max(0.,cos(_HdTime*5.2-i.uv.x*1.4)),3.);
      float left=_HdLanes[min(7,(int)(i.uv.y+.5))].x,active=step(.0001,left),age=1.-left,kick=active*(1.-still)*max(0.,sin((age-i.uv.x*.064)*6.2831853))*(1.-age);
      float3 lens=active>.5?float3(1.,.9274,.6097):lerp(float3(.0024,.7991,1.),1.,wave*.94); // gold 0xffee81 half white, else cyan 0x08e7ff
      world.y+=_Wave*(.066*wave+.31*kick);o.w=Web(world);o.c=lerp(i.tint.rgb,lens,_Wave);o.clip=TransformWorldToHClip(world);return o;
   }
   float4 Frag(Spot i):SV_Target {return float4(Fogged(_Toned>.5?Film(i.c):saturate(i.c),i.w),1.);}
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Wave,_Toned;
   CBUFFER_END
   struct Corner { float3 pos:POSITION; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 c:TEXCOORD0; float3 w:TEXCOORD1; };
   // boost.js:56-68. uv.x is the arrow (0-2), uv.y its pad. _HdLanes[pad].x is the boost still to run (1 just taken, 0 idle).
   float4 _HdLanes[8];
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);float still=step(.5,_HdStill),wave=(1.-still)*pow(max(0.,cos(_HdTime*5.2-i.uv.x*1.4)),3.);
      float left=_HdLanes[min(7,(int)(i.uv.y+.5))].x,active=step(.0001,left),age=1.-left,kick=active*(1.-still)*max(0.,sin((age-i.uv.x*.064)*6.2831853))*(1.-age);
      float3 lens=active>.5?float3(1.,.9274,.6097):lerp(float3(.0024,.7991,1.),1.,wave*.94); // gold 0xffee81 half white, else cyan 0x08e7ff
      world.y+=_Wave*(.066*wave+.31*kick);o.w=Web(world);o.c=lerp(i.tint.rgb,lens,_Wave);o.clip=TransformWorldToHClip(world);return o;
   }
   float4 Frag(Spot i):SV_Target {return float4(Fogged(_Toned>.5?Film(i.c):saturate(i.c),i.w),1.);}
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
