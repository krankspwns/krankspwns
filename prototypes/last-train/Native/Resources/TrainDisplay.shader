Shader "Hidden/TrainDisplay" {
 Properties { _MainTex ("Scene",2D)="white" {} }
 SubShader { Cull Off ZWrite Off ZTest Always
 Pass {
 CGPROGRAM
 #pragma vertex vert_img
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex;
 float _Night;
 float4 frag(v2f_img i):SV_Target {
   float3 color=tex2D(_MainTex,i.uv).rgb;
   float2 uvOffset=i.uv*2-1;
   float fade=1-_Night*(.04+.08*dot(uvOffset,uvOffset));
   color=saturate(color*fade);
   #ifndef UNITY_COLORSPACE_GAMMA
   color=lerp(GammaToLinearSpace(color),color,.20);
   #endif
   return float4(color,1);
 }
 ENDCG
 } }
}
