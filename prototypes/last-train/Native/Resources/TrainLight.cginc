// The light the web version's rooms throw on their travellers: what is baked into the walls, recorded
// from public/last-train-look.js, plus the scene's sky, sun and cool lamps. Everything here is in web
// axes (z towards the viewer), set once a frame by TrainLook.cs.
#ifndef TRAIN_LIGHT
#define TRAIN_LIGHT
#include "UnityCG.cginc"
float4 _TrainSH[9],_TrainSky,_TrainGround,_TrainSun,_TrainSunWay,_TrainCool,_TrainCoolWay,_TrainBlast,_TrainBlastAt,_TrainFog,_TrainFogRange;
float _TrainEnv;
sampler2D _TrainProbe;
float3 TrainWeb(float3 p){return float3(p.x,p.y,-p.z);}
// Direction to the recorded panorama. Level 0 is a mirror, 5 is fully rough.
float3 TrainRoom(float3 d,float level){
   d=normalize(d);
   float2 uv=float2(atan2(d.x,d.z)/6.2831853,1-acos(clamp(d.y,-1,1))/3.1415927);
   return tex2Dlod(_TrainProbe,float4(uv,0,level)).rgb*_TrainEnv;
}
float3 TrainSoftLight(float3 n){
   float3 c=_TrainSH[0].rgb*.282095+.488603*(_TrainSH[1].rgb*n.y+_TrainSH[2].rgb*n.z+_TrainSH[3].rgb*n.x);
   c+=1.092548*(_TrainSH[4].rgb*n.x*n.y+_TrainSH[5].rgb*n.y*n.z+_TrainSH[7].rgb*n.x*n.z);
   c+=.315392*_TrainSH[6].rgb*(3*n.z*n.z-1)+.546274*_TrainSH[8].rgb*(n.x*n.x-n.y*n.y);
   return max(c,0)*_TrainEnv;
}
float3 TrainLamp(float3 colour,float3 l,float3 n,float3 v,float nv,float3 matte,float3 f0,float rough){
   float nl=saturate(dot(n,l));
   float3 h=normalize(l+v);
   float nh=saturate(dot(n,h)),vh=saturate(dot(v,h)),a2=rough*rough;
   a2*=a2;
   float d=nh*nh*(a2-1)+1,D=a2/(3.1415927*d*d);
   float G=.5/max(nl*sqrt(nv*nv*(1-a2)+a2)+nv*sqrt(nl*nl*(1-a2)+a2),1e-6);
   float3 F=f0+(1-f0)*exp2((-5.55473*vh-6.98316)*vh);
   return colour*nl*(matte*.3183099+F*D*G);
}
// three.js MeshStandardMaterial under the scene's lights. w is the web position.
float3 TrainLit(float3 c,float metal,float rough,float3 n,float3 w,float3 eye){
   float3 v=normalize(eye-w),f0=lerp(.04,c,metal),matte=c*(1-metal);
   float nv=saturate(dot(n,v));
   float3 o=TrainLamp(_TrainSun.rgb,_TrainSunWay.xyz,n,v,nv,matte,f0,rough)+TrainLamp(_TrainCool.rgb,_TrainCoolWay.xyz,n,v,nv,matte,f0,rough);
   if(_TrainBlast.a>0){
      float3 to=_TrainBlastAt.xyz-w;
      float far=max(length(to),.01),fade=saturate(1-pow(far/_TrainBlastAt.w,4));
      o+=TrainLamp(_TrainBlast.rgb*fade*fade/max(far*far,.01),to/far,n,v,nv,matte,f0,rough);
   }
   float4 r=rough*float4(-1,-.0275,-.572,.022)+float4(1,.0425,1.04,-.04);
   float2 ab=float2(-1.04,1.04)*(min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y)+r.zw;
   float3 once=f0*ab.x+ab.y,average=f0+(1-f0)*.047619;
   float missing=1-ab.x-ab.y;
   float3 again=once*average/(1-missing*average)*missing,total=once+again,around=TrainSoftLight(n);
   o+=matte*.3183099*lerp(_TrainGround.rgb,_TrainSky.rgb,n.y*.5+.5);
   o+=TrainRoom(lerp(reflect(-v,n),n,rough*rough),rough*5)*once+again*around;
   return o+matte*(1-max(total.r,max(total.g,total.b)))*around;
}
float3 TrainFogged(float3 c,float depth){
   return lerp(c,_TrainFog.rgb,_TrainFog.a*smoothstep(_TrainFogRange.x,_TrainFogRange.y,depth));
}
#endif
