// Clear things round a runner: a shield of hexagons, a block of ice and a ghost's
// glow. Bright at the rim and thin in the middle, so whoever is inside still shows.
Shader "Party/BombAura" {
 Properties {
    _Color("Body",Color)=(.3,.6,1,.2) _Rim("Rim",Color)=(.7,.9,1,.95)
    _Edge("Rim sharpness",Float)=2.4 _Hex("Hexagons",Range(0,1))=0 _Facet("Facets",Range(0,1))=0 _Hit("Struck",Range(0,1))=0
    _Write("Hides itself",Float)=0
 }
 SubShader {
 Tags { "Queue"="Transparent" "RenderType"="Transparent" }
 Pass {
 ZWrite [_Write]
 Blend SrcAlpha OneMinusSrcAlpha
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Color,_Rim;
 float _Edge,_Hex,_Facet,_Hit;
 struct Aura { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 v:TEXCOORD1; float3 at:TEXCOORD2; };
 Aura vert(appdata_base i) {
    Aura o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.v=WorldSpaceViewDir(i.vertex);
    o.at=i.vertex.xyz;
    return o;
 }
 // How near a point is to the edge of its hexagon, 0 in the middle and 1 on the line.
 float Cell(float2 p){
    const float2 s=float2(1,1.7320508);
    float4 c=floor(float4(p,p-float2(.5,1))/s.xyxy)+.5;
    float4 h=float4(p-c.xy*s,p-(c.zw+.5)*s);
    float2 q=abs(dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw);
    return saturate(max(dot(q,s*.5),q.x)*2);
 }
 float4 frag(Aura i):SV_Target {
    float3 n=normalize(i.n),v=normalize(i.v);
    float rim=pow(1-saturate(abs(dot(n,v))),_Edge);
    float3 d=normalize(i.at);
    float net=_Hex*smoothstep(.84,.97,Cell(float2(atan2(d.x,d.z)*2.2282,asin(clamp(d.y,-1,1))*2.6)))*(1-smoothstep(.75,.95,abs(d.y)));
    // Flat sides of ice each catch the light their own way.
    float side=_Facet*saturate(dot(n,normalize(float3(-.46,.8,-.64))));
    float k=saturate(rim+net*.55+side*.6+_Hit*.55);
    return lerp(_Color,_Rim,k);
 }
 ENDCG
 } }
}
