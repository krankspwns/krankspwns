Shader "Hidden/CrownInk" {
 // The table avatars are drawn with real light into a linear picture. IMGUI brightens what it draws
 // once more, which washed them out, so step back once first.
 Properties { _MainTex("Picture",2D)="black"{} }
 SubShader { Cull Off ZWrite Off ZTest Always Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;float _GuiPlain;
 float4 frag(v2f_img i):SV_Target {
    float4 c=tex2D(_MainTex,i.uv);
    #ifndef UNITY_COLORSPACE_GAMMA
    if(_GuiPlain<.5)c.rgb=c.rgb<=.04045?c.rgb/12.92:pow((c.rgb+.055)/1.055,2.4);
    #endif
    return c;
 }
 ENDCG
 } }
}
