Shader "Hidden/CrownBeastInk" {
 // After a creature is painted: soft edge pixels keep their own colour instead of darkening towards
 // the empty background, and display colours step back twice.
 Properties { _MainTex("Picture",2D)="black"{} }
 SubShader { Cull Off ZWrite Off ZTest Always Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;float4 _MainTex_TexelSize;float _GuiPlain;
 float4 frag(v2f_img i):SV_Target {
    float4 c=tex2D(_MainTex,i.uv);float a=c.a;
    if(a<.004){
      float2 d=_MainTex_TexelSize.xy;
      c=tex2D(_MainTex,i.uv+float2(d.x,0))+tex2D(_MainTex,i.uv-float2(d.x,0))+tex2D(_MainTex,i.uv+float2(0,d.y))+tex2D(_MainTex,i.uv-float2(0,d.y));
    }
    c.rgb=saturate(c.rgb/max(c.a,.0001));
    #ifndef UNITY_COLORSPACE_GAMMA
    // Once from display colour to light, and once more for the brightening described in CrownInk.
    c.rgb=c.rgb<=.04045?c.rgb/12.92:pow((c.rgb+.055)/1.055,2.4);
    if(_GuiPlain<.5)c.rgb=c.rgb<=.04045?c.rgb/12.92:pow((c.rgb+.055)/1.055,2.4);
    #endif
    return float4(c.rgb,a);
 }
 ENDCG
 } }
}
