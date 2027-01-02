Shader "Vault/HD Stage"
{
 Properties {
    [NoScaleOffset] _Map("Blurred view",2D)="black"{}
    _Area("Stage on screen",Vector)=(0,0,1,1)
    _Aspect("Screen shape",Float)=2
    _Coral("Coral won",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Area;float _Aspect,_Coral;
   CBUFFER_END
   TEXTURE2D(_Map); SAMPLER(sampler_Map);
   struct Corner { float3 pos:POSITION; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; };
   Spot Vert(Corner i){Spot o;o.uv=i.uv;o.clip=TransformWorldToHClip(TransformObjectToWorld(i.pos));return o;}
   float Beam(float a,float from,float top,float until,float most){return most*saturate(min((a-from)/(top-from),(until-a)/(until-top)));}
   // Colours are mixed as the browser mixes them, then handed over in linear light.
   float4 Frag(Spot i):SV_Target {
      float2 uv=i.uv,at=uv-.5;float pic=2.2222;
      if(_Aspect>pic)at.y*=pic/_Aspect;else at.x*=_Aspect/pic;
      float3 c=ToScreen(SAMPLE_TEXTURE2D_LOD(_Map,sampler_Map,at+.5,0.).rgb);float down=1.-uv.y;
      c=lerp(c,float3(.012,.078,.192),.68*saturate(1.-down/.55));c=lerp(c,float3(.024,.075,.161),.87*saturate((down-.55)/.42));
      c=lerp(c,lerp(float3(.02,.067,.192),lerp(float3(.012,.067,.18),float3(.02,.075,.169),saturate((uv.x-.54)/.46)),saturate(uv.x/.54)),uv.x<.54?lerp(.33,.57,uv.x/.54):lerp(.57,.84,(uv.x-.54)/.46));
      float2 q=(uv-_Area.xy)/_Area.zw;q.y=1.-q.y;
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
         float mask=saturate((q.y-.18)/.28),glow=.41*saturate(1.-length((q-float2(.5,.68))/float2(.7071,.9617))/.52);
         float2 d=(q-float2(.5,.8))*float2(1.2034,1.);float a=frac((atan2(d.x,-d.y)*57.29578+39.)/360.)*360.;
         float ray=max(max(Beam(a,0.,12.,18.,.17),Beam(a,18.,39.,52.,.224)),Beam(a,52.,70.,79.,.17));
         c=lerp(c,float3(1.,.929,.651),ray*mask);c=lerp(c,lerp(float3(.255,1.,.804),float3(1.,.396,.541),_Coral),glow*mask);
      }
      return float4(FromScreen(saturate(c)),1.);
   }
   ENDHLSL
  }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
  Pass {
   Name "DepthOnly" ColorMask R
   Tags { "LightMode"="DepthOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment DepthFrag
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Area;float _Aspect,_Coral;
   CBUFFER_END
   TEXTURE2D(_Map); SAMPLER(sampler_Map);
   struct Corner { float3 pos:POSITION; float2 uv:TEXCOORD0; };
   struct Spot { float4 clip:SV_POSITION; float2 uv:TEXCOORD0; };
   Spot Vert(Corner i){Spot o;o.uv=i.uv;o.clip=TransformWorldToHClip(TransformObjectToWorld(i.pos));return o;}
   float Beam(float a,float from,float top,float until,float most){return most*saturate(min((a-from)/(top-from),(until-a)/(until-top)));}
   // Colours are mixed as the browser mixes them, then handed over in linear light.
   float4 Frag(Spot i):SV_Target {
      float2 uv=i.uv,at=uv-.5;float pic=2.2222;
      if(_Aspect>pic)at.y*=pic/_Aspect;else at.x*=_Aspect/pic;
      float3 c=ToScreen(SAMPLE_TEXTURE2D_LOD(_Map,sampler_Map,at+.5,0.).rgb);float down=1.-uv.y;
      c=lerp(c,float3(.012,.078,.192),.68*saturate(1.-down/.55));c=lerp(c,float3(.024,.075,.161),.87*saturate((down-.55)/.42));
      c=lerp(c,lerp(float3(.02,.067,.192),lerp(float3(.012,.067,.18),float3(.02,.075,.169),saturate((uv.x-.54)/.46)),saturate(uv.x/.54)),uv.x<.54?lerp(.33,.57,uv.x/.54):lerp(.57,.84,(uv.x-.54)/.46));
      float2 q=(uv-_Area.xy)/_Area.zw;q.y=1.-q.y;
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
         float mask=saturate((q.y-.18)/.28),glow=.41*saturate(1.-length((q-float2(.5,.68))/float2(.7071,.9617))/.52);
         float2 d=(q-float2(.5,.8))*float2(1.2034,1.);float a=frac((atan2(d.x,-d.y)*57.29578+39.)/360.)*360.;
         float ray=max(max(Beam(a,0.,12.,18.,.17),Beam(a,18.,39.,52.,.224)),Beam(a,52.,70.,79.,.17));
         c=lerp(c,float3(1.,.929,.651),ray*mask);c=lerp(c,lerp(float3(.255,1.,.804),float3(1.,.396,.541),_Coral),glow*mask);
      }
      return float4(FromScreen(saturate(c)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
