Shader "Vault/HD Gem"
{
 Properties {
    _Tint("Colour",Vector)=(.45,.8,1,0)
    _Count("Sides",Float)=0
 }
 SubShader {
  Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
  Pass {
   Tags { "LightMode"="UniversalForwardOnly" }
   
   HLSLPROGRAM
   #pragma target 3.5
   #pragma vertex Vert
   #pragma fragment Frag
   
   #include "HdCommon.hlsl"
   CBUFFER_START(UnityPerMaterial)
     float4 _Tint;float _Count;float4 _Sides[48];
   CBUFFER_END
   // Light is followed into the stone and off its back facets, so it flashes as it turns.
   struct Spot { float4 clip:SV_POSITION; float3 p:TEXCOORD0; nointerpolation float3 n:TEXCOORD1; nointerpolation float3 eye:TEXCOORD2; nointerpolation float3 a:TEXCOORD3; nointerpolation float3 b:TEXCOORD4; nointerpolation float3 c:TEXCOORD5; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;o.p=Web(pos);o.n=Web(normal);o.eye=Web(TransformWorldToObject(_WorldSpaceCameraPos));float3x3 m=(float3x3)UNITY_MATRIX_M;
      o.a=normalize(float3(m[0][0],m[1][0],m[2][0]));o.b=normalize(float3(m[0][1],m[1][1],m[2][1]));o.c=normalize(float3(m[0][2],m[1][2],m[2][2]));
      o.clip=TransformObjectToHClip(pos);return o;
   }
   // A jeweller's bench: dark room, bright windows, warm floor.
   float Lamp(float3 d,float3 l,float k){return smoothstep(k,k+.035,dot(d,l));}
   float3 Room(float3 q,Spot i){
      float3 d=normalize(Web(i.a*q.x+i.b*q.y-i.c*q.z));
      float3 c=lerp(float3(.30,.24,.20),float3(.42,.52,.70),smoothstep(-.35,.55,d.y));c*=.35+.65*smoothstep(-.2,.5,sin(d.x*7.+d.y*3.)*sin(d.z*6.-d.y*4.));
      return c+2.6*Lamp(d,float3(-.48,.80,.36),.90)+1.5*Lamp(d,float3(.70,.45,.55),.93)+1.3*Lamp(d,float3(.1,.30,-.95),.91)+1.2*Lamp(d,float3(-.80,-.32,.50),.93)+.9*Lamp(d,float3(.45,-.70,-.55),.90);
   }
   float4 Frag(Spot i):SV_Target {
      int sides=(int)_Count;float3 n=i.n,d=normalize(i.p-i.eye),o=i.p,tint=_Tint.rgb;
      float close=9.;for(int k=0;k<sides;k++){float s=_Sides[k].w-dot(_Sides[k].xyz,i.p),u=dot(_Sides[k].xyz,n);if(u<.9999)close=min(close,s/sqrt(max(1e-6,1.-u*u)));}
      float edge=1.-smoothstep(0.,.022+fwidth(close)*1.1,close),f=.06+.94*pow(1.-max(dot(-d,n),0.),5.);
      float3 sheen=Room(reflect(d,n),i)*f,sum=0.,left=1.,deep=-log(clamp(tint,.02,.98))*.50;
      d=refract(d,n,1./1.9);
      for(int b=0;b<3;b++){
         float t=9.;float3 m=n;
         for(int j=0;j<sides;j++){float k2=dot(_Sides[j].xyz,d);if(k2>1e-4){float e=(_Sides[j].w-dot(_Sides[j].xyz,o))/k2;if(e<t){t=e;m=_Sides[j].xyz;}}}
         t=max(t,0.);o+=d*t;left*=exp(-deep*t);
         float3 away=refract(d,-m,1.9);float r=dot(away,away)<.01?1.:.08+.92*pow(1.-max(dot(away,m),0.),5.);
         if(r<1.)sum+=left*(1.-r)*Room(away,i);
         left*=r;d=reflect(d,-m);
      }
      sum+=left*Room(d,i);
      float3 c=sum*2.15+tint*tint*.22+sheen+edge*(tint*.26+.07);c=c/(1.+max(max(c.r,c.g),c.b)*.16);
      return float4(Out(saturate(c)),1.);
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
     float4 _Tint;float _Count;float4 _Sides[48];
   CBUFFER_END
   // Light is followed into the stone and off its back facets, so it flashes as it turns.
   struct Spot { float4 clip:SV_POSITION; float3 p:TEXCOORD0; nointerpolation float3 n:TEXCOORD1; nointerpolation float3 eye:TEXCOORD2; nointerpolation float3 a:TEXCOORD3; nointerpolation float3 b:TEXCOORD4; nointerpolation float3 c:TEXCOORD5; };
   Spot Vert(float3 pos:POSITION,float3 normal:NORMAL){
      Spot o;o.p=Web(pos);o.n=Web(normal);o.eye=Web(TransformWorldToObject(_WorldSpaceCameraPos));float3x3 m=(float3x3)UNITY_MATRIX_M;
      o.a=normalize(float3(m[0][0],m[1][0],m[2][0]));o.b=normalize(float3(m[0][1],m[1][1],m[2][1]));o.c=normalize(float3(m[0][2],m[1][2],m[2][2]));
      o.clip=TransformObjectToHClip(pos);return o;
   }
   // A jeweller's bench: dark room, bright windows, warm floor.
   float Lamp(float3 d,float3 l,float k){return smoothstep(k,k+.035,dot(d,l));}
   float3 Room(float3 q,Spot i){
      float3 d=normalize(Web(i.a*q.x+i.b*q.y-i.c*q.z));
      float3 c=lerp(float3(.30,.24,.20),float3(.42,.52,.70),smoothstep(-.35,.55,d.y));c*=.35+.65*smoothstep(-.2,.5,sin(d.x*7.+d.y*3.)*sin(d.z*6.-d.y*4.));
      return c+2.6*Lamp(d,float3(-.48,.80,.36),.90)+1.5*Lamp(d,float3(.70,.45,.55),.93)+1.3*Lamp(d,float3(.1,.30,-.95),.91)+1.2*Lamp(d,float3(-.80,-.32,.50),.93)+.9*Lamp(d,float3(.45,-.70,-.55),.90);
   }
   float4 Frag(Spot i):SV_Target {
      int sides=(int)_Count;float3 n=i.n,d=normalize(i.p-i.eye),o=i.p,tint=_Tint.rgb;
      float close=9.;for(int k=0;k<sides;k++){float s=_Sides[k].w-dot(_Sides[k].xyz,i.p),u=dot(_Sides[k].xyz,n);if(u<.9999)close=min(close,s/sqrt(max(1e-6,1.-u*u)));}
      float edge=1.-smoothstep(0.,.022+fwidth(close)*1.1,close),f=.06+.94*pow(1.-max(dot(-d,n),0.),5.);
      float3 sheen=Room(reflect(d,n),i)*f,sum=0.,left=1.,deep=-log(clamp(tint,.02,.98))*.50;
      d=refract(d,n,1./1.9);
      for(int b=0;b<3;b++){
         float t=9.;float3 m=n;
         for(int j=0;j<sides;j++){float k2=dot(_Sides[j].xyz,d);if(k2>1e-4){float e=(_Sides[j].w-dot(_Sides[j].xyz,o))/k2;if(e<t){t=e;m=_Sides[j].xyz;}}}
         t=max(t,0.);o+=d*t;left*=exp(-deep*t);
         float3 away=refract(d,-m,1.9);float r=dot(away,away)<.01?1.:.08+.92*pow(1.-max(dot(away,m),0.),5.);
         if(r<1.)sum+=left*(1.-r)*Room(away,i);
         left*=r;d=reflect(d,-m);
      }
      sum+=left*Room(d,i);
      float3 c=sum*2.15+tint*tint*.22+sheen+edge*(tint*.26+.07);c=c/(1.+max(max(c.r,c.g),c.b)*.16);
      return float4(Out(saturate(c)),1.);
   }
   half4 DepthFrag():SV_Target{return 0;}
   ENDHLSL
  }
 }
}
