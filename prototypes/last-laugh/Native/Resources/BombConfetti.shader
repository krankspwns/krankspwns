// Paper scraps falling over the winner.
Shader "Party/BombConfetti" {
 Properties { _Age("Age",Float)=0 _Show("Size",Float)=1 }
 SubShader {
 Tags { "Queue"="Geometry+10" "RenderType"="Opaque" }
 Pass {
 Cull Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float _Age, _Show;
 struct Scrap { float4 vertex:POSITION; float3 how:NORMAL; float4 color:COLOR; float2 seed:TEXCOORD0; };
 struct Bit { float4 pos:SV_POSITION; half3 color:TEXCOORD0; };
 Bit vert(Scrap i) {
    Bit o;
    float fall=frac(i.seed.y+_Age*i.how.x), turn=_Age*i.how.y+i.seed.y*40;
    float2 p=i.vertex.xy*_Show;
    p.y*=cos(turn*1.3);
    float s=sin(turn*.5), c=cos(turn*.5);
    p=float2(p.x*c-p.y*s,p.x*s+p.y*c);
    p+=float2(i.seed.x+i.how.z*sin(turn*.7),3.9-fall*3.3);
    o.pos=UnityObjectToClipPos(float4(p,0,1));
    o.color=i.color.rgb*(.75+.25*cos(turn*1.3));
    return o;
 }
 half4 frag(Bit i):SV_Target { return half4(i.color,1); }
 ENDCG
 } }
}
