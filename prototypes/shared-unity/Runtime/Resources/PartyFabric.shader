Shader "Party/Fabric" {
Properties { _MainTex("Base",2D)="white"{} _Metal("Metal",Range(0,1))=0 }
SubShader { Pass {
Cull Off
CGPROGRAM
#pragma vertex vert
#pragma fragment frag
#include "UnityCG.cginc"
 #pragma multi_compile _ PARTY_NIGHT
 #ifdef PARTY_NIGHT
 // Lights out: what is left of the light far away, and one pool of it (place, reach).
 float4 _NightSpot;
 float _NightFloor;
 float3 Night(float3 c,float3 at){
    float3 d=at-_NightSpot.xyz;
    return c*lerp(_NightFloor*float3(.8,.85,1.25),1,1-smoothstep(.45,1,dot(d,d)/(_NightSpot.w*_NightSpot.w)));
 }
 #endif
sampler2D _MainTex;
float _Metal;
float _TrainStationPortrait,_GuiPlain;
struct Pixel {float4 pos:SV_POSITION; float3 normal:TEXCOORD0; float2 uv:TEXCOORD1; float4 tint:COLOR; float3 view:TEXCOORD2;};
Pixel vert(appdata_full v){
 Pixel p;
 p.pos=UnityObjectToClipPos(v.vertex);
 p.normal=UnityObjectToWorldNormal(v.normal);
 p.uv=v.texcoord.xy; p.tint=v.color;
 p.view=WorldSpaceViewDir(v.vertex);
 return p;
}
float4 frag(Pixel p):SV_Target{
 float4 albedo=tex2D(_MainTex,p.uv)*p.tint;
 clip(albedo.a-.4);
 float3 n=normalize(p.normal),v=normalize(p.view),l=normalize(float3(-.5,1,-.8));
 float rim=pow(1-saturate(dot(v,n)),3);
 float shine=pow(saturate(dot(n,normalize(v+l))),32);
 float3 c=albedo.rgb*(float3(.42,.46,.55)+.78*saturate(dot(n,l)))+rim*float3(.12,.16,.22)+shine*(.05+.7*_Metal);
 #ifdef UNITY_COLORSPACE_GAMMA
 c=LinearToGammaSpace(c);
 #endif
 // The station camera feeds an IMGUI texture instead of the main display.
  if(_TrainStationPortrait>.5){
   c=GammaToLinearSpace(saturate(c))*float3(.78,.64,.49);
   if(_GuiPlain>.5)c=LinearToGammaSpace(c);
  }
  #ifdef PARTY_NIGHT
  c=Night(c,_WorldSpaceCameraPos-p.view);
  #endif
 return float4(c,1);
}
ENDCG
} } }
