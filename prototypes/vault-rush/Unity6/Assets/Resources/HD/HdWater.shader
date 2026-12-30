Shader "Vault/HD Water"
{
 Properties {
    [NoScaleOffset] _Grain("Stone",2D)="gray"{}
    _Idle("Unused",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent-20" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Blend SrcAlpha OneMinusSrcAlpha ZWrite Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Idle;
   CBUFFER_END
   TEXTURE2D(_Grain); SAMPLER(sampler_Grain);
   struct Corner { float3 pos:POSITION; float3 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 uv:TEXCOORD0; float3 w:TEXCOORD1; };
   Spot Vert(Corner i){Spot o;float3 world=TransformObjectToWorld(i.pos);o.uv=i.uv;o.w=Web(world);o.clip=TransformWorldToHClip(world);return o;}
   float Grain(float2 st){return SAMPLE_TEXTURE2D(_Grain,sampler_Grain,float2(st.x,-st.y)).g;}
   float4 Frag(Spot i):SV_Target {
      float2 vUv=i.uv.xy;float3 vW=i.w,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;
      float t=_HdTime,edge=abs(vUv.x),g1=Grain(float2(vUv.x*.35,vUv.y*.16-t*.075)),g2=Grain(vW.xz*.23+float2(t*.021,-t*.017)),rough=g1+g2;
      // Three crossing waves and the drag of the flow.
      float2 s=.10*float2(cos(vW.x*3.1+vW.z*1.3+t*1.7),cos(vW.z*3.7-vW.x*1.1-t*1.9))+.07*float2(cos(vW.x*7.3-vW.z*4.1-t*3.1),cos(vW.z*8.1+vW.x*3.3+t*2.7))+(float2(g1,g2)-.45)*.42;
      float ring=0.;
      for(int k=0;k<4;k++){float2 d=vW.xz-_HdPush[k].xz;float l=length(d),near=smoothstep(1.5,.1,l)*step(abs(_HdPush[k].y),.35);s+=d/max(l,.05)*sin(l*13.-t*9.)*.34*near;ring+=near*smoothstep(.72,.98,sin(l*13.-t*9.));}
      float3 n=normalize(float3(-s.x,1.,-s.y)),V=normalize(HdCamera()-vW),R=reflect(-V,n);R.y=abs(R.y);
      float f=.05+.95*pow(1.-max(dot(n,V),0.),4.),shore=1.-smoothstep(.62,.80,edge+(rough-.9)*.45),deep=smoothstep(.75,.15,edge);
      float3 light=uSunColor*.42+_HdUp.rgb*.5,bed=lerp(float3(.17,.34,.30),float3(.02,.17,.22),deep)*light;
      float3 c=lerp(bed,SkyAt(R,2.)*1.05,clamp(f,0.,.85))+uSunColor*pow(max(dot(n,normalize(uSun+V)),0.),240.)*1.6;
      float foam=smoothstep(.10,.0,abs(shore-.55)-.14)*smoothstep(.86,1.16,rough)*.7+ring*.45+smoothstep(1.24,1.40,rough)*.3;
      c=lerp(c,light*float3(.95,1.,1.),clamp(foam,0.,.85));
      // Wet earth just outside the waterline.
      float mud=(1.-smoothstep(.74,1.,edge))*(1.-shore);
      float a=max(shore*lerp(.62,.92,max(deep,f)),foam);c=lerp(float3(.055,.045,.03)*light,c,clamp(a/max(a+mud*.55,.001),0.,1.));
      return Veil(Finish(Air(c,vW)),clamp(a+mud*.55*(1.-a),0.,1.)*i.uv.z,i.clip);
   }
   ENDHLSL
  }
 }
}
