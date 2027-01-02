Shader "Party/StageMetal" {
 Properties { _Color("Tint",Color)=(1,1,1,1) _Polish("Polish",Range(0,1))=0.2 }
 SubShader { Tags{"RenderType"="Opaque"} Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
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
    return float4(color,1);
 }
 ENDCG
 } }
}
