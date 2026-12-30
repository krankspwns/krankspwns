Shader "Vault/Archipelago"
{
    Properties { _Sky("Horizon",2D)="white"{} }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" }
        Cull Off ZWrite Off
        Pass
        {
            HLSLPROGRAM
            #pragma vertex Vert
            #pragma fragment Frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            TEXTURE2D(_Sky);
            SAMPLER(sampler_Sky);
            struct SkyVertex { float4 clipPos:SV_POSITION; float3 ray:TEXCOORD0; };
            SkyVertex Vert(float3 pos:POSITION)
            {
                SkyVertex o;
                o.clipPos=TransformObjectToHClip(pos);
                o.ray=pos;
                return o;
            }
            float _Refine;
            half4 Frag(SkyVertex i):SV_Target
            {
                float3 d=normalize(i.ray);
                float2 uv=float2(.5+atan2(d.x,d.z)*.15915494,.5+asin(clamp(d.y,-1,1))*.31830989);
                float3 sky=SAMPLE_TEXTURE2D_LOD(_Sky,sampler_Sky,uv,0).rgb;
                float3 day=lerp(float3(.86,.93,1),float3(.12,.47,.99),smoothstep(-.16,.65,d.y));
                return half4(lerp(sky,sky*float3(.64,.87,.92)+day*.31,_Refine),1);
            }
            ENDHLSL
        }
    }
}
