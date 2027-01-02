Shader "Vault/Tint"
{
    Properties
    {
        _BaseMap("Albedo", 2D) = "white" {}
        _Metal("Metal", Float) = 0
        _Glow("Glow", Float) = 0
        _Cutoff("Cutoff", Float) = 0
        _Cull("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Pass
        {
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow;
            CBUFFER_END
            struct Input { float4 pos:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 uv:TEXCOORD0; };
            struct Output { float4 pos:SV_POSITION; float3 ws:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR; float2 uv:TEXCOORD2; };
            Output Vert(Input v)
            {
                Output o;
                o.ws=TransformObjectToWorld(v.pos.xyz);
                o.pos=TransformWorldToHClip(o.ws);
                o.n=TransformObjectToWorldNormal(v.normal);
                o.uv=v.uv;
                o.tint=v.color;
                return o;
            }
            half4 Frag(Output i):SV_Target
            {
                half4 c=i.tint*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
                clip(c.a-.3);
                float3 n=normalize(i.n);
                float3 v=GetWorldSpaceNormalizeViewDir(i.ws);
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.ws));
                float direct=saturate(dot(n,sun.direction))*sun.shadowAttenuation;
                float shine=pow(saturate(dot(n,normalize(sun.direction+v))),48)*direct;
                float edge=pow(1-saturate(dot(n,v)),3);
                float3 fill=lerp(float3(.32,.26,.29),float3(.59,.71,.91),n.y*.5+.5);
                float3 rgb=c.rgb*(fill+direct*sun.color+_Glow*1.3);
                rgb+=lerp(float3(.05,.05,.05),c.rgb,_Metal)*(shine*3+edge*.6);
                return half4(rgb,1);
            }
            ENDHLSL
        }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
        Pass
        {
   Name "DepthOnly" ColorMask R
            Tags { "LightMode"="DepthOnly" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow;
            CBUFFER_END
            struct Input { float4 pos:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 uv:TEXCOORD0; };
            struct Output { float4 pos:SV_POSITION; float3 ws:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR; float2 uv:TEXCOORD2; };
            Output Vert(Input v)
            {
                Output o;
                o.ws=TransformObjectToWorld(v.pos.xyz);
                o.pos=TransformWorldToHClip(o.ws);
                o.n=TransformObjectToWorldNormal(v.normal);
                o.uv=v.uv;
                o.tint=v.color;
                return o;
            }
            half4 Frag(Output i):SV_Target
            {
                half4 c=i.tint*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
                clip(c.a-.3);
                float3 n=normalize(i.n);
                float3 v=GetWorldSpaceNormalizeViewDir(i.ws);
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.ws));
                float direct=saturate(dot(n,sun.direction))*sun.shadowAttenuation;
                float shine=pow(saturate(dot(n,normalize(sun.direction+v))),48)*direct;
                float edge=pow(1-saturate(dot(n,v)),3);
                float3 fill=lerp(float3(.32,.26,.29),float3(.59,.71,.91),n.y*.5+.5);
                float3 rgb=c.rgb*(fill+direct*sun.color+_Glow*1.3);
                rgb+=lerp(float3(.05,.05,.05),c.rgb,_Metal)*(shine*3+edge*.6);
                return half4(rgb,1);
            }
            ENDHLSL
        }
        UsePass "Universal Render Pipeline/Lit/ShadowCaster"
    }
}
