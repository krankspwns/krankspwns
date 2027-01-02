Shader "Vault/HD Globe"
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
      o.p=Web(i.normal);
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   // The orrery's globe: a glass sky with a spiral galaxy inside, seen a little deeper than its surface.
   float Hash3(float3 p){p=frac(p*float3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return frac((p.x+p.y)*p.z);}
   float Soft(float3 p){float3 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(lerp(Hash3(i),Hash3(i+float3(1,0,0)),f.x),lerp(Hash3(i+float3(0,1,0)),Hash3(i+float3(1,1,0)),f.x),f.y),lerp(lerp(Hash3(i+float3(0,0,1)),Hash3(i+float3(1,0,1)),f.x),lerp(Hash3(i+float3(0,1,1)),Hash3(i+float3(1,1,1)),f.x),f.y),f.z);}
   float Stars(float3 d,float n,float keep){float3 q=d*n,c=floor(q)+.5;float h=Hash3(c);float3 o=(float3(Hash3(c+3.1),Hash3(c+7.7),Hash3(c+1.9))-.5)*.5;float r=length(q-c-o);return step(keep,h)*(smoothstep(.17,.0,r)+.35*smoothstep(.42,.0,r))*(.7+.3*sin(_HdTime*(1.+h*3.)+h*40.));}
   float4 Frag(Spot i):SV_Target {
      float3 vW=i.w,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;
      float3 N=normalize(i.n),V=normalize(HdCamera()-vW),p=normalize(i.p),d=normalize(i.deep);float nv=max(dot(N,V),0.);
      float3 deep=normalize(p+d*.55*nv);
      float3 g=deep;g.y+=.30*g.x;float r=acos(clamp(dot(normalize(g),normalize(float3(.25,.20,.95))),-1.,1.)),a=atan2(g.y,g.x);
      float cloud=Soft(deep*3.2+_HdTime*.02)*.6+Soft(deep*7.+3.)*.3+Soft(deep*15.)*.1;
      float arm=pow(max(0.,.5+.5*cos(a*2.-log(r+.16)*5.2-_HdTime*.10)),2.)*exp(-r*1.35)*(.45+1.1*cloud);
      float band=smoothstep(.45,.0,abs(g.y*.9-.25*sin(g.x*2.+g.z)))*cloud;
      float3 c=lerp(float3(.012,.010,.060),float3(.10,.03,.26),cloud*1.2);
      c+=float3(.34,.10,.78)*band*.55+float3(.95,.30,.80)*pow(max(0.,band*cloud*1.5),3.)*.55;
      c+=lerp(float3(.42,.35,1.),float3(1.,.55,.85),smoothstep(.1,1.2,r))*arm*1.5+float3(1.,.86,.66)*exp(-r*r*26.)*1.7;
      c+=float3(.86,.90,1.)*(Stars(p,15.,.80)*1.25+Stars(deep,27.,.72)*.7);
      float f=.05+.95*pow(saturate(1.-nv),4.);
      c+=float3(.50,.28,1.)*pow(saturate(1.-nv),2.5)*.85+SkyAt(reflect(-V,N),1.5)*f*.75;
      float3 H=normalize(uSun+V);c+=uSunColor*(pow(max(dot(N,H),0.),700.)*3.+pow(max(dot(N,H),0.),60.)*.10);
      return float4(Finish(Air(c,vW)),1.);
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
      o.p=Web(i.normal);
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   // The orrery's globe: a glass sky with a spiral galaxy inside, seen a little deeper than its surface.
   float Hash3(float3 p){p=frac(p*float3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return frac((p.x+p.y)*p.z);}
   float Soft(float3 p){float3 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(lerp(Hash3(i),Hash3(i+float3(1,0,0)),f.x),lerp(Hash3(i+float3(0,1,0)),Hash3(i+float3(1,1,0)),f.x),f.y),lerp(lerp(Hash3(i+float3(0,0,1)),Hash3(i+float3(1,0,1)),f.x),lerp(Hash3(i+float3(0,1,1)),Hash3(i+float3(1,1,1)),f.x),f.y),f.z);}
   float Stars(float3 d,float n,float keep){float3 q=d*n,c=floor(q)+.5;float h=Hash3(c);float3 o=(float3(Hash3(c+3.1),Hash3(c+7.7),Hash3(c+1.9))-.5)*.5;float r=length(q-c-o);return step(keep,h)*(smoothstep(.17,.0,r)+.35*smoothstep(.42,.0,r))*(.7+.3*sin(_HdTime*(1.+h*3.)+h*40.));}
   float4 Frag(Spot i):SV_Target {
      float3 vW=i.w,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;
      float3 N=normalize(i.n),V=normalize(HdCamera()-vW),p=normalize(i.p),d=normalize(i.deep);float nv=max(dot(N,V),0.);
      float3 deep=normalize(p+d*.55*nv);
      float3 g=deep;g.y+=.30*g.x;float r=acos(clamp(dot(normalize(g),normalize(float3(.25,.20,.95))),-1.,1.)),a=atan2(g.y,g.x);
      float cloud=Soft(deep*3.2+_HdTime*.02)*.6+Soft(deep*7.+3.)*.3+Soft(deep*15.)*.1;
      float arm=pow(max(0.,.5+.5*cos(a*2.-log(r+.16)*5.2-_HdTime*.10)),2.)*exp(-r*1.35)*(.45+1.1*cloud);
      float band=smoothstep(.45,.0,abs(g.y*.9-.25*sin(g.x*2.+g.z)))*cloud;
      float3 c=lerp(float3(.012,.010,.060),float3(.10,.03,.26),cloud*1.2);
      c+=float3(.34,.10,.78)*band*.55+float3(.95,.30,.80)*pow(max(0.,band*cloud*1.5),3.)*.55;
      c+=lerp(float3(.42,.35,1.),float3(1.,.55,.85),smoothstep(.1,1.2,r))*arm*1.5+float3(1.,.86,.66)*exp(-r*r*26.)*1.7;
      c+=float3(.86,.90,1.)*(Stars(p,15.,.80)*1.25+Stars(deep,27.,.72)*.7);
      float f=.05+.95*pow(saturate(1.-nv),4.);
      c+=float3(.50,.28,1.)*pow(saturate(1.-nv),2.5)*.85+SkyAt(reflect(-V,N),1.5)*f*.75;
      float3 H=normalize(uSun+V);c+=uSunColor*(pow(max(dot(N,H),0.),700.)*3.+pow(max(dot(N,H),0.),60.)*.10);
      return float4(Finish(Air(c,vW)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
