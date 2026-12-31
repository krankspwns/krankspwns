Shader "Vault/HD Spring"
{
 Properties {
    _Radius("Radius now",Float)=1
    _Heart("Centre in the web map",Vector)=(0,0,0,1)
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+14" }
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
     float _Radius;float4 _Heart;
   CBUFFER_END
   // The shell round a healing spring. From inside, a surface grid shows it without hiding the view.
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float2 uv:TEXCOORD2; float3 s:TEXCOORD3; };
   Spot Vert(Corner i){Spot o;float3 world=TransformObjectToWorld(i.pos);o.w=Web(world);o.n=Web(i.normal);o.uv=i.uv;o.clip=TransformWorldToHClip(world);o.s=o.clip.xyw;return o;}
   float2 Wrap(float2 v,float2 t){return v-t*floor(v/t);}
   float4 Frag(Spot i):SV_Target {
      float h=(i.w.y-.13)/3.7;if(h<0.)discard;
      float3 view=HdCamera()-i.w,n=normalize(i.n),nv=normalize(mul((float3x3)UNITY_MATRIX_V,Web(i.n)));float face=dot(n,view)>0.?1.:.30;
      float rim=pow(max(1.-abs(dot(n,normalize(view))),0.),2.4),wave=1.-smoothstep(.0,.026,abs(h-frac(_HdTime*.53)));
      float light=pow(max(0.,dot(nv,normalize(float3(-.56,.63,.54)))),52.),lip=1.-smoothstep(.0,.085,h);
      float3 tint=lerp(float3(.035,.86,.69),float3(.35,.72,1.),h);tint=lerp(tint,float3(.94,1.,1.),min(1.,rim+light+wave*.4));
      float alpha=(.065+rim*.78+light*.66+wave*.14+lip*.6)*face,inside=smoothstep(0.,.24,_Radius-length(HdCamera()-_Heart.xyz));
      if(inside>0.){
        float edge=smoothstep(.23,1.12,length(abs(i.s.xy/i.s.z)));
        float2 tile=float2(1.,1.73205),grid=i.uv*float2(24.,12.),a=Wrap(grid,tile)-tile*.5,b=Wrap(grid+tile*.5,tile)-tile*.5,cell=abs(dot(a,a)<dot(b,b)?a:b);
        float d=.5-max(cell.x,dot(cell,float2(.5,.866025))),seam=1.-smoothstep(.003,.003+max(.012,fwidth(d)),d);
        float plus=(1.-smoothstep(.031,.045,min(cell.x,cell.y)))*(1.-smoothstep(.115,.135,max(cell.x,cell.y))),bow=1.-smoothstep(.0,.016,abs(frac(3.*h-_HdTime*.42)-.5));
        float pattern=(seam*.44+plus*.37)*smoothstep(.0,.15,min(i.uv.y,1.-i.uv.y));float3 jade=lerp(float3(.01,.73,.62),float3(.3,1.,.97),edge);
        tint=lerp(tint,lerp(jade,float3(.9,1.,1.),min(1.,pattern*1.8+bow*.65)),inside);
        alpha=lerp(alpha,min(.76,.065+.21*edge+(pattern+bow*.36)*(.17+.83*edge)),inside);
      }
      return Veil(FromScreen(saturate(tint)),saturate(alpha),i.clip);
   }
   ENDHLSL
  }
 }
}
