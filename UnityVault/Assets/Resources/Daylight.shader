Shader "Island/Daylight" {
 Properties { _Tint ("Tint", Color) = (1,1,1,1) }
 SubShader { Cull Off Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Tint;
 struct Output {float4 pos:SV_POSITION; float3 col:COLOR;};
 Output vert(appdata_base v) {
    Output o;
    o.pos=UnityObjectToClipPos(v.vertex);
    float3 n=UnityObjectToWorldNormal(v.normal);
    float light=saturate(dot(n,normalize(float3(-.45,1,.3))));
    o.col=_Tint.rgb * lerp(float3(.53,.62,.78),float3(1.1,1.05,1),light);
    return o;
 }
 fixed4 frag(Output i):SV_Target { return fixed4(i.col,1); }
 ENDCG
 } }
}
