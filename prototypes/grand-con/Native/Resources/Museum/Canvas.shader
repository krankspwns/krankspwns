Shader "Party/MuseumCanvas" {
 Properties { _MainTex("Exhibits",2D)="white" {} }
 SubShader { Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 float4 _MainTex_ST;
 struct Picture { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; };
 Picture vert(appdata_base v) {
    Picture p;
    p.pos=UnityObjectToClipPos(v.vertex);
    p.uv=(v.vertex.xy+0.5)*_MainTex_ST.xy+_MainTex_ST.zw;
    return p;
 }
 float4 frag(Picture p):SV_Target {
    float4 art=tex2D(_MainTex,p.uv);
    return float4(lerp(float3(.09,.11,.18),art.rgb,art.a),1);
 }
 ENDCG
 } }
}
