Shader "Vault/Citadel"
{
    Properties
    {
        _BaseMap("Albedo", 2D) = "white" {}
        _Metal("Metal", Float) = 0
        _Glow("Glow", Float) = 0
        _Style("Surface", Float) = 0
        _Cull("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" }
        Cull [_Cull]
        Pass
        {
            Tags { "LightMode"="UniversalForwardOnly" }
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma multi_compile_fragment _ _SHADOWS_SOFT _SHADOWS_SOFT_LOW _SHADOWS_SOFT_MEDIUM _SHADOWS_SOFT_HIGH
            #pragma fragment Frag
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            TEXTURE2D(_VaultHorizon);
            SAMPLER(sampler_VaultHorizon);
            TEXTURE2D(_BaseMap);
            SAMPLER(sampler_BaseMap);
            CBUFFER_START(UnityPerMaterial)
                float _Metal, _Glow, _Style;
            CBUFFER_END
            struct Input { float4 pos:POSITION; float3 normal:NORMAL; float4 color:COLOR; float2 uv:TEXCOORD0; };
            struct Output { float4 pos:SV_POSITION; float3 ws:TEXCOORD0; float3 n:TEXCOORD1; float4 tint:COLOR; float2 uv:TEXCOORD2; };
            Output Vert(Input v)
            {
                Output o;
                o.ws=TransformObjectToWorld(v.pos.xyz);
                if (_Style==1 || _Style==3) {
                    float gust=sin(_Time.y*1.7+dot(o.ws.xz,float2(.63,.42)));
                    o.ws.xz+=float2(.046,.019)*gust*v.color.a;
                }
                o.pos=TransformWorldToHClip(o.ws);
                o.n=TransformObjectToWorldNormal(v.normal);
                o.uv=v.uv;
                o.tint=v.color;
                return o;
            }
            half4 Frag(Output i):SV_Target
            {
                half4 c=i.tint*SAMPLE_TEXTURE2D(_BaseMap,sampler_BaseMap,i.uv);
                if (_Style==2) {
                    float strand=sin(i.uv.x*83+sin(i.uv.x*32+_Time.y)*1.8);
                    float wave=sin(i.uv.y*28+_Time.y*7+strand*2);
                    float foam=smoothstep(.68,1.,wave)*.55+smoothstep(.91,1.,i.uv.y)*.5;
                    float3 froth=c.r>c.b?float3(1,.78,.11):float3(.9,.98,1);
                    c.rgb=lerp(c.rgb*(.88+.12*strand),froth,saturate(foam));
                }
                if (_Style!=3) clip(c.a-.25);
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
                if (_Metal>.25) {
                    float2 panorama=float2(.5+atan2(r.x,r.z)*.15915494,.5+asin(clamp(r.y,-1,1))*.31830989);
                    sky=lerp(sky,SAMPLE_TEXTURE2D_LOD(_VaultHorizon,sampler_VaultHorizon,panorama,4).rgb,.66);
                }
                float horizon=pow(saturate(1-abs(r.y)),12);
                float3 rgb=c.rgb*((fill*.79+direct*sun.color*.88)*(1-.65*_Metal)+_Glow*1.3);
                rgb+=_Metal*c.rgb*(.36*sky+.28*horizon);
                rgb+=lerp(float3(.05,.05,.05),c.rgb,_Metal)*(shine*2.5+edge*.5);
                if (_Style==2) rgb=c.rgb*(.93+edge*.5);
                float haze=1-exp(-max(0,distance(i.ws,_WorldSpaceCameraPos)-17)*.005);
                haze=max(haze,.87*smoothstep(4,22,-i.ws.y));
                rgb=lerp(rgb,float3(.62,.73,.98),haze);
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
                float _Metal, _Glow, _Style;
            CBUFFER_END
            float3 _LightDirection;
            float4 ShadowVert(float3 pos:POSITION,float3 normal:NORMAL,float4 tint:COLOR):SV_POSITION {
                float3 ws=TransformObjectToWorld(pos);
                if (_Style==1 || _Style==3) ws.xz+=float2(.046,.019)*sin(_Time.y*1.7+dot(ws.xz,float2(.63,.42)))*tint.a;
                return TransformWorldToHClip(ApplyShadowBias(ws,TransformObjectToWorldNormal(normal),_LightDirection));
            }
            half4 ShadowFrag():SV_Target{return 0;}
            ENDHLSL
        }
    }
}
