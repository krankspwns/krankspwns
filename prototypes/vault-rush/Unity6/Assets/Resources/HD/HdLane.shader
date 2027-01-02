Shader "Vault/HD Lane"
{
 Properties {
    _Tint("Colour",Vector)=(1,.05,.01,1)
    _Edge("Edge",Vector)=(1,.73,.12,1)
    _Charge("Charge",Float)=0
    _Power("Opacity",Float)=1
    _Length("Length",Float)=1
    _Scroll("Arrow travel",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+13" }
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
     float4 _Tint,_Edge;float _Charge,_Power,_Length,_Scroll;
   CBUFFER_END
   // One continuous warning, draped over the steps.
   struct Spot { float4 clip:SV_POSITION; float2 v:TEXCOORD0; };
   Spot Vert(float3 pos:POSITION,float2 uv:TEXCOORD0){Spot o;o.v=uv;o.clip=TransformObjectToHClip(pos);return o;}
   float4 Frag(Spot i):SV_Target {
      float x=abs(i.v.x*2.-1.),z=i.v.y*_Length,rim=min((1.-x)*1.5,min(z,_Length-z));
      float border=1.-smoothstep(.048,.048+max(.018,fwidth(rim)),rim),head=abs(frac((z+x*1.2-_Scroll)/1.85)-.5);
      float arrows=(1.-smoothstep(.048,.08,head))*(1.-smoothstep(.66,.72,x)),reached=1.-smoothstep(_Charge-.015,_Charge+.015,i.v.y),light=max(border,arrows*.69);
      return Veil(FromScreen(saturate(lerp(_Tint.rgb,_Edge.rgb,light)+.52*border)),_Power*(.32+.24*reached+.44*light),i.clip);
   }
   ENDHLSL
  }
 }
}
