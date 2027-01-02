Shader "Vault/Impulse" {
 SubShader {
  Tags {"RenderPipeline"="UniversalPipeline" "Queue"="Transparent+5" "RenderType"="Transparent"}
  Pass {
   Cull Off ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
   struct VertexVR { float4 pos:SV_POSITION; float3 uv:TEXCOORD0; float4 tint:COLOR; };
   VertexVR Vert(float3 pos:POSITION, float3 uv:TEXCOORD0, float4 tint:COLOR) {
     VertexVR o;
     o.pos=TransformObjectToHClip(pos);o.uv=uv;o.tint=tint;
     return o;
   }
   half4 Frag(VertexVR i):SV_Target {
     float r=length(i.uv.xy);
     float a=1.-smoothstep(.06,.99,r);
     if(i.uv.z>.5) {
       float theta=atan2(i.uv.y,i.uv.x);
       float d=abs(r-.86-.015*sin(theta*15.)-.012*sin(theta*27.));
       a=(1.-smoothstep(.0,.09,d))+.35*(1.-smoothstep(.0,.18,d));
     }
     return half4(i.tint.rgb,saturate(i.tint.a*a));
   }
   ENDHLSL
  }
 }
}
