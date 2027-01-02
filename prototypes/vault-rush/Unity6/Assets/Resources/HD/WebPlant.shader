Shader "Vault/Web Plant"
{
 Properties {
    [NoScaleOffset] _Map("Leaf",2D)="white"{}
    _Pick("Which sun",Vector)=(1,0,0,0)
    _Turn("Garden turn",Vector)=(1,0,0,0)
    _Sway("Sway",Float)=0
    _Near("Vanishes past",Float)=0
    _Back("Light through",Float)=.4
    _Shine("Brightness",Float)=1
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="TransparentCutout" "Queue"="AlphaTest" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   Cull Off
   HLSLPROGRAM
   #pragma target 3.5
   #pragma only_renderers gles3
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile_local _ UP LOOSE
   #pragma multi_compile_local _ PICTURE
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Pick,_Turn;float _Sway,_Near,_Back,_Shine;
   CBUFFER_END
   // One entry per plant, straight from the map files.
   struct Leaf { float4 at; float4 nose; uint hue; uint sunny; };
   #if defined(SHADER_API_GLES3)
   Texture2D<float4> _LeafMap;
   #else
   StructuredBuffer<Leaf> _Leaves;
   #endif
   TEXTURE2D(_Map); SAMPLER(sampler_Map);
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float2 uv:TEXCOORD0; uint id:SV_InstanceID; };
   struct Spot { float4 clip:SV_POSITION; float4 uv:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; };
   float4 Bytes(uint v){return float4(v&255,v>>8&255,v>>16&255,v>>24)/255.;}
   float3 Garden(float3 p){return float3(_Turn.x*p.x+_Turn.y*p.z,p.y,_Turn.x*p.z-_Turn.y*p.x);}
   float2 Spin(float2 p,float s,float c){return float2(c*p.x-s*p.y,s*p.x+c*p.y);}
   Spot Vert(Corner i){
      #if defined(SHADER_API_GLES3)
      int3 baseUV=int3((i.id%256u)*4u,i.id/256u,0);
      Leaf l=(Leaf)0;
      float4 at=_LeafMap.Load(baseUV);
      l.nose=_LeafMap.Load(baseUV+int3(1,0,0));
      float4 hue=_LeafMap.Load(baseUV+int3(2,0,0)),sunny=_LeafMap.Load(baseUV+int3(3,0,0));
      #else
      Leaf l=_Leaves[i.id];float4 at=l.at,hue=Bytes(l.hue),sunny=Bytes(l.sunny);
      #endif
      float3 root=Garden(at.xyz),n=normalize(Garden(l.nose.xyz)),p=i.pos,nn=i.normal;float s=sin(l.nose.w),c=cos(l.nose.w);
      float gust=sin(_HdTime*1.1+root.x*.5+root.z*.35)*.6+sin(_HdTime*2.7+root.x*1.3+root.z)*.4;
      #ifdef UP
         p.xz=Spin(p.xz,s,c);nn.xz=Spin(nn.xz,s,c);p*=at.w;
         if(_Near>0.)p*=1.-smoothstep(_Near*.7,_Near,distance(root,HdCamera()));
         p.xz+=float2(.8,.5)*gust*p.y*p.y*_Sway*6.;
         for(int k=0;k<4;k++){float2 away=root.xz+p.xz-_HdPush[k].xz;float near=smoothstep(.75,.0,length(away))*step(abs(root.y-_HdPush[k].y),.7);p.xz+=normalize(away+.001)*near*p.y*.9;p.y*=1.-near*.55;}
         p+=root;
      #else
         #ifdef LOOSE
            n=normalize(n+.95*normalize(float3(sin(at.x*91.7+at.z*37.1),cos(at.y*83.3+at.x*51.9),sin(at.z*71.3+at.y*29.7))+.001));
         #endif
         float3 t=normalize(cross(abs(n.y)>.9?float3(1.,0.,0.):float3(0.,1.,0.),n)),b=cross(n,t);p.xy=Spin(p.xy,s,c);p=root+(t*p.x+b*p.y+n*p.z)*at.w+(t*.7+b*.4)*gust*_Sway;nn=normalize(t*nn.x+b*nn.y+n*nn.z);nn=normalize(nn*.30+Garden(l.nose.xyz));
      #endif
      Spot o;o.uv=float4(i.uv,dot(sunny,_Pick),hue.a);o.n=nn;o.c=hue.rgb*hue.rgb;o.p=p;o.clip=TransformWorldToHClip(Web(p));return o;
   }
   float4 Frag(Spot i):SV_Target {
      float3 vP=i.p,toPiece=vP-_HdEye.xyz;float along=clamp(dot(toPiece,_HdSight.xyz)/max(.001,dot(_HdSight.xyz,_HdSight.xyz)),0.,1.);
      if(vP.y>1.2&&length(toPiece-_HdSight.xyz*along)<.9)discard;
      float3 c=i.c;
      #ifdef PICTURE
         float4 t=SAMPLE_TEXTURE2D(_Map,sampler_Map,i.uv.xy);if(t.a<.45)discard;c*=t.rgb;
      #else
         c*=lerp(.45,1.15,i.uv.y);
      #endif
      float d=dot(normalize(i.n),_HdSun.xyz);float3 v=normalize(HdCamera()-vP);float thru=pow(max(dot(-v,_HdSun.xyz),0.),3.);
      float3 l=_HdSunColor.rgb*i.uv.z*(max(d,0.)*.85+_Back*(.16+max(-d,0.)*.32+thru*.9))+lerp(_HdDown.rgb,_HdUp.rgb,i.n.y*.5+.5)*(.34+.75*i.uv.w);
      return float4(Finish(Air(c*l*_Shine,vP)),1.);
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
   #pragma only_renderers gles3
   #pragma vertex Vert
   #pragma fragment Frag
   #pragma multi_compile_local _ UP LOOSE
   #pragma multi_compile_local _ PICTURE
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Pick,_Turn;float _Sway,_Near,_Back,_Shine;
   CBUFFER_END
   // One entry per plant, straight from the map files.
   struct Leaf { float4 at; float4 nose; uint hue; uint sunny; };
   #if defined(SHADER_API_GLES3)
   Texture2D<float4> _LeafMap;
   #else
   StructuredBuffer<Leaf> _Leaves;
   #endif
   TEXTURE2D(_Map); SAMPLER(sampler_Map);
   struct Corner { float3 pos:POSITION; float3 normal:NORMAL; float2 uv:TEXCOORD0; uint id:SV_InstanceID; };
   struct Spot { float4 clip:SV_POSITION; float4 uv:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; };
   float4 Bytes(uint v){return float4(v&255,v>>8&255,v>>16&255,v>>24)/255.;}
   float3 Garden(float3 p){return float3(_Turn.x*p.x+_Turn.y*p.z,p.y,_Turn.x*p.z-_Turn.y*p.x);}
   float2 Spin(float2 p,float s,float c){return float2(c*p.x-s*p.y,s*p.x+c*p.y);}
   Spot Vert(Corner i){
      #if defined(SHADER_API_GLES3)
      int3 baseUV=int3((i.id%256u)*4u,i.id/256u,0);
      Leaf l=(Leaf)0;
      float4 at=_LeafMap.Load(baseUV);
      l.nose=_LeafMap.Load(baseUV+int3(1,0,0));
      float4 hue=_LeafMap.Load(baseUV+int3(2,0,0)),sunny=_LeafMap.Load(baseUV+int3(3,0,0));
      #else
      Leaf l=_Leaves[i.id];float4 at=l.at,hue=Bytes(l.hue),sunny=Bytes(l.sunny);
      #endif
      float3 root=Garden(at.xyz),n=normalize(Garden(l.nose.xyz)),p=i.pos,nn=i.normal;float s=sin(l.nose.w),c=cos(l.nose.w);
      float gust=sin(_HdTime*1.1+root.x*.5+root.z*.35)*.6+sin(_HdTime*2.7+root.x*1.3+root.z)*.4;
      #ifdef UP
         p.xz=Spin(p.xz,s,c);nn.xz=Spin(nn.xz,s,c);p*=at.w;
         if(_Near>0.)p*=1.-smoothstep(_Near*.7,_Near,distance(root,HdCamera()));
         p.xz+=float2(.8,.5)*gust*p.y*p.y*_Sway*6.;
         for(int k=0;k<4;k++){float2 away=root.xz+p.xz-_HdPush[k].xz;float near=smoothstep(.75,.0,length(away))*step(abs(root.y-_HdPush[k].y),.7);p.xz+=normalize(away+.001)*near*p.y*.9;p.y*=1.-near*.55;}
         p+=root;
      #else
         #ifdef LOOSE
            n=normalize(n+.95*normalize(float3(sin(at.x*91.7+at.z*37.1),cos(at.y*83.3+at.x*51.9),sin(at.z*71.3+at.y*29.7))+.001));
         #endif
         float3 t=normalize(cross(abs(n.y)>.9?float3(1.,0.,0.):float3(0.,1.,0.),n)),b=cross(n,t);p.xy=Spin(p.xy,s,c);p=root+(t*p.x+b*p.y+n*p.z)*at.w+(t*.7+b*.4)*gust*_Sway;nn=normalize(t*nn.x+b*nn.y+n*nn.z);nn=normalize(nn*.30+Garden(l.nose.xyz));
      #endif
      Spot o;o.uv=float4(i.uv,dot(sunny,_Pick),hue.a);o.n=nn;o.c=hue.rgb*hue.rgb;o.p=p;o.clip=TransformWorldToHClip(Web(p));return o;
   }
   float4 Frag(Spot i):SV_Target {
      float3 vP=i.p,toPiece=vP-_HdEye.xyz;float along=clamp(dot(toPiece,_HdSight.xyz)/max(.001,dot(_HdSight.xyz,_HdSight.xyz)),0.,1.);
      if(vP.y>1.2&&length(toPiece-_HdSight.xyz*along)<.9)discard;
      float3 c=i.c;
      #ifdef PICTURE
         float4 t=SAMPLE_TEXTURE2D(_Map,sampler_Map,i.uv.xy);if(t.a<.45)discard;c*=t.rgb;
      #else
         c*=lerp(.45,1.15,i.uv.y);
      #endif
      float d=dot(normalize(i.n),_HdSun.xyz);float3 v=normalize(HdCamera()-vP);float thru=pow(max(dot(-v,_HdSun.xyz),0.),3.);
      float3 l=_HdSunColor.rgb*i.uv.z*(max(d,0.)*.85+_Back*(.16+max(-d,0.)*.32+thru*.9))+lerp(_HdDown.rgb,_HdUp.rgb,i.n.y*.5+.5)*(.34+.75*i.uv.w);
      return float4(Finish(Air(c*l*_Shine,vP)),1.);
   }
   ENDHLSL
  }
 }
}
