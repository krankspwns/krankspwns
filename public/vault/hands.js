// First-person hands that belong to the avatar you are playing.
// tools/vault/hands.py sculpts the shapes; the wardrobe below picks, paints and dresses them.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadStageGLB} from '/avatars3d/glb-loader.js';

const GOLD=0xf2b440,STEEL=0xc3ccd8,INK=0x23262f;
// ---- painted sleeves: x runs round the arm (the seam is underneath), y runs from wrist to elbow ----
const css=hex=>'#'+hex.toString(16).padStart(6,'0');
const fade=(from,to,a=.095,b=.19)=>(g,w,h)=>{
  const s=g.createLinearGradient(0,h*a,0,h*b);s.addColorStop(0,css(from));s.addColorStop(1,css(to));g.fillStyle=s;g.fillRect(0,0,w,h);
};
const plain=color=>(g,w,h)=>{g.fillStyle=css(color);g.fillRect(0,0,w,h)};
const over=(...layers)=>(g,w,h)=>{for(const layer of layers)layer(g,w,h)};
// A steady scatter, the same every time an avatar is dressed.
const scatter=(n,draw)=>(g,w,h)=>{for(let i=0;i<n;i++)draw(g,(i*.618034%1)*w,(.08+.9*((i*.7549+.13)%1))*h,i)};
const blobs=(color,n,r)=>scatter(n,(g,x,y,i)=>{g.fillStyle=css(color);g.beginPath();g.ellipse(x,y,r*(1+.5*(i%3)/2),r*(.62+.2*(i%2)),i*.3,0,7);g.fill()});
const stripes=color=>(g,w,h)=>{
  g.fillStyle=css(color);
  for(let i=0;i<7;i++)for(const side of [-1,1]){
    const y=h*(.165+.095*i)+side*3,x=w/2+side*w*.04;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+side*w*.17,y-6,x+side*w*.36,y+7);g.quadraticCurveTo(x+side*w*.17,y+6,x,y);g.fill();
  }
};
const scales=(line,shine)=>(g,w,h)=>{
  const s=w/14;
  for(let row=Math.ceil(h/s/.62);row>=0;row--)for(let i=-1;i<15;i++){
    const x=(i+(row%2)/2)*s+s/2,y=row*s*.62;
    g.beginPath();g.arc(x,y,s*.56,Math.PI,0,false);g.quadraticCurveTo(x+s*.45,y+s*.5,x,y+s*.66);g.quadraticCurveTo(x-s*.45,y+s*.5,x-s*.56,y);
    g.fillStyle=css(shine)+'38';g.fill();g.strokeStyle=css(line)+'b0';g.lineWidth=2.2;g.stroke();
  }
};
const plumes=(line,shine)=>(g,w,h)=>{
  const s=w/9;
  for(let row=16;row>=0;row--)for(let i=-1;i<10;i++){
    const x=(i+(row%2)/2)*s+s/2,y=row*h/16;
    g.beginPath();g.moveTo(x-s*.5,y+s*.7);g.quadraticCurveTo(x-s*.45,y-s*.45,x,y-s*.6);g.quadraticCurveTo(x+s*.45,y-s*.45,x+s*.5,y+s*.7);
    g.fillStyle=css(shine)+'30';g.fill();g.strokeStyle=css(line)+'80';g.lineWidth=2.4;g.stroke();
  }
};
const star=(g,x,y,r,color)=>{g.fillStyle=css(color);g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,k=i%2?r*.32:r;g.lineTo(x+Math.sin(a)*k*1.25,y-Math.cos(a)*k*.75)}g.fill()};
const stars=(color,n=26)=>scatter(n,(g,x,y,i)=>star(g,x,y,5+4*(i%3),color));
const wraps=color=>(g,w,h)=>{g.strokeStyle=css(color);g.lineWidth=3;for(let y=-60;y<h;y+=17){g.beginPath();g.moveTo(0,y);g.lineTo(w,y+34);g.stroke()}};
const sequins=(...colors)=>(g,w,h)=>{for(let y=0,k=0;y<h;y+=8)for(let x=(y/8%2)*4;x<w;x+=8,k++){g.fillStyle=css(colors[(k*7+(k>>3))%colors.length]);g.beginPath();g.arc(x+4,y+4,4.3,0,7);g.fill()}};
const hems=(...rows)=>(g,w,h)=>{for(const [at,size,color] of rows){g.fillStyle=css(color);g.fillRect(0,at*h,w,size*h)}};

