import * as T from '/vendor/three-0.170.0.module.min.js';

// The local avatar is hidden in first person. Keep one inward-facing shell
// on the camera and drive it from the same hit timestamps as the world mesh.
export function shieldInterior(camera){
  const uniforms={opening:{value:1},phase:{value:0},fracture:{value:0},pulse:{value:0},pop:{value:0},opacity:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 clip;
      varying vec3 ray;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        clip=gl_Position.xyw;
        ray=position;
      }`,
    fragmentShader:`
      varying vec3 clip;
      varying vec3 ray;
      uniform float opening,phase,fracture,pulse,pop,opacity;
      void main(){
        vec2 screen=clip.xy/clip.z;
        float edge=smoothstep(.19,1.12,length(screen));
        vec3 n=normalize(ray);
        // The curved lattice expands on impact, then separates into plates.
        vec2 point=n.xy/(1.-n.z)*8.5/(1.+pop*.72);
        vec2 tile=vec2(1.,1.73205);
        vec2 a=mod(point,tile)-.5*tile,b=mod(point+.5*tile,tile)-.5*tile;
        vec2 cell=dot(a,a)<dot(b,b)?a:b;
        vec2 id=point-cell;
        float seed=fract(sin(dot(id,vec2(19.17,47.31)))*4375.);
        float split=smoothstep(seed*.21,seed*.21+.65,pop);
        float angle=split*(seed-.5)*5.;
        vec2 p=abs(mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*cell);
        float d=.5-max(p.x,dot(p,vec2(.5,.866025)))-split*.5;
        float aa=max(.007,fwidth(d));
        float seam=1.-smoothstep(.0,.014+aa,abs(d));
        float glow=1.-smoothstep(.0,.1,abs(d));
        float shine=smoothstep(.81,1.,sin(phase-8.*n.y+2.*n.x));
        float ring=1.-smoothstep(.0,.115,abs(length(n.xy)-pulse*1.22));
        ring*=1.-smoothstep(.7,1.,pulse);
        float damage=fracture*smoothstep(.18,.68,seed);
        vec3 base=mix(vec3(.21,.16,.92),vec3(.035,.79,1.),.52+.46*n.y);
        vec3 tint=mix(base,vec3(1.,.37,.04),damage);
        float light=seam*.74+glow*.25+shine*.19+ring*.76;
        vec3 color=mix(tint,mix(vec3(.75,1.,1.),vec3(1.,.87,.48),damage),min(1.,light));
        float alpha=.034+edge*(.17+.09*damage)+(.12+.88*edge)*light*.67+ring*.21;
        alpha+=split*(.7+.22*seed);
        float front=opening*1.27-length(n.xy+vec2(0.,.065));
        alpha*=smoothstep(-.07,.035,front);
        float crest=1.-smoothstep(.0,.085,abs(front));
        color=mix(color,vec3(.65,1.,1.),crest);
        alpha+=crest*.66;
        gl_FragColor=vec4(color,min(.88,alpha)*opacity*smoothstep(-aa,aa,d));
      }`
  });
  const shell=new T.Mesh(new T.SphereGeometry(.82,32,20),material);
  shell.name='Shield interior';
  shell.visible=false;
  shell.renderOrder=5;
  camera.add(shell);
  return (p,now,still)=>{
    const active=p?.shield>now,age=now-p?.popped;
    const burst=!active&&p?.popped>0&&age>=0&&age<540;
    shell.visible=!!(active||burst);
    if(!shell.visible)return;
    const hit=p.shieldHit?Math.max(0,now-p.shieldHit):Infinity;
    uniforms.phase.value=still?0:now*.003;
    uniforms.fracture.value=burst||p.shieldHits===1?1:0;
    uniforms.pulse.value=still?1:Math.min(1,hit/340);
    uniforms.pop.value=burst&&!still?age/540:0;
    const elapsed=now-p.shield+vaultSimulation.SHIELD_MS;
    uniforms.opening.value=still||burst||p.shieldHit?1:T.MathUtils.smoothstep(elapsed,240,715);
    uniforms.opacity.value=burst?1-T.MathUtils.smoothstep(age,100,540):
      still||p.shieldHit?1:T.MathUtils.smoothstep(elapsed,210,330);
  };
}
