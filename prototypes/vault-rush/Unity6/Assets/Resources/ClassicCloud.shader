// The web's soft cloud banks (scenery.js cloud): sprites that face the viewer and drift round the city.
Shader "Vault/Classic Cloud" {
 Properties { _Puff("Cloud",2D)="white"{} }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent-100" "RenderType"="Transparent" }
  Pass {
   ZWrite Off Cull Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #include "HD/HdCommon.hlsl"
   TEXTURE2D(_Puff);SAMPLER(sampler_Puff);
   float4 _WebLit,_WebShade,_WebFog;
   struct In{float3 at:POSITION;float2 uv:TEXCOORD0;float2 form:TEXCOORD1;};
   struct Spot{float4 clip:SV_POSITION;float2 uv:TEXCOORD0;float2 fade:TEXCOORD1;};
   Spot Vert(In v){Spot o;
      float a=_HdTime*.004;float3 p=v.at;p.xz=float2(cos(a)*p.x+sin(a)*p.z,-sin(a)*p.x+cos(a)*p.z);
      float3 eye=TransformWorldToView(Web(p));eye.xy+=(v.uv-.5)*float2(v.form.x,v.form.x*v.form.y);
      o.uv=v.uv;if(frac(v.at.x)>.5)o.uv.x=1.-o.uv.x;
      float far=length(eye);o.fade=float2(smoothstep(30.,115.,far),smoothstep(4.,16.,far));o.clip=TransformWViewToHClip(eye);return o;}
   float4 Frag(Spot i):SV_Target{
      float4 t=SAMPLE_TEXTURE2D(_Puff,sampler_Puff,i.uv);
      return float4(lerp(lerp(_WebShade.rgb,_WebLit.rgb,smoothstep(.60,.92,t.r)),_WebFog.rgb,i.fade.x*.22),t.a*i.fade.y);}
   ENDHLSL
  }
 }
}