// ---- the wardrobe: a hand shape and its colours, then whatever is worn on the arm ----
const animal=(hand,fur,extra={})=>({shape:'paw',hand,arm:[['arm-fur',fade(extra.blend??hand,fur)]],...extra});
const sleeve=(paint,finish)=>['sleeve-cloth',paint,finish];
const royal=(hand,trim,black,extra={})=>({shape:'paw',hand,finish:'metal',arm:[['arm-fur',hand,'metal'],sleeve(black,'sheen'),['band',trim,'metal'],['ring',trim,'metal'],...(extra.worn||[])],...extra});
const lady=(skin,...worn)=>({shape:'slim',hand:skin,arm:[['arm-slim',plain(skin)],...worn]});
export const WARDROBE={
  panda:animal(0x34333f,0x34333f),
  cat:animal(0xf4e7d6,0xf18a26),
  koala:animal(0xe6e9f5,0x909dc6),
  fox:animal(0x3d2724,0xe9591f),
  frog:animal(0xa9dc7c,0x4fb95e,{arm:[['arm-fur',over(fade(0xa9dc7c,0x4fb95e),blobs(0x35964a,15,6))]]}),
  tiger:animal(0xf4e6d4,0xf49a20,{claws:0xf6ead2,arm:[['arm-fur',over(fade(0xf4e6d4,0xf49a20),stripes(0x55301f))]]}),
  lion:animal(0xf5e5cc,0xf2b338,{claws:0xf6ead2}),
  dog:animal(0xf6e8d4,0xe9ac60),
  rabbit:animal(0xf0dfe7,0xf4e9ef),
  bear:animal(0x6b3820,0xa4572a,{claws:0x3a2218}),
  cow:animal(0x4a302d,0xf8f4f0,{arm:[['arm-fur',over(fade(0x4a302d,0xf8f4f0),blobs(0x4a302d,7,17))]]}),
  pig:animal(0xe5687f,0xf79cae),
  mouse:animal(0xf2a2ae,0xcbc1de),
  monkey:animal(0xe8a877,0x9a5128),
  elephant:animal(0xd9e2f8,0x8fa5de),
  unicorn:animal(0xb67bd8,0xf3ecfa),
  dino:animal(0xb9de86,0x3fb173,{claws:0xfff0cf,arm:[['arm-fur',over(fade(0xb9de86,0x3fb173),blobs(0x2a8f58,13,8))],['ridge',0xf58a2c]]}),
  chicken:animal(0xefb83e,0xf6cd57,{shape:'wing',arm:[['arm-fur',over(fade(0xefb83e,0xf6cd57),plumes(0xd99a2c,0xffe9a0))],['quills',0xefbb44]]}),
  owl:animal(0x7f4122,0xb2622f,{shape:'wing',arm:[['arm-fur',over(fade(0x7f4122,0xb2622f),plumes(0x74391d,0xe2a068))],['quills',0x8d4925]]}),
  penguin:animal(0x2b3558,0x303c66,{shape:'flipper'}),
  ghost:animal(0xe4e8fd,0xdfe4ff,{shape:'nub',arm:[['arm-fur',over(fade(0xe4e8fd,0xcfd7ff,.1,.8),stars(0xb79cf0,9))]]}),
  // Armour, cloth and machinery
  samurai:{shape:'glove',hand:0x1b2136,plates:[0x27304c,'metal'],arm:[['arm-hand',plain(0x1b2136)],sleeve(over(plain(0xa81f2c),wraps(0x861621))),['guard',0x27304c,'metal'],['guard-trim',GOLD,'metal']]},
  ninja:{shape:'glove',hand:0x23293a,plates:[0x3c465e,'metal'],arm:[['arm-hand',plain(0x23293a)],sleeve(over(plain(0x252b3d),wraps(0x171b28))),['band',0x39445e,'metal'],['ring',0xd3263a],['star',GOLD,'metal']]},
  oni:{shape:'glove',hand:0x1c2647,studs:[GOLD,'metal'],arm:[['arm-hand',plain(0x1c2647)],sleeve(plain(0x2f63c9)),['guard',0x1f2b4e,'metal'],['guard-trim',GOLD,'metal'],['ring-hand',0x47dcff,'glow']]},
  chronarch:{shape:'glove',hand:0x171b30,worn:[['star-hand',0x55e4ff,'glow']],arm:[['arm-hand',plain(0x171b30)],['sleeve-bell',over(plain(0x2536a4),hems([.128,.012,GOLD],[.155,.006,GOLD]))],['ring-bell',GOLD,'metal'],['ring-hand',GOLD,'metal']]},
  spadeking:{shape:'glove',hand:0x1d1a24,worn:[['spade',GOLD,'metal']],arm:[['arm-hand',plain(0x1d1a24)],sleeve(over(plain(0x201d28),hems([.30,.03,0xb3202f]))),['band',GOLD,'metal'],['gem',0xe0243c,'sheen']]},
  reaper:{shape:'glove',hand:0x15131d,arm:[['arm-hand',plain(0x15131d)],['sleeve-bell',over(fade(0x432a74,0x241640,.12,.5),hems([.128,.012,GOLD]))],['ring-bell',GOLD,'metal'],['ring-hand',0xb05cff,'glow']]},
  wizard:{shape:'glove',hand:0xf3c3a0,arm:[['arm-hand',plain(0xf3c3a0)],['sleeve-bell',over(plain(0x5b36cb),stars(0xffd36b,24),hems([.128,.016,GOLD]))],['ring-bell',GOLD,'metal']]},
  alien:{shape:'glove',hand:0x86d862,arm:[['arm-hand',plain(0x86d862)],sleeve(over(plain(0xeceef6),hems([.34,.05,0x5e3fb4]))),['ring',0xd7dbea,'sheen'],['ring-back',0x4fe6ff,'glow']]},
  robot:{shape:'glove',hand:0x232833,finish:'sheen',plates:[STEEL,'metal'],arm:[['tube',STEEL,'metal'],['joint',0xf09a34,'sheen'],['ring-hand',0x35e8ff,'glow'],['arm-hand',plain(0x1b1f28)]]},
  // Mythic beasts
  dragon:animal(0x3da56c,0x2f9460,{claws:0xffe9c0,scaled:[0x22764a,0x9be6b2],arm:[['arm-fur',over(fade(0x3da56c,0x2f9460),scales(0x1f6e45,0x8fe0a8))],['ridge',0x1f7a50],['fin',0x2fbd9a]]}),
  leviathan:animal(0x1f7f94,0x186b85,{claws:0xd9fbff,scaled:[0x0e4a63,0x79e2ec],arm:[['arm-fur',over(fade(0x1f7f94,0x186b85),scales(0x0d4660,0x6fdbe8))],['fin',0x74dcf2],['ring',GOLD,'metal']]}),
  sunfox:animal(0x54262b,0xc22c35,{blend:0x54262b,arm:[['arm-fur',fade(0x54262b,0xc22c35)],['ring',GOLD,'metal'],['ring-back',GOLD,'metal'],['gem',0xff7a22,'sheen']]}),
  goldlion:royal(0xf0b23c,GOLD,plain(0x211d24),{claws:0xfff2cf,worn:[['gem',0xe22d3f,'sheen']]}),
  thundertiger:{shape:'paw',hand:0xf6a03a,talons:[0x4fdcff,'glow'],arm:[['arm-fur',over(plain(0xf6a03a),stripes(0x3b2620))],sleeve(over(plain(0x1f2740),wraps(0x171d31)),'sheen'),['band',0xd9682c,'metal'],['ring',0xd9682c,'metal'],['gem',0x35c8f5,'sheen']]},
  moonwolf:{shape:'paw',hand:0xa9d6ee,claws:0xf4fcff,arm:[['arm-fur',plain(0xa9d6ee)],sleeve(plain(0x1c2233),'sheen'),['ruff',0xeef5fc],['ring-back',0x7fd8ff,'glow']]},
  seraph:royal(0xe8c272,GOLD,plain(0x44289a),{worn:[['quills',0xfbf5ff],['gem',0xf23fae,'sheen']]}),
  phoenix:royal(0xf0a934,GOLD,over(plain(0x231a20),hems([.30,.02,0xff6a22])),{claws:0xffe3a0,worn:[['quills',0xff5a1f],['gem',0xe8242a,'sheen']]}),
  shadowphoenix:royal(0x7d43d9,0x8d56ea,over(plain(0x17141f),hems([.30,.02,0x7a3bff])),{claws:0xd9c2ff,worn:[['quills',0x5a49f0],['gem',0xe8304e,'sheen']]}),
  // Slender hands
  lotus:lady(0xfae6df,['sleeve-bell',over(fade(0x2aa57f,0x146b58,.12,.5),hems([.128,.012,GOLD]))],['petals',0xf0609a],['ring-slim',GOLD,'metal']),
  princess:{shape:'slim',hand:0xfbf6f2,arm:[['arm-slim',plain(0xfbf6f2)],['lace',0xffb9cf],['ring-slim',GOLD,'metal'],['flowers',0xf0668f],['flower-hearts',0xffd98a],['sleeve-puff',over(plain(0xe2557f),hems([.29,.018,GOLD]))]]},
  fairy:lady(0xf8d3bd,['leaves',0x62b548],['flowers',0xff9cc4],['flower-hearts',0xffd257],['ring-slim',0x3f8f3a]),
  witch:lady(0x9c603c,['sleeve-bell',over(plain(0x472d8a),stars(0xf3cf6a,20),hems([.128,.016,GOLD],[.158,.007,0xb79cf0]))],['ring-bell',GOLD,'metal'],['ring-slim',GOLD,'metal']),
  popstar:lady(0xf6ccb0,['band-slim',0xff5ea8,'sheen'],['sleeve-puff',sequins(0x4b3b8f,0x3a86b8,0x8b4fb5,0x2f2a66,0x6fd3dd),'sheen']),
  mermaid:lady(0xf8d8c8,['pearls',0xfff6ee,'sheen'],['sleeve-puff',over(fade(0xcdb2f2,0x8f8fe6,.28,.6))]),
  moongoddess:lady(0xfae0d0,['sleeve-bell',over(plain(0xf6f3f8),hems([.128,.02,0x2f4c93],[.150,.007,GOLD]))],['ring-bell',GOLD,'metal'],['ring-slim',0x5fc39a,'sheen'])
};
const NAILS={fairy:0xff8fc0,witch:0x7a4bd0,popstar:0x35c6e8,mermaid:0x7fd9d0,moongoddess:0xd8405a,lotus:0xe8508c};
const DEFAULT=animal(0xf3d9bd,0xe0a878);

