// The web game's HD look (public/vault/hd.js), carried over line by line.
// Everything here works in the web map's axes. Unity's Z runs the other way, so Web() flips it.
#ifndef VAULT_HD_COMMON
#define VAULT_HD_COMMON
#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
float _HdTime,_HdLamp,_HdStill; // _HdStill: reduced motion (VaultOptions.Gentle)
float4 _HdSun,_HdSunColor,_HdUp,_HdDown,_HdAir,_HdTone,_HdEye,_HdSight,_HdPush[4];
TEXTURE2D(_HdSky); SAMPLER(sampler_HdSky);
float3 Web(float3 v){return float3(v.x,v.y,-v.z);}
float3 HdCamera(){return Web(_WorldSpaceCameraPos);}
float2 SkySpot(float3 d){return float2(atan2(d.x,abs(d.z)<1e-6?1e-6:-d.z)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5);}
float _HdSkySmall; // levels the picture has fewer than the HD sky (ClassicSky.cs)
float3 SkyAt(float3 d,float lod){return SAMPLE_TEXTURE2D_LOD(_HdSky,sampler_HdSky,SkySpot(d),max(0.,lod-_HdSkySmall)).rgb*_HdTone.rgb;}
#ifndef RUSH_SURFACE
float _RushQuality;
#endif
// Above the play space, shorten the optical path through the mist layer.
// Loose props and architecture must stay visible together in the map view.
float AirDensity(){
    return lerp(1.,lerp(.78,.26,smoothstep(24.,85.,HdCamera().y)),saturate(_RushQuality));
}
// Haze with distance, and mist that thickens down in the valley.
float3 Air(float3 c,float3 p){
    float3 q=p-HdCamera();float far=length(q),low=smoothstep(-5.,-24.,p.y);
    return lerp(c,_HdAir.rgb+_HdSunColor.rgb*.10*pow(max(dot(q/max(far,.001),_HdSun.xyz),0.),4.),1.-exp(-max(far-9.,0.)*.0052*AirDensity())*(1.-.80*low));
}
// The same film curve three.js uses, so colours land where the web game puts them.
float3 Film(float3 c){
    c*=1.02/.6;
    c=float3(dot(c,float3(.59719,.35458,.04823)),dot(c,float3(.07600,.90834,.01566)),dot(c,float3(.02840,.13383,.83777)));
    c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
    return saturate(float3(dot(c,float3(1.60475,-.53108,-.07367)),dot(c,float3(-.10208,1.10813,-.00605)),dot(c,float3(-.00327,-.07276,1.07602))));
}
float3 Finish(float3 c){
    c=max(0.,lerp(dot(c,float3(.3,.6,.1)).xxx,c,1.14));c*=c/(c+.022);
    return Film(c);
}
// The web's portrait studio (public/avatars3d/studio.js): its lamps and soft boxes, for the winners' podium.
float _HdStudio;
float3 SoftBox(float3 d,float3 from,float area,float r4,float3 c){float s=6.2832/area,t=2./max(r4,1e-4),k=s*t/(s+t);return c*(k/s)*exp(k*(dot(d,normalize(from))-1.));}
float3 StudioRoom(float3 d,float rough){
    float r4=rough*rough*rough*rough;float3 c=lerp(float3(.042,.025,.051),float3(.0685,.0612,.1384),smoothstep(-.45,.1,d.y));
    return c+SoftBox(d,float3(-4.,5.,4.),.263,r4,float3(9.,7.84,6.44))+SoftBox(d,float3(6.,1.,3.),.261,r4,float3(2.52,3.44,5.))+SoftBox(d,float3(2.,4.,-6.),.179,r4,float3(6.,4.16,2.11));
}
float3 StudioLamp(float3 c,float3 from,float3 n,float3 V,float3 matte,float3 f0,float rough){
    float3 L=normalize(from),H=normalize(L+V);float nl=max(dot(n,L),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),a2=rough*rough;a2*=a2;
    float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
    return c*nl*(matte*.3183+(f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.))*D*G);
}
float3 Studio(float3 c,float3 n,float rough,float metal){
    float3 V=normalize(float3(0.,1.12,8.)),f0=lerp(.04,c,metal),matte=c*(1.-metal),E=f0+(max(1.-rough,f0)-f0)*pow(1.-max(dot(n,V),0.),5.);
    float3 o=matte*.3183*1.16*lerp(float3(1.,.638,.783),float3(1.,.905,1.),n.y*.5+.5);
    o+=StudioLamp(float3(1.,.791,.617)*2.04,float3(-4.,7.,4.),n,V,matte,f0,rough)+StudioLamp(float3(.305,.597,1.)*1.03,float3(3.,1.,3.),n,V,matte,f0,rough);
    o+=StudioLamp(float3(1.,.776,.407)*3.4,float3(2.,4.,-3.),n,V,matte,f0,rough)+StudioLamp(float3(.296,.503,1.)*2.6,float3(-4.,2.,-3.),n,V,matte,f0,rough);
    return saturate(o+.42*(matte*StudioRoom(n,1.1)+E*StudioRoom(reflect(-V,n),rough)));
}
float Hash2(float2 p){p=frac(p*float2(.1031,.1030));p+=dot(p,p.yx+33.33);return frac((p.x+p.y)*p.x);}
float Noise2(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Hash2(i),Hash2(i+float2(1.,0.)),f.x),lerp(Hash2(i+float2(0.,1.)),Hash2(i+1.),f.x),f.y);}
float3 ToScreen(float3 c){return c<=.0031308?c*12.92:1.055*pow(max(c,1e-6),1./2.4)-.055;}
float3 FromScreen(float3 c){return c<=.04045?c/12.92:pow(max((c+.055)/1.055,1e-6),2.4);}
float3 Out(float3 c){return c;}
// Loose pieces take plain distance haze, which the browser adds after gamma.
float3 Fogged(float3 c,float3 p){float d=length(p-HdCamera())*.0105*AirDensity();return FromScreen(lerp(ToScreen(c),ToScreen(_HdAir.rgb),1.-exp(-d*d)));}
// Browsers blend see-through layers after gamma, Unity before it. Given what is already behind,
// this returns the colour that makes Unity's blend land on the browser's result.
#ifdef HD_VEIL
TEXTURE2D_X(_CameraOpaqueTexture); SAMPLER(sampler_CameraOpaqueTexture);
float3 Behind(float4 clip){return saturate(SAMPLE_TEXTURE2D_X(_CameraOpaqueTexture,sampler_CameraOpaqueTexture,clip.xy/_ScaledScreenParams.xy).rgb);}
float4 Veil(float3 c,float a,float4 clip){
    float3 d=Behind(clip),r=FromScreen(lerp(ToScreen(d),ToScreen(saturate(c)),a));
    return float4(max(0.,(r-(1.-a)*d)/max(a,.003)),a);
}
float3 Shine(float3 c,float4 clip){float3 d=Behind(clip);return FromScreen(saturate(ToScreen(d)+c))-d;}
#endif
#endif
