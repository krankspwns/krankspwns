// The preview clock owns these transitions. Only the preview can restore all
// three lives. Match damage and respawn timing stay with the simulation.
import * as T from '/vendor/three-0.170.0.module.min.js';
const ease=T.MathUtils.smoothstep;

export function armorFrame(lives,age){
  const final=lives===1,wind=final?.82:.46,t=age-wind;
  const over=t>=(final?2.41:1.45);
  const reset=final?ease(t,1.75,2.36):0;
  const charge=ease(age,0,wind);
  const impact=t<0?0:1-ease(t,.035,.27);
  const stage=t<0?(final?'Core overload':'Armor cracking'):
    !final?'Armor shattered':t<.9?'Final defeat':t<1.75?'Core collapse':'Rebuilding';
  return {lives,final,t,charge,impact,reset,over,stage,
    showLives:t<0?lives:final?(reset?3:1):lives-1};
}

// Trace luminous branching splits over the real plate surface in joint space.
function fractureMaterial(color){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{tone:{value:new T.Color(color)},growth:{value:0}},
    vertexShader:`
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 local;
      uniform vec3 tone;
      uniform float growth;
      void main(){
        vec2 p=local.xy+.14*local.z;
        float r=length(p);
        float a=atan(p.y,p.x+.0001)+.09*sin(16.*r)+.06*sin(41.*r);
        float d=abs(sin(4.*a+.6))*r;
        float branch=abs(sin(4.*a+max(0.,r-.33)*5.+.6))*r;
        d=min(d,branch+.035);
        float light=(exp(-d*24.)+.34*exp(-d*6.))*growth;
        gl_FragColor=vec4(mix(tone,vec3(1.),exp(-d*52.)),light);
      }`
  });
}

