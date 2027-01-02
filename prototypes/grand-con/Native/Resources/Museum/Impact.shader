Shader "Party/MuseumImpact" {
 Properties { _Color("Tint",Color)=(1,1,1,1) }
 SubShader {
 Tags { "Queue"="Transparent" "RenderType"="Transparent" }
 Pass {
 Cull Off
 ZWrite Off
 ZTest LEqual
 Blend SrcAlpha OneMinusSrcAlpha
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color;
 float4 vert(appdata_base v):SV_POSITION { return UnityObjectToClipPos(v.vertex); }
 float4 frag():SV_Target { return _Color; }
 ENDCG
 }
 }
}
