Shader "Vault/HD Shards"
{
 Properties {
    _Tint("Colour",Vector)=(1,1,1,1)
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry+30" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint;
   CBUFFER_END
   // Loose crystals, sparks and rubble. Each facet's light is baked into its corners.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 c:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float4 tint:COLOR){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.c=tint.rgb;o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {return float4(Fogged(saturate(i.c*_Tint.rgb),i.w),1.);}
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
     float4 _Tint;
   CBUFFER_END
   // Loose crystals, sparks and rubble. Each facet's light is baked into its corners.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 c:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float4 tint:COLOR){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.c=tint.rgb;o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {return float4(Fogged(saturate(i.c*_Tint.rgb),i.w),1.);}
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
