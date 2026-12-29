import {indexedSurface} from './combat-work.js';
import {surfaceMaps} from './surface-maps.js';
import {shrineBatches} from './field-batches.js';
import {cloudVisibility} from './occlusion.js';
import {islandViews,skyline} from './impostors.js';
import {plantMotion,breezeGLSL} from './foliage.js';
import {mushrooms} from './mushrooms.js';
import {accelerators} from './boost.js';
import {landscape} from './landscape.js';
import {installLandmarks} from './kingdom-models.js';
import {hdWorld} from './hd.js';
import {treasury,citadel,landmark,basicLandmark} from './kingdom.js';
// The floating city. Everything that never changes during a match is merged by
// material and platform, so a detailed world stays cheap to draw on a phone.
import * as T from '/vendor/three-0.170.0.module.min.js';

const {gardens,gardenRadius,arenaRadius,routes,shrines,point,ring}=vaultMap;
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const palettes=[
  {ground:0x7fb14a,root:0x3b6d24,tip:0xb5dc62,leaf:[0x3f7d34,0x74b045,0xb7d765],glow:0x7dffae,paint:0x2f8f6b},
  {ground:0xb38ada,root:0x55762f,tip:0xd9d98a,leaf:[0x7331bd,0xc957ef,0xf1adff],glow:0xff9fd0,paint:0xc6507f},
  {ground:0xa9c9cf,root:0x5f96a6,tip:0xe8fbff,leaf:[0x4c93b5,0x8fd0e2,0xe4fbff],glow:0x74e5ff,paint:0x2d79b5},
  {ground:0xa35044,root:0x8a5423,tip:0xf2bf5d,leaf:[0x851d39,0xdc3231,0xff8855],glow:0xff8a3d,paint:0xd8622b}
];
function random(seed){return ()=>{seed=seed*16807%2147483647;return seed/2147483647}}

