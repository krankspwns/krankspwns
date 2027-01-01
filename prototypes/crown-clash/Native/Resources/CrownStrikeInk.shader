Shader "Hidden/CrownStrikeInk" {
 // A 3D attack filmed over nothing. Glows add light without covering, so give them cover to match,
 // then step back once for the brightening IMGUI applies (see CrownInk).
 Properties { _MainTex("Picture",2D)="black"{} }
 SubShader { Cull Off ZWrite Off ZTest Always Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 float4 frag(v2f_img i):SV_Target {
    float4 c=tex2D(_MainTex,i.uv);
    float a=saturate(max(c.a,max(c.r,max(c.g,c.b))));
    c.rgb=a>.001?saturate(c.rgb/a):0;
    c.a=a;
    #ifndef UNITY_COLORSPACE_GAMMA
    c.rgb=c.rgb<=.04045?c.rgb/12.92:pow((c.rgb+.055)/1.055,2.4);
    #endif
    return c;
 }
 ENDCG
 } }
}
