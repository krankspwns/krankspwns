// Everything in the museum that is not a visitor: stone, wood, gold, art and lasers.
Shader "Party/HuntStone" {
 Properties {
  _Color("Tint",Color)=(1,1,1,1)
  _MainTex("Art",2D)="white"{}
  _Polish("Polish",Range(0,1))=0.15
  _Glow("Glow",Range(0,1))=0
  _Tile("Floor tile",Float)=0
 }
 SubShader { Pass {
 Cull Off
 CGPROGRAM
 #pragma target 3.0
 #pragma vertex vert
 #pragma fragment frag
 #pragma multi_compile_instancing
 #include "UnityCG.cginc"
 #include "HuntLight.cginc"
 float4 _Color;
 sampler2D _MainTex;
 float4 _MainTex_ST;
 float _Polish,_Glow,_Tile;
 struct Surface { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 world:TEXCOORD1; float2 uv:TEXCOORD2; };
 Surface vert(appdata_base i) {
    Surface o;
    UNITY_SETUP_INSTANCE_ID(i);
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.world=mul(unity_ObjectToWorld,i.vertex).xyz;
    o.uv=i.texcoord.xy*_MainTex_ST.xy+_MainTex_ST.zw;
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float4 art=tex2D(_MainTex,i.uv)*_Color;
    clip(art.a-.5);
    float3 n=normalize(i.n),v=normalize(_WorldSpaceCameraPos-i.world);
    if(dot(n,v)<0)n=-n;
    float3 tint=art.rgb;
    if(_Tile>0){
       // Marble slabs: two tones and a thin joint.
       float2 slab=i.world.xz/_Tile,cell=floor(slab),edge=abs(frac(slab)-.5);
       tint*=fmod(abs(cell.x+cell.y),2)<1?1:.74;
       tint*=max(edge.x,edge.y)>.488?.62:1;
    }
    float3 light=huntLight(i.world,n);
    float3 color=tint*light;
    float shine=pow(saturate(dot(reflect(-v,n),normalize(float3(-.46,.8,-.64)))),24);
    color+=_Polish*light*(shine*.9+pow(1-saturate(dot(n,v)),4)*.5)*float3(1,.9,.7);
    return float4(lerp(color,art.rgb,_Glow),1);
 }
 ENDCG
 } }
}
