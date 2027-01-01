Shader "LastTrain/Moon" {
 // The moon that tells the truth, from public/last-train-moon.js: grey rock, a shadow sliding across,
 // then cracks of fire for a Saboteur or ribbons of green for the good team.
 Properties { _MainTex("Rock",2D)="gray"{} _Shade("Shadow",Float)=0 _Turn("Truth",Float)=0 _Bad("Saboteur",Float)=0 _Clock("Time",Float)=0 }
 SubShader { Tags{"RenderType"="Transparent" "Queue"="Transparent" "IgnoreProjector"="True"} Pass {
 ZWrite Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma target 3.0
 #include "UnityCG.cginc"
 sampler2D _MainTex; float _Shade,_Turn,_Bad,_Clock;
 struct Spot { float4 pos:SV_POSITION; float3 n:TEXCOORD0; float3 o:TEXCOORD1; float2 uv:TEXCOORD2; };
 Spot vert(appdata_base i){
    Spot s;
    s.pos=UnityObjectToClipPos(i.vertex);
    s.n=mul((float3x3)UNITY_MATRIX_V,UnityObjectToWorldNormal(i.normal));
    s.o=float3(i.vertex.xy,-i.vertex.z);s.uv=i.texcoord.xy;
    return s;
 }
 float hash(float3 p){p=frac(p*.3183+.1);p*=17;return frac(p.x*p.y*p.z*(p.x+p.y+p.z));}
 float grain(float3 p){
    float3 i=floor(p),f=frac(p);f=f*f*(3-2*f);
    return lerp(lerp(lerp(hash(i),hash(i+float3(1,0,0)),f.x),lerp(hash(i+float3(0,1,0)),hash(i+float3(1,1,0)),f.x),f.y),
       lerp(lerp(hash(i+float3(0,0,1)),hash(i+float3(1,0,1)),f.x),lerp(hash(i+float3(0,1,1)),hash(i+float3(1,1,1)),f.x),f.y),f.z);
 }
 float ease(float a,float b,float x){x=saturate((x-a)/(b-a));return x*x*(3-2*x);}
 float4 frag(Spot s):SV_Target{
    float3 n=normalize(s.n),o=s.o,rock=tex2D(_MainTex,s.uv).rgb;
    float bright=dot(rock,.33),far=length(n.xy),edge=pow(far,5),lit=ease(-.35,.9,dot(n,normalize(float3(-.5,.55,.7))));
    float covered=ease(1.16,.8,length(n.xy-float2(2.3,-.7)*(1-_Shade)));
    float3 grey=rock*float3(.86,.88,1)*(.1+1.05*lit);
    grey=lerp(grey,float3(.012,.012,.03)+float3(.5,.55,.8)*pow(far,16)*.55,covered*.985);
    float a=grain(o*4.2+3),b=grain(o*9.5+a*2.2),crack=pow(saturate(1-abs(a*.62+b*.38-.5)*2),22),pulse=.8+.2*sin(_Clock*1.7+a*9);
    float3 blood=lerp(float3(.13,0,.015),float3(1,.085,.07),ease(.25,.95,bright)*(.45+.55*lit));
    blood+=float3(1.25,.43,.08)*crack*pulse+float3(.95,.06,.08)*edge*.7;
    float ribbon=ease(.45,.9,grain(float3(o.x*1.6,o.y*5.5+a*1.4,o.z*1.6+_Clock*.12)));
    float3 jade=lerp(float3(0,.12,.1),float3(.12,.92,.5),ease(.28,.95,bright)*(.42+.58*lit));
    jade+=float3(.75,.95,.42)*ribbon*.55+float3(.3,1,.7)*edge*.75;
    float front=_Turn*1.5,told=ease(front,front-.32,far+(b-.5)*.3),q=(far-front+.1)*9;
    float3 c=lerp(grey,lerp(jade,blood,_Bad),told);
    c+=lerp(float3(.75,1,.85),float3(1,.62,.3),_Bad)*exp(-q*q)*step(.001,_Turn)*(1-_Turn)*1.6;
    return float4(c,1);
 }
 ENDCG
 } }
}
