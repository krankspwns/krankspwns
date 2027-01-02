Shader "Vault/HD Runner"
{
 Properties {
    [NoScaleOffset] _BaseMap("Colour",2D)="white"{}
    [NoScaleOffset] _BumpMap("Bumps",2D)="bump"{}
    [NoScaleOffset] _GlowMap("Glow map",2D)="white"{}
    _Emit("Glow",Vector)=(0,0,0,0)
    _Scarf("Scarf colour",Vector)=(0,0,0,0)
    _Metal("Metal",Float)=0
    _Rough("Roughness",Float)=.5
    _Bump("Bump depth",Float)=0
    _Glow("Has a glow map",Float)=0
    _Solid("Cloth on a sculpt",Float)=-1
    _Laid("Cloth laid along the shape",Float)=0
    [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull",Float)=2
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull [_Cull]
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   #include "HdRunnerSkin.hlsl"
   float4 Frag(Spot i,bool front:SV_IsFrontFace):SV_Target {float4 c=Shade(i,front);return float4(c.rgb,1.);}
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   Cull [_Cull]
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   #include "HdRunnerSkin.hlsl"
   float4 Frag(Spot i,bool front:SV_IsFrontFace):SV_Target {float4 c=Shade(i,front);return float4(c.rgb,1.);}
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
  Pass {
   Name "ShadowCaster"
   Tags { "LightMode"="ShadowCaster" }
   ColorMask 0
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Drop
   #pragma fragment Nothing
   #include "HdCommon.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
   float3 _LightDirection;
   float4 Drop(float3 pos:POSITION,float3 normal:NORMAL):SV_POSITION {
      float4 clip=TransformWorldToHClip(ApplyShadowBias(TransformObjectToWorld(pos),normalize(mul((float3x3)UNITY_MATRIX_M,normal)),_LightDirection));
      #if UNITY_REVERSED_Z
      clip.z=min(clip.z,UNITY_NEAR_CLIP_VALUE);
      #else
      clip.z=max(clip.z,UNITY_NEAR_CLIP_VALUE);
      #endif
      return clip;
   }
   half4 Nothing():SV_Target {return 0;}
   ENDHLSL
  }
 }
}
