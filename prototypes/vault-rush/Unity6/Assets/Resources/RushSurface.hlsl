#include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
TEXTURE2D(_RushNoise);
SAMPLER(sampler_RushNoise);
float _RushTime, _RushQuality;
float3 _Runner;
float2 currents(float2 uv) {
    return SAMPLE_TEXTURE2D(_RushNoise,sampler_RushNoise,uv).rg;
}
float3 skyReflection(float3 r) {
    return float3(.50,.64,.94)*saturate(.65+.35*r.y);
}
float distanceVeil(float3 p){
    float altitude=smoothstep(35.,89.,_WorldSpaceCameraPos.y);
    float farPlane=length(_WorldSpaceCameraPos-p);
    float mist=saturate(1-exp(-max(0.,farPlane-17.-altitude*97.)*.0025));
    return max(mist,lerp(.78,.45,altitude)*smoothstep(6.,27.,-p.y));
}
