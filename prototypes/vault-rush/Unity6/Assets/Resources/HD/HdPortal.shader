Shader "Vault/HD Portal"
{
 Properties {
    _Tint("Colour",Vector)=(1,1,1,1)
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+11" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   ZWrite Off Blend SrcAlpha OneMinusSrcAlpha
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint;
   CBUFFER_END
   // A shallow well of light turning under glass, with runes round its rim.
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float2 p:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION){Spot o;float3 world=TransformObjectToWorld(pos);o.w=Web(world);o.p=pos.xy;o.clip=TransformWorldToHClip(world);return o;}
   float Hash(float2 p){return frac(sin(dot(p,float2(127.1,311.7)))*43758.5453);}
   float Soft(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Hash(i),Hash(i+float2(1.,0.)),f.x),lerp(Hash(i+float2(0.,1.)),Hash(i+1.),f.x),f.y);}
   float Layer(float2 p,float spin,float k){float r=length(p),a=spin-2.6*log(r+.12),c=cos(a),s=sin(a);p=float2(c*p.x+s*p.y,c*p.y-s*p.x);return Soft(p*k)*.65+Soft(p*k*2.3+4.)*.35;}
   float4 Frag(Spot i):SV_Target {
      float2 vP=i.p;float t=_HdTime,r=length(vP),a=atan2(vP.y,vP.x);float3 e=normalize(HdCamera()-i.w),tint=_Tint.rgb;float2 lean=float2(-e.x,e.z)*.35;
      float deep=Layer(vP+lean*.6,t*.5,2.4),near=Layer(vP+lean*.15,t*.8,4.2),heart=exp(-dot(vP+lean*.5,vP+lean*.5)*4.5),arms=smoothstep(.45,.85,deep)*.8+smoothstep(.55,.9,near)*.7;
      float3 c=tint*(.10+arms*1.05)*(1.-smoothstep(.55,1.08,r))+(tint*.6+.6)*heart*1.4;
      float n=16.,turn=(a/6.2831853+.5)*n,cell=floor(turn),u=frac(turn)-.5,h=Hash(float2(cell,3.));float2 g=float2(u*r*6.2831853/n,r-1.16);
      float mark=max((1.-smoothstep(.006,.016,abs(g.x+(h-.5)*.09)))*step(abs(g.y),.075),max((1.-smoothstep(.006,.016,abs(g.y-(h-.5)*.07-g.x*(h>.5?1.:-1.)*.8)))*step(abs(g.x),.085),(1.-smoothstep(.006,.016,abs(length(g-float2(.03,.02))-.045)))*step(.6,h)));
      c+=tint*mark*2.2*(.65+.35*sin(t*2.-cell*.79));float rim=1.-smoothstep(.004,.020,abs(r-1.29));c+=tint*(1.-smoothstep(.004,.020,abs(r-1.03))+rim*.7);
      return Veil(ToScreen(c),saturate((1.-smoothstep(.98,1.06,r))*.92+max(mark,rim))*step(r,1.32),i.clip);
   }
   ENDHLSL
  }
 }
}
