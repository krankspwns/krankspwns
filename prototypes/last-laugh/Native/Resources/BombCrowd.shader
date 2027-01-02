// The audience and the city behind it: one mesh, bounced here. Lit windows twinkle.
Shader "Party/BombCrowd" {
 Properties { _Cheer("Cheer, beat",Vector)=(0,0,0,0) }
 SubShader {
 Tags { "RenderType"="Opaque" }
 Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 #pragma multi_compile _ PARTY_NIGHT
 float _NightFloor;
 float4 _Cheer;
 struct Seat { float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 act:TEXCOORD0; };
 struct Face { float4 pos:SV_POSITION; half3 color:TEXCOORD0; };
 // All the work is per corner. Nothing is left to do per pixel.
 Face vert(Seat i) {
    Face o;
    float own=_Cheer.y*(.85+.3*frac(i.act.x*7.3))+i.act.x*6.283;
    float live=max(0,i.act.y)*_Cheer.x;
    float hop=abs(sin(own));
    float4 at=i.vertex;
    at.y+=live*(.42*hop+i.color.a*.5*(.6+.4*sin(own*2)));
    o.pos=UnityObjectToClipPos(at);
    half3 light=.52+.52*saturate(dot(i.normal,normalize(float3(-.46,.8,-.64))))+.14*i.normal.y;
    // Lights glow on their own and twinkle.
    light=i.act.y<0?(.85+.35*sin(own*.6)).xxx:light;
    o.color=i.color.rgb*light;
 #ifdef PARTY_NIGHT
    o.color*=i.act.y<0?lerp(.04,1,_NightFloor):_NightFloor;
 #endif
    return o;
 }
 half4 frag(Face i):SV_Target { return half4(i.color,1); }
 ENDCG
 } }
}
