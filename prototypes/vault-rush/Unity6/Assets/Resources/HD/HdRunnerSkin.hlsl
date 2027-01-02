// The web game's avatar surface: painted colour, bump and glow maps, and woven, knitted or forged cloth
// (public/avatars3d/fabric.js), lit the same way as everything else in the HD map.
#include "HdCommon.hlsl"
CBUFFER_START(UnityPerMaterial)
  float4 _Emit,_Scarf;float _Metal,_Rough,_Bump,_Glow,_Solid,_Laid,_Cull;
CBUFFER_END
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
TEXTURE2D(_BaseMap); SAMPLER(sampler_BaseMap); TEXTURE2D(_BumpMap); SAMPLER(sampler_BumpMap); TEXTURE2D(_GlowMap); SAMPLER(sampler_GlowMap);
Texture2DArray _HdCloth; SAMPLER(sampler_HdCloth);
// cloth is where a point lies on its fabric and which fabric it is. rest is the spot before the body moved.
struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; float3 cloth:TEXCOORD1; float3 rest:TEXCOORD2; float3 side:TEXCOORD3; };
struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float4 c:TEXCOORD2; float2 uv:TEXCOORD3; float3 cloth:TEXCOORD4; float3 rest:TEXCOORD5; float3 side:TEXCOORD6; };
Spot Vert(Corner i){
   Spot o;float3 world=TransformObjectToWorld(i.pos);o.w=Web(world);o.n=Web(TransformObjectToWorldNormal(i.normal));
   o.c=i.tint;o.uv=i.uv;o.cloth=i.cloth;o.rest=i.rest;o.side=i.side;o.clip=TransformWorldToHClip(world);return o;
}
static const float ClothTint[12]={.2,.42,.3,.42,.32,.5,.5,.3,.06,.12,.2,.16};
static const float ClothRough[12]={.86,.88,.46,.95,.96,.8,.55,.7,.3,.36,-.4,-.4};
static const float ClothFuzz[12]={.25,.2,0.,.5,.55,.1,0.,.15,0.,.3,0.,0.};
float4 Thread(float2 dx,float2 dy,float2 at,float kind,float3 across,float3 along){
   float3 t=_HdCloth.SampleGrad(sampler_HdCloth,float3(at,kind),dx,dy).xyz*2.-1.;
   float3 a=across*dx.x+along*dy.x,b=across*dx.y+along*dy.y;float size=max(dot(a,a),dot(b,b));
   return float4((a*t.x+b*t.y)*(size>0.?rsqrt(size):0.),t.z);
}
float4 Shade(Spot i,bool front){
   float4 base=i.c*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);float3 c=base.rgb;
   float3 N=normalize(i.n)*(front?1.:-1.),V=normalize(HdCamera()-i.w),n=N,emit=_Emit.rgb;float rough=_Rough;
   float3 px=ddx(i.w),py=ddy(i.w);
   // Screens count rows from the top or the bottom depending on the graphics system, so ask which way round this is.
   float hand=dot(px,cross(py,N))<0.?-1.:1.;
   if(_Bump>0.){
      float2 st=float2(i.uv.x,-i.uv.y),s0=ddx(st),s1=ddy(st);float3 q1=cross(py,N),q0=cross(N,px),T=(q1*s0.x+q0*s1.x)*hand,B=(q1*s0.y+q0*s1.y)*hand;
      float d=max(dot(T,T),dot(B,B)),k=d==0.?0.:rsqrt(d);float3 m=SAMPLE_TEXTURE2D(_BumpMap,sampler_BumpMap,i.uv).xyz*2.-1.;m.xy*=_Bump;
      n=normalize(T*k*m.x+B*k*m.y+N*m.z);
   }
   if(_Glow>0.)emit*=SAMPLE_TEXTURE2D(_GlowMap,sampler_GlowMap,i.uv).rgb;
   float2 cx=ddx(i.cloth.xy),cy=ddy(i.cloth.xy);float3 rx=ddx(i.rest),ry=ddy(i.rest);
   float kind=_Solid>-.5?_Solid:_Laid>.5?floor(i.cloth.z+.5):-1.;
   float3 across=cross(py,n)*hand,along=cross(n,px)*hand;
   if(kind>-.5){
      float4 bump=0.;int k=(int)kind;
      if(_Solid>-.5){
         float3 at=i.rest*6.25,ax=rx*6.25,ay=ry*6.25,w=pow(abs(normalize(i.side)),8.);w/=w.x+w.y+w.z;
         if(w.x>.04)bump+=w.x*Thread(ax.zy,ay.zy,at.zy,kind,across,along);
         if(w.y>.04)bump+=w.y*Thread(ax.xz,ay.xz,at.xz,kind,across,along);
         if(w.z>.04)bump+=w.z*Thread(ax.xy,ay.xy,at.xy,kind,across,along);
      }else bump=Thread(cx,cy,i.cloth.xy,kind,across,along);
      n=normalize(n+bump.xyz);
      float edge=1.-saturate(dot(n,V));c*=1.+bump.w*ClothTint[k]*1.6;c=lerp(c,c*1.5+.035,edge*edge*ClothFuzz[k]);
      rough=ClothRough[k]>0.?ClothRough[k]-bump.w*.12:clamp(rough+bump.w*ClothRough[k],.12,1.);
   }else if(_Scarf.w>.5){
      // The scarf is painted into the animal's own skin. Find it by place and colour, and knit it.
      float3 r=i.rest;float round2=max(dot(r.xz,r.xz),.001);
      float knit=smoothstep(.93,.985,dot(normalize(c+.001),normalize(_Scarf.rgb+.001)))*smoothstep(.455,.475,r.y)*(1.-smoothstep(.585,.61,r.y))*(1.-smoothstep(.058,.068,round2));
      if(knit>.01){
         float2 at=float2(atan2(r.x,r.z)*1.11408,r.y*6.25),dx=float2((r.z*rx.x-r.x*rx.z)/round2*1.11408,rx.y*6.25),dy=float2((r.z*ry.x-r.x*ry.z)/round2*1.11408,ry.y*6.25);
         float4 t=Thread(dx,dy,at,3.,across,along);n=normalize(n+t.xyz*knit);c*=1.+t.w*.67*knit;
      }
   }
   float3 b1=max(abs(ddx(N)),abs(ddy(N)));rough=min(max(rough,.0525)+max(b1.x,max(b1.y,b1.z)),1.);
   if(_HdStudio>.5)return float4(saturate(Studio(c,n,rough,_Metal)+emit),base.a);
   Light key=GetMainLight(TransformWorldToShadowCoord(Web(i.w)));
   float3 H=normalize(_HdSun.xyz+V),sun=_HdSunColor.rgb/.86*key.shadowAttenuation;float nl=max(dot(n,_HdSun.xyz),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);
   float3 f0=lerp(.04,c,_Metal),matte=c*(1.-_Metal);float a2=rough*rough;a2*=a2;float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
   float3 F=f0+(1.-f0)*pow(1.-vh,5.),E=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
   float3 o=sun*nl*(matte*.3183+F*D*G)+matte*(lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.207+SkyAt(float3(n.x,abs(n.y)*.5+.3,n.z),7.)*.68)+SkyAt(reflect(-V,n),lerp(0.,8.,rough))*E*.68+emit;
   return float4(Fogged(Film(o),i.w),base.a);
}
