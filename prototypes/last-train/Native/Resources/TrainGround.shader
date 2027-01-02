Shader "LastTrain/Ground" {
 // The travellers' real shadows on the baked floor: dark ink where the sun's picture of them says so.
 Properties { _Ink("Ink",Color)=(.039,.047,.133,.42) }
 SubShader { Tags{"RenderType"="Transparent" "Queue"="Transparent-100" "IgnoreProjector"="True"} Pass {
 Blend SrcAlpha OneMinusSrcAlpha
 ZWrite Off
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 sampler2D _TrainShadow; float4x4 _TrainShadowAt; float4 _Ink; float _TrainShadowSize;
 struct Spot { float4 pos:SV_POSITION; float3 at:TEXCOORD0; };
 Spot vert(appdata_base i){
    Spot o;
    o.pos=UnityObjectToClipPos(i.vertex);
    o.at=mul(_TrainShadowAt,float4(mul(unity_ObjectToWorld,i.vertex).xyz,1)).xyz;
    return o;
 }
 float Lit(float2 cell,float depth){return step(depth,tex2Dlod(_TrainShadow,float4((cell+.5)/_TrainShadowSize,0,0)).r);}
 float4 frag(Spot i):SV_Target{
    float2 uv=i.at.xy*.5+.5;
    clip(min(min(uv.x,uv.y),min(1-uv.x,1-uv.y)));
    float2 p=uv*_TrainShadowSize-.5,cell=floor(p),f=p-cell;
    float sum=0;
    // Nine bilinear taps, as the web's soft shadow filter takes them.
    for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
       float wx=x==-1?1-f.x:x==2?f.x:1,wy=y==-1?1-f.y:y==2?f.y:1;
       sum+=wx*wy*Lit(cell+float2(x,y),i.at.z);
    }
    return float4(_Ink.rgb,_Ink.a*(1-sum/9));
 }
 ENDCG
 } }
}
