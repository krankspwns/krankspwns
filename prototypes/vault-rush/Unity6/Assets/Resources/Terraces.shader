Shader "Vault/Terraces"
{
 Properties {
    _BaseMap("Tint map",2D)="white"{}
    _Metal("Metal",Float)=0
    _Glow("Emission",Float)=0
    _Style("Surface",Float)=0
    _Cull("Culling",Float)=2
    _Rough("Roughness",Float)=.83
    _Kind("Web material",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
  Cull [_Cull]
  HLSLINCLUDE
  #include "RushSurface.hlsl"
  #include "Alloy.hlsl"
  #include "HD/HdCommon.hlsl"
  TEXTURE2D(_BaseMap);
  SAMPLER(sampler_BaseMap);
  CBUFFER_START(UnityPerMaterial)
    float _Metal,_Glow,_Style,_Rough,_Kind;
  CBUFFER_END
  struct Attributes { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; };
  struct SurfaceDataVR { float4 pos:SV_POSITION; float3 p:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR; float2 uv:TEXCOORD2; };
  float3 positionVR(Attributes i){
    float3 p=TransformObjectToWorld(i.pos);
    if (_Style==1 || _Style==3 || _Style==4) {
        float grass=_Style==3?1.0:0.0;
        float weight=grass?i.tint.a:(_Style==4?i.tint.a:.54);
        float2 phase=p.xz*float2(.51,.37);
        float gust=sin(_RushTime*1.64+phase.x+phase.y)+.45*sin(phase.y*3.4-_RushTime*2.56);
        gust+=_Refine*.28*sin(phase.x*4.+phase.y*8.+_RushTime*3.);
        float2 away=p.xz-_Runner.xz;
        float pressure=(1-smoothstep(.12,1.,length(away)))*(1-smoothstep(.4,1.4,abs(p.y-_Runner.y)));
        p.xz+=weight*(float2(.049,.024)*gust+away*.48*pressure);
        p.y+=weight*(.014*sin(phase.x*8.+_RushTime*3.)-.09*pressure);
    }
    return p;
  }
  ENDHLSL
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   AlphaToMask On
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_VaultHorizon);
   SAMPLER(sampler_VaultHorizon);
   SurfaceDataVR Vert(Attributes i){
      SurfaceDataVR o;
      o.p=positionVR(i);
      o.pos=TransformWorldToHClip(o.p);
      o.n=TransformObjectToWorldNormal(i.normal);
      o.tint=i.tint;
      o.uv=i.uv;
      return o;
   }
   float4 _WebRound[9],_WebFog;
   // The web's own materials under its own sun, sky and haze (three.js standard, lambert and basic; scenery.js).
   // _Kind: 1 paving, 2 enamel, 3 rock, 4 lambert leaves and ivy, 5 grass blades, 6 unlit lamps.
   float3 WebLook(SurfaceDataVR i,float3 tex,bool front){
      float3 w=Web(i.p),n=Web(normalize(i.n))*(front?1.:-1.),V=normalize(HdCamera()-w),c=i.tint.rgb*tex,o;
      float shade=GetMainLight(TransformWorldToShadowCoord(i.p)).shadowAttenuation;float3 sun=_HdSunColor.rgb/.86;
      if(_Kind>5.5)o=saturate(c);
      else if(_Kind>4.5)o=Film(c*sun*.34);
      else{
         float3 N=n,half0=lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.65*.3183099;
         float nl=max(dot(n,_HdSun.xyz),0.);
         if(_Kind>3.5)o=c*(nl*sun*shade*.3183099+half0);
         else{
            if(_Kind>.5&&_Kind<1.5)c=i.tint.rgb*lerp(1.,tex,.27);
            float3 b=max(abs(ddx(N)),abs(ddy(N)));float rough=min(max(_Rough,.0525)+max(b.x,max(b.y,b.z)),1.);
            float3 f0=lerp(.04,c,_Metal),matte=c*(1.-_Metal),H=normalize(_HdSun.xyz+V);
            float nv=saturate(dot(n,V)),nh=saturate(dot(n,H)),vh=saturate(dot(V,H)),a2=rough*rough;a2*=a2;
            float den=nh*nh*(a2-1.)+1.,D=a2*.3183099/(den*den),G=.5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-4);
            float3 F=f0+(1.-f0)*exp2((-5.55473*vh-6.98316)*vh);
            float4 r=rough*float4(-1.,-.0275,-.572,.022)+float4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;float2 ab=float2(-1.04,1.04)*a+r.zw;
            float3 once=f0*ab.x+ab.y,mean=f0+(1.-f0)*.047619;float lost=1.-(ab.x+ab.y);float3 more=once*mean/(1.-lost*mean)*lost;
            float3 all=max(0.,_WebRound[0].rgb+_WebRound[1].rgb*n.y+_WebRound[2].rgb*n.z+_WebRound[3].rgb*n.x+_WebRound[4].rgb*n.x*n.y+_WebRound[5].rgb*n.y*n.z+_WebRound[6].rgb*(3.*n.z*n.z-1.)+_WebRound[7].rgb*n.x*n.z+_WebRound[8].rgb*(n.x*n.x-n.y*n.y))*.68;
            float3 back=reflect(-V,n);back=normalize(lerp(back,n,rough*rough));
            o=sun*nl*shade*(matte*.3183099+F*D*G)+matte*half0+SkyAt(back,lerp(0.,8.,rough))*.68*once+all*(more+matte*(1.-(once+more)));
            if(_Kind>2.5)o+=float3(.1046,.0908,.1170)*.16;
            else if(_Kind>1.5){
               float gilded=smoothstep(.36,.76,i.tint.r-i.tint.b)*smoothstep(.04,.18,i.tint.g);float3 e=mul((float3x3)UNITY_MATRIX_V,i.n);e=normalize(e);
               float gleam=.5+.5*sin(w.x*.55+w.y*.97+e.y*4.+e.x*3.);
               o=lerp(o,o*float3(1.28,.72,.34)*(.69+.64*gleam)+float3(.9,.54,.12)*pow(gleam,15.),gilded);
            }
         }
         o=Film(o);
      }
      float far=length(w-HdCamera())*.0105;
      return FromScreen(lerp(ToScreen(saturate(o)),_WebFog.rgb,1.-exp(-far*far)));
   }
   half4 Frag(SurfaceDataVR i,bool front:SV_IsFrontFace):SV_Target {
      float4 tex=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
      float alpha=saturate((tex.a-.44)/max(.08,fwidth(tex.a))+.5);
      clip(alpha-.01);
      if(_Refine>.5)return half4(WebLook(i,tex.rgb,front),alpha);
      float3 p=i.p;
      // The plaza's joints carry the paving picture at the web's 27%, so its dark grout never reads as cracks.
      float level=saturate(normalize(i.n).y)*(1.-step(20.,min(abs(i.p.x),abs(i.p.z))))*(1.-step(.5,_Style));
      tex.rgb=lerp(tex.rgb,lerp(float3(1.,1.,1.),tex.rgb,.27),smoothstep(.9,.98,level)*(1.-_Metal));
      float3 c=i.tint.rgb*tex.rgb;
      float3 n=normalize(i.n),v=GetWorldSpaceNormalizeViewDir(p);
      float2 planar=p.xz+p.y*float2(.52,.37);
      float2 grain=currents(planar*.23);
      float2 cloud=currents(planar*.046);
      float garden=step(20.,min(abs(p.x),abs(p.z)));
      float gold=smoothstep(.26,.66,c.r-c.b)*smoothstep(.12,.31,c.g);
      float winter=garden*step(p.x,0.)*step(0.,p.z);
      float ice=winter*smoothstep(.04,.45,c.b-c.r);
      float gem=garden*step(p.x,0.)*step(p.z,0.)*smoothstep(.09,.29,c.b-c.g);
      float hot=garden*step(0.,min(p.x,p.z))*smoothstep(.10,.46,c.r-c.g)*saturate(1.-c.g*2.2);
      float leaf=step(.5,_Style);
      float mineral=max(ice,gem);
      float polished=max(_Metal,max(.84*gold,.79*mineral))*(1.-leaf);
      float stone=(1.-leaf)*(1.-polished);
      float vein=1.-smoothstep(.004,.024+fwidth(cloud.x),abs(cloud.x+.052*grain.x-.45));
      c*=1.+stone*((grain.r-.5)*.092+(cloud.g-.5)*.14-.066*vein);
      float3 r=reflect(-v,n);
      float3 sky=skyReflection(r);
      if(polished>.2 && _RushQuality>.5){
         float2 uv=float2(.5+atan2(r.x,r.z)*.159155,.5+asin(clamp(r.y,-1.,1.))*.31831);
         sky=SAMPLE_TEXTURE2D_LOD(_VaultHorizon,sampler_VaultHorizon,uv,lerp(5.,2.,polished)).rgb;
      }
      Light sun=GetMainLight(TransformWorldToShadowCoord(p));
      float ndl=dot(n,sun.direction);
      float lit=saturate((ndl+.13)/1.13)*sun.shadowAttenuation;
      float fresnel=pow(1.-saturate(dot(v,n)),3.);
      float rough=lerp(.76,.24,polished)+.09*(grain.x-.5);
      float gloss=pow(saturate(dot(n,normalize(sun.direction+v))),lerp(150.,12.,rough))*lit;
      float3 fill=lerp(float3(.32,.22,.21),float3(.49,.62,.85),.5+.5*n.y);
      float3 rgb=c*(fill*.76+lit*sun.color*.84)*(1.-.46*polished);
      rgb+=lerp(float3(.045,.045,.045),c,polished)*gloss*(.66+polished*2.9);
      rgb+=polished*(sky*(c*.51+.09)+fresnel*(.14+.46*mineral));
      rgb+=leaf*c*(.19+.28*saturate(-ndl))*float3(1.12,1.,.79);
      rgb+=mineral*c*(.16+.28*vein+.2*sin(1.4*p.y+cloud.g*3.+_RushTime));
      rgb+=hot*c*(.48+.34*sin(_RushTime*2.+p.y*3.+cloud.x*6.));
      rgb+=c*_Glow*.8;
      if(_Refine>.5){
        float ao=1.-_RushAO*(.12*saturate(-n.y)+.13*exp(-abs(p.y)*3.)*(1.-abs(n.y)));
        rgb*=float3(.92,1.,1.02)*ao;
        float metal=saturate(max(_Metal,gold*1.23))*(1.-leaf)*(1.-mineral);
        if(_RushQuality>1.5 && metal>.28){
            float3 env=GlossyEnvironmentReflection(r,p,.25,1.,GetNormalizedScreenSpaceUV(i.pos));
            sky=lerp(sky,env,.52);
        }
        // A darker ground return separates vertical gold from the sky-facing bevels.
        sky*=lerp(1.,.60+.48*smoothstep(-.22,.32,r.y),saturate(_RushQuality));
        float3 enamel=alloyVR(c,n,v,sun.direction,sky
            ,sun.shadowAttenuation,.24+.09*grain.x,smoothstep(.24,.58,(c.g-c.b)/max(.04,c.g))*step(c.b,c.r));
        // Only warm saturated inlays should inherit the gold response.
        float warm=smoothstep(.24,.58,(c.g-c.b)/max(.04,c.g));
        metal*=lerp(1.,warm,gold*(1.-_Metal));
        enamel*=lerp(1.,.73+.31*saturate(n.y)+.23*fresnel,warm*gold);
        float teal=smoothstep(.015,.11,min(c.g,c.b)-c.r)*(1.-garden);
        rgb=lerp(rgb,enamel,metal*(1.-teal));
        rgb=lerp(rgb,rgb*float3(.48,1.12,1.06),teal);
        if(leaf>.5){
           float violet=smoothstep(.02,.28,c.b-c.g);
           rgb*=lerp(float3(.89,.96,.91),float3(.65,.71,.82),violet)*(.81+.28*cloud.y+.13*grain.r);
           rgb+=.055*c*lit;
        }else{
           float bark=step(c.g*1.44,c.r)*step(c.b*1.36,c.g)*step(c.r,.35)*(1.-hot);
           rgb*=1.+bark*.34*(currents(float2((p.x+p.z)*2.,p.y*.18)).r-.5);
        }
        rgb+=ice*float3(.038,.12,.19)*(1.-fresnel);
        float forge=garden*step(0.,min(p.x,p.z))*(1.-leaf);
        if(forge>.5){
           float2 warp=currents(planar*.16+_RushTime*.033);
           float seam=(1.-smoothstep(.003,.019+fwidth(cloud.x),abs(cloud.x+.08*warp.r-.55)));
           float dark=step(c.g*1.2,c.r)*step(c.r,.44)*step(c.b,.32);
           rgb+=float3(2.1,.36,.012)*dark*seam*(.62+warp.g);
           rgb+=float3(.13,.026,0)*saturate(1.-length(p.xz-38.)*.17)*warp.x;
           if(hot>.23)return half4(lerp(rgb,magmaVR(p,_RushTime),smoothstep(.23,.55,hot)),alpha);
        }
        if(_Glow>.5)return half4(rgb+c*1.19,alpha);
      }
      // Match the web's cooler stone and deeper shade (ACES, clear afternoon).
      if(_Refine>.5){
        float pale=smoothstep(.02,.12,min(c.r,min(c.g,c.b)))*(1.-smoothstep(.45,.75,(max(c.r,c.b)-min(c.g,c.b))/max(.05,max(c.r,c.b))));
        rgb*=lerp(float3(1.,1.,1.),float3(.74,.90,.84),(1.-leaf)*pale*saturate(n.y)*(1.-garden));
        // Doors and brick are the web's deep maroon, not orange.
        float brick=smoothstep(.46,.34,c.g/max(.02,c.r))*smoothstep(.62,.42,c.r)*step(.04,c.r)*(1.-leaf)*(1.-garden)*(1.-saturate(n.y));
        rgb*=lerp(float3(1.,1.,1.),float3(.55,.28,.62),brick);
        rgb=max(0.,lerp(dot(rgb,float3(.2126,.7152,.0722)).xxx,rgb,1.22));
        float3 deep=rgb*rgb*(3.-2.*saturate(rgb));
        rgb=lerp(rgb,min(rgb,deep*1.35),.45);
        // The web's gold is paler: lemon on upright metal, khaki where the plaza lies flat. Its navy is deeper.
        float flatness=saturate(n.y)*saturate(n.y),plaza=(1.-leaf)*(1.-garden);
        rgb*=lerp(float3(1.,1.,1.),lerp(float3(1.02,1.28,1.55),float3(.55,.86,2.),flatness),gold*plaza);
        rgb=lerp(rgb,max(rgb,rgb.r*float3(1.,.9,.34)),gold*plaza*flatness); // near gold loses almost all its blue otherwise
        rgb*=lerp(float3(1.,1.,1.),float3(.10,.56,1.75),smoothstep(.03,.2,c.b-c.r)*(1.-smoothstep(.6,.78,c.g/max(.02,c.b)))*flatness*plaza);
      }
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      if(peak>.69) rgb*=(.69+.31*(1.-exp(-3.22*(peak-.69))))/peak;
      return half4(lerp(rgb,float3(.59,.71,.98),distanceVeil(p)),alpha);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment DepthFrag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_VaultHorizon);
   SAMPLER(sampler_VaultHorizon);
   SurfaceDataVR Vert(Attributes i){
      SurfaceDataVR o;
      o.p=positionVR(i);
      o.pos=TransformWorldToHClip(o.p);
      o.n=TransformObjectToWorldNormal(i.normal);
      o.tint=i.tint;
      o.uv=i.uv;
      return o;
   }
   float4 _WebRound[9],_WebFog;
   // The web's own materials under its own sun, sky and haze (three.js standard, lambert and basic; scenery.js).
   // _Kind: 1 paving, 2 enamel, 3 rock, 4 lambert leaves and ivy, 5 grass blades, 6 unlit lamps.
   float3 WebLook(SurfaceDataVR i,float3 tex,bool front){
      float3 w=Web(i.p),n=Web(normalize(i.n))*(front?1.:-1.),V=normalize(HdCamera()-w),c=i.tint.rgb*tex,o;
      float shade=GetMainLight(TransformWorldToShadowCoord(i.p)).shadowAttenuation;float3 sun=_HdSunColor.rgb/.86;
      if(_Kind>5.5)o=saturate(c);
      else if(_Kind>4.5)o=Film(c*sun*.34);
      else{
         float3 N=n,half0=lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.65*.3183099;
         float nl=max(dot(n,_HdSun.xyz),0.);
         if(_Kind>3.5)o=c*(nl*sun*shade*.3183099+half0);
         else{
            if(_Kind>.5&&_Kind<1.5)c=i.tint.rgb*lerp(1.,tex,.27);
            float3 b=max(abs(ddx(N)),abs(ddy(N)));float rough=min(max(_Rough,.0525)+max(b.x,max(b.y,b.z)),1.);
            float3 f0=lerp(.04,c,_Metal),matte=c*(1.-_Metal),H=normalize(_HdSun.xyz+V);
            float nv=saturate(dot(n,V)),nh=saturate(dot(n,H)),vh=saturate(dot(V,H)),a2=rough*rough;a2*=a2;
            float den=nh*nh*(a2-1.)+1.,D=a2*.3183099/(den*den),G=.5/max(nl*sqrt(a2+(1.-a2)*nv*nv)+nv*sqrt(a2+(1.-a2)*nl*nl),1e-4);
            float3 F=f0+(1.-f0)*exp2((-5.55473*vh-6.98316)*vh);
            float4 r=rough*float4(-1.,-.0275,-.572,.022)+float4(1.,.0425,1.04,-.04);float a=min(r.x*r.x,exp2(-9.28*nv))*r.x+r.y;float2 ab=float2(-1.04,1.04)*a+r.zw;
            float3 once=f0*ab.x+ab.y,mean=f0+(1.-f0)*.047619;float lost=1.-(ab.x+ab.y);float3 more=once*mean/(1.-lost*mean)*lost;
            float3 all=max(0.,_WebRound[0].rgb+_WebRound[1].rgb*n.y+_WebRound[2].rgb*n.z+_WebRound[3].rgb*n.x+_WebRound[4].rgb*n.x*n.y+_WebRound[5].rgb*n.y*n.z+_WebRound[6].rgb*(3.*n.z*n.z-1.)+_WebRound[7].rgb*n.x*n.z+_WebRound[8].rgb*(n.x*n.x-n.y*n.y))*.68;
            float3 back=reflect(-V,n);back=normalize(lerp(back,n,rough*rough));
            o=sun*nl*shade*(matte*.3183099+F*D*G)+matte*half0+SkyAt(back,lerp(0.,8.,rough))*.68*once+all*(more+matte*(1.-(once+more)));
            if(_Kind>2.5)o+=float3(.1046,.0908,.1170)*.16;
            else if(_Kind>1.5){
               float gilded=smoothstep(.36,.76,i.tint.r-i.tint.b)*smoothstep(.04,.18,i.tint.g);float3 e=mul((float3x3)UNITY_MATRIX_V,i.n);e=normalize(e);
               float gleam=.5+.5*sin(w.x*.55+w.y*.97+e.y*4.+e.x*3.);
               o=lerp(o,o*float3(1.28,.72,.34)*(.69+.64*gleam)+float3(.9,.54,.12)*pow(gleam,15.),gilded);
            }
         }
         o=Film(o);
      }
      float far=length(w-HdCamera())*.0105;
      return FromScreen(lerp(ToScreen(saturate(o)),_WebFog.rgb,1.-exp(-far*far)));
   }
   half4 Frag(SurfaceDataVR i,bool front:SV_IsFrontFace):SV_Target {
      float4 tex=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
      float alpha=saturate((tex.a-.44)/max(.08,fwidth(tex.a))+.5);
      clip(alpha-.01);
      if(_Refine>.5)return half4(WebLook(i,tex.rgb,front),alpha);
      float3 p=i.p;
      // The plaza's joints carry the paving picture at the web's 27%, so its dark grout never reads as cracks.
      float level=saturate(normalize(i.n).y)*(1.-step(20.,min(abs(i.p.x),abs(i.p.z))))*(1.-step(.5,_Style));
      tex.rgb=lerp(tex.rgb,lerp(float3(1.,1.,1.),tex.rgb,.27),smoothstep(.9,.98,level)*(1.-_Metal));
      float3 c=i.tint.rgb*tex.rgb;
      float3 n=normalize(i.n),v=GetWorldSpaceNormalizeViewDir(p);
      float2 planar=p.xz+p.y*float2(.52,.37);
      float2 grain=currents(planar*.23);
      float2 cloud=currents(planar*.046);
      float garden=step(20.,min(abs(p.x),abs(p.z)));
      float gold=smoothstep(.26,.66,c.r-c.b)*smoothstep(.12,.31,c.g);
      float winter=garden*step(p.x,0.)*step(0.,p.z);
      float ice=winter*smoothstep(.04,.45,c.b-c.r);
      float gem=garden*step(p.x,0.)*step(p.z,0.)*smoothstep(.09,.29,c.b-c.g);
      float hot=garden*step(0.,min(p.x,p.z))*smoothstep(.10,.46,c.r-c.g)*saturate(1.-c.g*2.2);
      float leaf=step(.5,_Style);
      float mineral=max(ice,gem);
      float polished=max(_Metal,max(.84*gold,.79*mineral))*(1.-leaf);
      float stone=(1.-leaf)*(1.-polished);
      float vein=1.-smoothstep(.004,.024+fwidth(cloud.x),abs(cloud.x+.052*grain.x-.45));
      c*=1.+stone*((grain.r-.5)*.092+(cloud.g-.5)*.14-.066*vein);
      float3 r=reflect(-v,n);
      float3 sky=skyReflection(r);
      if(polished>.2 && _RushQuality>.5){
         float2 uv=float2(.5+atan2(r.x,r.z)*.159155,.5+asin(clamp(r.y,-1.,1.))*.31831);
         sky=SAMPLE_TEXTURE2D_LOD(_VaultHorizon,sampler_VaultHorizon,uv,lerp(5.,2.,polished)).rgb;
      }
      Light sun=GetMainLight(TransformWorldToShadowCoord(p));
      float ndl=dot(n,sun.direction);
      float lit=saturate((ndl+.13)/1.13)*sun.shadowAttenuation;
      float fresnel=pow(1.-saturate(dot(v,n)),3.);
      float rough=lerp(.76,.24,polished)+.09*(grain.x-.5);
      float gloss=pow(saturate(dot(n,normalize(sun.direction+v))),lerp(150.,12.,rough))*lit;
      float3 fill=lerp(float3(.32,.22,.21),float3(.49,.62,.85),.5+.5*n.y);
      float3 rgb=c*(fill*.76+lit*sun.color*.84)*(1.-.46*polished);
      rgb+=lerp(float3(.045,.045,.045),c,polished)*gloss*(.66+polished*2.9);
      rgb+=polished*(sky*(c*.51+.09)+fresnel*(.14+.46*mineral));
      rgb+=leaf*c*(.19+.28*saturate(-ndl))*float3(1.12,1.,.79);
      rgb+=mineral*c*(.16+.28*vein+.2*sin(1.4*p.y+cloud.g*3.+_RushTime));
      rgb+=hot*c*(.48+.34*sin(_RushTime*2.+p.y*3.+cloud.x*6.));
      rgb+=c*_Glow*.8;
      if(_Refine>.5){
        float ao=1.-_RushAO*(.12*saturate(-n.y)+.13*exp(-abs(p.y)*3.)*(1.-abs(n.y)));
        rgb*=float3(.92,1.,1.02)*ao;
        float metal=saturate(max(_Metal,gold*1.23))*(1.-leaf)*(1.-mineral);
        if(_RushQuality>1.5 && metal>.28){
            float3 env=GlossyEnvironmentReflection(r,p,.25,1.,GetNormalizedScreenSpaceUV(i.pos));
            sky=lerp(sky,env,.52);
        }
        // A darker ground return separates vertical gold from the sky-facing bevels.
        sky*=lerp(1.,.60+.48*smoothstep(-.22,.32,r.y),saturate(_RushQuality));
        float3 enamel=alloyVR(c,n,v,sun.direction,sky
            ,sun.shadowAttenuation,.24+.09*grain.x,smoothstep(.24,.58,(c.g-c.b)/max(.04,c.g))*step(c.b,c.r));
        // Only warm saturated inlays should inherit the gold response.
        float warm=smoothstep(.24,.58,(c.g-c.b)/max(.04,c.g));
        metal*=lerp(1.,warm,gold*(1.-_Metal));
        enamel*=lerp(1.,.73+.31*saturate(n.y)+.23*fresnel,warm*gold);
        float teal=smoothstep(.015,.11,min(c.g,c.b)-c.r)*(1.-garden);
        rgb=lerp(rgb,enamel,metal*(1.-teal));
        rgb=lerp(rgb,rgb*float3(.48,1.12,1.06),teal);
        if(leaf>.5){
           float violet=smoothstep(.02,.28,c.b-c.g);
           rgb*=lerp(float3(.89,.96,.91),float3(.65,.71,.82),violet)*(.81+.28*cloud.y+.13*grain.r);
           rgb+=.055*c*lit;
        }else{
           float bark=step(c.g*1.44,c.r)*step(c.b*1.36,c.g)*step(c.r,.35)*(1.-hot);
           rgb*=1.+bark*.34*(currents(float2((p.x+p.z)*2.,p.y*.18)).r-.5);
        }
        rgb+=ice*float3(.038,.12,.19)*(1.-fresnel);
        float forge=garden*step(0.,min(p.x,p.z))*(1.-leaf);
        if(forge>.5){
           float2 warp=currents(planar*.16+_RushTime*.033);
           float seam=(1.-smoothstep(.003,.019+fwidth(cloud.x),abs(cloud.x+.08*warp.r-.55)));
           float dark=step(c.g*1.2,c.r)*step(c.r,.44)*step(c.b,.32);
           rgb+=float3(2.1,.36,.012)*dark*seam*(.62+warp.g);
           rgb+=float3(.13,.026,0)*saturate(1.-length(p.xz-38.)*.17)*warp.x;
           if(hot>.23)return half4(lerp(rgb,magmaVR(p,_RushTime),smoothstep(.23,.55,hot)),alpha);
        }
        if(_Glow>.5)return half4(rgb+c*1.19,alpha);
      }
      // Match the web's cooler stone and deeper shade (ACES, clear afternoon).
      if(_Refine>.5){
        float pale=smoothstep(.02,.12,min(c.r,min(c.g,c.b)))*(1.-smoothstep(.45,.75,(max(c.r,c.b)-min(c.g,c.b))/max(.05,max(c.r,c.b))));
        rgb*=lerp(float3(1.,1.,1.),float3(.74,.90,.84),(1.-leaf)*pale*saturate(n.y)*(1.-garden));
        // Doors and brick are the web's deep maroon, not orange.
        float brick=smoothstep(.46,.34,c.g/max(.02,c.r))*smoothstep(.62,.42,c.r)*step(.04,c.r)*(1.-leaf)*(1.-garden)*(1.-saturate(n.y));
        rgb*=lerp(float3(1.,1.,1.),float3(.55,.28,.62),brick);
        rgb=max(0.,lerp(dot(rgb,float3(.2126,.7152,.0722)).xxx,rgb,1.22));
        float3 deep=rgb*rgb*(3.-2.*saturate(rgb));
        rgb=lerp(rgb,min(rgb,deep*1.35),.45);
        // The web's gold is paler: lemon on upright metal, khaki where the plaza lies flat. Its navy is deeper.
        float flatness=saturate(n.y)*saturate(n.y),plaza=(1.-leaf)*(1.-garden);
        rgb*=lerp(float3(1.,1.,1.),lerp(float3(1.02,1.28,1.55),float3(.55,.86,2.),flatness),gold*plaza);
        rgb=lerp(rgb,max(rgb,rgb.r*float3(1.,.9,.34)),gold*plaza*flatness); // near gold loses almost all its blue otherwise
        rgb*=lerp(float3(1.,1.,1.),float3(.10,.56,1.75),smoothstep(.03,.2,c.b-c.r)*(1.-smoothstep(.6,.78,c.g/max(.02,c.b)))*flatness*plaza);
      }
      float peak=max(rgb.r,max(rgb.g,rgb.b));
      if(peak>.69) rgb*=(.69+.31*(1.-exp(-3.22*(peak-.69))))/peak;
      return half4(lerp(rgb,float3(.59,.71,.98),distanceVeil(p)),alpha);
   }
   half4 DepthFrag(SurfaceDataVR i):SV_Target{float4 t=SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);clip(t.a-.44);return 0;}
   ENDHLSL
  }
  Pass {
    Name "ShadowCaster"
    Tags { "LightMode"="ShadowCaster" }
    ColorMask 0
    ZWrite On
    HLSLPROGRAM
    #pragma vertex ShadowVert
    #pragma fragment ShadowFrag
    #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
    float3 _LightDirection;
    struct CastVR { float4 pos:SV_POSITION; float2 uv:TEXCOORD0; };
    CastVR ShadowVert(Attributes i) {
       CastVR o;
       o.pos=TransformWorldToHClip(ApplyShadowBias(positionVR(i),TransformObjectToWorldNormal(i.normal),_LightDirection));
       o.uv=i.uv;
       return o;
    }
    half4 ShadowFrag(CastVR i):SV_Target {
       clip(SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv).a-.44);
       return 0;
    }
    ENDHLSL
  }
 }
}
