Shader "Hidden/CrownSurface" {
 Properties { _MainTex("Backdrop",2D)="black"{} }
 SubShader { Cull Off ZWrite Off ZTest Always Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 float4 frag(v2f_img i):SV_Target {
    // Undo IMGUI's extra transfer on Metal, including the dark end of
    // the curve. A linear toe here clips the red channel of the felt.
    float3 c=tex2D(_MainTex,i.uv).rgb;
    return float4(pow((c+.055)/1.055,2.4),1);
 }
 ENDCG
 } }
}
