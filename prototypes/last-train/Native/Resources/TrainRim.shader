Shader "LastTrain/Rim" {
 // A soft edge of light around a ball: the travel bubble and a planet's air.
 Properties { _Color("Tint",Color)=(1,1,1,1) _Power("Falloff",Float)=2.4 _Strength("Strength",Float)=.85 _Base("Middle",Float)=0 }
 SubShader { Tags{"RenderType"="Transparent" "Queue"="Transparent" "IgnoreProjector"="True"} Pass {
 Blend SrcAlpha One
 ZWrite Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color; float _Power,_Strength,_Base;
 struct Spot { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; };
 Spot vert(appdata_base i){Spot o;o.pos=UnityObjectToClipPos(i.vertex);o.n=UnityObjectToWorldNormal(i.normal);o.v=WorldSpaceViewDir(i.vertex);return o;}
 float4 frag(Spot i):SV_Target{
    float f=1-saturate(abs(dot(normalize(i.n),normalize(i.v))));
    return float4(_Color.rgb,saturate(_Base+_Strength*pow(f,_Power)));
 }
 ENDCG
 } }
}
