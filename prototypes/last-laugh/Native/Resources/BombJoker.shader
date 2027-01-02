// The Jester Bomb. Vertex alpha is polish, uv.x is how far a part lights itself
// and uv.y marks the shell, which burns red from inside when it is about to blow.
Shader "Party/BombJoker" {
 Properties {
    _Beat("Pulse",Range(0,1))=0 _Heat("Red hot",Range(0,1))=0
    _Rim("Rim light",Color)=(0,0,0,1) _Core("Core",Color)=(1,.27,.07,1) _Ember("Ember",Color)=(.8,.02,.03,1)
 }
 SubShader { Pass {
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
 float _Beat,_Heat;
 float4 _Core,_Ember,_Rim;
 struct Clay { float4 vertex:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 uv:TEXCOORD0; };
 struct Surface { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; float4 color:TEXCOORD2; float2 glow:TEXCOORD3; };
 Surface vert(Clay i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    o.color=i.color;o.glow=i.uv;
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float3 n=normalize(i.n),v=normalize(i.v),key=normalize(float3(-.46,.8,-.64));
    float facing=saturate(dot(n,v));
    // Lit like everything else in the arena.
    float3 r=reflect(-v,n);
    float band=smoothstep(.7,.76,r.y)-smoothstep(.76,.86,r.y);
    float3 shine=i.color.a*(pow(saturate(dot(n,normalize(key+v))),32)+band*.42+pow(1-facing,4)*.2)*float3(1,.86,.59);
    float3 color=i.color.rgb*(.44+.69*saturate(dot(key,n))+.18*n.y);
    // A rim in the colour of its mood lifts the black shell off a dark background.
    color+=i.glow.y*_Rim.rgb*pow(1-facing,2.2);
    // The bomb lights its own hat from below.
    color+=_Heat*_Ember.rgb*(.15+.55*_Beat)*saturate(.25-n.y);
    // The shell: dark embers at the rim, white heat swelling out of the middle.
    float3 hot=lerp(_Ember.rgb,_Core.rgb,pow(facing,3)*(.25+.75*_Beat))*(.75+.5*_Beat);
    color=lerp(color,hot,_Heat*i.glow.y)+shine*(1-.55*_Heat*i.glow.y);
    color=lerp(color,i.color.rgb*(1+.35*_Beat),i.glow.x);
 #ifdef PARTY_NIGHT
    color=Night(color,_WorldSpaceCameraPos-i.v);
 #endif
    return float4(color,1);
 }
 ENDCG
 } }
}
