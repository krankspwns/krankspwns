Shader "LastTrain/Soft" {
 // Unlit, transparent and depth-tested without writing depth: light pools, snow, steam, halos and the
 // painted mountain layers. _Add chooses additive light (1) or ordinary alpha blending (0).
 Properties { _MainTex("Texture",2D)="white"{} _Color("Tint",Color)=(1,1,1,1) _Add("Additive",Range(0,1))=0 _Web("Blend as display colour",Range(0,1))=0
   [Enum(UnityEngine.Rendering.BlendMode)] _Src("Source",Float)=5 [Enum(UnityEngine.Rendering.BlendMode)] _Dst("Destination",Float)=10 }
 SubShader { Tags{"RenderType"="Transparent" "Queue"="Transparent" "IgnoreProjector"="True"} Pass {
 Blend [_Src] [_Dst]
 ZWrite Off
 Cull Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _MainTex; float4 _MainTex_ST; float4 _Color; float _Add,_Web;
 struct Surface { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float4 tint:COLOR; };
 Surface vert(appdata_full i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.uv=TRANSFORM_TEX(i.texcoord,_MainTex);
    o.tint=i.color*_Color;
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float4 t=tex2D(_MainTex,i.uv)*i.tint;
    // The web adds these glows in display colour, where a faint one stays faint.
    t.a=lerp(t.a,pow(saturate(t.a),2.2),_Web);
    return _Add>.5?float4(t.rgb*t.a,t.a):t;
 }
 ENDCG
 } }
}
