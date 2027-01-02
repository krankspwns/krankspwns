Shader "Party/StageMetal" {
 Properties { _Color("Tint",Color)=(1,1,1,1) _Polish("Polish",Range(0,1))=0.2 }
 SubShader { Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 #pragma multi_compile _ PARTY_NIGHT
 #ifdef PARTY_NIGHT
 // Lights out: what is left of the light far away, and up to four pools of it (place, reach).
 float4 _NightSpots[4];
 float _NightFloor;
 float3 Night(float3 c,float3 at){
    float lit=0;
    for(int k=0;k<4;k++){float3 d=at-_NightSpots[k].xyz;lit=max(lit,1-smoothstep(.45,1,dot(d,d)/max(.01,_NightSpots[k].w*_NightSpots[k].w)));}
    return c*lerp(_NightFloor*float3(.8,.85,1.25),1,lit);
 }
 #endif
 float4 _Color;
 float _Polish;
 struct Surface { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; };
 Surface vert(appdata_base i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float3 n=normalize(i.n), v=normalize(i.v);
    float3 key=normalize(float3(-.46,.8,-.64));
    float shine=pow(saturate(dot(n,normalize(key+v))),32);
    float3 r=reflect(-v,n);
    float band=smoothstep(.7,.76,r.y)-smoothstep(.76,.86,r.y);
    float3 color=_Color.rgb*(.44+.69*saturate(dot(key,n))+.18*n.y);
    color+=_Polish*(shine+band*.42+pow(1-saturate(dot(n,v)),4)*.2)*float3(1,.86,.59);
 #ifdef PARTY_NIGHT
    color=Night(color,_WorldSpaceCameraPos-i.v);
 #endif
    return float4(color,1);
 }
 ENDCG
 } }
}
