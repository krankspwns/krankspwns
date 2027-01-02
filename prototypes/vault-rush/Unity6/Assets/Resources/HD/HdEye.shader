Shader "Vault/HD Eye"
{
 Properties {
    _Kind("0 golden eye, 1 golden lock, 2 dark eye, 3 core",Float)=0
    _Heat("Charge",Vector)=(1,1,1,0)
    _Look("Glance",Vector)=(0,0,0,0)
    _Home("Centre and size",Vector)=(0,0,1,0)
    _Faces("Facets",Float)=12
    _Deep("Rim",Vector)=(0,0,0,0)
    _Mid("Middle",Vector)=(0,0,0,0)
    _Hot("Heart",Vector)=(0,0,0,0)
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
     float _Kind,_Faces;float4 _Heat,_Look,_Home,_Deep,_Mid,_Hot;
   CBUFFER_END
   // Lit from within, with depth behind a wet or polished surface. Heat follows the charge of an attack.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 p:TEXCOORD2; float3 eye:TEXCOORD3; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,normal));o.p=Web(pos);
      o.eye=Web(TransformWorldToObject(_WorldSpaceCameraPos))-o.p;o.clip=TransformWorldToHClip(world);return o;
   }
   float Hash(float2 p){return frac(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
   float Soft(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Hash(i),Hash(i+float2(1.,0.)),f.x),lerp(Hash(i+float2(0.,1.)),Hash(i+1.),f.x),f.y);}
   float Ring(float2 p,float n,float s){float a=atan2(p.y,p.x)/6.2831853+.5,r=length(p);return lerp(Soft(float2(a*n,r*s)),Soft(float2((a-1.)*n,r*s)),smoothstep(.85,1.,a));}
   float3 Coat(float3 c,float3 n,float3 V,float gain){float3 H=normalize(_HdSun.xyz+V);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);return c+SkyAt(reflect(-V,n),2.)*f*gain+_HdSunColor.rgb*(pow(max(dot(n,H),0.),500.)*2.5+pow(max(dot(n,H),0.),40.)*.06);}
   float Edge(float2 p){return max(max(dot(p-float2(.24,.165),normalize(float2(-.43,1.))),dot(p-float2(.24,.165),normalize(float2(1.,-.42)))),max(dot(p-float2(-.10,-.150),normalize(float2(.36,-1.))),dot(p-float2(-.215,-.09),normalize(float2(-1.,-.55)))));}
   // Two angular eyes of amethyst fire under a dark visor.
   float3 GoldenEye(float3 vP,float3 V3,float3 N,float3 V,float nv,float heat){
      float side=sign(vP.x-V3.x*.05);float2 q=vP.xy-V3.xy*.050;q.x=abs(q.x);q-=float2(.29,-.075);
      float d=Edge(q);float2 sunk=q+float2(V3.x*side,V3.y)*.018;float d2=Edge(sunk);
      float2 h=sunk-float2(-.012,-.018)-float2(_Look.x*side,_Look.y)*.022,m=float2(h.x*.92+h.y*.39,h.y*.92-h.x*.39);float r=length(m*float2(.46,1.15)),e=smoothstep(.010,.098,r);
      float2 k=m*float2(.55,1.);float f1=Ring(k,46.,15.),f2=Ring(k,112.,24.),f3=Ring(k,15.,9.);
      float fibre=.28+1.05*pow(max(f1,0.),1.6)+.55*f2*f2+.25*(f3-.5);
      float3 iris=lerp(float3(1.35,.62,1.55),float3(.92,.10,1.30),smoothstep(.10,.55,e+.22*(f3-.5)));iris=lerp(iris,float3(.26,.02,.72),smoothstep(.55,1.,e+.15*(f1-.5)));iris*=fibre*1.3;
      iris+=float3(1.5,1.05,1.6)*(1.-smoothstep(0.,.16,abs(e-.34-.18*(f3-.5))))*(.25+.75*f1)*.45;
      float beat=.90+.10*sin(_HdTime*2.2);iris=lerp(iris,float3(2.1,1.75,2.2)*beat,(1.-smoothstep(0.,.34,e+.16*(f3-.5)))*(.88+.12*heat));
      iris*=1.+.16*heat;iris*=lerp(.12,1.,1.-smoothstep(-.040,-.012,d2));iris*=1.-.40*smoothstep(-.060,-.022,dot(q-float2(.24,.165),normalize(float2(-.43,1.))));
      float u=(d+.006)/.0125,tube=1.-u*u,rim=smoothstep(-.12,.14,tube);float3 neon=lerp(float3(.55,.05,.85),float3(1.15,.24,1.38),saturate(tube))*(.74+.34*Soft(q*38.)+.20*heat);
      float away=max(d-.006,0.);float3 glass=float3(.016,.009,.038)+float3(.12,.05,.24)*pow(1.-nv,2.)+float3(.022,.010,.045)*Soft(vP.xy*float2(9.,14.)+Soft(vP.xy*23.));
      glass+=float3(.70,.11,1.05)*(exp(-away*34.)*(.26+.16*heat)+exp(-away*8.)*.025);
      float3 c=lerp(iris,glass,smoothstep(-.004,.004,d));c=lerp(c,neon,rim);c=Coat(c,N,V,1.);
      float2 g=m-float2(-.050,.026);return c+float3(1.05,1.,1.15)*(1.-smoothstep(.007,.016,length(g*float2(.42,1.))))*step(d,-.012)*.75;
   }
   // A keyhole of white light in an amethyst with fibres like an iris.
   float3 GoldenLock(float3 vP,float3 V3,float3 N,float3 V,float heat){
      float2 q=(vP.xy-_Home.xy)/_Home.z,z=q-V3.xy*.16;float r=length(q);
      float2 t=z-float2(0.,.17);float hole=min(length(t)-.255,max(abs(z.x)-(.105-.20*(z.y+.1)),max(z.y-.12,-z.y-.54)));
      float e=saturate(hole/.62);float2 k=float2(z.x,(z.y+.06)*.72);float f1=Ring(k,48.,4.5),f2=Ring(k,120.,7.),f3=Ring(k,17.,3.);
      float fibre=.30+1.05*pow(max(f1,0.),1.6)+.50*f2*f2+.25*(f3-.5);
      float3 gem=lerp(float3(1.10,.24,1.45),float3(.50,.06,1.15),smoothstep(.12,.6,e+.2*(f3-.5)));gem=lerp(gem,float3(.12,.01,.42),smoothstep(.55,1.,e+.15*(f1-.5)));gem*=fibre*.92;gem*=lerp(.30,1.,smoothstep(0.,.13,hole));
      gem+=float3(1.4,.85,1.5)*exp(-max(hole,0.)*24.)*(.16+.26*f1+.20*heat);
      float3 light=lerp(float3(2.2,2.,2.2),float3(1.75,.95,1.8),smoothstep(-.13,-.02,hole+.03*(Soft(z*7.-float2(0.,_HdTime*.7))-.5)))*(.92+.08*sin(_HdTime*2.2)+.15*heat);
      float3 c=lerp(light,gem,smoothstep(-.018,.018,hole));c*=lerp(1.,.22,smoothstep(.76,.90,r));
      float u=(r-.925)/.050,tube=1.-u*u;c=lerp(c,lerp(float3(.50,.05,.85),float3(1.05,.20,1.30),saturate(tube))*(.85+.2*heat),smoothstep(-.10,.14,tube));
      return Coat(c,N,V,1.1)+float3(1.05,1.,1.15)*(1.-smoothstep(.07,.13,length((q-float2(-.44,.52))*float2(1.,1.35))))*.85;
   }
   // One great living lens: cyan fibres from a slit pupil out to a violet ring.
   float3 DarkEye(float3 vP,float3 V3,float3 N,float3 V,float nv,float heat){
      float2 lean=V3.xy/max(V3.z,.35),q=vP.xy-lean*.080;float r=length(q);
      float w=lerp(.056,.032,saturate(heat*.35-.4))+.003*sin(_HdTime*1.9),slit=pow(abs(q.x)/w,1.35)+pow(abs(q.y)/.180,1.7)-1.;
      float2 s1=float2(q.x,q.y*.62);float e=smoothstep(.05,.226,r);
      float f1=Ring(s1,54.,13.),f2=Ring(s1,130.,20.),f3=Ring(s1,19.,7.),fibre=.30+1.05*pow(max(f1,0.),1.7)+.55*f2*f2+.25*(f3-.5);
      float3 iris=lerp(float3(.28,1.05,1.15),float3(.03,.48,1.05),smoothstep(.15,.62,e+.20*(f3-.5)));
      iris=lerp(iris,float3(.06,.10,.62),smoothstep(.62,1.,e+.12*(f1-.5)));iris*=fibre*1.25;
      iris+=float3(.40,1.15,1.10)*(1.-smoothstep(0.,.13,abs(e-.36-.16*(f3-.5))))*(.25+.75*f1)*.60;
      iris*=.74+.55*(1.-smoothstep(-.20,.16,dot(q,normalize(float2(-.35,.9)))))+.16*heat;
      iris*=lerp(1.,.16,smoothstep(.196,.228,r));iris*=lerp(.35,1.,smoothstep(0.,.9,slit));iris*=1.-.45*smoothstep(.10,.23,q.y+.35*abs(q.x));
      float3 lamp=lerp(float3(.003,.002,.012),iris,smoothstep(-.05,.10,slit));lamp+=float3(.15,.75,.85)*exp(-abs(slit-.05)*7.)*.22;
      float2 g=vP.xy-lean*.030;float R0=length(g),A=atan2(g.y,g.x),body=1.-smoothstep(.224,.230,R0);
      float across=(R0-.256)/.020,tube=1.-across*across,band=smoothstep(-.10,.12,tube);
      float k=abs(frac(A*8./6.2831853+.5)-.5)/8.*6.2831853*R0,wide=lerp(.013,.005,smoothstep(.27,.325,R0)),tick=(1.-smoothstep(wide*.8,wide*1.2,k))*smoothstep(.266,.272,R0)*(1.-smoothstep(.318,.328,R0));
      float mark=max(band,tick),grain=Soft(float2(A*22.,R0*60.));
      float3 glass=lerp(float3(.018,.010,.045),float3(.060,.028,.120),Soft(vP.xy*9.+Soft(vP.xy*21.)))+float3(.10,.05,.24)*pow(1.-nv,2.);
      glass+=float3(.50,.09,.95)*exp(-abs(R0-.256)*26.)*(.20+.14*heat);
      float3 c=lerp(glass,lamp,body);c*=1.-.65*(1.-smoothstep(0.,.014,abs(R0-.231)));
      c=lerp(c,lerp(float3(.50,.05,.85),float3(1.25,.42,1.45),saturate(tube))*(.72+.40*grain+.20*heat),mark);
      c*=lerp(.35,1.,smoothstep(-.05,.10,vP.z+.10));c=Coat(c,N,V,1.);
      return c+float3(1.05,1.1,1.2)*((1.-smoothstep(.030,.046,length((vP.xy-float2(-.105,.120))*float2(1.,1.3))))*.95+(1.-smoothstep(.010,.022,length(vP.xy-float2(.095,-.120))))*.30);
   }
   // Light moving inside a cut stone.
   float3 Core(float3 vP,float3 V3,float3 N,float3 V,float heat){
      float2 q=(vP.xy-_Home.xy)/_Home.z;q-=V3.xy*.30;float r=length(q),a=atan2(q.y,q.x),swirl=Soft(float2(r*4.-_HdTime*.9,a*1.2+r*2.))*.6+Soft(q*5.+_HdTime*.35)*.5;
      float facet=abs(frac((a+r*.5)*_Faces/6.2831853)-.5)*2.;float3 mid=_Mid.rgb,hot=_Hot.rgb;
      float3 c=lerp(hot,mid,smoothstep(.05,.42,r+.22*(swirl-.5)));c=lerp(c,_Deep.rgb,smoothstep(.40,1.,r+.25*(swirl-.5)));c*=.72+.40*facet+.35*heat;c+=mid*(1.-smoothstep(0.,.05,abs(r-.62-.05*sin(_HdTime*1.5))))*.55;
      c+=hot*pow(max(0.,1.-abs(q.x*q.y)*70.),6.)*(1.-smoothstep(0.,.75,r))*.5;return Coat(c,N,V,1.4);
   }
   float4 Frag(Spot i):SV_Target {
      float3 N=normalize(i.n),V=normalize(HdCamera()-i.w),V3=normalize(i.eye),c;float nv=max(dot(N,V),0.),heat=_Heat.x;int kind=(int)(_Kind+.5);
      if(kind==0)c=GoldenEye(i.p,V3,N,V,nv,heat);
      else if(kind==1)c=GoldenLock(i.p,V3,N,V,heat);
      else if(kind==2)c=DarkEye(i.p,V3,N,V,nv,heat);
      else c=Core(i.p,V3,N,V,heat);
      return float4(Finish(Air(c,i.w)),1.);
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
     float _Kind,_Faces;float4 _Heat,_Look,_Home,_Deep,_Mid,_Hot;
   CBUFFER_END
   // Lit from within, with depth behind a wet or polished surface. Heat follows the charge of an attack.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 p:TEXCOORD2; float3 eye:TEXCOORD3; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,normal));o.p=Web(pos);
      o.eye=Web(TransformWorldToObject(_WorldSpaceCameraPos))-o.p;o.clip=TransformWorldToHClip(world);return o;
   }
   float Hash(float2 p){return frac(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
   float Soft(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Hash(i),Hash(i+float2(1.,0.)),f.x),lerp(Hash(i+float2(0.,1.)),Hash(i+1.),f.x),f.y);}
   float Ring(float2 p,float n,float s){float a=atan2(p.y,p.x)/6.2831853+.5,r=length(p);return lerp(Soft(float2(a*n,r*s)),Soft(float2((a-1.)*n,r*s)),smoothstep(.85,1.,a));}
   float3 Coat(float3 c,float3 n,float3 V,float gain){float3 H=normalize(_HdSun.xyz+V);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);return c+SkyAt(reflect(-V,n),2.)*f*gain+_HdSunColor.rgb*(pow(max(dot(n,H),0.),500.)*2.5+pow(max(dot(n,H),0.),40.)*.06);}
   float Edge(float2 p){return max(max(dot(p-float2(.24,.165),normalize(float2(-.43,1.))),dot(p-float2(.24,.165),normalize(float2(1.,-.42)))),max(dot(p-float2(-.10,-.150),normalize(float2(.36,-1.))),dot(p-float2(-.215,-.09),normalize(float2(-1.,-.55)))));}
   // Two angular eyes of amethyst fire under a dark visor.
   float3 GoldenEye(float3 vP,float3 V3,float3 N,float3 V,float nv,float heat){
      float side=sign(vP.x-V3.x*.05);float2 q=vP.xy-V3.xy*.050;q.x=abs(q.x);q-=float2(.29,-.075);
      float d=Edge(q);float2 sunk=q+float2(V3.x*side,V3.y)*.018;float d2=Edge(sunk);
      float2 h=sunk-float2(-.012,-.018)-float2(_Look.x*side,_Look.y)*.022,m=float2(h.x*.92+h.y*.39,h.y*.92-h.x*.39);float r=length(m*float2(.46,1.15)),e=smoothstep(.010,.098,r);
      float2 k=m*float2(.55,1.);float f1=Ring(k,46.,15.),f2=Ring(k,112.,24.),f3=Ring(k,15.,9.);
      float fibre=.28+1.05*pow(max(f1,0.),1.6)+.55*f2*f2+.25*(f3-.5);
      float3 iris=lerp(float3(1.35,.62,1.55),float3(.92,.10,1.30),smoothstep(.10,.55,e+.22*(f3-.5)));iris=lerp(iris,float3(.26,.02,.72),smoothstep(.55,1.,e+.15*(f1-.5)));iris*=fibre*1.3;
      iris+=float3(1.5,1.05,1.6)*(1.-smoothstep(0.,.16,abs(e-.34-.18*(f3-.5))))*(.25+.75*f1)*.45;
      float beat=.90+.10*sin(_HdTime*2.2);iris=lerp(iris,float3(2.1,1.75,2.2)*beat,(1.-smoothstep(0.,.34,e+.16*(f3-.5)))*(.88+.12*heat));
      iris*=1.+.16*heat;iris*=lerp(.12,1.,1.-smoothstep(-.040,-.012,d2));iris*=1.-.40*smoothstep(-.060,-.022,dot(q-float2(.24,.165),normalize(float2(-.43,1.))));
      float u=(d+.006)/.0125,tube=1.-u*u,rim=smoothstep(-.12,.14,tube);float3 neon=lerp(float3(.55,.05,.85),float3(1.15,.24,1.38),saturate(tube))*(.74+.34*Soft(q*38.)+.20*heat);
      float away=max(d-.006,0.);float3 glass=float3(.016,.009,.038)+float3(.12,.05,.24)*pow(1.-nv,2.)+float3(.022,.010,.045)*Soft(vP.xy*float2(9.,14.)+Soft(vP.xy*23.));
      glass+=float3(.70,.11,1.05)*(exp(-away*34.)*(.26+.16*heat)+exp(-away*8.)*.025);
      float3 c=lerp(iris,glass,smoothstep(-.004,.004,d));c=lerp(c,neon,rim);c=Coat(c,N,V,1.);
      float2 g=m-float2(-.050,.026);return c+float3(1.05,1.,1.15)*(1.-smoothstep(.007,.016,length(g*float2(.42,1.))))*step(d,-.012)*.75;
   }
   // A keyhole of white light in an amethyst with fibres like an iris.
   float3 GoldenLock(float3 vP,float3 V3,float3 N,float3 V,float heat){
      float2 q=(vP.xy-_Home.xy)/_Home.z,z=q-V3.xy*.16;float r=length(q);
      float2 t=z-float2(0.,.17);float hole=min(length(t)-.255,max(abs(z.x)-(.105-.20*(z.y+.1)),max(z.y-.12,-z.y-.54)));
      float e=saturate(hole/.62);float2 k=float2(z.x,(z.y+.06)*.72);float f1=Ring(k,48.,4.5),f2=Ring(k,120.,7.),f3=Ring(k,17.,3.);
      float fibre=.30+1.05*pow(max(f1,0.),1.6)+.50*f2*f2+.25*(f3-.5);
      float3 gem=lerp(float3(1.10,.24,1.45),float3(.50,.06,1.15),smoothstep(.12,.6,e+.2*(f3-.5)));gem=lerp(gem,float3(.12,.01,.42),smoothstep(.55,1.,e+.15*(f1-.5)));gem*=fibre*.92;gem*=lerp(.30,1.,smoothstep(0.,.13,hole));
      gem+=float3(1.4,.85,1.5)*exp(-max(hole,0.)*24.)*(.16+.26*f1+.20*heat);
      float3 light=lerp(float3(2.2,2.,2.2),float3(1.75,.95,1.8),smoothstep(-.13,-.02,hole+.03*(Soft(z*7.-float2(0.,_HdTime*.7))-.5)))*(.92+.08*sin(_HdTime*2.2)+.15*heat);
      float3 c=lerp(light,gem,smoothstep(-.018,.018,hole));c*=lerp(1.,.22,smoothstep(.76,.90,r));
      float u=(r-.925)/.050,tube=1.-u*u;c=lerp(c,lerp(float3(.50,.05,.85),float3(1.05,.20,1.30),saturate(tube))*(.85+.2*heat),smoothstep(-.10,.14,tube));
      return Coat(c,N,V,1.1)+float3(1.05,1.,1.15)*(1.-smoothstep(.07,.13,length((q-float2(-.44,.52))*float2(1.,1.35))))*.85;
   }
   // One great living lens: cyan fibres from a slit pupil out to a violet ring.
   float3 DarkEye(float3 vP,float3 V3,float3 N,float3 V,float nv,float heat){
      float2 lean=V3.xy/max(V3.z,.35),q=vP.xy-lean*.080;float r=length(q);
      float w=lerp(.056,.032,saturate(heat*.35-.4))+.003*sin(_HdTime*1.9),slit=pow(abs(q.x)/w,1.35)+pow(abs(q.y)/.180,1.7)-1.;
      float2 s1=float2(q.x,q.y*.62);float e=smoothstep(.05,.226,r);
      float f1=Ring(s1,54.,13.),f2=Ring(s1,130.,20.),f3=Ring(s1,19.,7.),fibre=.30+1.05*pow(max(f1,0.),1.7)+.55*f2*f2+.25*(f3-.5);
      float3 iris=lerp(float3(.28,1.05,1.15),float3(.03,.48,1.05),smoothstep(.15,.62,e+.20*(f3-.5)));
      iris=lerp(iris,float3(.06,.10,.62),smoothstep(.62,1.,e+.12*(f1-.5)));iris*=fibre*1.25;
      iris+=float3(.40,1.15,1.10)*(1.-smoothstep(0.,.13,abs(e-.36-.16*(f3-.5))))*(.25+.75*f1)*.60;
      iris*=.74+.55*(1.-smoothstep(-.20,.16,dot(q,normalize(float2(-.35,.9)))))+.16*heat;
      iris*=lerp(1.,.16,smoothstep(.196,.228,r));iris*=lerp(.35,1.,smoothstep(0.,.9,slit));iris*=1.-.45*smoothstep(.10,.23,q.y+.35*abs(q.x));
      float3 lamp=lerp(float3(.003,.002,.012),iris,smoothstep(-.05,.10,slit));lamp+=float3(.15,.75,.85)*exp(-abs(slit-.05)*7.)*.22;
      float2 g=vP.xy-lean*.030;float R0=length(g),A=atan2(g.y,g.x),body=1.-smoothstep(.224,.230,R0);
      float across=(R0-.256)/.020,tube=1.-across*across,band=smoothstep(-.10,.12,tube);
      float k=abs(frac(A*8./6.2831853+.5)-.5)/8.*6.2831853*R0,wide=lerp(.013,.005,smoothstep(.27,.325,R0)),tick=(1.-smoothstep(wide*.8,wide*1.2,k))*smoothstep(.266,.272,R0)*(1.-smoothstep(.318,.328,R0));
      float mark=max(band,tick),grain=Soft(float2(A*22.,R0*60.));
      float3 glass=lerp(float3(.018,.010,.045),float3(.060,.028,.120),Soft(vP.xy*9.+Soft(vP.xy*21.)))+float3(.10,.05,.24)*pow(1.-nv,2.);
      glass+=float3(.50,.09,.95)*exp(-abs(R0-.256)*26.)*(.20+.14*heat);
      float3 c=lerp(glass,lamp,body);c*=1.-.65*(1.-smoothstep(0.,.014,abs(R0-.231)));
      c=lerp(c,lerp(float3(.50,.05,.85),float3(1.25,.42,1.45),saturate(tube))*(.72+.40*grain+.20*heat),mark);
      c*=lerp(.35,1.,smoothstep(-.05,.10,vP.z+.10));c=Coat(c,N,V,1.);
      return c+float3(1.05,1.1,1.2)*((1.-smoothstep(.030,.046,length((vP.xy-float2(-.105,.120))*float2(1.,1.3))))*.95+(1.-smoothstep(.010,.022,length(vP.xy-float2(.095,-.120))))*.30);
   }
   // Light moving inside a cut stone.
   float3 Core(float3 vP,float3 V3,float3 N,float3 V,float heat){
      float2 q=(vP.xy-_Home.xy)/_Home.z;q-=V3.xy*.30;float r=length(q),a=atan2(q.y,q.x),swirl=Soft(float2(r*4.-_HdTime*.9,a*1.2+r*2.))*.6+Soft(q*5.+_HdTime*.35)*.5;
      float facet=abs(frac((a+r*.5)*_Faces/6.2831853)-.5)*2.;float3 mid=_Mid.rgb,hot=_Hot.rgb;
      float3 c=lerp(hot,mid,smoothstep(.05,.42,r+.22*(swirl-.5)));c=lerp(c,_Deep.rgb,smoothstep(.40,1.,r+.25*(swirl-.5)));c*=.72+.40*facet+.35*heat;c+=mid*(1.-smoothstep(0.,.05,abs(r-.62-.05*sin(_HdTime*1.5))))*.55;
      c+=hot*pow(max(0.,1.-abs(q.x*q.y)*70.),6.)*(1.-smoothstep(0.,.75,r))*.5;return Coat(c,N,V,1.4);
   }
   float4 Frag(Spot i):SV_Target {
      float3 N=normalize(i.n),V=normalize(HdCamera()-i.w),V3=normalize(i.eye),c;float nv=max(dot(N,V),0.),heat=_Heat.x;int kind=(int)(_Kind+.5);
      if(kind==0)c=GoldenEye(i.p,V3,N,V,nv,heat);
      else if(kind==1)c=GoldenLock(i.p,V3,N,V,heat);
      else if(kind==2)c=DarkEye(i.p,V3,N,V,nv,heat);
      else c=Core(i.p,V3,N,V,heat);
      return float4(Finish(Air(c,i.w)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
