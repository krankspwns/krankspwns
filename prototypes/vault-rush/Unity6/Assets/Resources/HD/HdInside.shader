Shader "Vault/HD Inside"
{
 Properties {
    _Open("Opening",Float)=1
    _Worn("Nearly broken",Float)=0
    _Pulse("Hit wave",Float)=1
    _Pop("Bursting",Float)=0
    _Power("Opacity",Float)=1
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+18" }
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
     float _Open,_Worn,_Pulse,_Pop,_Power;
   CBUFFER_END
   // Your own shield, seen from inside it. The plates crack on a hit and fly apart when it breaks.
   struct Spot { float4 clip:SV_POSITION; float3 p:TEXCOORD0; float3 s:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION){Spot o;o.p=Web(pos);o.clip=TransformWorldToHClip(TransformObjectToWorld(pos));o.s=o.clip.xyw;return o;}
   float2 Wrap(float2 v,float2 t){return v-t*floor(v/t);}
   float4 Frag(Spot i):SV_Target {
      float edge=smoothstep(.19,1.12,length(i.s.xy/i.s.z));float3 n=normalize(i.p);if(n.z>.2)discard;
      float2 q=n.xy/(1.-n.z)*8.5/(1.+_Pop*.72),tile=float2(1.,1.73205),a=Wrap(q,tile)-.5*tile,b=Wrap(q+.5*tile,tile)-.5*tile,cell=dot(a,a)<dot(b,b)?a:b,id=q-cell;
      float seed=frac(sin(dot(id,float2(19.17,47.31)))*4375.),split=smoothstep(seed*.21,seed*.21+.65,_Pop),turn=split*(seed-.5)*5.;
      float2 p=abs(float2(cos(turn)*cell.x-sin(turn)*cell.y,sin(turn)*cell.x+cos(turn)*cell.y));
      float d=.5-max(p.x,dot(p,float2(.5,.866025)))-split*.5,aa=max(.007,min(.2,fwidth(d)));
      float seam=1.-smoothstep(.0,.014+aa,abs(d)),glow=1.-smoothstep(.0,.1,abs(d)),shine=smoothstep(.81,1.,sin(_HdTime*3.-8.*n.y+2.*n.x));
      float ring=(1.-smoothstep(.0,.115,abs(length(n.xy)-_Pulse*1.22)))*(1.-smoothstep(.7,1.,_Pulse)),damage=_Worn*smoothstep(.18,.68,seed);
      float3 tint=lerp(lerp(float3(.21,.16,.92),float3(.035,.79,1.),.52+.46*n.y),float3(1.,.37,.04),damage);
      float light=seam*.74+glow*.25+shine*.19+ring*.76;float3 c=lerp(tint,lerp(float3(.75,1.,1.),float3(1.,.87,.48),damage),min(1.,light));
      float alpha=.034+edge*(.17+.09*damage)+(.12+.88*edge)*light*.67+ring*.21+split*(.7+.22*seed),front=_Open*1.27-length(n.xy+float2(0.,.065));
      alpha*=smoothstep(-.07,.035,front);float crest=1.-smoothstep(.0,.085,abs(front));c=lerp(c,float3(.65,1.,1.),crest);alpha+=crest*.66;
      return Veil(FromScreen(saturate(c)),min(.88,alpha)*_Power*smoothstep(-aa,aa,d),i.clip);
   }
   ENDHLSL
  }
 }
}
