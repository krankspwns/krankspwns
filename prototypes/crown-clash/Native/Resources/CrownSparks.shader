// Sparks of the web's showdown canvas (CrownSparks.cs), drawn into a clear picture in the web's own screen tones.
Shader "Hidden/CrownSparks" {
 Properties { _MainTex("Sheet",2D)="white"{} _To("Destination",Float)=10 }
 SubShader { Cull Off ZWrite Off ZTest Always Blend One [_To] Pass {
 CGPROGRAM
 #pragma target 3.0
 #pragma vertex Vert
 #pragma fragment Frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 struct Dab {float4 pos:POSITION;float4 tint:COLOR;float4 uv:TEXCOORD0;float4 heart:TEXCOORD1;};
 struct Ink {float4 pos:SV_POSITION;float4 tint:COLOR;float4 uv:TEXCOORD0;float4 heart:TEXCOORD1;};
 Ink Vert(Dab v){
  Ink o;o.pos=float4(v.pos.x/422-1,1-v.pos.y/195,0,1);
  #if UNITY_UV_STARTS_AT_TOP
  o.pos.y=-o.pos.y;
  #endif
  o.tint=v.tint;o.uv=v.uv;o.heart=v.heart;return o;}
 float4 Frag(Ink i):SV_Target{
  float4 t=tex2D(_MainTex,i.uv.xy);
  // uv.z 1: a blast, mixed from its two colours. Otherwise a plain tint.
  float3 c=i.uv.z>.5?saturate(t.r*i.tint.rgb+t.g*i.heart.rgb+t.b):t.rgb*i.tint.rgb;
  float a=t.a*i.tint.a;
  return float4(c*a,a);
 }
 ENDCG
 } }
}
