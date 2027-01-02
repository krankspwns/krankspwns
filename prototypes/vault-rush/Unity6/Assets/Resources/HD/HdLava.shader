Shader "Vault/HD Lava"
{
 Properties {
    _Idle("Unused",Float)=0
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
     float _Idle;
   CBUFFER_END
   struct Corner { float4 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 deep:TEXCOORD4; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos.xyz);
      o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,i.normal));o.c=i.tint.rgb*i.tint.rgb;
      o.p=Web(i.pos.xyz);
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   // Lava under a cooling crust: dark plates ride the flow and part along white-hot seams.
   float2 Two(float2 p){return frac(sin(float2(dot(p,float2(127.1,311.7)),dot(p,float2(269.5,183.3))))*43758.5);}
   float Soft(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Two(i).x,Two(i+float2(1,0)).x,f.x),lerp(Two(i+float2(0,1)).x,Two(i+float2(1,1)).x,f.x),f.y);}
   float4 Frag(Spot i):SV_Target {
      float3 vP=i.p;float run=_HdTime*.55;float2 q=float2(vP.x*1.5,(vP.y-vP.z)*.85+run);q+=.9*float2(Soft(q*.9)-.5,Soft(q*.9+9.)-.5);
      float a=Soft(q*1.6),b=Soft(q*3.7+4.),d=Soft(q*9.),e=Soft(float2(vP.x*2.6,vP.y*.35-vP.z*.35+run*.6));
      float crust=smoothstep(.44,.66,a*.55+b*.28+d*.17+.12*(e-.5));
      float vein=1.-abs(Soft(q*2.3+3.)*2.-1.);vein=pow(max(vein,0.),7.)*(1.-.4*d);
      float heat=clamp((1.-crust)*(.45+.75*e)+vein*.8,0.,1.);
      float3 c=lerp(float3(.050,.018,.016)*(.6+.9*d),float3(.62,.035,.004),smoothstep(.02,.40,heat));
      c=lerp(c,float3(1.35,.30,.012),smoothstep(.34,.78,heat));c=lerp(c,float3(1.9,.85,.12),smoothstep(.80,1.,heat));
      // Preserve warm fissure detail in the crust through the HD film curve.
      float3 cooled=lerp(float3(.065,.036,.029),float3(.16,.071,.042),d);
      c=max(c,cooled*(1.-heat));
      return float4(Finish(Air(c,i.w)),1.);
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
     float _Idle;
   CBUFFER_END
   struct Corner { float4 pos:POSITION; float3 normal:NORMAL; float4 tint:COLOR; };
   struct Spot { float4 clip:SV_POSITION; float3 w:TEXCOORD0; float3 n:TEXCOORD1; float3 c:TEXCOORD2; float3 p:TEXCOORD3; float3 deep:TEXCOORD4; };
   Spot Vert(Corner i){
      Spot o;float3 world=TransformObjectToWorld(i.pos.xyz);
      o.w=Web(world);o.n=Web(mul((float3x3)UNITY_MATRIX_M,i.normal));o.c=i.tint.rgb*i.tint.rgb;
      o.p=Web(i.pos.xyz);
      o.deep=Web(mul(world-_WorldSpaceCameraPos,(float3x3)UNITY_MATRIX_M));
      o.clip=TransformWorldToHClip(world);return o;
   }
   // Lava under a cooling crust: dark plates ride the flow and part along white-hot seams.
   float2 Two(float2 p){return frac(sin(float2(dot(p,float2(127.1,311.7)),dot(p,float2(269.5,183.3))))*43758.5);}
   float Soft(float2 p){float2 i=floor(p),f=frac(p);f=f*f*(3.-2.*f);return lerp(lerp(Two(i).x,Two(i+float2(1,0)).x,f.x),lerp(Two(i+float2(0,1)).x,Two(i+float2(1,1)).x,f.x),f.y);}
   float4 Frag(Spot i):SV_Target {
      float3 vP=i.p;float run=_HdTime*.55;float2 q=float2(vP.x*1.5,(vP.y-vP.z)*.85+run);q+=.9*float2(Soft(q*.9)-.5,Soft(q*.9+9.)-.5);
      float a=Soft(q*1.6),b=Soft(q*3.7+4.),d=Soft(q*9.),e=Soft(float2(vP.x*2.6,vP.y*.35-vP.z*.35+run*.6));
      float crust=smoothstep(.44,.66,a*.55+b*.28+d*.17+.12*(e-.5));
      float vein=1.-abs(Soft(q*2.3+3.)*2.-1.);vein=pow(max(vein,0.),7.)*(1.-.4*d);
      float heat=clamp((1.-crust)*(.45+.75*e)+vein*.8,0.,1.);
      float3 c=lerp(float3(.050,.018,.016)*(.6+.9*d),float3(.62,.035,.004),smoothstep(.02,.40,heat));
      c=lerp(c,float3(1.35,.30,.012),smoothstep(.34,.78,heat));c=lerp(c,float3(1.9,.85,.12),smoothstep(.80,1.,heat));
      // Preserve warm fissure detail in the crust through the HD film curve.
      float3 cooled=lerp(float3(.065,.036,.029),float3(.16,.071,.042),d);
      c=max(c,cooled*(1.-heat));
      return float4(Finish(Air(c,i.w)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
