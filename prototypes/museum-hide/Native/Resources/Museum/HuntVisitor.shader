// Roster characters in the night museum: the PartyFabric look, lit by torches.
Shader "Party/HuntVisitor" {
Properties { _MainTex("Base",2D)="white"{} _Metal("Metal",Range(0,1))=0 }
SubShader { Pass {
Cull Off
CGPROGRAM
#pragma target 3.0
#pragma vertex vert
#pragma fragment frag
#include "UnityCG.cginc"
#include "HuntLight.cginc"
sampler2D _MainTex;
float _Metal;
struct Pixel {float4 pos:SV_POSITION; float3 normal:TEXCOORD0; float2 uv:TEXCOORD1; float4 tint:COLOR; float3 world:TEXCOORD2;};
Pixel vert(appdata_full v){
 Pixel p;
 p.pos=UnityObjectToClipPos(v.vertex);
 p.normal=UnityObjectToWorldNormal(v.normal);
 p.uv=v.texcoord.xy; p.tint=v.color;
 p.world=mul(unity_ObjectToWorld,v.vertex).xyz;
 return p;
}
float4 frag(Pixel p):SV_Target{
 float4 albedo=tex2D(_MainTex,p.uv)*p.tint;
 clip(albedo.a-.4);
 float3 n=normalize(p.normal),v=normalize(_WorldSpaceCameraPos-p.world);
 float3 light=huntLight(p.world,n);
 float rim=pow(1-saturate(dot(v,n)),3);
 float shine=pow(saturate(dot(n,normalize(v+normalize(float3(-.5,1,-.8))))),32);
 float3 c=albedo.rgb*light+(rim*float3(.16,.2,.3)+shine*(.05+.7*_Metal))*light;
 return float4(c,1);
}
ENDCG
} } }
