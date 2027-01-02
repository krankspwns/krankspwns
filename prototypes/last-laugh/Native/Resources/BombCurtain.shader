// A circus curtain: folds, sway and the bulge of whoever runs through it.
Shader "Party/BombCurtain" {
 Properties { _Push("Place, push, time, opacity",Vector)=(0,0,0,1) _Src("From",Float)=1 _Dst("Over",Float)=0 }
 SubShader {
 // Solid cloth is drawn with the scenery. BombCrowd.cs blends only a curtain in your way.
 Tags { "RenderType"="Opaque" }
 Pass {
 Cull Off
 ZWrite On
 Blend [_Src] [_Dst]
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 #pragma multi_compile _ PARTY_NIGHT
 #ifdef PARTY_NIGHT
 // Lights out: what is left of the light far away, and up to four pools of it (place, reach).
 float4 _NightSpots[4];
 float _NightFloor;
 float3 Night(float3 c,float3 at){
    float lit=0;
    for(int k=0;k<4;k++){float3 d=at-_NightSpots[k].xyz;lit=max(lit,1-smoothstep(.45,1,dot(d,d)/max(.01,_NightSpots[k].w*_NightSpots[k].w)));}
    return c*lerp(_NightFloor*float3(.8,.85,1.25),1,lit);
 }
 #endif
 float4 _Push;
 struct Cloth { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; float2 at:TEXCOORD2; };
 Cloth vert(float4 vertex:POSITION) {
    Cloth o;
    float x=vertex.x, low=1-vertex.y/2.5;
    // Folds, a slow sway and the bulge a runner makes.
    float near=(x-_Push.x)/.62, g=exp(-near*near), give=smoothstep(0,.62,low);
    float sway=.07*low*step(.0001,_Push.z);
    float z=.075*sin(x*13)+sway*sin(x*1.9+_Push.z*1.6)+_Push.y*g*give;
    float slope=.975*cos(x*13)+sway*1.9*cos(x*1.9+_Push.z*1.6)-_Push.y*give*g*2*near/.62;
    float3 at=float3(x,vertex.y+abs(_Push.y)*g*low*low*.55,z);
    o.pos=UnityObjectToClipPos(float4(at,1));
    o.n=UnityObjectToWorldNormal(normalize(float3(-slope,.1,1)));
    o.v=WorldSpaceViewDir(float4(at,1));
    o.at=float2(x,low);
    return o;
 }
 half4 frag(Cloth i):SV_Target {
    float3 n=normalize(i.n);
    n=dot(n,i.v)<0?-n:n;
    half light=.5+.6*saturate(dot(n,normalize(float3(-.46,.8,-.64))))+.16*n.y;
    half3 cloth=lerp(half3(.27,.004,.014),half3(.44,.009,.024),step(.5,frac(i.at.x*1.38+.25)));
    cloth=i.at.y>.93?half3(.72,.42,.06):cloth;
    cloth*=light*1.25;
 #ifdef PARTY_NIGHT
    cloth=Night(cloth,_WorldSpaceCameraPos-i.v);
 #endif
    return half4(cloth,_Push.w);
 }
 ENDCG
 } }
}
