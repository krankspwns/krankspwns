Shader "LastTrain/Baked" {
 // The web rooms bake their light into the atlases, so they draw unlit. Varnish and brass pick up the
 // recorded room, lamps glow past white for the bloom, and dark floors mirror the scene above them.
 Properties { _MainTex("Atlas",2D)="white"{} _Color("Tint",Color)=(1,1,1,1) _Sheen("Reflection",Range(0,1))=0 _Edge("Edge reflection",Range(0,1))=0 _Glow("Glow",Range(1,3))=1 _Wet("Floor mirror",Range(0,1))=0 _Floor("Floor height",Float)=0 _Fogged("Fog",Range(0,1))=1 }
 SubShader { Tags{"RenderType"="Opaque" "Queue"="Geometry"} Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma target 3.0
 #include "TrainLight.cginc"
 sampler2D _MainTex,_TrainMirrorMap; float4 _MainTex_ST; float4 _Color; float _Sheen,_Edge,_Glow,_Wet,_Floor,_Fogged,_TrainMirrorOn;
 float4x4 _TrainMirror;
 struct Surface { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; float3 n:TEXCOORD1; float4 w:TEXCOORD2; };
 Surface vert(appdata_base i) {
    Surface o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.uv=TRANSFORM_TEX(i.texcoord,_MainTex);
    o.n=UnityObjectToWorldNormal(i.normal);
    o.w=float4(mul(unity_ObjectToWorld,i.vertex).xyz,-UnityObjectToViewPos(i.vertex.xyz).z);
    return o;
 }
 float4 frag(Surface i):SV_Target {
    float3 base=tex2D(_MainTex,i.uv).rgb*_Color.rgb,c=base*_Glow,n=normalize(i.n),v=normalize(_WorldSpaceCameraPos-i.w.xyz);
    if(_Sheen>0){
       float3 room=TrainRoom(TrainWeb(reflect(-v,n)),.8);
       c+=room*(_Sheen+_Edge*pow(1-saturate(abs(dot(n,v))),3));
    }
    if(_Wet*_TrainMirrorOn>0&&n.y>.8&&i.w.y<_Floor+.05&&i.w.y>_Floor-.06){
       // Pale snow and paint stay matte. Dark varnish shines.
       float tone=dot(base,float3(.3,.6,.1)),shine=(1-smoothstep(.22,.62,tone))*_Wet;
       float4 q=mul(_TrainMirror,float4(i.w.xyz,1));
       float2 u=q.xy/q.w*.5+.5+(tone-.12)*.03*float2(1,2);
       float level=2.1-shine*.9;
       float3 r=tex2Dlod(_TrainMirrorMap,float4(u,0,level)).rgb*.5+tex2Dlod(_TrainMirrorMap,float4(u+float2(0,.011),0,level+.6)).rgb*.3+tex2Dlod(_TrainMirrorMap,float4(u-float2(0,.016),0,level+1.2)).rgb*.2;
       float f=.05+.95*pow(1-saturate(v.y),4);
       c=lerp(c,c*.72+r,clamp(f*1.15,0,.62)*shine);
    }
    return float4(lerp(c,TrainFogged(c,i.w.w),_Fogged),1);
 }
 ENDCG
 } }
}
