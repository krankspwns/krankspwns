// A giant playing card that swings round as runners push through it.
Shader "Party/BombCard" {
 Properties { _Fade("Opacity",Float)=1 _Src("From",Float)=1 _Dst("Over",Float)=0 }
 SubShader {
 // Solid cards are drawn with the scenery. BombCasino.cs blends only a card in your way.
 Tags { "RenderType"="Opaque" }
 Pass {
 ZWrite On
 Blend [_Src] [_Dst]
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 #pragma multi_compile _ PARTY_NIGHT
 #ifdef PARTY_NIGHT
 // Lights out: what is left of the light far away, and one pool of it (place, reach).
 float4 _NightSpot;
 float _NightFloor;
 float3 Night(float3 c,float3 at){
    float3 d=at-_NightSpot.xyz;
    return c*lerp(_NightFloor*float3(.8,.85,1.25),1,1-smoothstep(.45,1,dot(d,d)/(_NightSpot.w*_NightSpot.w)));
 }
 #endif
 float _Fade;
 struct Ink { float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; };
 struct Face { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; half4 color:TEXCOORD2; };
 Face vert(Ink i) {
    Face o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    o.color=i.color;
    return o;
 }
 half4 frag(Face i):SV_Target {
    float3 n=normalize(i.n),v=normalize(i.v),key=normalize(float3(-.46,.8,-.64));
    // Cards stay bright on both sides. Alpha says how shiny a part is: paper a little, gold a lot.
    half3 c=i.color.rgb*(.74+.3*saturate(dot(n,key))+.1*n.y);
    c+=i.color.a*pow(saturate(dot(n,normalize(key+v))),24)*half3(1,.86,.59);
 #ifdef PARTY_NIGHT
    c=Night(c,_WorldSpaceCameraPos-i.v);
 #endif
    return half4(c,_Fade);
 }
 ENDCG
 } }
}
