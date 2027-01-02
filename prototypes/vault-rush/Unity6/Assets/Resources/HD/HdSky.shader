Shader "Vault/HD Sky"
{
 Properties {
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Background" "Queue"="Background" "PreviewType"="Skybox" }
  Pass {
   // No LightMode here: Unity skips a labelled pass when it draws the skybox.
   Cull Off ZWrite Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   struct Spot { float4 clip:SV_POSITION; float3 d:TEXCOORD0; };
   Spot Vert(float4 pos:POSITION){Spot o;o.d=Web(pos.xyz);o.clip=TransformObjectToHClip(pos.xyz);return o;}
   float4 Frag(Spot i):SV_Target {
      float3 d=normalize(i.d);float s=max(dot(d,_HdSun.xyz),0.);
      float3 c=SAMPLE_TEXTURE2D_LOD(_HdSky,sampler_HdSky,SkySpot(d),0.).rgb;
      c=max(0.,lerp(dot(c,float3(.3,.6,.1)).xxx,c,1.4))*float3(.98,1.08,1.16);
      return float4(saturate(c*_HdTone.rgb+_HdSunColor.rgb*(.05*pow(s,24.)+.10*pow(s,220.))),1.);
   }
   ENDHLSL
  }
 }
}
