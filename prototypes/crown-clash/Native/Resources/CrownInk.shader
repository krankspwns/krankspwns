Shader "Hidden/CrownInk" {
 // The table avatars arrive in screen tones (StudioFigure.shader). IMGUI brightens what it draws
 // once more, which washed them out, so step back once first.
 Properties { _MainTex("Picture",2D)="black"{} }
 SubShader { Cull Off ZWrite Off ZTest Always Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;float4 _MainTex_TexelSize;
 float4 frag(v2f_img i):SV_Target {
    // Colour arrives multiplied by coverage, and IMGUI multiplies again: divide it out. Clear pixels
    // borrow their neighbours' colour, so a shrunken edge never picks up black.
    float4 c=tex2D(_MainTex,i.uv);
    if(c.a<.999){
       float4 near=c;
       for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)near+=tex2D(_MainTex,i.uv+float2(x,y)*_MainTex_TexelSize.xy)*.01;
       c.rgb=near.rgb/max(near.a,.0001);
    }
    #ifndef UNITY_COLORSPACE_GAMMA
    c.rgb=c.rgb<=.04045?c.rgb/12.92:pow((c.rgb+.055)/1.055,2.4);
    #endif
    return c;
 }
 ENDCG
 } }
}
