Shader "Hidden/TrainDisplay" {
 // The web version's finishing pass (public/last-train-look.js): contact shading, bloom and a film curve.
 // Passes: 0 shrink, 1 grow, 2 contact shading, 3 finish.
 Properties { _MainTex("Scene",2D)="black"{} }
 CGINCLUDE
 #include "UnityCG.cginc"
 sampler2D _MainTex,_Bloom,_Nook,_Far;
 float4 _MainTex_TexelSize,_Lens,_Size,_Tint;
 float _First,_Haze,_Vignette,_Clock;
 float3 Dim(float2 v){
    float3 c=min(tex2D(_MainTex,v).rgb,6);
    return _First>.5?c*smoothstep(.82,1.5,max(c.r,max(c.g,c.b))):c;
 }
 float4 shrink(v2f_img i):SV_Target{
    float2 v=i.uv,p=abs(_MainTex_TexelSize.xy);
    float3 c=Dim(v)*.25;
    c+=(Dim(v+p)+Dim(v+p*float2(-1,1))+Dim(v+p*float2(1,-1))+Dim(v-p))*.125;
    c+=(Dim(v+p*float2(2,0))+Dim(v-p*float2(2,0))+Dim(v+p*float2(0,2))+Dim(v-p*float2(0,2)))*.0625;
    return float4(c,1);
 }
 float4 grow(v2f_img i):SV_Target{
    float2 v=i.uv,p=abs(_MainTex_TexelSize.xy);
    float3 c=tex2D(_MainTex,v).rgb*4;
    c+=tex2D(_MainTex,v+p).rgb+tex2D(_MainTex,v-p).rgb+tex2D(_MainTex,v+p*float2(1,-1)).rgb+tex2D(_MainTex,v+p*float2(-1,1)).rgb;
    c+=2*(tex2D(_MainTex,v+p*float2(1,0)).rgb+tex2D(_MainTex,v-p*float2(1,0)).rgb+tex2D(_MainTex,v+p*float2(0,1)).rgb+tex2D(_MainTex,v-p*float2(0,1)).rgb);
    return float4(c/16*.82,1);
 }
 // _Lens.xy: half the picture's width and height one metre away.
 // Read the middle of a texel, so a half-size pass never falls between two of them.
 float3 At(float2 v){v=(floor(v*_Size.xy+.01)+.5)/_Size.xy;float d=tex2Dlod(_Far,float4(v,0,0)).r;return float3((v*2-1)*_Lens.xy*d,-d);}
 float4 nook(v2f_img i):SV_Target{
    float2 v=i.uv,e=1/_Size.xy;
    float3 p=At(v);
    if(p.z<-40)return 1;
    float3 r=At(v+float2(e.x,0))-p,l=p-At(v-float2(e.x,0)),t=At(v+float2(0,e.y))-p,b=p-At(v-float2(0,e.y));
    float3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
    float2 cell=floor(v*_Size.xy*.5)+.5;
    float turn=frac(52.9829189*frac(dot(cell,float2(.06711056,.00583715))))*6.2832,sum=0,R=.34,w=R/_Lens.y*.5/-p.z;
    [unroll] for(int k=0;k<10;k++){
       float near=(k+.5)/10,a=k*2.4+turn;
       float3 d=At(v+float2(cos(a)*_Size.y/_Size.x,sin(a))*w*near)-p;
       float q=dot(d,d);
       sum+=max(0,dot(n,d)-.00144*-p.z)/(q+.008)*max(0,1-q/(R*R));
    }
    return saturate(1-sum*.062);
 }
 float3 finished(float2 v){
    float3 c=tex2D(_MainTex,v).rgb;
    float2 px=1/_Size.xy;
    float m=tex2D(_Far,v).r,o=tex2D(_Nook,v+px).r+tex2D(_Nook,v-px).r+tex2D(_Nook,v+px*float2(1,-1)).r+tex2D(_Nook,v+px*float2(-1,1)).r;
    c*=lerp(float3(.30,.27,.42),1,pow(max(o*.25,1e-4),1.25));
    c=lerp(c,_Tint.rgb,_Haze*smoothstep(7,26,m)*step(m,60));
    c+=tex2D(_Bloom,v).rgb*.16;
    float3 h=max(c-.62,0);
    c=min(c,.62)+h/(1+h/.38);                         // highlights roll off instead of clipping
    float l=dot(c,float3(.2126,.7152,.0722));
    c=lerp(l,c,1.05);
    c=max(lerp(.18,c,1.04),0);
    c*=lerp(float3(.94,.98,1.07),float3(1.03,1,.965),smoothstep(.02,.45,l)); // cool shade, warm light
    float2 q=(v-.5)*float2(min(_Size.x/_Size.y,1.8)/1.8,1);
    c*=1-_Vignette*smoothstep(.32,.86,length(q)*1.18);
    c=c<=.0031308?c*12.92:1.055*pow(max(c,.0031308),1/2.4)-.055;
    float g=frac(sin(dot(floor(v*_Size.xy)+.5+_Clock,float2(12.9898,78.233)))*43758.5453);
    return saturate(c+(g-.5)*.014);
 }
 float3 dark(float3 c){return c<=.04045?c/12.92:pow((c+.055)/1.055,2.4);}
 float4 finish(v2f_img i):SV_Target{
    float3 c=finished(i.uv);
    #ifndef UNITY_COLORSPACE_GAMMA
    // IMGUI brightens a texture once as it draws and the screen does it again, so step back twice.
    #if defined(TRAIN_WEB_CANVAS)
    // The browser canvas only applies a single display conversion.
    c=dark(c);
    #else
    c=dark(dark(c));
    #endif
    #endif
    return float4(c,1);
 }
 ENDCG
 SubShader { Cull Off ZWrite Off ZTest Always
  Pass { CGPROGRAM
  #pragma vertex vert_img
  #pragma fragment shrink
  ENDCG }
  Pass { Blend One One
  CGPROGRAM
  #pragma vertex vert_img
  #pragma fragment grow
  ENDCG }
  Pass { CGPROGRAM
  #pragma vertex vert_img
  #pragma fragment nook
  #pragma target 3.0
  ENDCG }
  Pass { CGPROGRAM
  #pragma vertex vert_img
  #pragma fragment finish
  #pragma target 3.0
  ENDCG }
 }
}
