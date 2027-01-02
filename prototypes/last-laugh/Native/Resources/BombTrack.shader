// A speed track: glowing arrows that run along a dark strip, the way it carries you.
Shader "Party/BombTrack" {
 Properties { _Flow("Run so far, way, warning, half length",Vector)=(0,1,0,9) }
 SubShader {
 Tags { "Queue"="Transparent" "RenderType"="Transparent" }
 Pass {
 ZWrite Off
 Blend SrcAlpha OneMinusSrcAlpha
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 float4 _Flow;
 struct Strip { float4 pos:SV_POSITION; float2 at:TEXCOORD0; };
 // at: across from -1 to 1, and along in metres.
 Strip vert(appdata_base i) { Strip o; o.pos=UnityObjectToClipPos(i.vertex); o.at=i.texcoord.xy; return o; }
 half4 frag(Strip i):SV_Target {
    float side=abs(i.at.x);
    // The tip of each arrow is in the middle and leads.
    float run=(i.at.y*_Flow.y+side*.85-_Flow.x)/1.7;
    float soft=clamp(fwidth(run),.001,.3);
    float f=frac(run);
    float arrow=smoothstep(0,soft,f)*(1-smoothstep(.42,.42+soft,f))*step(side,.86);
    // One bright edge all the way round, ends too.
    float end=_Flow.w-abs(i.at.y);
    arrow*=step(.22,end);
    float rim=max(smoothstep(.9,.93,side),1-smoothstep(.08,.11,end));
    half3 glow=_Flow.y>0?half3(.06,.8,1):half3(1,.16,.55);
    glow=lerp(glow,half3(1,.85,.1),_Flow.z);
    half3 c=lerp(half3(.035,.02,.09),glow,max(arrow,rim));
    return half4(c,1);
 }
 ENDCG
 } }
}
