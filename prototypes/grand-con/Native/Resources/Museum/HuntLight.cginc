// Museum Hide and Seek's night light, shared by the museum and its visitors.
// Torches stop at walls and shine through open doors, the same as the rule
// that decides what a guard can see. HuntTable.cs sets these every frame.
#ifndef HUNT_LIGHT
#define HUNT_LIGHT
#define HUNT_TORCHES 8
#define HUNT_LAMPS 8
#define HUNT_DOORS 12
float4 _HuntTorch[HUNT_TORCHES]; // where it is held, and its reach
float4 _HuntAim[HUNT_TORCHES];   // where it points, and its strength
float4 _HuntArea[HUNT_TORCHES];  // the room it is in: x0, z0, x1, z1
float4 _HuntLamp[HUNT_LAMPS];    // plinth lamps: place and reach
float4 _HuntDoor[HUNT_DOORS];    // door centre x, z and half sizes
float4 _HuntCount;               // torches, lamps, doors
float4 _HuntMoon;                // the night itself

// Is the straight line from a torch to this point inside its room, or through one of its doors?
float huntOpen(int i,float2 p){
    float4 room=_HuntArea[i];
    if(p.x>=room.x&&p.x<=room.z&&p.y>=room.y&&p.y<=room.w)return 1;
    float2 from=_HuntTorch[i].xz;
    float2 way=p-from;
    float tx=way.x>1e-4?(room.z-from.x)/way.x:way.x<-1e-4?(room.x-from.x)/way.x:1e6;
    float tz=way.y>1e-4?(room.w-from.y)/way.y:way.y<-1e-4?(room.y-from.y)/way.y:1e6;
    float2 edge=from+way*min(tx,tz);
    for(int k=0;k<HUNT_DOORS;k++){
        if(k>=(int)_HuntCount.z)break;
        float2 off=abs(edge-_HuntDoor[k].xy);
        if(off.x<_HuntDoor[k].z&&off.y<_HuntDoor[k].w)return 1;
    }
    return 0;
}
float3 huntLight(float3 p,float3 n){
    float3 key=normalize(float3(-.46,.8,-.64));
    float3 light=_HuntMoon.rgb*(.55+.3*n.y+.5*saturate(dot(key,n)));
    for(int k=0;k<HUNT_LAMPS;k++){
        if(k>=(int)_HuntCount.y)break;
        float3 way=_HuntLamp[k].xyz-p;
        float fade=saturate(1-dot(way,way)/(_HuntLamp[k].w*_HuntLamp[k].w));
        light+=float3(1,.72,.38)*fade*fade*(.35+.65*saturate(dot(n,normalize(way))));
    }
    for(int i=0;i<HUNT_TORCHES;i++){
        if(i>=(int)_HuntCount.x)break;
        float3 way=p-_HuntTorch[i].xyz;
        float far=length(way);
        float reach=_HuntTorch[i].w;
        if(far>=reach)continue;
        float3 ray=way/max(far,1e-3);
        float cone=smoothstep(.84,.93,dot(ray,_HuntAim[i].xyz));
        float glow=cone*(.35+.65*(1-far/reach))*1.7+saturate(1-far/2.2)*.4;
        if(glow<.004)continue;
        if(huntOpen(i,p.xz)<.5)continue;
        light+=float3(1,.95,.82)*glow*_HuntAim[i].w*(.25+.75*saturate(dot(n,-ray)));
    }
    return light;
}
#endif
