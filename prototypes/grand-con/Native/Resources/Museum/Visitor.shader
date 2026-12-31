Shader "Party/MuseumVisitor" {
 Properties { _Color("Tint",Color)=(1,1,1,1) _Coverage("Coverage",Range(0,1))=1 }
 SubShader { Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color;
 float _Coverage;
 struct Surface { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; };
 Surface vert(appdata_base i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    return o;
 }
 float pairRank(float2 p){
    return 2*abs(p.x-p.y)+p.y;
 }
 float4 frag(Surface i):SV_Target {
    // All parts share the same 4x4 ordered mask. Back layers leave the same pixels open.
    float2 pixel=floor(i.pos.xy);
    float rank=4*pairRank(fmod(pixel,2.0))+pairRank(fmod(floor(pixel*.5),2.0));
    clip(_Coverage*16-rank-.5);
    float3 n=normalize(i.n), v=normalize(i.v);
    float3 key=normalize(float3(-.46,.8,-.64));
    float shine=pow(saturate(dot(n,normalize(key+v))),32);
    float3 r=reflect(-v,n);
    float band=smoothstep(.7,.76,r.y)-smoothstep(.76,.86,r.y);
    float3 color=_Color.rgb*(.44+.69*saturate(dot(key,n))+.18*n.y);
    color+=.12*(shine+band*.42+pow(1-saturate(dot(n,v)),4)*.2)*float3(1,.86,.59);
    return float4(color,1);
 }
 ENDCG
 } }
}