export const POSES=['fist','grip','open'];
// Bend the sleeve around the elbow, continuing the upper arm toward the
// shoulder. Both arms share the geometry but each mesh has its own weight.
function elbowBend(g){
  const p=g.attributes.position,n=g.attributes.normal;
  const pos=[],norm=[];
  // Turn back toward the shoulder in depth, with a slight outward angle.
  // A 100-degree change of direction leaves an 80-degree inside angle.
  const turn=T.MathUtils.degToRad(100),dx=.23,dy=Math.sqrt(1-dx*dx);
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),r=.085;
    const taper=1-.15*T.MathUtils.smoothstep(z,.19,.28)+.09*T.MathUtils.smoothstep(z,.36,.51);
    const x=p.getX(i)*taper,y=p.getY(i)*taper;
    const angle=T.MathUtils.clamp((z-.24)/r,0,turn);
    const tail=Math.max(0,z-.24-r*angle)*3.25,c=Math.cos(angle),s=Math.sin(angle);
    const radial=x*dx+y*dy,offset=(r-radial)*(1-c)+tail*s;
    pos.push(x+dx*offset,y+dy*offset,Math.min(z,.24)+(r-radial)*s+tail*c);
    const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),along=nx*dx+ny*dy;
    const delta=along*(c-1)+nz*s;
    norm.push(nx+dx*delta,ny+dy*delta,nz*c-along*s);
  }
  g.morphAttributes.position=[new T.Float32BufferAttribute(pos,3)];
  g.morphAttributes.normal=[new T.Float32BufferAttribute(norm,3)];
}

