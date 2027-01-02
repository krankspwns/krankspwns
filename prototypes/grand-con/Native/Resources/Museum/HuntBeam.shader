// Soft light you can see through: torch beams, moonlight and rings on the floor.
Shader "Party/HuntBeam" {
 Properties { _Color("Tint",Color)=(1,1,1,1) }
 SubShader {
 Tags { "Queue"="Transparent" "RenderType"="Transparent" }
 Pass {
 Cull Off
 ZWrite Off
 Blend SrcAlpha One
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color;
 struct Glow { float4 pos:SV_POSITION; float fade:TEXCOORD0; };
 Glow vert(appdata_base v){ Glow o; o.pos=UnityObjectToClipPos(v.vertex); o.fade=v.texcoord.y; return o; }
 float4 frag(Glow i):SV_Target { return float4(_Color.rgb,_Color.a*i.fade*i.fade); }
 ENDCG
 }
 }
}
