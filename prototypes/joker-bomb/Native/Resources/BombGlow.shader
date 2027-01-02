// Fire, flash, shock ring and scorch marks: flat colour that fades at the edges.
Shader "Party/BombGlow" {
 Properties { _Color("Tint",Color)=(1,1,1,1) _Soft("Soft edge",Range(0,1))=1 [Enum(UnityEngine.Rendering.CompareFunction)] _Test("Depth test",Float)=4 }
 SubShader {
 Tags { "Queue"="Transparent" "RenderType"="Transparent" }
 Pass {
 ZWrite Off
 ZTest [_Test]
 Blend SrcAlpha OneMinusSrcAlpha
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color;
 float _Soft;
 struct Glow { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; float fade:TEXCOORD2; };
 Glow vert(appdata_base i) {
    Glow o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    o.fade=i.texcoord.y;
    return o;
 }
 float4 frag(Glow i):SV_Target {
    // Balls fade towards their rim, flat marks by the fade in their mesh.
    float rim=saturate(dot(normalize(i.n),normalize(i.v)));
    return float4(_Color.rgb,_Color.a*lerp(i.fade,rim*rim,_Soft));
 }
 ENDCG
 } }
}