export function handmaker(){
  const surface=(roughness,metalness=0)=>new T.MeshStandardMaterial({vertexColors:true,roughness,metalness});
  const finishes={soft:surface(.72),sheen:surface(.34),metal:surface(.3,.62),glow:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})};
  // Infuse the actual skin and sleeves so the glow follows every pose.
  const energy=new T.Vector3();
  function energize(shader){
    shader.uniforms.islandPower={value:energy};
    shader.vertexShader='varying vec3 limb;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlimb=position;');
    shader.fragmentShader='varying vec3 limb; uniform vec3 islandPower;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(islandPower.z>0.){
        float k=islandPower.x,t=islandPower.y;
        float a=atan(limb.y,limb.x+.00001);
        float z=limb.z*45.-t*3.;
        float edge=1.-abs(dot(normal,normalize(vViewPosition)));
        float path;
        vec3 glow,hot;
        if(k<.5){
          path=abs(sin(z+a+.65*sin(3.*a+t)));
          glow=vec3(.002,.64,.23);hot=vec3(.76,1.,.11);
        }else if(k<1.5){
          path=abs(sin(z*.8-a+sin(a+t)));
          glow=vec3(.42,.014,1.);hot=vec3(1.,.52,1.);
        }else if(k<2.5){
          path=abs(fract(z*.32+abs(fract(a*.955)-.5))-.5)*2.;
          glow=vec3(.005,.37,1.);hot=vec3(.55,1.,1.);
        }else{
          path=abs(sin(4.*a+sin(z+2.*a)+.7*sin(z*1.7+t)));
          glow=vec3(1.,.04,.001);hot=vec3(1.,.78,.02);
        }
        float band=1.-smoothstep(.03,.22,path);
        float light=clamp(edge*edge*1.7+.72*exp(-3.*path),0.,1.);
        outgoingLight=mix(outgoingLight,mix(outgoingLight*.32+glow*.28,glow,light)+hot*(band+.28*light),islandPower.z);
      }
      #include <opaque_fragment>`);
  }
  for(const m of [finishes.soft,finishes.sheen,finishes.metal])m.onBeforeCompile=energize;
  const pair=[];let parts=null,av='',current=null;
  async function load(tries=4){
    try{
      const {scene}=await loadStageGLB(T,'/models/vault/hands.glb');
      const found=new Map();
      scene.traverse(m=>{if(m.isMesh){m.geometry.attributes.position.normalized=true;found.set(m.parent.name,m.geometry)}});
      parts=found;if(av){const name=av;av='';dress(name)}
    }catch(e){if(tries>1){await new Promise(done=>setTimeout(done,2500));return load(tries-1)}console.warn('Hands unavailable',e)}
  }
  const ready=load();
  // Tint each piece over its baked shadow, then join pieces that share a finish.
  const tone=new T.Color();
  function join(list){
    const sets=new Map(),out=[];
    for(const [name,paint,finish='soft'] of list){
      const source=parts.get(name);if(!source)continue;
      if(typeof paint==='function'){
        const canvas=document.createElement('canvas');canvas.width=canvas.height=256;paint(canvas.getContext('2d'),256,256);
        const map=new T.CanvasTexture(canvas);map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=4;
        const material=finishes[finish].clone();material.onBeforeCompile=finishes[finish].onBeforeCompile;material.map=map;out.push([source.clone(),material]);continue;
      }
      if(!sets.has(finish))sets.set(finish,[]);sets.get(finish).push([source,paint]);
    }
    for(const [finish,list] of sets){
      const count=key=>list.reduce((n,[g])=>n+(key?g.attributes.position.count:g.index.count),0);
      const position=new Float32Array(count(1)*3),normal=new Float32Array(count(1)*3),color=new Float32Array(count(1)*3),index=new Uint16Array(count(0));
      let v=0,k=0;
      for(const [g,hex] of list){
        const p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color;tone.setHex(hex);
        for(let i=0;i<g.index.count;i++)index[k++]=g.index.getX(i)+v;
        for(let i=0;i<p.count;i++,v++){
          const s=finish==='glow'?1:c.getX(i);
          position.set([p.getX(i),p.getY(i),p.getZ(i)],v*3);normal.set([n.getX(i),n.getY(i),n.getZ(i)],v*3);color.set([tone.r*s,tone.g*s,tone.b*s],v*3);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(position,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));g.setAttribute('color',new T.BufferAttribute(color,3));
      g.setIndex(new T.BufferAttribute(index,1));out.push([g,finishes[finish]]);
    }
    return out;
  }
  function dress(name){
    if(name===av)return;av=name;
    if(!parts)return;
    const o=WARDROBE[name]||DEFAULT,look={arm:join(o.arm)};
    for(const [g] of look.arm)elbowBend(g);
    for(const pose of POSES){
      const list=[[`${o.shape}-${pose}`,o.scaled?over(plain(o.hand),scales(...o.scaled)):o.hand,o.finish]];
      if(o.plates)list.push(['plates-'+pose,...o.plates]);
      if(o.claws)list.push(['claws-'+pose,o.claws,'sheen']);
      if(o.shape==='slim'&&NAILS[name])list.push(['nails-'+pose,NAILS[name],'sheen']);
      if(o.talons)list.push(['talons',...o.talons]);
      if(o.studs)list.push(['studs',...o.studs]);
      list.push(...(o.shape==='glove'&&o.worn||[]));
      look[pose]=join(list);
    }
    for(const hand of pair)hand.wear(look);
    if(current)for(const [g,m] of Object.values(current).flat()){g.dispose();if(m.map){m.map.dispose();m.dispose()}}
    current=look;
  }
  function hand(side){
    const o=new T.Group(),body=new T.Group();body.scale.x=side;o.add(body);
    // The forearm turns on its own around a held handle, so it mirrors separately.
    const arm=o.arm=new T.Group(),inner=new T.Group();inner.scale.x=side;arm.add(inner);o.add(arm);
    const groups=Object.fromEntries(POSES.map(name=>{const g=new T.Group();body.add(g);return [name,g]}));
    o.wear=look=>{for(const [name,g] of [...Object.entries(groups),['arm',inner]]){
      g.clear();for(const [geometry,material] of look[name]){const m=new T.Mesh(geometry,material);m.frustumCulled=false;g.add(m)}
    }};
    o.flex=amount=>{for(const m of inner.children)m.morphTargetInfluences[0]=amount};
    o.pose=name=>{for(const key of POSES)groups[key].visible=key===name};o.pose('open');
    pair.push(o);if(current)o.wear(current);
    return o;
  }
  return {hand,dress,ready,energy,get bare(){return (WARDROBE[av]||DEFAULT).arm.length===1},get avatar(){return av}};
}

