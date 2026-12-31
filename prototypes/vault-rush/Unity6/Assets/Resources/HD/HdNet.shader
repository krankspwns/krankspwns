Shader "Vault/HD Net"
{
 Properties {
    _Fade("Fading away",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Transparent" "Queue"="Transparent+13" }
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
     float _Fade;
   CBUFFER_END
   // Woven cord. Two strands cross over and under each other, inside an orange hem.
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; float3 p:TEXCOORD1; };
   Spot Vert(float3 pos:POSITION,float2 uv:TEXCOORD0){Spot o;o.uv=uv;float3 world=TransformObjectToWorld(pos);o.p=Web(world);o.clip=TransformWorldToHClip(world);return o;}
   float4 Frag(Spot i):SV_Target {
      float2 uv=i.uv*8.,grid=float2(uv.x+uv.y,uv.x-uv.y),d=frac(grid+.5)-.5,seam=min(i.uv,1.-i.uv);
      float rim=min(seam.x,seam.y)*8.,over=floor(grid.x+.5)+floor(grid.y+.5);over-=2.*floor(over*.5);
      bool first=abs(d.x)<abs(d.y);if(max(abs(d.x),abs(d.y))<.06)first=over<.5;bool hem=rim<.11;
      float across=hem?rim:(first?d.x:d.y),along=hem?(uv.x+uv.y)*1.4:(first?grid.y:grid.x),w=hem?.105:.049,aa=clamp(fwidth(across)*.55,.004,.2);
      float rope=1.-smoothstep(w-aa,w+aa,abs(across)),knot=1.-smoothstep(.055,.088,length(d)),bulge=1.-pow(min(1.,abs(across)/w),2.),twist=.88+.12*sin(along*37.7+across*40.);
      float3 n=normalize(cross(ddx(i.p),ddy(i.p)));float light=.65+.35*abs(dot(n,normalize(float3(.4,1.,.25))));
      float3 flax=first?float3(.98,.79,.44):float3(.61,.93,.82),base=hem?float3(1.,.35,.04):lerp(flax,float3(.06,.29,.29),knot);
      float lift=1.-smoothstep(0.,.55,_Fade*1.5-.55*i.uv.y-.2*sin(along*2.));
      return Veil(lerp(float3(.035,.028,.02),base,bulge*twist)*light,max(rope,knot)*lift,i.clip);
   }
   ENDHLSL
  }
 }
}
