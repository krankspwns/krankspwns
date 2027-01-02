// What gold and glass reflect on the Classic map: the same sky over a plain ground (scenery.js reflect), as one wide picture.
Shader "Hidden/Vault/Classic Room" {
 SubShader { Pass {
  ZTest Always ZWrite Off Cull Off
  HLSLPROGRAM
  #pragma target 3.5
  #pragma vertex Vert
  #pragma fragment Frag
  #include "HD/HdCommon.hlsl"
  float4 _WebTop,_WebMid,_WebLow,_WebGlow,_WebGround;
  struct Spot{float4 clip:SV_POSITION;float2 uv:TEXCOORD0;};
  Spot Vert(uint id:SV_VertexID){Spot o;o.clip=GetFullScreenTriangleVertexPosition(id);o.uv=GetFullScreenTriangleTexCoord(id);return o;}
  float4 Frag(Spot i):SV_Target{
     float a=(i.uv.x-.5)*6.2831853,b=(i.uv.y-.5)*3.1415927;float3 d=float3(sin(a)*cos(b),sin(b),-cos(a)*cos(b));
     if(d.y<-.227)return float4(_WebGround.rgb,1);
     float3 c=lerp(lerp(_WebLow.rgb,_WebMid.rgb,smoothstep(-.02,.26,d.y)),_WebTop.rgb,smoothstep(.2,.85,d.y));
     float s=max(0.,dot(d,_HdSun.xyz));return float4(c+_WebGlow.rgb*(.55*pow(s,9.)+.8*pow(s,90.)),1);
  }
  ENDHLSL
 } }
}