// A rigid cuff travels with the hammer forearm. Keep its last band in
// front of the elbow pivot so it never stretches as the sleeve folds.
export function hammerBracer(){
  const navy=0x142444,blue=0x305080,gold=0xf7b647,edge=0xffe6a2,shade=0x854315;
  const profile=[
    [.061,.038,navy],[.061,.064,shade],[.066,.073,gold],[.074,.076,edge],
    [.082,.076,gold],[.087,.072,shade],[.09,.069,navy],[.106,.07,blue],
    [.109,.072,shade],[.111,.073,gold],[.115,.073,gold],[.117,.071,navy],
    [.124,.076,blue],[.155,.08,navy],[.157,.08,shade],[.16,.081,edge],
    [.163,.081,gold],[.165,.08,navy],[.176,.079,navy],[.18,.085,blue],
    [.203,.086,navy],[.205,.087,shade],[.21,.092,gold],[.214,.092,edge],
    [.226,.09,gold],[.231,.083,shade],[.23,.042,navy]
  ];
  const positions=[],colors=[],index=[],color=new T.Color(),steps=48;
  for(const [i,[z,r,tint]] of profile.entries()){
    for(let j=0;j<steps;j++){
      const a=j*2*Math.PI/steps,ridge=Math.abs(j%8-4)/4;
      const scallop=i>=12&&i<=20?ridge*.016:0;
      positions.push(.91*r*Math.cos(a),.91*r*Math.sin(a),z-scallop);
      color.setHex(tint).multiplyScalar(i>=12&&i<=20?.7+.45*ridge:1);
      colors.push(color.r,color.g,color.b);
      if(!i)continue;
      const k=i*steps+j,n=i*steps+(j+1)%steps;
      index.push(k-steps,n-steps,k,k,n-steps,n);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);g.computeVertexNormals();
  return new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.32}));
}
