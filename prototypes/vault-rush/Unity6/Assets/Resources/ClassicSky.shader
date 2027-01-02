// The Classic map's sky, as the web paints it (public/vault/scenery.js skyMat and cloud).
Shader "Vault/Classic Sky" {
 Properties { _Puff("Cloud",2D)="white"{} }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Background" "Queue"="Background" "PreviewType"="Skybox" }
  HLSLINCLUDE
  #pragma target 3.5
  #pragma vertex Vert
  #pragma fragment Frag
  #include "HD/HdCommon.hlsl"
  float4 _WebTop,_WebMid,_WebLow,_WebGlow,_WebLit,_WebShade;
  float Hash(float2 p){return frac(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
  float Puff(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Hash(i),Hash(i+float2(1,0)),f.x),lerp(Hash(i+float2(0,1)),Hash(i+1.),f.x),f.y);}
  float3 Dome(float3 d,bool sea){
     float3 c=lerp(_WebLow.rgb,_WebMid.rgb,smoothstep(-.02,.26,d.y));c=lerp(c,_WebTop.rgb,smoothstep(.2,.85,d.y));
     if(sea&&d.y<-.015){
        // A rolling sea of cloud far below the city.
        float2 p=HdCamera().xz*.03+d.xz/-d.y*1.15+_HdTime*.012;
        float n=.5*Puff(p)+.28*Puff(p*2.1+3.)+.15*Puff(p*4.3+7.)+.07*Puff(p*9.),s=.5*Puff(p+_HdSun.xz*.35)+.28*Puff(p*2.1+3.+_HdSun.xz*.6);
        c=lerp(c,lerp(_WebShade.rgb*.92,_WebLit.rgb,smoothstep(.22,.66,n)*.75+clamp((n-s-.08)*1.5,-.25,.35)),smoothstep(-.015,-.2,d.y)*.94);
     }
     float s=max(0.,dot(d,_HdSun.xyz));c+=_WebGlow.rgb*(.55*pow(s,9.)+.8*pow(s,90.));
     return c+float3(1.,.93,.8)*smoothstep(.9988,.9994,s)*3.;
  }
  ENDHLSL
  Pass { // the sky itself
   Cull Off ZWrite Off
   HLSLPROGRAM
   struct Spot{float4 clip:SV_POSITION;float3 d:TEXCOORD0;};
   Spot Vert(float4 pos:POSITION){Spot o;o.d=Web(pos.xyz);o.clip=TransformObjectToHClip(pos.xyz);return o;}
   float4 Frag(Spot i):SV_Target{return float4(saturate(Dome(normalize(i.d),true)),1);}
   ENDHLSL
  }
 }
}
