Shader "Hidden/TrainDepth" {
 // How far each solid thing is, in metres. Drawn in place of the scene's own shaders.
 SubShader { Tags{"RenderType"="Opaque"} Pass {
 Cull Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 struct Spot { float4 pos:SV_POSITION; float far:TEXCOORD0; };
 Spot vert(appdata_base i){Spot o;o.pos=UnityObjectToClipPos(i.vertex);o.far=-UnityObjectToViewPos(i.vertex.xyz).z;return o;}
 float4 frag(Spot i):SV_Target{return i.far;}
 ENDCG
 } }
}
