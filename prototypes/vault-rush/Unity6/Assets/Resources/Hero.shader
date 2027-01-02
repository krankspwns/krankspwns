Shader "Vault/Hero"
{
    Properties
    {
        _BaseMap("Albedo", 2D) = "white" {}
        _Metal("Metal", Float) = 0
        _Glow("Glow", Float) = 0
        _Guardian("Guardian", Float) = 0
        _Cull("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Pass
        {
            Tags { "LightMode"="UniversalForwardOnly" }
            Stencil { Ref [_Guardian] WriteMask 1 Comp Always Pass Replace }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow, _Guardian;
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
            #include "Alloy.hlsl"
            float _Refine, _RushQuality;
            float4 _SightTarget;
            float _BossHit;
            half4 Frag(Output i):SV_Target
            {
                half4 c=i.tint*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
                clip(c.a-.3);

                if (_Refine<.5 && _Guardian>.5 && _SightTarget.w>0.) {
                    float3 ray=_SightTarget.xyz-_WorldSpaceCameraPos;
                    float3 pixel=i.ws-_WorldSpaceCameraPos;
                    float alongRay=dot(pixel,ray)/max(.001,dot(ray,ray));
                    float separation=length(pixel-saturate(alongRay)*ray);
                    float fade=(1.-smoothstep(.68,1.34,separation))*(1.-smoothstep(.96,1.015,alongRay));
                    float pattern=frac(52.982*frac(dot(floor(i.pos.xy),float2(.06711,.00584))));
                    clip(pattern-.96*fade*_SightTarget.w);
                }
                float3 n=normalize(i.n);
                float3 v=GetWorldSpaceNormalizeViewDir(i.ws);
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.ws));
                float direct=saturate(dot(n,sun.direction))*sun.shadowAttenuation;
                float shine=pow(saturate(dot(n,normalize(sun.direction+v))),48)*direct;
                float edge=pow(1-saturate(dot(n,v)),3);
                float3 fill=lerp(float3(.32,.26,.29),float3(.59,.71,.91),n.y*.5+.5);
                // Procedural sky and sand for metal, soft shoulder for highlights.
                float3 r=reflect(-v,n);
                float3 sky=lerp(float3(.26,.15,.06),float3(.55,.74,1),smoothstep(-.08,.18,r.y));
                float horizon=pow(saturate(1-abs(r.y)),12);
                float3 rgb=c.rgb*((fill*.79+direct*sun.color*.88)*(1-.65*_Metal)+_Glow*1.3);
                rgb+=_Metal*c.rgb*(.36*sky+.28*horizon);
                rgb+=lerp(float3(.05,.05,.05),c.rgb,_Metal)*(shine*2.5+edge*.5);
                if(_Refine>.5){
                    float gold=_Guardian*smoothstep(.08,.43,c.r-c.b)*smoothstep(.04,.32,c.g);
                    float eye=(1.-_Guardian)*(1.-smoothstep(.012,.065,max(c.r,max(c.g,c.b))));
                    if(_RushQuality>1.5&&gold>.28)
                        sky=lerp(sky,GlossyEnvironmentReflection(r,i.ws,.29,1.,GetNormalizedScreenSpaceUV(i.pos)),.6);
                    rgb=lerp(rgb*float3(.96,1.,1.03),alloyVR(c.rgb,n,v,sun.direction,sky,sun.shadowAttenuation,.29),gold);
                    rgb+=eye*(.056*sky+shine*1.07)+c.rgb*edge*.13*(1.-_Metal);
                    rgb+=_Guardian*_BossHit*(edge*.47+shine*.34)*float3(1.,.72,.35);
                }else rgb+=_Guardian*_BossHit*float3(.55,.23,.06);
                float peak=max(rgb.r,max(rgb.g,rgb.b));
                if(peak>.76) rgb*= (.76+.24*(1-exp(-4.16667*(peak-.76))))/peak;
                return half4(rgb,1);
            }
            ENDHLSL
        }
  // The finishing step needs depth on its own, moved exactly as above (VaultFinish.cs).
        Pass
        {
   Name "DepthOnly" ColorMask R
            Tags { "LightMode"="DepthOnly" }
            Stencil { Ref [_Guardian] WriteMask 1 Comp Always Pass Replace }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow, _Guardian;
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
            #include "Alloy.hlsl"
            float _Refine, _RushQuality;
            float4 _SightTarget;
            float _BossHit;
            half4 Frag(Output i):SV_Target
            {
                half4 c=i.tint*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
                clip(c.a-.3);

                if (_Refine<.5 && _Guardian>.5 && _SightTarget.w>0.) {
                    float3 ray=_SightTarget.xyz-_WorldSpaceCameraPos;
                    float3 pixel=i.ws-_WorldSpaceCameraPos;
                    float alongRay=dot(pixel,ray)/max(.001,dot(ray,ray));
                    float separation=length(pixel-saturate(alongRay)*ray);
                    float fade=(1.-smoothstep(.68,1.34,separation))*(1.-smoothstep(.96,1.015,alongRay));
                    float pattern=frac(52.982*frac(dot(floor(i.pos.xy),float2(.06711,.00584))));
                    clip(pattern-.96*fade*_SightTarget.w);
                }
                float3 n=normalize(i.n);
                float3 v=GetWorldSpaceNormalizeViewDir(i.ws);
                Light sun=GetMainLight(TransformWorldToShadowCoord(i.ws));
                float direct=saturate(dot(n,sun.direction))*sun.shadowAttenuation;
                float shine=pow(saturate(dot(n,normalize(sun.direction+v))),48)*direct;
                float edge=pow(1-saturate(dot(n,v)),3);
                float3 fill=lerp(float3(.32,.26,.29),float3(.59,.71,.91),n.y*.5+.5);
                // Procedural sky and sand for metal, soft shoulder for highlights.
                float3 r=reflect(-v,n);
                float3 sky=lerp(float3(.26,.15,.06),float3(.55,.74,1),smoothstep(-.08,.18,r.y));
                float horizon=pow(saturate(1-abs(r.y)),12);
                float3 rgb=c.rgb*((fill*.79+direct*sun.color*.88)*(1-.65*_Metal)+_Glow*1.3);
                rgb+=_Metal*c.rgb*(.36*sky+.28*horizon);
                rgb+=lerp(float3(.05,.05,.05),c.rgb,_Metal)*(shine*2.5+edge*.5);
                if(_Refine>.5){
                    float gold=_Guardian*smoothstep(.08,.43,c.r-c.b)*smoothstep(.04,.32,c.g);
                    float eye=(1.-_Guardian)*(1.-smoothstep(.012,.065,max(c.r,max(c.g,c.b))));
                    if(_RushQuality>1.5&&gold>.28)
                        sky=lerp(sky,GlossyEnvironmentReflection(r,i.ws,.29,1.,GetNormalizedScreenSpaceUV(i.pos)),.6);
                    rgb=lerp(rgb*float3(.96,1.,1.03),alloyVR(c.rgb,n,v,sun.direction,sky,sun.shadowAttenuation,.29),gold);
                    rgb+=eye*(.056*sky+shine*1.07)+c.rgb*edge*.13*(1.-_Metal);
                    rgb+=_Guardian*_BossHit*(edge*.47+shine*.34)*float3(1.,.72,.35);
                }else rgb+=_Guardian*_BossHit*float3(.55,.23,.06);
                float peak=max(rgb.r,max(rgb.g,rgb.b));
                if(peak>.76) rgb*= (.76+.24*(1-exp(-4.16667*(peak-.76))))/peak;
                return half4(rgb,1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster"
            Tags { "LightMode"="ShadowCaster" }
            ColorMask 0
            ZWrite On
            HLSLPROGRAM
            #pragma vertex ShadowVert
            #pragma fragment ShadowFrag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow, _Guardian;
            CBUFFER_END
            float3 _LightDirection;
            float4 ShadowVert(float3 pos:POSITION,float3 normal:NORMAL):SV_POSITION {
                return TransformWorldToHClip(ApplyShadowBias(TransformObjectToWorld(pos),TransformObjectToWorldNormal(normal),_LightDirection));
            }
            half4 ShadowFrag():SV_Target{return 0;}
            ENDHLSL
        }
    }
}
