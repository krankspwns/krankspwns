// Lays the finished effects canvas (CrownSparks.cs) over the table, as the page lays the web's canvas.
Shader "Hidden/CrownOverlay" {
 Properties { _MainTex("Canvas",2D)="black"{} _Shown("Shown",Float)=1 }
 SubShader { Cull Off ZWrite Off ZTest Always Blend One OneMinusSrcAlpha, Zero One Pass {
 CGPROGRAM
 #pragma vertex Vert
 #pragma fragment Frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;float _Shown,_GuiPlain;
 struct Ink {float4 pos:SV_POSITION;float2 uv:TEXCOORD0;};
 Ink Vert(appdata_img v){Ink o;o.pos=UnityObjectToClipPos(v.vertex);o.uv=v.texcoord;return o;}
 float4 Frag(Ink i):SV_Target{
  float4 c=tex2D(_MainTex,i.uv);
  // The Mac player encodes what IMGUI draws once more (GuiTone.cs).
  if(_GuiPlain<.5)c.rgb=GammaToLinearSpace(saturate(c.rgb/max(c.a,.001)))*c.a;
  return c*_Shown;
 }
 ENDCG
 } }
}