export function armorBreak(scene,model,make,gentle){
  const dark=model.name==='obsidian',tone=dark?0xb454ff:0xff821c,hot=dark?0x81ffff:0xfff5a1;
  const joint=name=>model.getObjectByName(name);
  const chest=joint('Chest'),head=joint('Helmet'),spine=chest.parent;
  const root=new T.Group();root.visible=false;scene.add(root);
  const fracture=fractureMaterial(tone);
  const overlays=['Shoulder -1','Shoulder 1','Helmet'].map(name=>{
    const parent=joint(name).getObjectByProperty('isMesh',true);
    const shell=new T.Mesh(parent.geometry,fracture);
    shell.visible=false;parent.add(shell);
    return shell;
  });

  // Snapshot just the detached parts at release, sharing the GLB's buffers.
  // Center each around its geometry, since the crest's joint is at the feet.
  const bounds=new T.Box3(),matrix=new T.Matrix4();
  function part(name,side,velocity,spin){
    const source=joint(name),body=new T.Group(),origin=new T.Vector3(),meshes=[];
    root.add(body);body.visible=false;
    source.traverse(m=>{
      if(!m.isMesh||m.material===fracture)return;
      const copy=new T.Mesh(m.geometry,m.material);
      copy.matrixAutoUpdate=false;
      body.add(copy);meshes.push([m,copy]);
    });
    function capture(){
      bounds.makeEmpty();
      for(const [m] of meshes)bounds.expandByObject(m);
      bounds.getCenter(origin);
      matrix.makeTranslation(-origin.x,-origin.y,-origin.z);
      for(const [m,copy] of meshes)copy.matrix.multiplyMatrices(matrix,m.matrixWorld);
    }
    return {body,origin,capture,side,velocity,spin};
  }
  const left=part('Shoulder -1',-1,4.1,5),right=part('Shoulder 1',1,4.7,6);
  const crest=part('Crest',1,6,4);
  const finalParts=[part('Helmet',dark?-.5:.5,8,4)];
  for(const s of [-1,1]){
    finalParts.push(part('Upper arm '+s,s,5.8,6),part('Leg '+s,s*.84,3.7,7));
  }
  const stages=[[],finalParts,[right],[left,crest]];
  const center=new T.Vector3(),sparkOrigin=new T.Vector3();
  const glow=make.glow(root,tone,1),flash=make.glow(root,hot,1);
  const core=new T.Group(),cage=new T.Group();
  root.add(core,cage);
  const bright=make.lit(hot),trim=make.std(dark?0xac86ff:0xffbd36,.25,.58);
  const enamel=make.std(dark?0x311055:0x59230d,.24,.56);
  if(dark){
    make.add(core,new T.OctahedronGeometry(.87),trim,0,0,0,.82,1.27,.82);
    make.add(core,new T.OctahedronGeometry(.69),bright,0,0,.29,.73,1.23,.7);
    make.add(core,new T.OctahedronGeometry(.47),enamel,0,0,.52,.6,1.2,.6);
    make.add(core,new T.OctahedronGeometry(.26),bright,0,0,.68,.64,1.31,.68);
  }else{
    const front=Math.PI/2;
    make.add(core,new T.CylinderGeometry(.76,.76,.34,24),enamel,0,0,0,1,1,1,front);
    make.add(core,new T.TorusGeometry(.69,.12,8,32),trim,0,0,.2);
    make.add(core,new T.TorusGeometry(.51,.028,6,32),bright,0,0,.21);
    make.add(core,new T.CircleGeometry(.21,20),bright,0,.1,.23);
    make.add(core,new T.BoxGeometry(.22,.39,.04),bright,0,-.15,.23);
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      make.add(cage,make.box,trim,.85*Math.sin(a),.85*Math.cos(a),0,.27,.27,.24,0,0,-a);
    }
  }
  const band=new T.TorusGeometry(1.14,.041,6,36,Math.PI*1.37);
  for(const s of [-1,1]){
    make.add(cage,band,bright,0,0,0,1,1,1,s*.44,.12,s*1.65);
    if(dark)make.add(cage,new T.OctahedronGeometry(.18),trim,s*1.12,0,0,1,2,1);
  }
  const ring=make.add(root,new T.RingGeometry(.95,1,64),make.lit(hot,{
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
  }));
  const temp=new T.Object3D(),color=new T.Color();
  const particles=new T.InstancedMesh(new T.OctahedronGeometry(1),make.lit(0xffffff),gentle?18:64);
  particles.frustumCulled=false;root.add(particles);
  for(let i=0;i<particles.count;i++)particles.setColorAt(i,color.setHex(i%3?tone:hot));
  let launched=false;

  return frame=>{
    root.visible=!!frame;
    for(const m of overlays)m.visible=false;
    for(const stage of stages)for(const part of stage)part.body.visible=false;
    if(!frame){launched=false;return}
    const {t,lives,final,charge,impact,reset}=frame;
    const side=lives===3?-1:1;
    const strain=charge*(1-ease(t,0,.28));
    spine.rotation.x+=.27*strain-.32*impact;
    spine.rotation.z+=side*(.12*strain-.31*impact);
    head.rotation.x+=.21*strain;
    if(!gentle)spine.position.y+=strain*.036*Math.sin(75*t);
    if(!final&&t>=0){
      // Ease down to the new life size without the old full-body pop.
      model.scale.setScalar(model.scale.x+.18*(1-ease(t,.04,.64)));
    }
    const target=final?chest:joint('Shoulder '+side);
    target.localToWorld(center.set(0,final?2.45:0,final?1.34:.74));
    const overlay=overlays[final?2:lives===3?0:1];
    overlay.visible=t<0;
    fracture.uniforms.growth.value=charge;
    if(t<0)launched=false;
    if(t>=0&&!launched){
      model.updateMatrixWorld(true);
      for(const p of stages[lives])p.capture();
      sparkOrigin.copy(center);
      launched=true;
    }
    if(launched)center.copy(sparkOrigin);
    const motion=gentle?.36:1;
    for(const {body,origin,side:s,velocity,spin} of stages[lives]){
      body.visible=t>=0&&t<1.26;
      if(!body.visible)continue;
      const u=Math.max(0,t-.045),floor=.38;
      const fallTime=(velocity+Math.sqrt(velocity*velocity+32*Math.max(0,origin.y-floor)))/16;
      const bounce=Math.max(0,u-fallTime);
      body.position.copy(origin);
      body.position.x+=s*motion*(1-Math.exp(-3*u))*(spin===4?2:1.82);
      body.position.z+=motion*u*(spin===4&&!final?-1.4:1.13);
      body.position.y=u<fallTime?origin.y+velocity*u-8*u*u:floor+Math.max(0,bounce*(2.2-8*bounce));
      body.rotation.set(u*spin*motion,s*u*spin*motion,-s*u*motion*3);
      body.scale.setScalar(1-ease(u,.81,1.21));
    }
    const collapse=final?ease(t,.81,1.14):0;
    const nova=final&&t>=1.14?1-ease(t,1.14,1.64):0;
    if(final&&t>=0){
      model.visible=reset>0;
      if(reset)model.scale.multiplyScalar(reset+.09*Math.sin(reset*Math.PI));
    }
    const exposed=final&&t>=0&&t<1.14;
    core.visible=cage.visible=exposed;
    if(exposed){
      core.position.copy(center);cage.position.copy(center);
      core.rotation.set(.12*Math.cos(t*4),.45*Math.sin(t*6),dark?.22*Math.sin(t*3):0);
      cage.rotation.set(0,0,t*(gentle?1:dark?-4:4));
      core.scale.setScalar((1+.13*Math.sin(t*22))*(1-collapse));
      cage.scale.setScalar((1+.19*ease(t,0,.56))*(1-collapse));
    }
    const shine=strain+impact+nova+(exposed?.53:0);
    glow.position.copy(center);flash.position.copy(center);
    if(exposed)glow.position.z+=.94;
    glow.scale.setScalar(2.6+shine*3);glow.material.opacity=Math.min(1,shine*.78);
    flash.scale.set(1+8*(impact+nova),.45+impact+nova,1);flash.material.opacity=impact+nova;
    const burst=t-(final&&t>=1.14?1.14:0);
    ring.visible=burst>=0&&burst<.47;
    ring.position.copy(center);ring.scale.setScalar(.21+burst*(final?9:6));
    ring.material.opacity=1-ease(burst,.06,.46);
    particles.visible=burst>=0&&burst<.88;
    if(!particles.visible)return;
    for(let i=0;i<particles.count;i++){
      const a=i*2.4,r=(.22+burst*(2.6+i%7))*motion;
      const size=(.048+.021*(i%4))*(1-ease(burst,.16,.52+.12*(i%4)));
      temp.position.copy(center);
      temp.position.x+=Math.cos(a)*r;
      temp.position.y+=Math.sin(a)*r-5.2*burst*burst;
      temp.position.z+=Math.sin(i*17)*r*.5;
      temp.rotation.set(0,0,a+(i%3?0:burst*7));
      temp.scale.set(size*(i%3?3.4:1.7),size*(i%3?.54:1.23),size);
      temp.updateMatrix();particles.setMatrixAt(i,temp.matrix);
    }
    particles.instanceMatrix.needsUpdate=true;
  };
}
