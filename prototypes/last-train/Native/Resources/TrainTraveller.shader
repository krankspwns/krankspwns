Shader "LastTrain/Traveller" {
 // The web version's avatar surface: painted colour, bump and glow maps, woven, knitted or forged
 // cloth (public/avatars3d/fabric.js) and a physical shine, lit by the room around it.
 Properties { _MainTex("Base",2D)="white"{} _Color("Tint",Color)=(1,1,1,1) _BumpMap("Bump",2D)="bump"{} _GlowMap("Glow",2D)="white"{} _Emit("Emission",Vector)=(0,0,0,0) _Scarf("Scarf",Vector)=(0,0,0,0)
   _Metal("Metal",Float)=0 _Rough("Roughness",Float)=.7 _Bump("Bump depth",Float)=0 _Glow("Glow map",Float)=0 _Solid("Cloth",Float)=-1 _Laid("Laid cloth",Float)=0 _Cull("Cull",Float)=2
   _Src("Source",Float)=1 _Dst("Destination",Float)=0 _Write("Depth write",Float)=1 }
 SubShader { Tags{"RenderType"="Opaque" "Queue"="Geometry"} Pass {
 Cull [_Cull]
 Blend [_Src] [_Dst]
 ZWrite [_Write]
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #pragma target 3.5
 #include "TrainLight.cginc"
 sampler2D _MainTex,_BumpMap,_GlowMap;
 UNITY_DECLARE_TEX2DARRAY(_TrainCloth);
 float4 _Color,_Emit,_Scarf; float _Metal,_Rough,_Bump,_Glow,_Solid,_Laid;
 // cloth is where a point lies on its fabric and which fabric it is. rest is the spot before the body moved.
 struct Corner { float4 vertex:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; float3 cloth:TEXCOORD1; float3 rest:TEXCOORD2; float3 side:TEXCOORD3; };
 struct Spot { float4 pos:SV_POSITION; float4 w:TEXCOORD0; float3 n:TEXCOORD1; float4 c:TEXCOORD2; float2 uv:TEXCOORD3; float3 cloth:TEXCOORD4; float3 rest:TEXCOORD5; float3 side:TEXCOORD6; };
 Spot vert(Corner i){
    Spot o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.w=float4(TrainWeb(mul(unity_ObjectToWorld,i.vertex).xyz),-UnityObjectToViewPos(i.vertex.xyz).z);
    o.n=TrainWeb(UnityObjectToWorldNormal(i.normal));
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
 float4 frag(Spot i,bool front:SV_IsFrontFace):SV_Target{
    float4 base=i.c*_Color*tex2D(_MainTex,i.uv);
    float3 c=base.rgb,eye=TrainWeb(_WorldSpaceCameraPos),V=normalize(eye-i.w.xyz),N=normalize(i.n);
    if(dot(N,V)<0&&!front)N=-N;
    float3 n=N,emit=_Emit.rgb,px=ddx(i.w.xyz),py=ddy(i.w.xyz);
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
       // The scarf is painted into the animal's own skin. Find it by place and colour, and knit it.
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
    float3 o=TrainLit(c,_Metal,rough,n,i.w.xyz,eye)+emit;
    return float4(TrainFogged(o,i.w.w),base.a);
 }
 ENDCG
 } }
}
