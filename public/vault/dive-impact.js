import * as T from '/vendor/three-0.170.0.module.min.js';

// One reusable fracture mask per element. The dark rim keeps the hot seams
// readable on pale marble, even in direct sunlight.
function fractures(ice){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.translate(256,256);
  const heat=ice?'#00cbff':'#ff7800';
  const glow=c.createRadialGradient(0,0,0,0,0,242);
  glow.addColorStop(0,'#fffffa');glow.addColorStop(.24,heat+'ee');
  glow.addColorStop(.5,heat+'66');glow.addColorStop(1,heat+'00');
  c.fillStyle=glow;c.fillRect(-256,-256,512,512);
  for(const [width,color] of [[10,ice?'#092374':'#652011'],[6,heat],[2,'#fffcca']]){
    c.fillStyle=color;
    for(let i=0;i<15;i++){
      const angle=i*2.4,span=161+73*Math.sin(i*4.1);
      c.save();c.rotate(angle);c.beginPath();
      for(const side of [-1,1])for(let k=0;k<=7;k++){
        const n=side<0?k:7-k;
        c.lineTo(span*n/7,13*Math.sin(i*21+n*3.6)+side*width*(1-n/7));
      }
      const r=span*4/7,d=13*Math.sin(i*21+4*3.6);
      c.moveTo(r,d);c.lineTo(r+12,d+27);c.lineTo(r+50,d+40);
      c.lineTo(r+12+width*.52,d+27-width*.36);c.lineTo(r+width*.65,d);
      c.fill();c.restore();
    }
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function diveImpacts(scene){
  const pool=[],maps=[],pose=new T.Object3D(),color=new T.Color();
  const floor=new T.PlaneGeometry(1,1),ring=new T.TorusGeometry(1,.032,6,72);
  const shard=new T.OctahedronGeometry(1);
  const material=()=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
  // Facet shading is baked once, leaving a single draw for all fragments.
  const shades=[];
  for(let i=0;i<shard.attributes.position.count;i++){
    const light=.68+.32*shard.attributes.normal.getX(i)+.24*shard.attributes.position.getY(i);
    shades.push(light,light,light);
  }
  shard.setAttribute('color',new T.Float32BufferAttribute(shades,3));
  function create(){
    const root=new T.Group(),scar=new T.Mesh(floor,material()),wave=new T.Mesh(ring,material());
    scar.rotation.x=wave.rotation.x=-Math.PI/2;
    const debris=new T.InstancedMesh(shard,new T.MeshBasicMaterial({toneMapped:false,vertexColors:true}),64);
    debris.frustumCulled=false;
    root.add(scar,wave,debris);scene.add(root);
    return {root,scar,wave,debris};
  }
  let count=0;
  function begin(){
    for(let i=0;i<count;i++)pool[i].root.visible=false;
    count=0;
  }
  function draw(x,y,z,age,ice,low){
    if(age<0||age>=650)return;
    const {root,scar,wave,debris}=pool[count]??=create();
    count++;root.visible=true;root.position.set(x,y+.065,z);
    const u=age/650,fade=1-T.MathUtils.smoothstep(u,.44,1);
    const radius=4*(1-Math.pow(1-Math.min(1,u*1.52),3));
    scar.material.map=maps[+ice]??=fractures(ice);
    scar.material.opacity=fade;
    scar.scale.setScalar(2.1+5.9*Math.min(1,u*4));
    wave.material.color.setHex(ice?0x36edff:0xffaa19);
    wave.material.opacity=1-T.MathUtils.smoothstep(u,.32,.72);
    wave.scale.setScalar(.16+radius);
    wave.position.y=.08+.19*Math.sin(u*Math.PI);
    debris.count=low?32:64;
    for(let i=0;i<debris.count;i++){
      const a=i*2.4,seed=.5+.5*Math.cos(i*17),rock=i%3===0;
      const f=Math.min(1,u*(1.04+seed*.53)),arc=4*f*(1-f);
      const dist=(ice?.23:.65)+(.95+seed*3.05)*(1-(1-f)**3);
      const height=arc*(rock?.42+seed*.68:ice?1.65+seed:1.1+seed*.55);
      const size=(rock?.1:.034)*(1+seed)*(1-f);
      pose.position.set(Math.sin(a)*dist,height,Math.cos(a)*dist);
      pose.rotation.set(rock?f*9:(ice?.36:.91)+f*.69,a,rock?a+f*7:0,'YXZ');
      pose.scale.set(size,rock?size*.84:size*(ice?12:8),size);
      pose.updateMatrix();debris.setMatrixAt(i,pose.matrix);
      const tint=rock?(ice?0x1966bc:0x793425):i%2?0xfff9db:ice?0x06daff:0xff8300;
      debris.setColorAt(i,color.setHex(tint));
    }
    debris.instanceMatrix.needsUpdate=debris.instanceColor.needsUpdate=true;
  }
  return {begin,draw};
}
