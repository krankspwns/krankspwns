Shader "Vault/HD Item"
{
 Properties {
    [NoScaleOffset] _Lines("Engraving",2D)="black"{}
    [NoScaleOffset] _Worn("Wear",2D)="gray"{}
    _Tint("Colour",Vector)=(1,1,1,1)
    _Emit("Glow",Vector)=(0,0,0,0)
    _Kind("0 plain, 1 armour, 2 cloth, 3 skin, 4 stone, 5 gold plate, 6 dark plate, 7 light, 8 sleeve, 9 mushroom",Float)=0
    _Metal("Metal",Float)=0
    _Rough("Roughness",Float)=.5
    _Scale("Engraving size",Float)=2.2
    _Sunlit("Never shaded",Float)=0
    [Enum(UnityEngine.Rendering.CullMode)] _Cull("Cull",Float)=2
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull [_Cull]
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint,_Emit;float _Kind,_Metal,_Rough,_Scale,_Sunlit;
   CBUFFER_END
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_Lines); SAMPLER(sampler_Lines); TEXTURE2D(_Worn); SAMPLER(sampler_Worn);
   // Colour is stored as its square root. uv is the measured shade and wear.
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 m:TEXCOORD4; float2 wear:TEXCOORD5; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);
      o.w=Web(world);o.n=Web(TransformObjectToWorldNormal(i.normal));o.c=i.tint.rgb*i.tint.rgb*_Tint.rgb;
      o.p=Web(i.pos);o.m=Web(i.normal);o.wear=i.uv;o.clip=TransformWorldToHClip(world);return o;
   }
   float3 Lines(float2 st){return SAMPLE_TEXTURE2D(_Lines,sampler_Lines,float2(st.x,-st.y)).rgb;}
   float Worn(float2 st){return SAMPLE_TEXTURE2D(_Worn,sampler_Worn,float2(st.x,-st.y)).g;}
   float4 Frag(Spot i,bool front:SV_IsFrontFace):SV_Target {
      float3 base=i.c;int kind=(int)(_Kind+.5);
      // Sleeves are painted in one picture, eight across. _Emit.xy says which.
      if(kind==8){float2 at=clamp(i.wear,.004,.996);base*=SAMPLE_TEXTURE2D_LOD(_Worn,sampler_Worn,float2((_Emit.x+at.x)/8.,1.-(_Emit.y+at.y)/8.),0.).rgb;}
      if(kind==7)return float4(Fogged(saturate(base),i.w),1.);
      float3 N=normalize(i.n)*(front?1.:-1.),V=normalize(HdCamera()-i.w),side=normalize(i.m),n=N,c=base,emit=kind==8?0.:_Emit.rgb;
      float3 px=ddx(i.w),py=ddy(i.w),dp=ddx(i.p),dq=ddy(i.p),n1=ddx(side),n2=ddy(side);
      float metal=_Metal,rough=_Rough,openD=1.,openS=1.;
      if(kind>0&&kind!=8){
         float3 w=pow(abs(side),6.);w/=w.x+w.y+w.z;bool plate=kind==5||kind==6;float3 q=i.p*_Scale;
         float3 a=Lines(q.zy),b=Lines(q.xz),d=Lines(q.xy),e=plate?i.p*.55:q*.62+.31;
         float lines=a.b*w.x+b.b*w.y+d.b*w.z,worn=Worn(e.zy)*w.x+Worn(e.xz)*w.y+Worn(e.xy)*w.z,grit=0.;
         a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;d.xy=d.xy*2.-1.;
         float3 slope=-(float3(0.,a.y,a.x)*w.x+float3(b.x,0.,b.y)*w.y+float3(d.x,d.y,0.)*w.z);
         if(plate){
            float open=i.wear.x,edge=smoothstep(.50,.92,i.wear.y);
            if(kind==6){
               if(i.wear.x+i.wear.y<.004){lines=0.;slope=0.;}
               c=base*lerp(.30,.92,worn*1.5)*lerp(.25,1.,open);c=lerp(c,float3(.34,.24,.72),edge*.26*worn);
               rough=clamp(.10+.34*worn+.25*(1.-open)-.05*edge,.07,1.);metal=.55;slope*=.85;
               float beat=.55+.45*sin(_HdTime*1.7+i.p.y*2.2+i.p.x);emit+=float3(.42,.08,1.)*pow(max(lines,0.),1.5)*(.45+1.3*beat)*smoothstep(.25,.7,open);
            }else{
               float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g)*smoothstep(.35,.62,open)*(1.-edge*.8);
               c=base*lerp(float3(.30,.17,.10),1.06,smoothstep(.10,.85,open))*lerp(.80,1.16,worn*1.5);c*=1.-.52*lines*gilt;
               c=lerp(c,c*1.35+float3(.16,.11,.04),edge*(.35+.5*worn));
               rough=clamp(.20+.36*worn+.34*(1.-open)-.10*edge+.16*lines*gilt,.07,1.);metal=lerp(.45,.82,smoothstep(.2,.45,base.r-base.b));slope*=.75*gilt;
            }
            openD=lerp(.35,1.,open);openS=lerp(kind==6?.12:.12,1.,smoothstep(.05,.7,open));
         }else{
            worn=saturate(worn*1.7);
            // Bevels and rims catch the light even on shapes without measured wear.
            float turn=(dot(n1,dp)+dot(n2,dq))/max(dot(dp,dp)+dot(dq,dq),1e-9),shut=smoothstep(.46,1.,i.wear.x);
            float edge=max(smoothstep(.80,1.,i.wear.y)*.6,smoothstep(24.,80.,turn)*.8)*(1.-shut);
            float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g),pale=smoothstep(.26,.42,min(base.r,min(base.g,base.b)));
            float aqua=smoothstep(.45,.75,min(base.g,base.b)-base.r),rose=smoothstep(.25,.38,min(base.r,base.b)-base.g),lit=max(aqua,rose);
            float carved=(1.-edge)*(1.-.7*shut)*(1.-lit)*(1.-pale);worn=lerp(worn,.62,pale*.75);
            if(kind==1){
               float3 gold=base*lerp(.74,1.18,worn)*(1.-.50*lines*carved),paint=base*lerp(.92,1.40,worn);
               paint=lerp(paint,paint*1.35+float3(.20,.125,.035)*(1.-pale),lines*carved*.55);
               paint=lerp(paint,float3(.52,.40,.24),edge*smoothstep(.55,.80,worn)*.55*(1.-pale));
               c=lerp(paint,lerp(gold,gold*1.30+float3(.14,.10,.035),edge*(.35+.5*worn)),gilt);
               c*=lerp(1.,float3(.44,.34,.32),shut);c=lerp(c,base,lit);
               rough=clamp(lerp(lerp(.20,.46,worn),lerp(.17,.42,worn),gilt)+.34*shut-.08*edge+.14*lines*carved*gilt,.08,1.);
               metal=lerp(max(.16,_Metal*.55),.88,gilt)*(1.-.7*pale*(1.-gilt));metal=lerp(metal,.7,edge*smoothstep(.55,.80,worn)*(1.-pale));
               slope*=lerp(.34,.72,gilt)*carved;grit=.0025*(1.-pale)*worn;
               emit+=c*(.84*smoothstep(.6,.85,min(base.g,base.b)-base.r)+.74*rose)*_Emit.w;
            }else if(kind==2){
               float2 t=i.p.xy*150.+i.p.zz*float2(110.,0.);float weave=.5+.25*sin(t.x)+.25*sin(t.y),far=saturate(fwidth(t.x)*.5);
               c=base*lerp(.62,1.12,worn)*lerp(lerp(.78,1.12,weave),.95,far);rough=.96;slope=0.;grit=.035*worn;
            }else if(kind==3){
               c=base*lerp(.74,1.12,worn);c=lerp(c,c*float3(.55,.38,.25),smoothstep(.62,.80,worn)*.6);rough=lerp(.52,.78,worn);slope=0.;grit=.008*worn;
            }else if(kind==9){
               float at=atan2(i.p.x,i.p.z),ray=.5+.5*sin(at*90.+1.2*sin(at*7.+i.p.y*9.)),spot=smoothstep(.55,.72,min(base.r,min(base.g,base.b)));
               ray=lerp(ray,.5,saturate(fwidth(at)*60.));
               c=base*lerp(lerp(.90,1.05,ray)*lerp(.70,1.22,worn)*lerp(.80,1.12,smoothstep(0.,.55,i.p.y)),lerp(.86,1.05,worn),spot);
               rough=lerp(.14,.32,worn);slope=0.;grit=.012*worn;
            }else{
               c=base*lerp(.42,1.30,worn)*lerp(1.,1.25,edge);rough=lerp(.92,.60,worn);slope*=.12;grit=.06*worn;
            }
            openD=1.-.72*shut;openS=openD*openD;
         }
         float3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);
         float3 grad=(det<0.?-1.:1.)*((dot(slope,dp)+ddx(grit))*r1+(dot(slope,dq)+ddy(grit))*r2);
         n=normalize(abs(det)*N-grad);
         if(kind==9)emit+=c*(.05+.42*pow(saturate(1.-abs(dot(V,n))),2.5));
      }
      float3 b1=max(abs(ddx(N)),abs(ddy(N)));rough=min(max(rough,.0525)+max(b1.x,max(b1.y,b1.z)),1.);
      if(_HdStudio>.5)return float4(saturate(Studio(c,n,rough,metal)+emit),1.);
   Light key=GetMainLight(TransformWorldToShadowCoord(Web(i.w)));
      float3 H=normalize(_HdSun.xyz+V),sun=_HdSunColor.rgb/.86*max(key.shadowAttenuation,_Sunlit);float nl=max(dot(n,_HdSun.xyz),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);
      float3 f0=lerp(.04,c,metal),matte=c*(1.-metal);float a2=rough*rough;a2*=a2;float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
      float3 F=f0+(1.-f0)*pow(1.-vh,5.),E=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
      float3 o=sun*nl*(matte*.3183+F*D*G)+matte*(lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.207+SkyAt(float3(n.x,abs(n.y)*.5+.3,n.z),7.)*.68)*openD+SkyAt(reflect(-V,n),lerp(0.,8.,rough))*E*.68*openS+emit;
      return float4(Fogged(Film(o),i.w),1.);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   Cull [_Cull]
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint,_Emit;float _Kind,_Metal,_Rough,_Scale,_Sunlit;
   CBUFFER_END
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_Lines); SAMPLER(sampler_Lines); TEXTURE2D(_Worn); SAMPLER(sampler_Worn);
   // Colour is stored as its square root. uv is the measured shade and wear.
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 m:TEXCOORD4; float2 wear:TEXCOORD5; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);
      o.w=Web(world);o.n=Web(TransformObjectToWorldNormal(i.normal));o.c=i.tint.rgb*i.tint.rgb*_Tint.rgb;
      o.p=Web(i.pos);o.m=Web(i.normal);o.wear=i.uv;o.clip=TransformWorldToHClip(world);return o;
   }
   float3 Lines(float2 st){return SAMPLE_TEXTURE2D(_Lines,sampler_Lines,float2(st.x,-st.y)).rgb;}
   float Worn(float2 st){return SAMPLE_TEXTURE2D(_Worn,sampler_Worn,float2(st.x,-st.y)).g;}
   float4 Frag(Spot i,bool front:SV_IsFrontFace):SV_Target {
      float3 base=i.c;int kind=(int)(_Kind+.5);
      // Sleeves are painted in one picture, eight across. _Emit.xy says which.
      if(kind==8){float2 at=clamp(i.wear,.004,.996);base*=SAMPLE_TEXTURE2D_LOD(_Worn,sampler_Worn,float2((_Emit.x+at.x)/8.,1.-(_Emit.y+at.y)/8.),0.).rgb;}
      if(kind==7)return float4(Fogged(saturate(base),i.w),1.);
      float3 N=normalize(i.n)*(front?1.:-1.),V=normalize(HdCamera()-i.w),side=normalize(i.m),n=N,c=base,emit=kind==8?0.:_Emit.rgb;
      float3 px=ddx(i.w),py=ddy(i.w),dp=ddx(i.p),dq=ddy(i.p),n1=ddx(side),n2=ddy(side);
      float metal=_Metal,rough=_Rough,openD=1.,openS=1.;
      if(kind>0&&kind!=8){
         float3 w=pow(abs(side),6.);w/=w.x+w.y+w.z;bool plate=kind==5||kind==6;float3 q=i.p*_Scale;
         float3 a=Lines(q.zy),b=Lines(q.xz),d=Lines(q.xy),e=plate?i.p*.55:q*.62+.31;
         float lines=a.b*w.x+b.b*w.y+d.b*w.z,worn=Worn(e.zy)*w.x+Worn(e.xz)*w.y+Worn(e.xy)*w.z,grit=0.;
         a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;d.xy=d.xy*2.-1.;
         float3 slope=-(float3(0.,a.y,a.x)*w.x+float3(b.x,0.,b.y)*w.y+float3(d.x,d.y,0.)*w.z);
         if(plate){
            float open=i.wear.x,edge=smoothstep(.50,.92,i.wear.y);
            if(kind==6){
               if(i.wear.x+i.wear.y<.004){lines=0.;slope=0.;}
               c=base*lerp(.30,.92,worn*1.5)*lerp(.25,1.,open);c=lerp(c,float3(.34,.24,.72),edge*.26*worn);
               rough=clamp(.10+.34*worn+.25*(1.-open)-.05*edge,.07,1.);metal=.55;slope*=.85;
               float beat=.55+.45*sin(_HdTime*1.7+i.p.y*2.2+i.p.x);emit+=float3(.42,.08,1.)*pow(max(lines,0.),1.5)*(.45+1.3*beat)*smoothstep(.25,.7,open);
            }else{
               float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g)*smoothstep(.35,.62,open)*(1.-edge*.8);
               c=base*lerp(float3(.30,.17,.10),1.06,smoothstep(.10,.85,open))*lerp(.80,1.16,worn*1.5);c*=1.-.52*lines*gilt;
               c=lerp(c,c*1.35+float3(.16,.11,.04),edge*(.35+.5*worn));
               rough=clamp(.20+.36*worn+.34*(1.-open)-.10*edge+.16*lines*gilt,.07,1.);metal=lerp(.45,.82,smoothstep(.2,.45,base.r-base.b));slope*=.75*gilt;
            }
            openD=lerp(.35,1.,open);openS=lerp(kind==6?.12:.12,1.,smoothstep(.05,.7,open));
         }else{
            worn=saturate(worn*1.7);
            // Bevels and rims catch the light even on shapes without measured wear.
            float turn=(dot(n1,dp)+dot(n2,dq))/max(dot(dp,dp)+dot(dq,dq),1e-9),shut=smoothstep(.46,1.,i.wear.x);
            float edge=max(smoothstep(.80,1.,i.wear.y)*.6,smoothstep(24.,80.,turn)*.8)*(1.-shut);
            float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g),pale=smoothstep(.26,.42,min(base.r,min(base.g,base.b)));
            float aqua=smoothstep(.45,.75,min(base.g,base.b)-base.r),rose=smoothstep(.25,.38,min(base.r,base.b)-base.g),lit=max(aqua,rose);
            float carved=(1.-edge)*(1.-.7*shut)*(1.-lit)*(1.-pale);worn=lerp(worn,.62,pale*.75);
            if(kind==1){
               float3 gold=base*lerp(.74,1.18,worn)*(1.-.50*lines*carved),paint=base*lerp(.92,1.40,worn);
               paint=lerp(paint,paint*1.35+float3(.20,.125,.035)*(1.-pale),lines*carved*.55);
               paint=lerp(paint,float3(.52,.40,.24),edge*smoothstep(.55,.80,worn)*.55*(1.-pale));
               c=lerp(paint,lerp(gold,gold*1.30+float3(.14,.10,.035),edge*(.35+.5*worn)),gilt);
               c*=lerp(1.,float3(.44,.34,.32),shut);c=lerp(c,base,lit);
               rough=clamp(lerp(lerp(.20,.46,worn),lerp(.17,.42,worn),gilt)+.34*shut-.08*edge+.14*lines*carved*gilt,.08,1.);
               metal=lerp(max(.16,_Metal*.55),.88,gilt)*(1.-.7*pale*(1.-gilt));metal=lerp(metal,.7,edge*smoothstep(.55,.80,worn)*(1.-pale));
               slope*=lerp(.34,.72,gilt)*carved;grit=.0025*(1.-pale)*worn;
               emit+=c*(.84*smoothstep(.6,.85,min(base.g,base.b)-base.r)+.74*rose)*_Emit.w;
            }else if(kind==2){
               float2 t=i.p.xy*150.+i.p.zz*float2(110.,0.);float weave=.5+.25*sin(t.x)+.25*sin(t.y),far=saturate(fwidth(t.x)*.5);
               c=base*lerp(.62,1.12,worn)*lerp(lerp(.78,1.12,weave),.95,far);rough=.96;slope=0.;grit=.035*worn;
            }else if(kind==3){
               c=base*lerp(.74,1.12,worn);c=lerp(c,c*float3(.55,.38,.25),smoothstep(.62,.80,worn)*.6);rough=lerp(.52,.78,worn);slope=0.;grit=.008*worn;
            }else if(kind==9){
               float at=atan2(i.p.x,i.p.z),ray=.5+.5*sin(at*90.+1.2*sin(at*7.+i.p.y*9.)),spot=smoothstep(.55,.72,min(base.r,min(base.g,base.b)));
               ray=lerp(ray,.5,saturate(fwidth(at)*60.));
               c=base*lerp(lerp(.90,1.05,ray)*lerp(.70,1.22,worn)*lerp(.80,1.12,smoothstep(0.,.55,i.p.y)),lerp(.86,1.05,worn),spot);
               rough=lerp(.14,.32,worn);slope=0.;grit=.012*worn;
            }else{
               c=base*lerp(.42,1.30,worn)*lerp(1.,1.25,edge);rough=lerp(.92,.60,worn);slope*=.12;grit=.06*worn;
            }
            openD=1.-.72*shut;openS=openD*openD;
         }
         float3 r1=cross(py,N),r2=cross(N,px);float det=dot(px,r1);
         float3 grad=(det<0.?-1.:1.)*((dot(slope,dp)+ddx(grit))*r1+(dot(slope,dq)+ddy(grit))*r2);
         n=normalize(abs(det)*N-grad);
         if(kind==9)emit+=c*(.05+.42*pow(saturate(1.-abs(dot(V,n))),2.5));
      }
      float3 b1=max(abs(ddx(N)),abs(ddy(N)));rough=min(max(rough,.0525)+max(b1.x,max(b1.y,b1.z)),1.);
      if(_HdStudio>.5)return float4(saturate(Studio(c,n,rough,metal)+emit),1.);
   Light key=GetMainLight(TransformWorldToShadowCoord(Web(i.w)));
      float3 H=normalize(_HdSun.xyz+V),sun=_HdSunColor.rgb/.86*max(key.shadowAttenuation,_Sunlit);float nl=max(dot(n,_HdSun.xyz),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);
      float3 f0=lerp(.04,c,metal),matte=c*(1.-metal);float a2=rough*rough;a2*=a2;float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
      float3 F=f0+(1.-f0)*pow(1.-vh,5.),E=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
      float3 o=sun*nl*(matte*.3183+F*D*G)+matte*(lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.207+SkyAt(float3(n.x,abs(n.y)*.5+.3,n.z),7.)*.68)*openD+SkyAt(reflect(-V,n),lerp(0.,8.,rough))*E*.68*openS+emit;
      return float4(Fogged(Film(o),i.w),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
  Pass {
   Name "ShadowCaster"
   Tags { "LightMode"="ShadowCaster" }
   ColorMask 0
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Drop
   #pragma fragment Nothing
   #include "HdCommon.hlsl"
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
   float3 _LightDirection;
   float4 Drop(float3 pos:POSITION,float3 normal:NORMAL):SV_POSITION {
      float4 clip=TransformWorldToHClip(ApplyShadowBias(TransformObjectToWorld(pos),normalize(mul((float3x3)UNITY_MATRIX_M,normal)),_LightDirection));
      #if UNITY_REVERSED_Z
      clip.z=min(clip.z,UNITY_NEAR_CLIP_VALUE);
      #else
      clip.z=max(clip.z,UNITY_NEAR_CLIP_VALUE);
      #endif
      return clip;
   }
   half4 Nothing():SV_Target {return 0;}
   ENDHLSL
  }
 }
}
