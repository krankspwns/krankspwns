Shader "Vault/HD Strike"
{
 Properties {
    _Tint("Colour",Vector)=(1,.1,0,1)
    _Hot("Hot colour",Vector)=(1,.9,.32,1)
    _Kind("Pattern",Float)=0
    _Clock("Clock",Float)=0
    _Power("Opacity",Float)=1
    _Phase("Progress",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+15" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   ZWrite Off Cull Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint,_Hot;float _Kind,_Clock,_Power,_Phase;
   CBUFFER_END
   // Every pattern a Guardian's strike paints: seals, beams, cuts, cracked ground, suns and the black hole.
   struct Spot { float4 clip:SV_POSITION; float2 v:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION,float2 uv:TEXCOORD0){Spot o;o.v=uv;o.clip=TransformObjectToHClip(pos);return o;}
   float Stroke(float d,float w){return 1.-smoothstep(w,w+max(.002,fwidth(d)),abs(d));}
   float Ink(float x,float w){return 1.-smoothstep(w,w+max(fwidth(x),.002),abs(x));}
   float Rnd(float x){return frac(sin(x*121.27)*4375.6);}
   #define GOLD float3(1.,.42,.035)
   #define SUN float3(1.,.97,.69)
   float4 Iris(float2 p){
      float r=length(p),a=atan2(p.y,p.x+.00001),u=a-_Clock*2.,arcs=Stroke(r-.82,.024)*smoothstep(-.45,.1,cos(3.*u)),rim=Stroke(r-.93,.008)+Stroke(r-.58,.012);
      float teeth=Stroke(frac((a+_Clock)*3.81972)-.5,.075)*step(.63,r)*step(r,.76),star=Stroke(abs(frac(u*.95493)-.5)*.45+abs(r-.52)-.17,.018),glow=exp(-10.*abs(r-.72)),e=arcs+teeth+rim+star;
      return float4(lerp(_Tint.rgb,_Hot.rgb,min(1.,e)),min(1.,e+glow*.52));
   }
   float4 Jet(float2 v){
      float h=v.y,a=v.x*6.283185,b=a*3.+h*14.-_Clock*16.,s=sin(11.*a+5.*h-_Clock*17.)*.28,thread=pow(.5+.5*cos(b+s),8.),bolt=Stroke(sin(2.*a-h*7.+_Clock*8.+s),.064);
      float streak=pow(.5+.5*sin(17.*a+sin(h*8.-_Clock*12.)),5.),k=thread+bolt+streak*.45,m=lerp(.19+.81*k,smoothstep(.0,.87,h+.17*streak)*(.56+k),_Phase);
      return float4(lerp(_Tint.rgb,_Hot.rgb,min(1.,k)),min(1.,m));
   }
   float4 Cut(float2 p){
      float h=1.-p.x*p.x,d=abs(p.y+.35*h),slash=exp(-d*17./max(.05,h)),glow=exp(-d*4.),cuts=Stroke(d-.16*h,.01);
      return float4(lerp(_Tint.rgb,_Hot.rgb,min(1.,slash*3.+cuts)),smoothstep(0.,.22,h)*min(1.,slash*2.+cuts*.85+glow*.65));
   }
   float4 Cracks(float2 v){
      float r=length(v),a=atan2(v.y,v.x+.00001),front=1.-pow(1.-_Phase,3.),u=a*2.22817,k=floor(u+.5),jitter=abs(frac(r*6.+Rnd(k))-.5)*.29+abs(frac(r*17.+k*.37)-.5)*.13;
      float d=abs(frac(u+jitter-.1)-.5),branch=abs(d-abs(r-.58)*.74),seam=min(d,branch+.022+step(.56,r)*.6)*r,cracks=Ink(seam,.023*(1.-r)+.004),heat=exp(-31.*seam),wave=exp(-24.*abs(front-r)),rock=(1.-smoothstep(.01,.085,seam))*.86;
      float3 c=lerp(float3(.16,.042,.016),GOLD,heat);c=lerp(c,SUN,cracks*(1.-_Phase*.85))+wave*SUN;float m=max(rock,heat)*smoothstep(r-.03,r+.01,front)+wave;
      return float4(c,min(1.,m)*(1.-smoothstep(.92,1.,r)));
   }
   float4 Seal(float2 v){
      float r=length(v),a=atan2(v.y,v.x+.0001)+_Clock*.83,ticks=abs(frac(a*7.63944)-.5),lines=Ink(r-.83,.012)+Ink(r-.91,.006)+Ink(r-.47,.009),ray=abs(frac(a*1.90986)-.5);
      float star=Ink(ray*.54+abs(r-.51)-.25,.014),rune=Ink(abs(frac((a-_Clock*1.67)*2.54648)-.5)*.38+abs(r-.70)-.095,.014),ink=lines+star+rune+Ink(ticks,.06)*step(.84,r)*step(r,.9),glow=exp(-12.*abs(r-.8))+.55*exp(-7.*abs(r-.36));
      return float4(lerp(GOLD,SUN,saturate(ink)),saturate(ink+.54*glow));
   }
   float4 Column(float2 v){
      float h=v.y*.5+.5,x=v.x,pulse=_Clock*8.+h*16.,core=abs(x+.016*sin(3.*pulse)),beam=exp(-core*(8.+1.6*sin(pulse))),threads=pow(.5+.5*sin(x*93.+sin(pulse)*1.6+_Clock*17.),5.)*exp(-core*5.);
      float bolt=abs(frac(h*9.+_Clock*3.)-.5)*.28+abs(frac(h*21.-_Clock*4.)-.5)*.15,arc=Ink(abs(x)-.49+bolt+.09*sin(pulse),.008),helix=Ink(abs(x)-abs(sin(h*7.-_Clock*5.))*(.35+.35*h),.019);
      float light=beam*2.+threads+.76*helix+arc,halo=exp(-3.6*core)*(1.+.32*cos(pulse));
      return float4(lerp(float3(1.,.27,0.),float3(1.,1.,.97),min(1.,light)),min(1.,light+halo*.56)*(1.-smoothstep(.8,1.,core)));
   }
   float4 Wave(float2 v){
      float a=v.x*3.141593,h=v.y*.5+.5,teeth=pow(.5+.5*cos(a*23.+sin(11.*a+_Clock*6.)*2.),3.),crest=.32+.41*teeth+.18*sin(a*7.-_Clock*8.),fall=1.-smoothstep(0.,crest,h),band=Ink(h-crest*.22,.045);
      return float4(lerp(float3(1.,.12,0.),SUN,min(1.,band+fall*fall)),fall*.92+band*.08);
   }
   float4 Orbit(float2 v){
      float r=length(v),a=atan2(v.y,v.x+.0001)-_Clock*2.9,w=a*3.+r*15.,s=sin(w)+.36*sin(w*3.+_Clock*5.),lane=pow(.5+.5*cos(r*86.+s*2.2),3.),hot=exp(-11.*abs(r-.41)),edge=smoothstep(.24,.4,r)*(1.-smoothstep(.54,1.,r+.055*s));
      float3 c=lerp(float3(.35,.026,.96),float3(.13,.88,1.),.5+.5*sin(w));c+=hot*float3(.94,.76,1.)+lane*.38;return float4(c,edge*(.55+.45*lane));
   }
   float4 Hole(float2 v){
      float r=length(v),a=atan2(v.y,v.x+.0001),rim=abs(r-.63+.013*sin(a*6.+_Clock*4.));float3 c=float3(.012,.003,.052)+exp(-11.*rim)*float3(.38,.022,1.);
      c+=exp(-52.*rim)*float3(1.7,1.5,1.8);c+=float3(.06,.58,1.)*exp(-21.*abs(r-.72))*(.6+.4*sin(a*5.-_Clock*4.));return float4(c,1.-smoothstep(.65,.98,r));
   }
   float4 Sunfire(float2 v){
      float a=atan2(v.y,v.x+.001),r=length(v),d=r+.047*sin(7.*a+_Clock*11.)+.025*sin(13.*a-_Clock*9.);float3 c=lerp(float3(1.,.13,.012),SUN,1.-smoothstep(.18,.54,d));
      c+=SUN*.7*exp(-40.*abs(d-.55));return float4(c,1.-smoothstep(.52,1.,d));
   }
   float4 Rift(float2 p){
      float a=atan2(p.y,p.x+.0001),r=length(p),w=a+_Clock*1.7,q=r+.017*sin(7.*w+8.*r)+.009*sin(13.*a-_Clock*6.),d=abs(q-.57),spiral=sin(5.*w+23.*r+sin(3.*a-_Clock*3.));
      float threads=pow(.5+.5*cos(11.*w+46.*q+spiral),5.),band=.5+.5*sin(3.*a+_Clock*4.+q*16.);float3 violet=float3(.48,.055,1.),ice=float3(.12,.97,1.),c=float3(.027,.011,.095);
      c+=violet*(.24+threads*.47+band*.38)*smoothstep(.13,.58,q);c+=lerp(violet,ice,band)*(.6+threads)*exp(-10.*d);c+=float3(.9,.82,1.)*(1.+_Phase)*exp(-52.*d);c+=ice*pow(max(0.,spiral),9.)*smoothstep(.23,.52,q)*.42;
      float slit=abs(p.x)+p.y*p.y*.85;c+=lerp(violet,ice,_Phase)*exp(-slit*21.)*(.52+_Phase);c+=float3(.8,1.,1.)*exp(-slit*68.)*_Phase;return float4(c,1.-smoothstep(.59,.95,q-.04*spiral));
   }
   float4 Frag(Spot i):SV_Target {
      float2 p=i.v*2.-1.;float4 c;
      if(_Kind<.5)c=Iris(p);else if(_Kind<1.5)c=Jet(i.v);else if(_Kind<2.5)c=Cut(p);else if(_Kind<3.5)c=Cracks(p);else if(_Kind<4.5)c=Seal(p);else if(_Kind<5.5)c=Column(p);
      else if(_Kind<6.5)c=Wave(p);else if(_Kind<7.5)c=Orbit(p);else if(_Kind<8.5)c=Hole(p);else if(_Kind<9.5)c=Sunfire(p);else c=Rift(p);
      return Veil(FromScreen(saturate(c.rgb)),saturate(c.a*_Power),i.clip);
   }
   ENDHLSL
  }
 }
}
