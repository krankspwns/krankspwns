Shader "Party/StudioFigure" {
 // The web's avatar studio (public/avatars3d/studio.js and fabric.js): painted colour, bump and glow maps,
 // woven cloth and a physical shine, under its four lamps, sky light and recorded reflections.
 // The picture is stored in screen tones with its colour multiplied by its coverage, like the web canvas.
 Properties { _MainTex("Base",2D)="white"{} _BumpMap("Bump",2D)="bump"{} _GlowMap("Glow",2D)="white"{} _Emit("Emission",Vector)=(0,0,0,0) _Scarf("Scarf",Vector)=(0,0,0,0)
   _Metal("Metal",Float)=0 _Rough("Roughness",Float)=.7 _Bump("Bump depth",Float)=0 _Glow("Glow map",Float)=0 _Solid("Cloth",Float)=-1 _Laid("Laid cloth",Float)=0 _Cull("Cull",Float)=2
   _Src("Source",Float)=1 _Dst("Destination",Float)=0 _Write("Depth write",Float)=1 }
 SubShader { Tags{"RenderType"="Opaque" "Queue"="Geometry"} Pass {
 Cull [_Cull]
 Blend One [_Dst]
 ZWrite [_Write]
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma target 3.5
 #include "UnityCG.cginc"
 sampler2D _MainTex,_BumpMap,_GlowMap,_StudioProbe;
 UNITY_DECLARE_TEX2DARRAY(_TrainCloth);
 float4 _Emit,_Scarf,_StudioSH[9],_StudioSky,_StudioGround,_StudioLamp[4],_StudioWay[4],_StudioEye; float _StudioEnv,_Metal,_Rough,_Bump,_Glow,_Solid,_Laid,_Dst;
 struct Corner { float4 vertex:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; float3 cloth:TEXCOORD1; float3 rest:TEXCOORD2; float3 side:TEXCOORD3; };
 struct Spot { float4 pos:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float4 c:TEXCOORD2; float2 uv:TEXCOORD3; float3 cloth:TEXCOORD4; float3 rest:TEXCOORD5; float3 side:TEXCOORD6; };
 float3 Web(float3 p){return float3(p.x,p.y,-p.z);}
 Spot vert(Corner i){
    Spot o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.w=Web(mul(unity_ObjectToWorld,i.vertex).xyz);o.n=Web(UnityObjectToWorldNormal(i.normal));
    o.c=i.tint;o.uv=i.uv;o.cloth=i.cloth;o.rest=i.rest;o.side=i.side;
    return o;
 }
 static const float ClothTint[12]={.2,.42,.3,.42,.32,.5,.5,.3,.06,.12,.2,.16};
 static const float ClothRough[12]={.86,.88,.46,.95,.96,.8,.55,.7,.3,.36,-.4,-.4};
 static const float ClothFuzz[12]={.25,.2,0,.5,.55,.1,0,.15,0,.3,0,0};
 float4 Thread(float2 dx,float2 dy,float2 at,float kind,float3 across,float3 along){
    float3 t=_TrainCloth.SampleGrad(sampler_TrainCloth,float3(at,kind),dx,dy).xyz*2-1;
    float3 a=across*dx.x+along*dy.x,b=across*dx.y+along*dy.y;
    float size=max(dot(a,a),dot(b,b));
    return float4((a*t.x+b*t.y)*(size>0?rsqrt(size):0),t.z);
 }
 float3 Room(float3 d,float level){
    d=normalize(d);
    return tex2Dlod(_StudioProbe,float4(atan2(d.x,d.z)/6.2831853,1-acos(clamp(d.y,-1,1))/3.1415927,0,level)).rgb*_StudioEnv;
 }
 float3 Soft(float3 n){
    float3 c=_StudioSH[0].rgb*.282095+.488603*(_StudioSH[1].rgb*n.y+_StudioSH[2].rgb*n.z+_StudioSH[3].rgb*n.x);
    c+=1.092548*(_StudioSH[4].rgb*n.x*n.y+_StudioSH[5].rgb*n.y*n.z+_StudioSH[7].rgb*n.x*n.z);
    c+=.315392*_StudioSH[6].rgb*(3*n.z*n.z-1)+.546274*_StudioSH[8].rgb*(n.x*n.x-n.y*n.y);
    return max(c,0)*_StudioEnv;
 }
 float3 Lamp(float3 colour,float3 l,float3 n,float3 v,float nv,float3 matte,float3 f0,float rough){
    float nl=saturate(dot(n,l));
    float3 h=normalize(l+v);
    float nh=saturate(dot(n,h)),vh=saturate(dot(v,h)),a2=rough*rough;
    a2*=a2;
    float d=nh*nh*(a2-1)+1,D=a2/(3.1415927*d*d);
    float G=.5/max(nl*sqrt(nv*nv*(1-a2)+a2)+nv*sqrt(nl*nl*(1-a2)+a2),1e-6);
    float3 F=f0+(1-f0)*exp2((-5.55473*vh-6.98316)*vh);
    return colour*nl*(matte*.3183099+F*D*G);
 }
 float3 Lit(float3 c,float metal,float rough,float3 n,float3 v){
    float3 f0=lerp(.04,c,metal),matte=c*(1-metal),o=0;
    float nv=saturate(dot(n,v));
    for(int k=0;k<4;k++)o+=Lamp(_StudioLamp[k].rgb,_StudioWay[k].xyz,n,v,nv,matte,f0,rough);
    float4 r=rough*float4(-1,-.0275,-.572,.022)+float4(1,.0425,1.04,-.04);
    float2 ab=float2(-1.04,1.04)*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.zw;
    float3 once=f0*ab.x+ab.y,average=f0+(1-f0)*.047619;
    float missing=1-ab.x-ab.y;
    float3 again=once*average/(1-missing*average)*missing,total=once+again,around=Soft(n);
    o+=matte*.3183099*lerp(_StudioGround.rgb,_StudioSky.rgb,n.y*.5+.5);
    o+=Room(lerp(reflect(-v,n),n,rough*rough),rough*5)*once+again*around;
    return o+matte*(1-max(total.r,max(total.g,total.b)))*around;
 }
 float4 frag(Spot i,bool front:SV_IsFrontFace):SV_Target{
    float4 base=i.c*tex2D(_MainTex,i.uv);
    float3 c=base.rgb,V=_StudioEye.xyz,N=normalize(i.n);
    if(dot(N,V)<0&&!front)N=-N;
    float3 n=N,emit=_Emit.rgb,px=ddx(i.w),py=ddy(i.w);
    float rough=_Rough,hand=dot(px,cross(py,N))<0?-1:1;
    if(_Bump>0){
       float2 st=float2(i.uv.x,-i.uv.y),s0=ddx(st),s1=ddy(st);
       float3 q1=cross(py,N),q0=cross(N,px),T=(q1*s0.x+q0*s1.x)*hand,B=(q1*s0.y+q0*s1.y)*hand;
       float d=max(dot(T,T),dot(B,B)),k=d==0?0:rsqrt(d);
       float3 m=tex2D(_BumpMap,i.uv).xyz*2-1;
       m.xy*=_Bump;
       n=normalize(T*k*m.x+B*k*m.y+N*m.z);
    }
    if(_Glow>0)emit*=tex2D(_GlowMap,i.uv).rgb;
    float2 cx=ddx(i.cloth.xy),cy=ddy(i.cloth.xy);
    float3 rx=ddx(i.rest),ry=ddy(i.rest),across=cross(py,n)*hand,along=cross(n,px)*hand;
    float kind=_Solid>-.5?_Solid:_Laid>.5?floor(i.cloth.z+.5):-1;
    if(kind>-.5){
       float4 bump=0;
       int k=(int)kind;
       if(_Solid>-.5){
          float3 at=i.rest*6.25,ax=rx*6.25,ay=ry*6.25,w=pow(abs(normalize(i.side)),8);
          w/=w.x+w.y+w.z;
          bump=w.x*Thread(ax.zy,ay.zy,at.zy,kind,across,along)+w.y*Thread(ax.xz,ay.xz,at.xz,kind,across,along)+w.z*Thread(ax.xy,ay.xy,at.xy,kind,across,along);
       }else bump=Thread(cx,cy,i.cloth.xy,kind,across,along);
       n=normalize(n+bump.xyz);
       float edge=1-saturate(dot(n,V));
       c*=1+bump.w*ClothTint[k]*1.6;
       c=lerp(c,c*1.5+.035,edge*edge*ClothFuzz[k]);
       rough=ClothRough[k]>0?ClothRough[k]-bump.w*.12:clamp(rough+bump.w*ClothRough[k],.12,1);
    }else if(_Scarf.w>.5){
       float3 r=i.rest;
       float ring=max(dot(r.xz,r.xz),.001);
       float knit=smoothstep(.93,.985,dot(normalize(c+.001),normalize(_Scarf.rgb+.001)))*smoothstep(.455,.475,r.y)*(1-smoothstep(.585,.61,r.y))*(1-smoothstep(.058,.068,ring));
       float2 at=float2(atan2(r.x,r.z)*1.11408,r.y*6.25),dx=float2((r.z*rx.x-r.x*rx.z)/ring*1.11408,rx.y*6.25),dy=float2((r.z*ry.x-r.x*ry.z)/ring*1.11408,ry.y*6.25);
       float4 t=Thread(dx,dy,at,3,across,along);
       n=normalize(n+t.xyz*knit);
       c*=1+t.w*.67*knit;
    }
    float3 bend=max(abs(ddx(N)),abs(ddy(N)));
    rough=min(max(rough,.0525)+max(bend.x,max(bend.y,bend.z)),1);
    float a=_Dst>.5?saturate(base.a):1;
    return float4(max(1.055*pow(max(saturate(Lit(c,_Metal,rough,n,V)+emit),0),.41666666)-.055,0)*a,a);
 }
 ENDCG
 } }
}