export function scenery(scene,renderer,limited,phone,compare=false,benchmark=false,hd=false){
  const uniforms={eye:{value:V(0,0,0)},sight:{value:V(0,0,0)},time:{value:0},mood:{value:0}};
  const images=new T.TextureLoader(),aniso=Math.min(limited?2:8,renderer.capabilities.getMaxAnisotropy());
  const waits=name=>hd&&name!=='panel',maps=surfaceMaps(renderer,aniso,benchmark,waits),cache=new Map();
  function texture(name,color=true){
    if(cache.has(name))return cache.get(name);
    const url='/vault/tex/'+name+'.webp',lazy=!color&&waits(name.replace('-n','')),t=lazy?new T.Texture():images.load(url);
    // HD replaces most Classic ground, so only fetch what a visible piece asks for. Props share the panel.
    if(lazy)t.userData.fetch=()=>{t.userData.fetch=null;images.load(url,({image})=>{t.image=image;t.needsUpdate=true})};
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;
    if(color)t.colorSpace=T.SRGBColorSpace;
    cache.set(name,t);return t;
  }
  // Pieces between the camera and the player dissolve instead of blocking it.
  function dissolve(material){
    const before=material.onBeforeCompile;
    material.onBeforeCompile=(s,r)=>{
      before?.call(material,s,r);
      Object.assign(s.uniforms,{uEye:uniforms.eye,uSight:uniforms.sight});
      s.vertexShader='varying vec3 vPlace;\n'+s.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        // Anchor the fade pattern to the undeformed model.
        vec4 place=vec4(position,1.);
        #ifdef USE_INSTANCING
          place=instanceMatrix*place;
        #endif
        vPlace=(modelMatrix*place).xyz;`);
      s.fragmentShader='varying vec3 vPlace;uniform vec3 uEye,uSight;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
        `vec3 toPiece=vPlace-uEye;
        float along=clamp(dot(toPiece,uSight)/max(.001,dot(uSight,uSight)),0.,1.);
        float clearance=length(toPiece-uSight*along);
        if(dot(uSight,uSight)>.01 && clearance<1.05){
          vec3 cell=fract(floor(vPlace*85.)*vec3(.1031,.1030,.0973));
          cell+=dot(cell,cell.yzx+33.33);
          float grain=fract((cell.x+cell.y)*cell.z);
          if(grain>smoothstep(.5,1.05,clearance))discard;
        }`);
    };
    material.customProgramCacheKey=()=>'dissolve'+(material.userData.key||'');
    return material;
  }
  const surface=(name,options={})=>maps.surface(name,new T.MeshStandardMaterial({vertexColors:true,roughness:.92,
    ...(!limited&&{normalMap:texture(name+'-n',false),normalScale:new T.Vector2(.8,.8)}),...options}));
  const metal=(color,roughness,metalness=1)=>new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:true});
  const M={
    rock:surface('rock',{emissive:0x5b5560,emissiveIntensity:.16}),grass:surface('grass',{roughness:1}),paver:surface('paver',{roughness:.78}),
    wood:surface('wood',{roughness:.8}),
    panel:dissolve(surface('panel',{roughness:.46,metalness:.12})),
    stone:dissolve(surface('paver',{roughness:.82})),
    bark:dissolve(surface('rock',{roughness:1})),
    gold:dissolve(metal(0xffb54a,.27)),steel:dissolve(metal(0x57606f,.42,.85)),
    enamel:dissolve(metal(0xffffff,.31,.27)),
    light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  };
  // Retain the stone grain at arm's length without dark grout dominating
  // the plaza. Use the same low-contrast albedo on the mobile tier.
  function marble(m){
    const before=m.onBeforeCompile;
    m.onBeforeCompile=(s,r)=>{
      before.call(m,s,r);
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.rgb *= mix(vec3(1.),texture2D(map,vMapUv).rgb,.27);');
    };
    m.customProgramCacheKey=()=> 'marble';
  }
  marble(M.paver);
  M.paver.normalScale.setScalar(.21);
  // Warm reflected bands on polished brass, graded by vertex colour so the
  // same batched mesh can carry both enamel and gold.
  const baseFinish=M.enamel.onBeforeCompile;
  M.enamel.onBeforeCompile=(shader,r)=>{
    baseFinish(shader,r);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float gilded=smoothstep(.36,.76,vColor.r-vColor.b)*smoothstep(.04,.18,vColor.g);
      float gleam=.5+.5*sin(vPlace.x*.55+vPlace.y*.97+normal.y*4.+normal.x*3.);
      vec3 tintGold=vec3(1.28,.72,.34)*(.69+.64*gleam);
      outgoingLight=mix(outgoingLight,outgoingLight*tintGold+vec3(.9,.54,.12)*pow(gleam,15.),gilded);
      #include <opaque_fragment>
    `);
  };
  M.enamel.customProgramCacheKey=()=> 'kingdomFinish';
  // The same surfaces with simple shading. Most of the picture is matte, so on
  // a phone this looks nearly identical at a fraction of the cost.
  const simple={};
  for(const key of ['rock','grass','paver','wood','panel','stone','bark']){
    const name=key==='stone'?'paver':key==='bark'?'rock':key;
    const m=maps.surface(name,new T.MeshLambertMaterial({vertexColors:true}));
    simple[key]=['panel','stone','bark'].includes(key)?dissolve(m):m;
  }
  marble(simple.paver);
  const swaps=[];
  function register(mesh,rich,plain){swaps.push({mesh,rich,plain});return mesh}
  const scale={enamel:1,rock:.23,grass:.26,paver:.19,wood:.46,panel:.38,stone:.42,bark:.5,gold:1,steel:1,light:1};
  const tint=new T.Color(),va=V(),vb=V(),vc=V(),normal=V(),edge=V();
  // Merge pieces into one mesh per material. Textures follow world position,
  // so neighbouring pieces keep the same grain and scale.
  // The HD map brings its own ground and buildings, so the drawn ones stay empty.
  const blank={add(){},done(){}};
  function baker(parent,keep=!hd){
    if(!keep)return blank;
    const sets={};
    return {
      add(key,geometry,color,x=0,y=0,z=0,sx=1,sy=1,sz=1,yaw=0,pitch=0,roll=0,shade){
        const o=new T.Object3D();
        o.rotation.set(pitch,yaw,roll,'YXZ');o.scale.set(sx,sy,sz);o.position.set(x,y,z);o.updateMatrix();
        const g=geometry.index?geometry.toNonIndexed():geometry.clone();
        g.applyMatrix4(o.matrix);
        const s=sets[key] ||= {p:[],n:[],u:[],c:[]},p=g.attributes.position,n=g.attributes.normal,k=scale[key];
        tint.set(color);
        for(let i=0;i<p.count;i+=3){
          va.fromBufferAttribute(p,i);vb.fromBufferAttribute(p,i+1);vc.fromBufferAttribute(p,i+2);
          normal.subVectors(vb,va).cross(edge.subVectors(vc,va));
          const ax=Math.abs(normal.x),ay=Math.abs(normal.y),az=Math.abs(normal.z);
          for(const [j,v] of [va,vb,vc].entries()){
            s.p.push(v.x,v.y,v.z);s.n.push(n.getX(i+j),n.getY(i+j),n.getZ(i+j));
            if(ay>=ax&&ay>=az)s.u.push(v.x*k,v.z*k);else if(ax>az)s.u.push(v.z*k,v.y*k);else s.u.push(v.x*k,v.y*k);
            const f=shade?shade(v):1;
            s.c.push(tint.r*f,tint.g*f,tint.b*f);
          }
        }
        g.dispose();
      },
      done(cast=true){
        for(const [key,s] of Object.entries(sets)){
          const g=new T.BufferGeometry();
          for(const [name,data,size] of [['position',s.p,3],['normal',s.n,3],['uv',s.u,2],['color',s.c,3]])
            g.setAttribute(name,new T.Float32BufferAttribute(data,size));
          g.computeBoundingSphere();
          const m=new T.Mesh(g,M[key]);m.userData.baked=true;if(simple[key])register(m,M[key],simple[key]);
          m.castShadow=cast&&!['grass','paver','light'].includes(key);m.receiveShadow=key!=='light';
          parent.add(m);
        }
      }
    };
  }
  // Every hard corner has a small bevel, which catches the light like a real edge.
  function bevel(w=1,h=1,d=1,b=.06){
    const s=new T.Shape(),x=w/2-b,y=h/2-b;
    s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);
    const g=new T.ExtrudeGeometry(s,{depth:d-b*2,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1});
    g.translate(0,0,-d/2+b);return g;
  }
  const drum=(top,bottom,h,n=40)=>new T.CylinderGeometry(top,bottom,h,n);
  const annulus=(inner,outer,n=64,from=0,to=Math.PI*2)=>{const g=new T.RingGeometry(inner,outer,n,1,from,to);g.rotateX(-Math.PI/2);return g};
  const diamond=new T.OctahedronGeometry(1),post=bevel();
  const ridge=(a,s)=>Math.sin(a*3+s)*.5+Math.sin(a*7+s*2.3)*.3+Math.sin(a*13+s*5.1)*.2;
  // Cliffs taper into broken terraces, with an exact walkable rim on top.
  function cliff(r,depth,seed,around=56,rows=11){
    const p=[],at=(i,j)=>{
      const a=i%around/around*Math.PI*2,t=j/rows;
      if(j===0)return V(Math.sin(a)*(r+.02),-.02,Math.cos(a)*(r+.02));
      const shelf=Math.floor(t*4+ridge(a,seed)*.35)/4;
      const taper=1-.73*Math.pow(t,3)-.09*shelf;
      const radius=Math.max(.12,r*taper+(.12+.7*t)*ridge(a+t*.7,seed+j*.18)*Math.min(1,r/5));
      return V(Math.sin(a)*radius,-depth*(t+.09*t*ridge(a*2,seed+3)),Math.cos(a)*radius);
    };
    for(let j=0;j<rows;j++)for(let i=0;i<around;i++)
      for(const [u,v] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){const q=at(i+u,j+v);p.push(q.x,q.y,q.z)}
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
  }
  // Turf spills over the lip.
  function turf(r,seed,n=72){
    const p=[],at=i=>i%n/n*Math.PI*2;
    for(let i=0;i<n;i++){
      const a=at(i),b=at(i+1),l=k=>.17+.23*Math.abs(Math.sin(k*2.7+seed)*Math.sin(k*7.1+seed));
      const q=[V(Math.sin(a)*r,0,Math.cos(a)*r),V(Math.sin(b)*r,0,Math.cos(b)*r),V(Math.sin(a)*(r+.09),-l(i%n),Math.cos(a)*(r+.09)),V(Math.sin(b)*(r+.09),-l((i+1)%n),Math.cos(b)*(r+.09))];
      for(const j of [0,2,1,1,2,3])p.push(q[j].x,q[j].y,q[j].z);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
  }
  function boulder(seed){
    const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      va.fromBufferAttribute(p,i);
      const f=.8+.16*Math.sin(va.x*4.1+seed)*Math.cos(va.z*3.7+seed*2)+.12*Math.sin(va.y*5.3+va.x*3+seed);
      va.multiplyScalar(f);va.y=Math.round(va.y*4+.22*Math.sin(va.x*5))/4*.6+va.y*.4;p.setXYZ(i,va.x,va.y,va.z);
    }
    g.computeVertexNormals();return g;
  }
  const boulders=[boulder(1),boulder(5),boulder(9)];
  const depthShade=depth=>v=>Math.max(.38,1.08+v.y/depth*.62);
  function platform(b,x,z,r,depth,seed,color,site){
    site.cliff(x,0,z,r,depth,seed);
    site.batch.add('rock',cliff(r,depth,seed),0xffeedd,x,0,z,1,1,1,0,0,0,depthShade(depth));
    b.add('grass',turf(r,seed),color,x,.004,z);
  }

  // Leaves are small cards around a crown. They share outward normals, so the
  // whole canopy shades as one soft volume.
  const leaf=texture('leaf');leaf.wrapS=leaf.wrapT=T.ClampToEdgeWrapping;
  const plants=plantMotion(),sway=plants.apply;
  const foliage=dissolve(sway(new T.MeshStandardMaterial({map:leaf,alphaTest:.46,side:T.DoubleSide,roughness:1,vertexColors:true}),'.72*smoothstep(1.,3.1,position.y)','leaf'));
  // Both faces of a leaf use the shared normal.
  const compile=foliage.onBeforeCompile;
  foliage.onBeforeCompile=(s,r)=>{compile(s,r);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
  const plainLeaf=dissolve(sway(new T.MeshLambertMaterial({map:leaf,alphaTest:.46,side:T.DoubleSide,vertexColors:true}),'.72*smoothstep(1.,3.1,position.y)','leaf'));
  const compilePlain=plainLeaf.onBeforeCompile;
  plainLeaf.onBeforeCompile=(s,r)=>{compilePlain(s,r);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
  function canopies(parent,list,colors){
    if(hd)return;
    const p=[],n=[],u=[],c=[],rand=random(list.length*77+list[0].x*31|1);
    const pal=colors.map(k=>new T.Color(k)),q=new T.Quaternion(),e=new T.Euler();
    for(const {x,y,z,r,flat=.72} of list){
      const count=Math.round((limited?24:phone?34:72)*Math.min(1.4,r));
      for(let i=0;i<count;i++){
        const a=rand()*Math.PI*2,h=rand()*2-1,w=Math.sqrt(1-h*h),d=r*(.62+.38*rand());
        const o=V(Math.sin(a)*w,h,Math.cos(a)*w),size=r*(.32+.16*rand());
        const lit=Math.max(0,Math.min(1,.5+.5*h+.25*(rand()-.5)));
        const k=lit<.5?pal[0].clone().lerp(pal[1],lit*2):pal[1].clone().lerp(pal[2],lit*2-1);
        const under=.55+.45*lit;
        q.setFromEuler(e.set(rand()*6,rand()*6,rand()*6));
        for(const [s,t] of [[-1,-1],[1,-1],[-1,1],[-1,1],[1,-1],[1,1]]){
          va.set(s*size,t*size,0).applyQuaternion(q);
          p.push(x+o.x*d+va.x,y+o.y*d*flat+va.y,z+o.z*d+va.z);
          n.push(o.x,o.y*.8+.35,o.z);u.push(s/2+.5,t/2+.5);c.push(k.r*under,k.g*under,k.b*under);
        }
      }
    }
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [['position',p,3],['normal',n,3],['uv',u,2],['color',c,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    const m=register(new T.Mesh(g,foliage),foliage,plainLeaf);m.customDepthMaterial=foliage.windDepth;m.castShadow=!limited;m.renderOrder=1;m.receiveShadow=true;parent.add(m);
    m.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaf,alphaTest:.46,side:T.DoubleSide});
  }
  function tree(site,list,x,z,h,seed){
    const b=site.batch;site.tree(x,z,h,seed);
    const rand=random(seed*991+7),lean=(rand()-.5)*.5;
    let at=V(x,0,z);
    for(let i=0;i<4;i++){
      const next=V(at.x+lean*.26+(rand()-.5)*.16,h*(i+1)/4*.74,at.z+(rand()-.5)*.2),r=.19-.032*i;
      b.add('bark',drum(r*.82,r,1,9),0x9a7a66,(at.x+next.x)/2,(at.y+next.y)/2,(at.z+next.z)/2,1,next.y-at.y+.05,1,0,(next.z-at.z)/(next.y-at.y),-(next.x-at.x)/(next.y-at.y));
      at=next;
    }
    for(let i=0;i<3;i++)b.add('bark',boulders[i],0x8a6d5c,x+Math.sin(i*2.1+seed)*.2,.03,z+Math.cos(i*2.1+seed)*.2,.2,.14,.2);
    list.push({x:at.x,y:h*.92,z:at.z,r:h*.36});
    for(let i=0;i<3;i++){const a=i*2.09+seed;list.push({x:at.x+Math.sin(a)*h*.26,y:h*(.74+.05*(i%2)),z:at.z+Math.cos(a)*h*.26,r:h*.255})}
  }
  function crystal(b,x,z,s,color,seed){
    for(let i=0;i<5;i++){
      const a=i*1.26+seed,k=i?s*(.5+.1*(i%3)):s;
      b.add('light',diamond,color,x+Math.sin(a)*(i?s*.34:0),k*.72,z+Math.cos(a)*(i?s*.34:0),k*.2,k*1.05,k*.2,a,i?.32:0,0,v=>.30+.5*Math.min(1,v.y/s));
    }
    b.add('rock',boulders[seed%3],0xcdbdb5,x,.04,z,s*.62,s*.26,s*.62,seed);
  }
  const lamp=(b,x,z,glow,h=1.5)=>{
    b.add('steel',drum(.045,.07,h,8),0xffffff,x,h/2,z);
    b.add('panel',post,0xf4efe4,x,.12,z,.28,.24,.28);
    b.add('light',post,glow,x,h+.1,z,.14,.24,.14);
    b.add('gold',post,0xffffff,x,h+.25,z,.23,.06,.23);
  };
  const world=new T.Group();scene.add(world);

  const terrain=hd?{site:parent=>({batch:blank,basic:parent,streams:[],cliff(){},place(){},tree(){}}),load:async()=>true,filter(){},update(){},show(){}}:landscape({renderer,limited,compare,baker,swaps,sway,dissolve});
  const main=terrain.site(world,palettes[0].leaf),terraces=[];
  const kit={annulus,drum,cliff,post};
  const proxies=[];
  function proxy(parent,y=0){
    const group=new T.Group();
    group.position.y=y;parent.add(group);proxies.push(group);
    return baker(group);
  }
  const court=baker(world),vault=proxy(world);
  citadel(court,kit,main);court.done();
  treasury(vault,kit);vault.done();
  const shrineStart=world.children.length;
  // Shrines share the court paving. Keep the compass clear of turf and crossbars.
  for(let i=0;i<4;i++){
    const b=baker(world),yaw=-i*Math.PI/2;
    b.add('paver',annulus(1.55,2.35,48),0xf0e2d0,shrines[i].x,.012,shrines[i].z);
    const s=shrines[i];
    b.add('stone',drum(1.62,1.72,.5,48),0xf6ecdf,s.x,.23,s.z);b.add('gold',drum(1.635,1.635,.07,48),0xffffff,s.x,.5,s.z);
    b.add('stone',drum(1.46,1.54,.5,48),0xffffff,s.x,.745,s.z);b.add('panel',annulus(.0,1.44,40),0x39465f,s.x,1.0,s.z);
    b.add('gold',annulus(1.22,1.36,48),0xffffff,s.x,1.008,s.z);b.add('light',annulus(.55,.62,32),0xffd27a,s.x,1.01,s.z);
    for(const side of [-1,1]){
      const p=point(i,14.95,side*2.32);
      b.add('stone',post,0xefe3d5,p.x,.3,p.z,1,.62,1,yaw);
      b.add('panel',post,0xfaf5ea,p.x,1.7,p.z,.62,2.3,.62,yaw);
      b.add('panel',post,palettes[i].paint,p.x,1.15,p.z,.66,.32,.66,yaw);
      b.add('panel',post,0x3b465f,p.x,2.95,p.z,.82,.3,.82,yaw);
      b.add('gold',post,0xffffff,p.x,3.14,p.z,.88,.09,.88,yaw);
      const lit=point(i,14.6,side*2.32);b.add('light',post,0xffcf7d,lit.x,1.95,lit.z,i%2?.12:.03,1.2,i%2?.03:.12);
      const l=point(i,12.7,side*1.85);lamp(b,l.x,l.z,0xffd28a);
    }
    b.done();
  }

  const combineShrines=shrineBatches(world,world.children.slice(shrineStart));
  main.batch.done();
  // Each ribbon ends on the broad diagonal avenue. Use its exact sampled
  // centreline for the lawn cutout and the minimap as well.
  const lanes=baker(world,true);
  for(const {lane,pad,beds} of routes){
    const heading=Math.atan2(-pad.z,pad.x);
    for(const p of beds)main.place('Parterre',p.x,0,p.z,heading);
    function strip(l,r,y,tint,key){
      if(hd)return;
      const vertices=[],faces=[];
      // End both edges on the diagonal border to avoid coplanar
      // strips covering the avenue's central diamond inlays.
      const left=Math.abs(pad.x)>Math.abs(pad.z)?1:-1;
      const margin=(x,z)=>left*(Math.abs(x)-Math.abs(z))*Math.SQRT1_2-3.38;
      for(const [i,p] of lane.entries()){
        const a=lane[Math.max(0,i-1)],b=lane[Math.min(lane.length-1,i+1)];
        const d=vaultMap.distance(a,b);
        for(const w of [l,r]){
          let x=p.x-(b.z-a.z)*w/d,z=p.z+(b.x-a.x)*w/d;
          const gap=margin(x,z);
          if(gap<0){
            const u=vertices.length-6,px=vertices[u],pz=vertices[u+2];
            const f=-gap/(margin(px,pz)-gap);
            x+=(px-x)*f;z+=(pz-z)*f;
          }
          vertices.push(x,y,z);
        }
        const j=i*2;
        if(i)faces.push(j-2,j-1,j,j,j-1,j+1);
        if(margin(p.x,p.z)<-1.7)break;
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(faces);geo.computeVertexNormals();
      lanes.add(key,geo,tint);
    }
    strip(-1.66,1.66,.024,0xecc6a2,'paver');
    for(const side of [-1,1]){
      const edge=1.53*side;
      strip(edge-.12,edge+.12,.028,0x116378,'enamel');
      strip(edge-.044,edge+.044,.031,0xffbe41,'enamel');
    }
  }
  const updateBoost=accelerators(world,lanes,routes);
  lanes.done(false);
  // Garden groups are built once in the first corner's frame, then dealt to
  // whichever corner this match's tricks call for.
  const {dais,lookout,offset}=vaultMap.levels;
  const top=dais.n*dais.rise,summit=lookout.n*lookout.rise;
  const base=gardens[0],groups=[],tiles=[];
  for(const [kind,pal] of palettes.entries()){
    const g=new T.Group(),b=baker(g),list=[],{x,z}=base;world.add(g);groups.push(g);
    const site=terrain.site(g,pal.leaf);terraces.push(site);
    platform(b,x,z,gardenRadius,17,kind*5+3,pal.ground,site);
    b.add('grass',annulus(1.9,gardenRadius,72),pal.ground,x,0,z,1,1,1,0,0,0,v=>1.05-.22*Math.abs(Math.sin(v.x*.9+kind)*Math.cos(v.z*1.2)));
    for(const [name,flight,d] of [['Prize steps',dais,0],['Lookout',lookout,offset]]){
      site.place(name,x+d,0,z+d);
      for(let i=0;i<flight.n;i++){
        const r=flight.r-i*flight.run;
        site.batch.add('enamel',drum(r,r,.2,48),0xffe3b5,x+d,(i+.5)*flight.rise-.1,z+d);
      }
    }
    b.add('paver',annulus(1.62,2.32,56),0xf2e5d6,x,top+.012,z);b.add('panel',annulus(0,1.62,48),0x34405a,x,top+.016,z);
    b.add('gold',annulus(1.55,1.7,56),0xffffff,x,top+.022,z);b.add('light',annulus(1.2,1.26,48),pal.glow,x,top+.024,z);
    for(const {k,x:xx,z:zz,tree:trunk,crystal:spire} of vaultMap.grove[kind]){
      if(trunk)tree(site,list,xx,zz,3.8+.84*(k%3),kind*20+k);
      else if(spire)crystal(b,xx,zz,kind===2?1.5:.8,pal.glow,k);
      else if(k%4===3)b.add('rock',boulders[k%3],0xf0dfd0,xx,.22,zz,.8,.72,.72,k);
      else b.add('rock',boulders[(k+1)%3],0xe5d4c7,xx,.02,zz,.45,.3,.42,k);
    }
    // Raised terraces behind the playable rim support the landmarks.
    site.cliff(x+8.6,-.12,z+8.6,8.6,14,kind+41);
    site.batch.add('rock',cliff(8.6,14,kind+41,32,7),0xd5bfb5,x+8.6,-.12,z+8.6,1,1,1,0,0,0,depthShade(14));
    b.add('grass',annulus(0,8.6,40),pal.ground,x+8.6,-.08,z+8.6);
    const fallback=proxy(g);
    landmark(b,kit,kind,base,fallback);fallback.done();
    const basic=proxy(g,summit);
    basicLandmark(basic,kit,kind,base);basic.done();
    if(kind===0)for(const side of [-1,1])tree(site,list,x+8+side*3,z+8-side*3,5,kind*70+side+5);
    if(list.length)canopies(site.basic,list,pal.leaf);
    site.batch.done();
    if(kind===1)for(const a of [Math.PI/4-1.5,Math.PI/4+1.5]){
      const fx=x+Math.sin(a)*5.6,fz=z+Math.cos(a)*5.6;
      lamp(b,fx,fz,pal.glow,2.9);
    }
    if(kind===2){
      const frost=new T.Mesh(annulus(4.12,8.15,64),new T.MeshStandardMaterial({color:0xaee9ff,roughness:.06,metalness:.25,transparent:true,opacity:.78}));
      frost.position.set(x,.009,z);frost.receiveShadow=true;g.add(frost);
    }
    if(kind===3)for(let k=0;k<6;k++){
      const p=ring(0,k);
      b.add('light',annulus(1.1,1.2,40),0xff7a2e,p.x,.016,p.z);
      const pit=new T.Mesh(annulus(0,1.12,40),new T.MeshBasicMaterial({color:0x190b10}));pit.position.set(p.x,.012,p.z);g.add(pit);
      const coal=new T.Mesh(annulus(0,.8,32),new T.MeshBasicMaterial({color:0x6b1f0f}));coal.position.set(p.x,.014,p.z);g.add(coal);
      const lid=new T.Mesh(drum(1.08,1.0,.16,32),maps.surface('panel',new T.MeshStandardMaterial({color:0xc98d62,roughness:.55,metalness:.35,emissive:0xff4a12,emissiveIntensity:0})));
      lid.position.set(p.x,-.045,p.z);lid.receiveShadow=true;g.add(lid);tiles.push(lid);
    }
    b.done();
  }
  const jumpPads=mushrooms(world,limited);
  // Short grass, brightest at the tips, moving with the wind.
  const blade=[],shade=[];
  // Fine curved blades fan out from a single root. Keep the shaded
  // side narrow so the tufts read as grass rather than solid spikes.
  for(let k=0;k<(limited?4:6);k++){
    const a=k*2.4,s=Math.sin(a),c=Math.cos(a),w=.019+.006*(k%3);
    const length=.12+.039*k,h=.68+.32*Math.cos(k*1.31);
    const edge=(u,side)=>{
      const r=.028*(k%3)+length*u*u,b=side*w*(1-u*u);
      return [s*r+c*b,h*u*(1.46-.61*u),c*r-s*b];
    };
    for(const [lo,hi] of [[0,.42],[.42,.75],[.75,1]]){
      blade.push(...edge(lo,-1),...edge(lo,1),...edge(hi,-1));
      shade.push(lo,lo,hi);
      if(hi<1){
        blade.push(...edge(hi,-1),...edge(lo,1),...edge(hi,1));
        shade.push(hi,lo,hi);
      }
    }
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute('position',new T.Float32BufferAttribute(blade,3));tuft.setAttribute('tip',new T.Float32BufferAttribute(shade,1));
  const turfMat=(root,tip)=>new T.ShaderMaterial({
    side:T.DoubleSide,fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uRoot:{value:new T.Color(root)},uTip:{value:new T.Color(tip)},uEye:{value:V()},uSun:{value:new T.Color()}}]),
    vertexShader:breezeGLSL+`attribute float tip;uniform vec3 uEye;varying float vTip;varying float vTone;
      #include <fog_pars_vertex>
      void main(){
        vec4 root=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float gone=1.-smoothstep(${limited?'8.,11.':'13.,19.'},distance(root.xyz,uEye));
        vec4 at=modelMatrix*instanceMatrix*vec4(position*gone,1.);
        at.xyz+=foliageOffset(root.xyz,tip*.46*gone);
        vTip=tip;vTone=fract(sin(dot(root.xz,vec2(12.9,78.2)))*43758.5);
        vec4 mvPosition=viewMatrix*at;gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`uniform vec3 uRoot,uTip,uSun;varying float vTip;varying float vTone;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        gl_FragColor=vec4(mix(uRoot,uTip,vTip*(.62+.38*vTone))*uSun,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  const lawns=[],lawnMeshes=[];
  function lawn(parent,pal,spots){
    if(hd)return;
    const m=new T.InstancedMesh(tuft,turfMat(pal.root,pal.tip),spots.length),o=new T.Object3D(),rand=random(spots.length+9);
    Object.assign(m.material.uniforms,plants.uniforms);
    spots.forEach((p,i)=>{o.position.set(p.x,-.015,p.z);o.rotation.y=rand()*6;const h=.11+.18*rand();o.scale.set(.87,h,.87);o.updateMatrix();m.setMatrixAt(i,o.matrix)});
    m.computeBoundingSphere();parent.add(m);lawns.push(m.material);lawnMeshes.push({m,full:spots.length});
  }
  const density=limited?150:phone?340:630;
  for(const [kind,pal] of palettes.entries()){
    const rand=random(kind*51+13),spots=[];
    for(let i=0;i<density*(kind===2?.35:1);i++){
      const a=rand()*Math.PI*2,r=4.41+rand()*.81,p={x:base.x+Math.sin(a)*r,z:base.z+Math.cos(a)*r};
      if(kind===3&&[0,1,2,3,4,5].some(k=>vaultMap.distance(p,ring(0,k))<1.25))continue;
      spots.push(p);
    }
    lawn(groups[kind],pal,spots);
  }
  {
    const rand=random(99),spots=[];
    for(let i=0;i<density*.31;i++){
      const k=i%4,a=rand()*Math.PI*2,r=Math.sqrt(rand())*4.75,x=Math.sin(a)*r,z=Math.cos(a)*r;
      for(let j=0;j<4;j++){
        const along=20+x+.14*j*Math.cos(j*2.4+a),across=8+z+.14*j*Math.sin(j*2.4+a);
        const p=point(k,along,(i%8<4?1:-1)*across);
        if(across<3.25||along-across<5.25||Math.hypot(along,across)<17.2||vaultMap.floor(p))continue;
        if(routes.some(r=>r.lane.some(q=>vaultMap.distance(q,p)<2.1)))continue;
        spots.push(p);
      }
    }
    lawn(world,palettes[0],spots);
  }

  // Small, distant sky temples leave a clear silhouette around each landmark.
  const temples=[],far=new T.Group();scene.add(far);
  {
    const b=baker(far),list=[],rand=random(41);
    for(let i=0;i<14;i++){
      const a=i*2.4+.3,d=78+rand()*30,x=Math.sin(a)*d,z=Math.cos(a)*d,y=-6+rand()*12,r=4+rand()*2;
      temples.push(V(x,y-2,z));
      b.add('rock',cliff(r,r*(1.5+rand()*.6),i+20,26,7),0xd8c6bd,x,y,z,1,1,1,0,0,0,v=>Math.max(.45,1.05+(v.y-y)/r*.35));
      b.add('grass',annulus(0,r,26),palettes[i%4].ground,x,y,z);
      for(const side of [-1,1]){
        b.add('panel',post,0xffecc3,x+2*side,y+2,z,1,4,1);
        b.add('gold',drum(.8,.8,.32,10),0xffffff,x+2*side,y+4,z);
      }
      b.add('panel',post,0xffe6c8,x,y+4.43,z,6,.69,2);
      b.add('enamel',drum(.08,3.48,2.6,4),0x1b8a9a,x,y+6,z,1,1,1,.78);
      b.add('gold',diamond,0xffffff,x,y+7.51,z,.33,.74,.33);
      list.push({x:x+r*.5,y:y+1.3,z:z-r*.3,r:1.7},{x:x-r*.55,y:y+1.1,z:z+r*.35,r:1.5});
    }
    b.done(false);canopies(far,list,palettes[1].leaf);
  }

  // Each stream shares one shader and clock, including the lava falls.
  const water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uTime:uniforms.time,low:{value:new T.Color(0x26cafa)},high:{value:new T.Color(0xffffff)}},
    vertexShader:`varying vec2 vUv;
      void main(){
        vUv=uv;
        vec3 p=position;
        p.z+=.48*sin((1.-uv.y)*3.14);
        p.x*=1.+.7*(1.-uv.y);
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 vUv;uniform float uTime;uniform vec3 low,high;
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define H(a) fract(sin(dot(a,vec2(27.1,61.7)))*43758.5)
        return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
      void main(){
        float s=n(vec2(vUv.x*9.,vUv.y*5.+uTime*1.9))*.6+n(vec2(vUv.x*23.,vUv.y*11.+uTime*3.1))*.4;
        float side=smoothstep(0.,.13,vUv.x)*(1.-smoothstep(.87,1.,vUv.x));
        gl_FragColor=vec4(mix(low,high,s*s),side*smoothstep(.0,.45,vUv.y)*(.71+.45*s));
        #include <colorspace_fragment>
      }`});
  const cascade=(site,r,a,w,h,material,x=0,z=0,y=0)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h,1,12),material);
    m.position.set(x+Math.sin(a)*r,y-h/2,z+Math.cos(a)*r);m.rotation.y=a;site.basic.add(m);
    site.streams.push({x:m.position.x,y,z:m.position.z,a,w,h,material});
  };
  for(let i=0;i<4;i++){
    for(const s of [-1,1]){
      const a=i*Math.PI/2+.14*s;
      main.place('Aqueduct',Math.sin(a)*arenaRadius,0,Math.cos(a)*arenaRadius,a);
      cascade(main,arenaRadius+(hd?3.9:.96),a,3.14,20,water,0,0,hd?-.9:-3.48);
    }
    const stream=water.clone();
    stream.uniforms.uTime=uniforms.time;
    stream.uniforms.low.value.setHex([0x00bebb,0x9c44fa,0x40c5ff,0xff3200][i]);
    if(i===3){
      stream.uniforms.high.value.setHex(0xffdc39);
      stream.fragmentShader=water.fragmentShader.replace('mix(low,high,s*s)',
        'mix(vec3(.38,.004,.0),mix(low,high,smoothstep(.44,.84,s)),smoothstep(.12,.43,s))')
        .replace('(.71+.45*s)','1.');
    }
    if(i===0||i===2){
      const height=i===0?1.96:3.86;
      cascade(terraces[i],0,-Math.PI*.75,4.5,height,stream,base.x+7.8,base.z+7.8,height+summit);
    }
    cascade(terraces[i],8.74,Math.PI/4,5.1,18,stream,base.x+8.6,base.z+8.6);
    for(const a of [-.9,2.47]){
      for(const sign of [-1,1]){
        const yaw=a+sign*.26;
        terraces[i].place('Ivy cascade',base.x+gardenRadius*Math.sin(yaw),0,base.z+gardenRadius*Math.cos(yaw),yaw,.84,1.45,.94);
      }
      cascade(terraces[i],gardenRadius+(hd?.95:.15),a,3.7,19,stream,base.x,base.z,hd?-.5:0);
    }
  }
  // Soft cumulus banks: a cloud sea underfoot and tall fronts on the horizon.
  const puffs=[],rand=random(5);
  for(let i=0;i<30;i++){const a=i*Math.PI/15+rand()*.2,d=92+rand()*16;puffs.push([Math.sin(a)*d,i%3?-3+rand()*9:16+rand()*18,Math.cos(a)*d,i%3?46+rand()*30:26+rand()*14,.62,1])}
  for(let i=0;i<(limited?26:phone?44:96);i++){const a=i*2.4,d=12+Math.sqrt(i)*8.4;puffs.push([Math.sin(a)*d,-13-rand()*6,Math.cos(a)*d,20+rand()*16,.46,1])}
  const cloudGeo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
  cloudGeo.index=quad.index;cloudGeo.setAttribute('position',quad.attributes.position);cloudGeo.setAttribute('uv',quad.attributes.uv);
  cloudGeo.setAttribute('at',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(0,3))),3));
  cloudGeo.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(3))),3));
  const filterClouds=cloudVisibility(cloudGeo,puffs);
  const cloud=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{map:{value:texture('cloud')},uTime:uniforms.time,uLit:{value:new T.Color()},uShade:{value:new T.Color()},uHaze:{value:new T.Color()}},
    vertexShader:`attribute vec3 at,form;uniform float uTime;varying vec2 vUv;varying float vFar,vA;
      void main(){
        vec3 p=at;float a=uTime*.004;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
        vec4 view=viewMatrix*vec4(p,1.);
        view.xy+=position.xy*vec2(form.x,form.x*form.y);
        vUv=uv;if(fract(at.x)>.5)vUv.x=1.-vUv.x;
        vFar=smoothstep(30.,115.,length(view.xyz));vA=form.z*smoothstep(4.,16.,length(view.xyz));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`uniform sampler2D map;uniform vec3 uLit,uShade,uHaze;varying vec2 vUv;varying float vFar,vA;
      void main(){
        vec4 t=texture2D(map,vUv);
        vec3 c=mix(uShade,uLit,smoothstep(.60,.92,t.r));
        gl_FragColor=vec4(mix(c,uHaze,vFar*.22),t.a*vA);
        #include <colorspace_fragment>
      }`});
  const clouds=new T.Mesh(cloudGeo,cloud);clouds.frustumCulled=false;clouds.renderOrder=-1;scene.add(clouds);

  const sunDir=(hd?V(-.55,.50,.67):V(-.52,.78,.54)).normalize();
  if(hd)clouds.visible=false;
  const across=V(0,1,0).cross(sunDir).normalize(),up=sunDir.clone().cross(across);
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
    uniforms:{uTop:{value:new T.Color()},uMid:{value:new T.Color()},uLow:{value:new T.Color()},uSun:{value:sunDir},uGlow:{value:new T.Color()},uLit:cloud.uniforms.uLit,uShade:cloud.uniforms.uShade,uTime:uniforms.time,uEye:uniforms.eye},
    vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 ray;uniform vec3 uTop,uMid,uLow,uSun,uGlow,uLit,uShade,uEye;uniform float uTime;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float puff(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        vec3 d=normalize(ray);
        vec3 c=mix(uLow,uMid,smoothstep(-.02,.26,d.y));
        c=mix(c,uTop,smoothstep(.2,.85,d.y));
        if(d.y<-.015){
          // A rolling sea of cloud far below the city.
          vec2 p=(uEye.xz*.03+d.xz/-d.y*1.15)+uTime*.012;
          float n=.5*puff(p)+.28*puff(p*2.1+3.)+.15*puff(p*4.3+7.)+.07*puff(p*9.);
          float s=.5*puff(p+uSun.xz*.35)+.28*puff(p*2.1+3.+uSun.xz*.6);
          vec3 sea=mix(uShade*.92,uLit,smoothstep(.22,.66,n)*.75+clamp((n-s-.08)*1.5,-.25,.35));
          c=mix(c,sea,smoothstep(-.015,-.2,d.y)*.94);
        }
        float s=max(0.,dot(d,uSun));
        c+=uGlow*(.55*pow(s,9.)+.8*pow(s,90.));
        c+=vec3(1.,.93,.8)*smoothstep(.9988,.9994,s)*3.;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
  const sky=new T.Mesh(new T.SphereGeometry(150,32,20),skyMat);sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky);
  scene.fog=new T.FogExp2(0xffffff,.0105);
  const ambient=new T.HemisphereLight(0xffffff,0xffffff,.55);scene.add(ambient);
  const sun=new T.DirectionalLight(0xffffff,3);scene.add(sun,sun.target);
  if(!limited){
    sun.castShadow=true;sun.shadow.mapSize.setScalar(phone?1024:1536);
    Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:70});
    sun.shadow.bias=-.0006;sun.shadow.normalBias=.035;
  }
  // Clear afternoon, gold alarm light, then a burning dusk for the final minute.
  const moods=(hd?[
    {top:0x5f8fe0,mid:0xb4b4e6,low:0xffd2b4,glow:0xffb070,sun:0xffd9a8,power:3.5,up:0xb9c4ff,down:0xc79a74,lit:0xffffff,shade:0xffffff},
    {top:0x44589a,mid:0xc492ac,low:0xffbd8a,glow:0xff9a4a,sun:0xffb673,power:3.4,up:0xb9aee8,down:0xb5805c,lit:0xffdcb8,shade:0xffdcb8},
    {top:0x271f4f,mid:0xa04a63,low:0xf08058,glow:0xff6a2c,sun:0xff8648,power:3.2,up:0x9a86d2,down:0x9a5240,lit:0xf29a86,shade:0xf29a86}
  ]:[
    {top:0x226ee8,mid:0x80caff,low:0xfff2f6,glow:0xffc47a,sun:0xfff1d1,power:3.3,up:0xbfdcff,down:0xb99a72,lit:0xfffaf0,shade:0xa8a2ea},
    {top:0x2b4c93,mid:0xc48fa6,low:0xffc68a,glow:0xffa04a,sun:0xffc583,power:3.2,up:0xc9c4ee,down:0xb5805c,lit:0xffe8cb,shade:0xa48fb6},
    {top:0x271f4f,mid:0xa04a63,low:0xff8a52,glow:0xff6a2c,sun:0xff9c62,power:3.0,up:0xaa9ada,down:0x9a5240,lit:0xffc199,shade:0x7b5a86}
  ]).map(m=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,k==='power'?v:new T.Color(v)])));
  const blend=(target,key,f)=>{const i=Math.min(1,Math.floor(f));target.copy(moods[i][key]).lerp(moods[i+1][key],f-i);return target};
  let mood=0,shown=-1;
  const tone=new T.Color();
  const fine=hd?hdWorld({scene,world,groups,renderer,uniforms,sunDir,limited,phone,sky,reflect:()=>reflect()}):null;
  function light(f){
    const u=skyMat.uniforms;
    blend(u.uTop.value,'top',f);blend(u.uMid.value,'mid',f);blend(u.uLow.value,'low',f);blend(u.uGlow.value,'glow',f);
    blend(sun.color,'sun',f);blend(ambient.color,'up',f);blend(ambient.groundColor,'down',f);
    const i=Math.min(1,Math.floor(f));sun.intensity=moods[i].power+(moods[i+1].power-moods[i].power)*(f-i);
    scene.fog.color.copy(u.uLow.value).lerp(u.uMid.value,.45);
    blend(cloud.uniforms.uLit.value,'lit',f);blend(cloud.uniforms.uShade.value,'shade',f);cloud.uniforms.uHaze.value.copy(scene.fog.color);
    for(const m of lawns)m.uniforms.uSun.value.copy(sun.color).multiplyScalar(1.12);
    fine?.light(sun,ambient,scene.fog.color,blend(tone,'lit',f),f);
  }
  // Reflections come from the same sky, so gold and glass sit in the scene.
  function reflect(){
    const room=new T.Scene(),dome=new T.Mesh(sky.geometry,sky.material);room.add(dome);
    const ground=new T.Mesh(new T.CircleGeometry(60,24),new T.MeshBasicMaterial({color:0x8b8f78}));ground.rotation.x=-Math.PI/2;ground.position.y=-14;room.add(ground);
    const maker=new T.PMREMGenerator(renderer),target=maker.fromScene(room,.02,.1,400);
    scene.environment=target.texture;scene.environmentIntensity=.62;maker.dispose();
  }
  light(0);reflect();
  // 2: full shading and moving shadows. 1: simple shading with shadows that
  // refresh as you travel. 0: simple shading, no shadow map.
  let detail=limited?0:2;
  function setTier(tier){
    detail=tier;fine?.setTier(tier);
    for(const {mesh,rich,plain} of swaps)mesh.material=tier===2?rich:plain;
    sun.castShadow=!limited&&tier>0;
    ambient.intensity=tier===2?.65:tier===1?1.05:1.35;scene.environmentIntensity=tier===2?.68:.5;
    for(const {m,full} of lawnMeshes)m.count=tier?full:Math.min(full,Math.ceil(full*.45));
    clouds.geometry.instanceCount=tier?puffs.length:Math.ceil(puffs.length*.7);
  }
  const dealt=[-1,-1,-1,-1];

  const kinds=new Array(4).fill(0).map((_,i)=>i);
  const landmarks=installLandmarks(world,groups,base,proxies,renderer,limited,compare,sway);
  // Once temporary models are gone, index the permanent baked surfaces.
  // Only the comparison page retains both versions.
  const surfaces=[];
  const sizes=[0,0];
  const ready=Promise.all([landmarks.ready,fine?fine.ready:terrain.load()]).then(([a,b])=>{
    world.traverse(m=>{
      if(!m.userData.baked)return;
      const source=m.geometry,compact=indexedSurface(source);
      sizes[0]+=source.attributes.position.count*44;
      sizes[1]+=compact.attributes.position.count*44+(compact.index?.array.byteLength||0);
      if(compact===source)return;
      if(benchmark){surfaces.push({m,source,compact});if(selected)m.geometry=compact}
      else{m.geometry=compact;source.dispose()}
    });
    return a||b;
  });
  let selected=false;
  function filterCourt(frustum,shadowPass){
    terrain.filter(frustum,shadowPass);
    if(benchmark&&selected!==!!frustum){
      selected=!!frustum;
      for(const {m,source,compact} of surfaces)m.geometry=selected?compact:source;
    }
  }
  let views=()=>0;
  ready.then(ok=>{if(ok&&!compare&&!hd)views=islandViews(scene,renderer,groups,sun,ambient,phone)});
  const horizon=compare||hd?null:skyline(scene,far,temples);
  function impostors(camera,on=true,captureTier=detail){
    horizon?.(camera,on,mood);
    return views(camera,on,shown,captureTier,uniforms.time.value);
  }
  let hasVault=false;
  landmarks.ready.then(ok=>hasVault=ok);
  // Before the landmarks are first drawn, so their shaders are only built once.
  if(fine){
    landmarks.ready.then(()=>fine.finish(world));
    Promise.all([landmarks.ready,fine.vault]).then(([ok,vault])=>{if(ok&&vault)landmarks.rebuildVault(vault)});
    fine.marks.forEach((mark,i)=>Promise.all([landmarks.ready,mark]).then(([ok,parts])=>{if(ok&&parts)landmarks.rebuildMark(i,parts)}));
  }
  function optimize(camera,frustum){
    const enabled=!!frustum;
    combineShrines(enabled);
    // Render the sky last among opaque surfaces. Early depth rejection
    // skips the procedural cloud shader behind the arena and buildings.
    sky.renderOrder=enabled?1000:-10;
    skyMat.depthTest=enabled;
    filterClouds(camera,frustum,uniforms.time.value,detail?puffs.length:Math.ceil(puffs.length*.7),hasVault);
  }
  const comparison={ready,temples,far,show(enabled){landmarks.show(enabled);terrain.show(enabled)}};
  return {fine,comparison,optimize,filterCourt,sizes,maps,impostors,setTier,register,sun,sunDir,uniforms,M,surface,metal,texture,dissolve,boulders,bevel,sky,
    // left is the time to go; tricks deals the garden looks.
    update({t,dt,eye,aim,focus,left,tricks,run,bankAge=Infinity,people=[],now=0,gentle=false,previewUntil=0}){
      plants.update(t,dt,people,gentle,now);
      terrain.update(eye);
      fine?.update(focus,people,gentle);
      updateBoost(t,people,now,gentle,previewUntil);
      uniforms.time.value=t;uniforms.eye.value.copy(eye);uniforms.sight.value.copy(aim).sub(eye);
      for(const m of lawns){m.uniforms.uEye.value.copy(focus)}
      const goal=!run?0:left>vaultMap.WAKE?0:left>vaultMap.RUN?1:2;
      mood+=(goal-mood)*(1-Math.exp(-dt*.7));if(!run)mood=0;
      if(Math.abs(mood-shown)>.004){light(mood);shown=mood}
      sky.position.copy(eye);
      for(let i=0;i<4;i++){
        const kind=tricks?.[i]??kinds[i];
        if(dealt[kind]!==i){dealt[kind]=i;groups[kind].rotation.y=-i*Math.PI/2;fine?.deal(kind,i)}
      }
      landmarks.update(t,bankAge,gentle,dt,people,dealt,detail);
      tiles.forEach((m,k)=>{
        const s=run?vaultMap.tile(k,left):0;
        m.position.y=-.045-(s===2?.05:0);
        m.material.emissiveIntensity=s===2?2.4+.4*Math.sin(t*23+k):s===1?.7+.55*Math.sin(t*16):0;
      });
    },
    // The light moves only when its shadows are redrawn, so they stay put.
    follow(focus){
      // Keep static edges on the same shadow texels as the camera travels.
      const step=2*sun.shadow.camera.right/sun.shadow.mapSize.x;
      const center=sun.target.position.copy(focus);
      for(const axis of [across,up]){
        const n=focus.dot(axis);
        center.addScaledVector(axis,Math.round(n/step)*step-n);
      }
      sun.position.copy(center).addScaledVector(sunDir,36);
    },
    jumpPads,groups,tiles
  };
}
