Shader "Vault/HD Prop"
{
 Properties {
    [NoScaleOffset] _Lines("Engraving",2D)="black"{}
    [NoScaleOffset] _Worn("Wear",2D)="gray"{}
    _Metal("Metal",Float)=.27
    _Rough("Roughness",Float)=.31
    _Scale("Engraving size",Float)=.9
    _Wave("Arrows bob",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
   #pragma multi_compile_fragment _ _SHADOWS_SOFT
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Metal,_Rough,_Scale,_Wave;
   CBUFFER_END
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_Lines); SAMPLER(sampler_Lines); TEXTURE2D(_Worn); SAMPLER(sampler_Worn);
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; };
   // boost.js:56-68, as HD Light: the brass arrows bob, and jump when a runner takes the pad.
   float4 _HdLanes[8];
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);float still=step(.5,_HdStill),wave=(1.-still)*pow(max(0.,cos(_HdTime*5.2-i.uv.x*1.4)),3.);
      float left=_HdLanes[min(7,(int)(i.uv.y+.5))].x,active=step(.0001,left),age=1.-left,kick=active*(1.-still)*max(0.,sin((age-i.uv.x*.064)*6.2831853))*(1.-age);
      world.y+=_Wave*(.066*wave+.31*kick);
      o.w=Web(world);o.n=Web(i.normal);o.c=i.tint.rgb;o.clip=TransformWorldToHClip(world);return o;
   }
   float3 Lines(float2 st){return SAMPLE_TEXTURE2D(_Lines,sampler_Lines,float2(st.x,-st.y)).rgb;}
   float Worn(float2 st){return SAMPLE_TEXTURE2D(_Worn,sampler_Worn,float2(st.x,-st.y)).g;}
   float4 Frag(Spot i):SV_Target {
      float3 N=normalize(i.n),V=normalize(HdCamera()-i.w),base=i.c,q=i.w*_Scale,e=q*.62+.31,w=pow(abs(N),6.);w/=w.x+w.y+w.z;
      float3 a=Lines(q.zy),b=Lines(q.xz),d=Lines(q.xy);float lines=a.b*w.x+b.b*w.y+d.b*w.z,worn=saturate((Worn(e.zy)*w.x+Worn(e.xz)*w.y+Worn(e.xy)*w.z)*1.7);
      float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g),pale=smoothstep(.26,.42,min(base.r,min(base.g,base.b)));
      float lit=max(smoothstep(.45,.75,min(base.g,base.b)-base.r),smoothstep(.25,.38,min(base.r,base.b)-base.g)),carved=(1.-lit)*(1.-pale);worn=lerp(worn,.62,pale*.75);
      float3 gold=base*lerp(.74,1.18,worn)*(1.-.5*lines*carved),paint=base*lerp(.92,1.40,worn);paint=lerp(paint,paint*1.35+float3(.20,.125,.035)*(1.-pale),lines*carved*.55);
      float3 c=lerp(lerp(paint,gold,gilt),base,lit);float rough=clamp(lerp(lerp(.20,.46,worn),lerp(.17,.42,worn),gilt)+.14*lines*carved*gilt,.08,1.);
      float3 slope=-(float3(0.,a.g*2.-1.,a.r*2.-1.)*w.x+float3(b.r*2.-1.,0.,b.g*2.-1.)*w.y+float3(d.r*2.-1.,d.g*2.-1.,0.)*w.z);
      float3 n=normalize(N+(slope-N*dot(slope,N))*.35*carved);
      Light key=GetMainLight(TransformWorldToShadowCoord(Web(i.w)));
      float3 H=normalize(_HdSun.xyz+V),sun=_HdSunColor.rgb/.86*key.shadowAttenuation;float nl=max(dot(n,_HdSun.xyz),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);
      float3 f0=lerp(.04,c,_Metal),matte=c*(1.-_Metal);float a2=rough*rough;a2*=a2;float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
      float3 F=f0+(1.-f0)*pow(1.-vh,5.),E=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
      float3 o=sun*nl*(matte*.3183+F*D*G)+matte*(lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.207+SkyAt(float3(n.x,abs(n.y)*.5+.3,n.z),7.)*.68)+SkyAt(reflect(-V,n),lerp(0.,8.,rough))*E*.68;
      return float4(Fogged(Film(o),i.w),1.);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float _Metal,_Rough,_Scale,_Wave;
   CBUFFER_END
   #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
   TEXTURE2D(_Lines); SAMPLER(sampler_Lines); TEXTURE2D(_Worn); SAMPLER(sampler_Worn);
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; };
   // boost.js:56-68, as HD Light: the brass arrows bob, and jump when a runner takes the pad.
   float4 _HdLanes[8];
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos);float still=step(.5,_HdStill),wave=(1.-still)*pow(max(0.,cos(_HdTime*5.2-i.uv.x*1.4)),3.);
      float left=_HdLanes[min(7,(int)(i.uv.y+.5))].x,active=step(.0001,left),age=1.-left,kick=active*(1.-still)*max(0.,sin((age-i.uv.x*.064)*6.2831853))*(1.-age);
      world.y+=_Wave*(.066*wave+.31*kick);
      o.w=Web(world);o.n=Web(i.normal);o.c=i.tint.rgb;o.clip=TransformWorldToHClip(world);return o;
   }
   float3 Lines(float2 st){return SAMPLE_TEXTURE2D(_Lines,sampler_Lines,float2(st.x,-st.y)).rgb;}
   float Worn(float2 st){return SAMPLE_TEXTURE2D(_Worn,sampler_Worn,float2(st.x,-st.y)).g;}
   float4 Frag(Spot i):SV_Target {
      float3 N=normalize(i.n),V=normalize(HdCamera()-i.w),base=i.c,q=i.w*_Scale,e=q*.62+.31,w=pow(abs(N),6.);w/=w.x+w.y+w.z;
      float3 a=Lines(q.zy),b=Lines(q.xz),d=Lines(q.xy);float lines=a.b*w.x+b.b*w.y+d.b*w.z,worn=saturate((Worn(e.zy)*w.x+Worn(e.xz)*w.y+Worn(e.xy)*w.z)*1.7);
      float gilt=smoothstep(.16,.34,base.r-base.b)*smoothstep(.15,.28,base.g),pale=smoothstep(.26,.42,min(base.r,min(base.g,base.b)));
      float lit=max(smoothstep(.45,.75,min(base.g,base.b)-base.r),smoothstep(.25,.38,min(base.r,base.b)-base.g)),carved=(1.-lit)*(1.-pale);worn=lerp(worn,.62,pale*.75);
      float3 gold=base*lerp(.74,1.18,worn)*(1.-.5*lines*carved),paint=base*lerp(.92,1.40,worn);paint=lerp(paint,paint*1.35+float3(.20,.125,.035)*(1.-pale),lines*carved*.55);
      float3 c=lerp(lerp(paint,gold,gilt),base,lit);float rough=clamp(lerp(lerp(.20,.46,worn),lerp(.17,.42,worn),gilt)+.14*lines*carved*gilt,.08,1.);
      float3 slope=-(float3(0.,a.g*2.-1.,a.r*2.-1.)*w.x+float3(b.r*2.-1.,0.,b.g*2.-1.)*w.y+float3(d.r*2.-1.,d.g*2.-1.,0.)*w.z);
      float3 n=normalize(N+(slope-N*dot(slope,N))*.35*carved);
      Light key=GetMainLight(TransformWorldToShadowCoord(Web(i.w)));
      float3 H=normalize(_HdSun.xyz+V),sun=_HdSunColor.rgb/.86*key.shadowAttenuation;float nl=max(dot(n,_HdSun.xyz),0.),nv=max(dot(n,V),.001),nh=max(dot(n,H),0.),vh=max(dot(V,H),0.);
      float3 f0=lerp(.04,c,_Metal),matte=c*(1.-_Metal);float a2=rough*rough;a2*=a2;float den=nh*nh*(a2-1.)+1.,D=a2/(3.14159*den*den),G=.5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-4);
      float3 F=f0+(1.-f0)*pow(1.-vh,5.),E=f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.);
      float3 o=sun*nl*(matte*.3183+F*D*G)+matte*(lerp(_HdDown.rgb/.66,_HdUp.rgb/1.02,n.y*.5+.5)*.207+SkyAt(float3(n.x,abs(n.y)*.5+.3,n.z),7.)*.68)+SkyAt(reflect(-V,n),lerp(0.,8.,rough))*E*.68;
      return float4(Fogged(Film(o),i.w),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
