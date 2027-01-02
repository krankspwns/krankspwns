// The web's last step (public/vault/finish.js), line by line: soft shade where surfaces meet, light spilling
// from bright things, and a gentle grade with darker corners. It works on screen colours, as the web's does.
Shader "Hidden/Vault/Finish" {
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" }
  ZTest Always ZWrite Off Cull Off
  HLSLINCLUDE
  #pragma target 3.5
  #pragma vertex Vert
  #pragma fragment Frag
  #include "HD/HdCommon.hlsl"
  TEXTURE2D(_From);
  TEXTURE2D(_Deep);TEXTURE2D(_Nook);TEXTURE2D(_Spill);
  float4 _Px,_Lens;float _First;
  struct Spot{float4 clip:SV_POSITION;float2 uv:TEXCOORD0;};
  Spot Vert(uint id:SV_VertexID){Spot o;o.clip=GetFullScreenTriangleVertexPosition(id);o.uv=GetFullScreenTriangleTexCoord(id);return o;}
  float3 Tap(float2 u){return SAMPLE_TEXTURE2D_LOD(_From,sampler_LinearClamp,u,0).rgb;}
  float Raw(float2 u){return SAMPLE_TEXTURE2D_LOD(_Deep,sampler_PointClamp,u,0).r;}
  bool Open(float2 u){float d=Raw(u);
  #if UNITY_REVERSED_Z
   return d<1e-6;
  #else
   return d>.999999;
  #endif
  }
  ENDHLSL
  Pass { // 0: the scene as the browser's canvas would hold it
   HLSLPROGRAM
   float4 Frag(Spot i):SV_Target{return float4(ToScreen(saturate(Tap(i.uv))),1);}
   ENDHLSL
  }
  Pass { // 1: shrink. Only lit, coloured things and highlights glow; the open sky is held back
   HLSLPROGRAM
   float3 Pick(float2 u){float3 c=Tap(u);if(_First>.5){float top=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
     float k=smoothstep(.88,1.,top)*smoothstep(.38,.75,top-low)+smoothstep(.95,1.,low)*.35;if(Open(u))k*=.1;c*=k;}return c;}
   float4 Frag(Spot i):SV_Target{return float4((Pick(i.uv-_Px.xy)+Pick(i.uv+_Px.xy*float2(1,-1))+Pick(i.uv+_Px.xy*float2(-1,1))+Pick(i.uv+_Px.xy))*.25,1);}
   ENDHLSL
  }
  Pass { // 2: grow
   Blend One One
   HLSLPROGRAM
   float4 Frag(Spot i):SV_Target{float3 c=Tap(i.uv)*4.;for(int k=0;k<4;k++){float a=k*1.5708;c+=Tap(i.uv+_Px.xy*float2(cos(a),sin(a))*1.4)*2.;c+=Tap(i.uv+_Px.xy*float2(cos(a+.785),sin(a+.785))*1.7);}return float4(c/16.*.8,1);}
   ENDHLSL
  }
  Pass { // 3: shade where surfaces meet
   HLSLPROGRAM
   // Half-size pixels sit on the edge between two depth pixels: step onto one, or the floor shows stripes.
   float3 At(float2 u){u=(floor(u/_Px.xy-.25)+.5)*_Px.xy;float d=LinearEyeDepth(Raw(u),_ZBufferParams);return float3((u*2.-1.)*_Lens.xy*d,-d);}
   float4 Frag(Spot i):SV_Target{
     float2 u=i.uv;float3 p=At(u);if(-p.z>46.||-p.z<1.1)return 1;
     float3 r=At(u+float2(_Px.x,0.))-p,l=p-At(u-float2(_Px.x,0.)),t=At(u+float2(0.,_Px.y))-p,d=p-At(u-float2(0.,_Px.y));
     float3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(d.z)?t:d));if(dot(n,p)>0.)n=-n;
     float turn=frac(52.9829189*frac(dot(i.clip.xy,float2(.06711056,.00583715))))*6.2832,sum=0.;
     float2 reach=min(.62*_Lens.z/-p.z,.16)*float2(_Px.x/_Px.y,1.);
     for(int k=0;k<8;k++){float a=turn+k*2.4,q=sqrt((k+.5)/8.);float3 v=At(u+float2(cos(a),sin(a))*q*reach)-p;float s=dot(v,v);
       sum+=max(dot(v,n)-.025-.004*-p.z,0.)/(s+.03)*smoothstep(1.1,.2,sqrt(s));}
     return float4(lerp(clamp(1.-sum*.36,.3,1.),1.,smoothstep(28.,46.,-p.z)).xxx,1);
   }
   ENDHLSL
  }
  Pass { // 4: join
   HLSLPROGRAM
   float Soft(float2 u){return SAMPLE_TEXTURE2D_LOD(_Nook,sampler_LinearClamp,u,0).r;}
   float4 Frag(Spot i):SV_Target{
     float2 u=i.uv,h=_Px.xy*2.;float3 c=Tap(u);
     float3 near=(Tap(u+float2(_Px.x,0.))+Tap(u-float2(_Px.x,0.))+Tap(u+float2(0.,_Px.y))+Tap(u-float2(0.,_Px.y)))*.25;
     c=max(c+clamp(c-near,-.05,.05)*.45,0.);
     float s=(Soft(u-h*.8)+Soft(u+h*float2(.8,-.8))+Soft(u+h*float2(-.8,.8))+Soft(u+h*.8))*.25;
     c*=lerp(float3(s*.94,s*.96,s),1.,smoothstep(.75,1.,max(c.r,max(c.g,c.b)))*.6);
     float3 g=SAMPLE_TEXTURE2D_LOD(_Spill,sampler_LinearClamp,u,0).rgb;c=1.-(1.-c)*(1.-clamp(g*.5,0.,.8));
     float l=dot(c,float3(.3,.59,.11));c=lerp(l.xxx,c,1.13);
     c=lerp(c,c*c*(3.-2.*c),.34);
     c+=lerp(float3(-.008,-.002,.010),float3(.010,.002,-.010),smoothstep(.15,.8,l));
     float2 q=(u-.5)*float2(min(_Lens.w,1.9)/1.9,1.);c*=1.-smoothstep(.12,.62,dot(q,q))*.34;
     return float4(FromScreen(saturate(c)),1);
   }
   ENDHLSL
  }
 }
}
