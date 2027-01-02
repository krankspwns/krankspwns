Shader "LastTrain/Baked" {
 // The web rooms bake their light into the atlases, so they draw unlit. Varnish and brass add a soft
 // edge sheen in place of the web version's blurred reflection, and glow is pushed a little brighter.
 Properties { _MainTex("Atlas",2D)="white"{} _Color("Tint",Color)=(1,1,1,1) _Sheen("Sheen",Range(0,1))=0 _Glow("Glow",Range(1,3))=1 }
 SubShader { Tags{"RenderType"="Opaque" "Queue"="Geometry"} Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex; float4 _MainTex_ST; float4 _Color; float _Sheen,_Glow;
 struct Surface { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float3 n:TEXCOORD1; float3 v:TEXCOORD2; };
 Surface vert(appdata_base i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.uv=TRANSFORM_TEX(i.texcoord,_MainTex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float3 c=tex2D(_MainTex,i.uv).rgb*_Color.rgb*_Glow;
    float edge=pow(1-saturate(abs(dot(normalize(i.n),normalize(i.v)))),3);
    c+=_Sheen*edge*float3(.42,.36,.27);
    return float4(c,1);
 }
 ENDCG
 } }
}
