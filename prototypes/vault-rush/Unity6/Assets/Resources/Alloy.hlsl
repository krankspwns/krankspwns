// Split diffuse and tinted specular. Analytic GGX peak plus prefiltered sky.
float3 alloyVR(float3 c,float3 n,float3 v,float3 l,float3 sky,float shadow,float rough,float gilt=1.){
    float3 h=normalize(v+l);
    float a2=rough*rough*rough*rough;
    float ndh=saturate(dot(n,h)),ndv=saturate(dot(n,v)),ndl=saturate(dot(n,l));
    float d=ndh*ndh*(a2-1.)+1.;
    float k=.125*(rough+1.)*(rough+1.);
    float spec=a2*ndl/max(.00001,12.566*d*d*lerp(k,1.,ndv)*lerp(k,1.,ndl));
    float3 f0=lerp(c,float3(1.,.568,.089),.64*gilt); // only gold is pulled towards gold
    float3 f=f0+(1.-f0)*pow(1.-ndv,5.);
    float y=reflect(-v,n).y;
    float softBox=smoothstep(-.08,.03,y)*(1.-smoothstep(.12,.29,y));
    float3 radiance=sky*.75+softBox*.84+.09+smoothstep(.58,.86,y)*.46;
    return f*radiance+f0*(.22*ndl+min(4.,spec)*.59)*shadow;
}
