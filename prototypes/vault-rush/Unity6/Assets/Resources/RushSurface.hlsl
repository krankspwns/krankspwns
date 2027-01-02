#define RUSH_SURFACE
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
float _Refine, _RushAO;
// Advect two octaves down the curtain. Thin oxidized crust follows the same field.
float3 magmaVR(float3 p,float t){
    float2 q=float2(p.x*.112-p.z*.094,p.y*.071+t*.105);
    float2 a=currents(q);
    float2 b=currents(q*1.92+.11*a+float2(t*.025,t*.12));
    float heat=a.x*.76+b.x*.24;
    float fissure=1.-smoothstep(.01,.052+fwidth(heat),abs(heat-.39));
    float3 shell=lerp(float3(.078,.009,.016),float3(1.46,.087,.002),smoothstep(.21,.49,heat));
    return lerp(shell,float3(4.,2.8,.68),smoothstep(.46,.82,heat))+float3(1.6,.31,.008)*fissure;
}
