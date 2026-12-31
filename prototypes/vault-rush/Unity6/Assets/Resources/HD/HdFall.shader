Shader "Vault/HD Fall"
{
 Properties {
    _Low("Water",Vector)=(0,.5,1,0)
    _High("Foam",Vector)=(1,1,1,0)
    _Molten("Lava",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #define HD_VEIL
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Low,_High;float _Molten;
   CBUFFER_END
   struct Corner { float3 pos:POSITION; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; };
   Spot Vert(Corner i){Spot o;float3 p=i.pos;p.z-=.48*sin((1.-i.uv.y)*3.14);p.x*=1.+.7*(1.-i.uv.y);o.uv=i.uv;o.clip=TransformWorldToHClip(TransformObjectToWorld(p));return o;}
   float Spot1(float2 a){return frac(sin(dot(a,float2(27.1,61.7)))*43758.5);}
   float Foam(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Spot1(i),Spot1(i+float2(1,0)),f.x),lerp(Spot1(i+float2(0,1)),Spot1(i+1.),f.x),f.y);}
   float4 Frag(Spot i):SV_Target {
      float2 u=i.uv;float s=Foam(float2(u.x*9.,u.y*5.+_HdTime*1.9))*.6+Foam(float2(u.x*23.,u.y*11.+_HdTime*3.1))*.4,side=smoothstep(0.,.13,u.x)*(1.-smoothstep(.87,1.,u.x));
      float3 c=lerp(_Low.rgb,_High.rgb,s*s);float a=.71+.45*s;
      if(_Molten>.5){c=lerp(float3(.38,.004,0.),lerp(_Low.rgb,_High.rgb,smoothstep(.44,.84,s)),smoothstep(.12,.43,s));a=1.;}
      // The web sheet stops at a ruler-straight line. Break it into a soft, moving crest.
      float lip=1.-.11*Foam(float2(u.x*8.,_HdTime*.7));side*=1.-smoothstep(lip-.09,lip,u.y);
      return Veil(Out(c),saturate(side*smoothstep(0.,.45,u.y)*a),i.clip);
   }
   ENDHLSL
  }
 }
}
