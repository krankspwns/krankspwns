Shader "Vault/HD Surface"
{
 Properties {
    [NoScaleOffset] _Map("Colour",2D)="white"{}
    [NoScaleOffset] _Relief("Relief",2D)="gray"{}
    [NoScaleOffset] _LightA("Sun and shade",2D)="gray"{}
    [NoScaleOffset] _LightB("Fourth sun and shade",2D)="gray"{}
    [NoScaleOffset] _Lamps("Lamp light",2D)="black"{}
    _Glow("Lamp colour",Vector)=(1,.4,.06,0)
    _Pick("Which sun",Vector)=(1,0,0,0)
    _Bump("Relief strength",Float)=1
    _Mapped("Has colour",Float)=0
    _Baked("Baked light: 0 none, 1 one corner, 2 four corners",Float)=0
    _Spun("Turns",Float)=0
    _Frost("Snowy",Float)=0
    _Ash("Volcanic",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  HLSLINCLUDE
  #include "HdCommon.hlsl"
  CBUFFER_START(UnityPerMaterial)
    float4 _Glow,_Pick;
    float _Bump,_Mapped,_Baked,_Spun,_Frost,_Ash;
  CBUFFER_END
  struct Corner { float4 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; float2 light:TEXCOORD1; };
  ENDHLSL
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile_local STONE CLIFF TURF BARK GOLD ENAMEL CLOTH
   #pragma multi_compile_local_fragment _ CUT
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_Map); SAMPLER(sampler_Map); TEXTURE2D(_Relief); SAMPLER(sampler_Relief);
   TEXTURE2D(_LightA); SAMPLER(sampler_LightA); TEXTURE2D(_LightB); TEXTURE2D(_Lamps);
   TEXTURE2D(_HdMoss); SAMPLER(sampler_HdMoss);
   struct Spot { float4 clip:SV_POSITION; float4 uv:TEXCOORD0; float3 w:TEXCOORD1; float3 n:TEXCOORD2; float3 c:TEXCOORD3; };
   Spot Vert(Corner i){
      Spot o;
      float3 world=TransformObjectToWorld(i.pos.xyz);
      o.w=Web(world);
      o.n=Web(mul((float3x3)UNITY_MATRIX_M,i.normal));
      o.c=i.tint.rgb*i.tint.rgb;
      o.uv=float4(i.uv*16.,i.light*.5*(65534./65535.)+.5);
      o.clip=TransformWorldToHClip(world);
      return o;
   }
   // Tiled pictures hang the other way up in the browser.
   float2 Tile(float2 st){return float2(st.x,-st.y);}
   float4 Frag(Spot i):SV_Target {
      float3 vW=i.w,uSun=_HdSun.xyz,uSunColor=_HdSunColor.rgb;float2 vUv=i.uv.xy,vL=i.uv.zw;
      #ifdef CUT
         float3 toPiece=vW-_HdEye.xyz;float along=clamp(dot(toPiece,_HdSight.xyz)/max(.001,dot(_HdSight.xyz,_HdSight.xyz)),0.,1.),clearance=length(toPiece-_HdSight.xyz*along);
         if(clearance<1.05&&vW.y>.35&&frac(52.9829189*frac(dot(floor(i.clip.xy),float2(.06711056,.00583715))))>smoothstep(.5,1.05,clearance))discard;
      #endif
      float3 N=normalize(i.n),V=normalize(HdCamera()-vW),c=i.c,n=N;float up=N.y,ao=.75,sun=max(dot(N,uSun),0.),worn=0.;
      // Every picture is read before any branch, so the detail level is always right.
      float3 A=SAMPLE_TEXTURE2D(_LightA,sampler_LightA,vL).rgb,B=SAMPLE_TEXTURE2D(_LightB,sampler_LightA,vL).rgb;
      if(_Baked>.5){
         if(_Baked>1.5){sun=dot(float4(A,B.b),_Pick);ao=B.r;worn=B.g;}
         else{sun=A.r;ao=A.g;worn=A.b;}
         sun*=sun;ao*=ao;
         if(_Spun>.5)sun=max(dot(N,uSun),0.)*smoothstep(.15,.6,ao); // these turn, so their sun cannot be baked
         if(_Baked>1.5)ao=ao*.9+.1;
      }
      Light key=GetMainLight(TransformWorldToShadowCoord(Web(vW)));
      sun*=key.shadowAttenuation;float lit=smoothstep(.10,.45,sun),gloss=0.,wet=0.,green=0.;
      float big=.5+.26*sin(vW.x*.71+1.4*sin(vW.z*.53))+.24*sin(vW.z*.63+1.3*sin(vW.x*.47)+vW.y);
      float2 slope=0.;float grain=.5;
      #ifdef TURF
         float2 st=vW.xz*.55;
      #else
         float2 st=vUv;
      #endif
      float3 t=SAMPLE_TEXTURE2D(_Map,sampler_Map,Tile(st)).rgb,h=SAMPLE_TEXTURE2D(_Relief,sampler_Relief,Tile(st)).rgb;
      if(_Mapped>.5){slope=(h.rg*2.-1.)*_Bump;grain=h.b;c*=t;}
      #ifdef CLIFF
         // Layered rock: wavy bands, dark cracks, moss on the ledges and up near the lawns.
         float split=vL.x*2.-1.,band=vW.y*1.15+1.1*big+.5*sin(vW.x*.33+vW.z*.41),layer=.5+.5*sin(band*2.1),thin=.5+.5*sin(band*7.3+grain*2.);
         float cover=smoothstep(-13.,-1.,vW.y);
         c*=1.55*lerp(float3(.74,.70,.78),float3(1.16,1.05,.94),layer*.75+thin*.25)*(.78+.44*grain);ao=(.62+.40*smoothstep(-20.,-1.,vW.y)+.16*up)*(1.-.60*split);
         float mossy=smoothstep(.62,.88,max(up,0.)*.62+cover*.34+big*.26+grain*.16-split*.25);
         float edge=worn*smoothstep(.25,.7,ao);
         c*=lerp(1.,float3(.62,.54,.50),smoothstep(.45,1.,1.-ao)*.6);c*=lerp(float3(1.10,1.04,.96),float3(.82,.78,.82),big);
         green=smoothstep(.70,.90,(1.-ao)*.58+max(up,0.)*.04+big*.44+grain*.18-clamp(vW.y,0.,5.)*.03-.20*smoothstep(17.5,15.,length(vW.xz))-.24*smoothstep(-17.,-18.5,vW.z)*step(abs(vW.x),13.)*step(length(vW.xz),31.)-.30*smoothstep(.1,.25,i.c.b-i.c.r));
         c=lerp(c,c*1.22+.07,edge*.8*(1.-green));
         if(_Frost<.5){wet=smoothstep(.36,.20,big+grain*.14)*smoothstep(.97,.99,up)*(1.-smoothstep(.1,.4,vW.y));c*=1.-.36*wet;slope*=1.-.95*wet;}
         green=_Frost+_Ash>.5?0.:mossy;wet=0.;gloss=.10;
      #endif
      #ifdef STONE
         float edge=worn*smoothstep(.25,.7,ao);
         float plaza=length(vW.xz);green=smoothstep(.70,.90,(1.-ao)*.58+max(up,0.)*.04+big*.44+grain*.18-clamp(vW.y,0.,5.)*.03-.20*smoothstep(17.5,15.,plaza)-.24*smoothstep(-17.,-18.5,vW.z)*step(abs(vW.x),13.)*step(plaza,31.)-.30*smoothstep(.1,.25,i.c.b-i.c.r));
         c*=lerp(1.,float3(.62,.54,.50),smoothstep(.45,1.,1.-ao)*.6);c*=lerp(float3(1.10,1.04,.96),float3(.82,.78,.82),big);c=lerp(c,c*1.22+.07,edge*.8*(1.-green));gloss=.12+edge*.12;
         if(_Frost+_Ash>.5)green=0.;
         if(_Frost<.5){wet=smoothstep(.36,.20,big+grain*.14)*smoothstep(.97,.99,up)*(1.-smoothstep(.1,.4,vW.y));c*=1.-.36*wet;slope*=1.-.95*wet;}
      #endif
      #ifdef TURF
         if(_Frost>.5){c=float3(.80,.88,.96)*(.86+.22*grain);slope*=.45;gloss=.25;}
         else if(_Ash>.5)c=lerp(float3(.17,.085,.07),float3(.30,.13,.075),big)*(.55+.9*grain);
         else{c*=lerp(float3(.80,.86,.52),float3(1.12,1.16,.62),big);c=lerp(c,float3(.23,.15,.10)*(.6+grain),smoothstep(.55,.9,(1.-ao)*.7+grain*.2));}
      #endif
      #ifdef BARK
         green=smoothstep(.55,.75,max(up,0.)*.35+big*.40+(1.-ao)*.30);c=lerp(dot(c,float3(.33,.33,.33)).xxx,c,.62)*1.3;
         if(_Frost+_Ash>.5)green=0.;
      #endif
      #if defined(CLIFF)
         float2 mossSpot=vUv*1.7;
      #else
         float2 mossSpot=vW.y>.3?vUv*1.7:vW.xz*.8;
      #endif
      #if defined(STONE) || defined(CLIFF) || defined(BARK)
         float3 moss=SAMPLE_TEXTURE2D(_HdMoss,sampler_HdMoss,Tile(mossSpot)).rgb;
         if(green>.01)c=lerp(c,moss*float3(1.,1.05,.7),green);
      #endif
      #ifndef GOLD
         if(_Frost>.5)c=lerp(c,float3(.84,.91,.98),smoothstep(.35,.9,up)*(.45+.55*smoothstep(.3,.7,big))*.72);
      #endif
      #ifdef TURF
         n=normalize(N+float3(slope.x,0.,-slope.y)*.8);
      #else
         float3 dx=ddx(vW),dy=ddy(vW);float2 ux=ddx(vUv),uy=ddy(vUv);float3 p1=cross(dy,N),p2=cross(N,dx),tx=p1*ux.x+p2*uy.x,ty=p1*ux.y+p2*uy.y;
         float hand=dot(cross(dx,dy),N)<0.?-1.:1.; // screens that count rows downwards would turn the relief inside out
         if(_Mapped>.5)n=normalize(N+hand*(tx*slope.x+ty*slope.y)*rsqrt(max(max(dot(tx,tx),dot(ty,ty)),1e-12))*(1.+.5*green));
      #endif
      float bent=clamp((.32+max(dot(n,uSun),0.))/(.32+max(dot(N,uSun),0.)),.3,1.8);
      float3 fill=lerp(_HdDown.rgb,_HdUp.rgb,n.y*.5+.5)*ao*(.82+.18*n.y+.5*(n.y-N.y)),L=uSunColor*sun*bent+fill;
      float lamp=SAMPLE_TEXTURE2D(_Lamps,sampler_LightA,vL).r;
      if(_Baked>.5)L+=_Glow.rgb*lamp*lamp*_HdLamp*lerp(5.,3.5,saturate(_RushQuality))*(.8+.2*n.y);
      float3 o=c*L;
      // Sunlight coming off warm stone fills the shade beside it.
      o+=c*uSunColor*_HdDown.rgb*ao*(1.-lit)*.10;
      #ifdef CLIFF
         if(_Ash>.5)o+=float3(2.4,.52,.07)*smoothstep(.35,.95,split)*(.55+.45*sin(_HdTime*.7+vW.y*.8+vW.x*.5));
      #endif
      float3 H=normalize(uSun+V);float seen=clamp(sun*.5+ao*.75,.08,1.),nv=max(dot(n,V),0.),nh=max(dot(n,H),0.);
      #if defined(GOLD)
         float dull=smoothstep(.35,.95,(1.-ao)*.8+big*.35);c*=lerp(1.,.5,dull);float3 R=reflect(-V,n);float f=pow(1.-nv,4.);
         // Sharpen the sky on exposed bevels and soften the return on recessed gold.
         float finish=saturate(_RushQuality)*(1.-dull);
         float3 sky=SkyAt(R,lerp(3.,5.5,dull)-finish);
         o=c*L*.32+lerp(1.,1.6,f)*c*sky*seen*(1.9+finish*(.48*f-.30))+c*uSunColor*lit*(pow(nh,lerp(150.,24.,dull))*lerp(4.,.8,dull)+.2*max(dot(n,uSun),0.));
      #elif defined(ENAMEL)
         float3 R=reflect(-V,n);float f=.045+.80*pow(1.-nv,4.);c*=.66+.12*big;
         o=c*L+SkyAt(R,3.5)*f*seen+uSunColor*lit*(pow(nh,260.)*.45+pow(nh,30.)*.05);
      #elif defined(CLOTH)
         o=c*L*(.94+.12*big);
      #else
         o+=uSunColor*lit*pow(nh,22.)*gloss*(1.-green);
         if(wet>.01){float3 R=reflect(-V,n);R.y=abs(R.y);float f=.04+.96*pow(1.-nv,4.);o+=wet*(f*SkyAt(R,2.5)*(.35+.65*seen)*1.2+uSunColor*lit*pow(nh,420.)*5.);}
      #endif
      // Warm reflected light in the Inferno recesses, fading out on lit faces.
      o+=_Ash*float3(.057,.034,.026)*(1.-smoothstep(.0,.32,max(o.r,max(o.g,o.b))));
      return float4(Finish(Air(o,vW)),1.);
   }
   ENDHLSL
  }
  Pass {
   Tags { "LightMode"="DepthOnly" }
   ColorMask R
   HLSLPROGRAM
   #pragma vertex Vert
   #pragma fragment Frag
   float4 Vert(Corner i):SV_POSITION{return TransformObjectToHClip(i.pos.xyz);}
   float4 Frag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
