import * as T from '/vendor/three-0.170.0.module.min.js';

// World-space bend field, shared across the instanced beds and shuffled islands.
// Only cells near moving runners or still recovering are simulated.
const N=160,span=104,pitch=span/N;
export const breezeGLSL=`
  uniform sampler2D uBends;
  uniform float uBreeze;
  uniform float uMotion;
  vec3 foliageOffset(vec3 p,float weight){
    if(uMotion==0. || weight<=0.)return vec3(0.);
    vec4 field=texture2D(uBends,p.xz/${span}.0+.5);
    float height=abs(p.y-(field.b*8.-1.+.84));
    vec2 bend=(field.rg-vec2(128./255.))*2.*(1.-smoothstep(.68,1.72,height));
    float phase=dot(p.xz,vec2(.87,.54));
    float gust=sin(uBreeze*1.86-phase)+.36*sin(uBreeze*3.1+phase*1.64+p.y);
    vec2 drift=vec2(.046,.026)*gust+vec2(.0,.022*sin(phase-uBreeze*2.2));
    vec2 offset=drift+bend*.48;
    return weight*vec3(offset.x,-.20*dot(bend,bend)+.011*gust,offset.y);
  }
`;
export function plantMotion(){
  const pixels=new Uint8Array(N*N*4),active=new Map();
  pixels.fill(128);
  const map=new T.DataTexture(pixels,N,N);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const uniforms={uBends:{value:map},uMotion:{value:0},uBreeze:{value:0}};
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  function update(t,dt,people,gentle,now=0){
    const enabled=!gentle&&!reduce.matches;
    uniforms.uMotion.value=enabled?1:0;uniforms.uBreeze.value=t;
    if(enabled)for(const p of people){
      if(p.out||p.departed||!(p.hp>0))continue;
      const speed=Math.hypot(p.dx||0,p.dz||0);
      // Sweep leaves around the contact point even if the wielder is still.
      const age=now-p.swing;
      const strike=age>=65&&age<270?(1-(age-65)/205)*(p.weapon==='hammer'?2.1:1.2):0;
      if(speed<.45&&!strike)continue;
      const reach=strike?(p.weapon==='spear'?1.78:1.04):0;
      const angle=p.swingAngle||0;
      const x=(p.x+reach*Math.sin(angle))/pitch+N/2-.5,z=(p.z+reach*Math.cos(angle))/pitch+N/2-.5;
      for(let i=Math.floor(x)-2;i<=x+2;i++)for(let j=Math.floor(z)-2;j<=z+2;j++){
        const a=(i-x)*pitch,b=(j-z)*pitch,r2=a*a+b*b;
        if(r2>=1.96||i<0||i>=N||j<0||j>=N)continue;
        const k=4*(i+N*j);
        let c=active.get(k);
        if(!c){c={x:0,z:0,vx:0,vz:0,ax:0,az:0};active.set(k,c)}
        const f=(1-r2/1.96)*Math.min(1,speed/4+strike);
        c.ax+=f*(a*(1+strike)+.84*(p.dx||0)/Math.max(.45,speed));c.az+=f*(b*(1+strike)+.84*(p.dz||0)/Math.max(.45,speed));
        pixels[k+2]=Math.min(255,Math.round(((p.y||0)+1)*255/8));
      }
    }
    if(!active.size)return;
    const delta=Math.min(.1,dt),steps=Math.max(1,Math.ceil(delta*90)),h=delta/steps;
    for(const [k,c] of active){
      const scale=310/Math.max(1,Math.hypot(c.ax,c.az));
      for(let i=0;i<steps;i++){
        c.vx+=(c.ax*scale-310*c.x-18*c.vx)*h;
        c.vz+=(c.az*scale-310*c.z-18*c.vz)*h;
        c.x+=c.vx*h;c.z+=c.vz*h;
      }
      if(!enabled||(!c.ax&&!c.az&&Math.abs(c.x)+Math.abs(c.z)+.06*(Math.abs(c.vx)+Math.abs(c.vz))<.004)){
        active.delete(k);pixels[k]=pixels[k+1]=128;continue;
      }
      pixels[k]=128+Math.round(127*T.MathUtils.clamp(c.x,-1,1));
      pixels[k+1]=128+Math.round(127*T.MathUtils.clamp(c.z,-1,1));
      c.ax=c.az=0;
    }
    map.needsUpdate=true;
  }
  function apply(material,weight,key){
    material.userData.key=key;
    material.customProgramCacheKey=()=>key;
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=breezeGLSL+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        mat4 plantFrame=modelMatrix;
        #ifdef USE_INSTANCING
          plantFrame=modelMatrix*instanceMatrix;
        #endif
        vec3 wp=(plantFrame*vec4(position,1.)).xyz;
        vec3 shift=foliageOffset(wp,${weight});
        transformed+=shift*mat3(plantFrame)/max(vec3(.001),vec3(dot(plantFrame[0].xyz,plantFrame[0].xyz),
          dot(plantFrame[1].xyz,plantFrame[1].xyz),dot(plantFrame[2].xyz,plantFrame[2].xyz)));
      `);
    };
    // The shadow pass must bend the very same vertices as the colour pass.
    const depth=material.windDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
    depth.customProgramCacheKey=()=>'wind-depth-'+key;
    depth.onBeforeCompile=material.onBeforeCompile;
    return material;
  }
  return {apply,uniforms,update};
}
