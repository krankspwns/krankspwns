Shader "Vault/HD Runner Veil"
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
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull [_Cull]
   Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   #define HD_VEIL 1
   #include "HdRunnerSkin.hlsl"
   float4 Frag(Spot i,bool front:SV_IsFrontFace):SV_Target {float4 c=Shade(i,front);return Veil(c.rgb,c.a,i.clip);}
   ENDHLSL
  }
 }
}
