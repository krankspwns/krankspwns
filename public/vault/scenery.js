// The floating city. Everything that never changes during a match is merged by
// material and platform, so a detailed world stays cheap to draw on a phone.
import * as T from '/vendor/three-0.170.0.module.min.js';

const {gardens,gardenRadius,arenaRadius,routes,islands,shrines,point,ring,PAD_COUNT}=vaultMap;
const V=(x,y,z)=>new T.Vector3(x,y,z);
export const palettes=[
  {ground:0x7fb14a,root:0x3b6d24,tip:0xb5dc62,leaf:[0x3f7d34,0x74b045,0xb7d765],glow:0x7dffae,paint:0x2f8f6b},
  {ground:0x9bab5c,root:0x55762f,tip:0xd9d98a,leaf:[0xb9487c,0xee7fa6,0xffc5cf],glow:0xff9fd0,paint:0xc6507f},
  {ground:0xa9c9cf,root:0x5f96a6,tip:0xe8fbff,leaf:[0x4c93b5,0x8fd0e2,0xe4fbff],glow:0x74e5ff,paint:0x2d79b5},
  {ground:0xb99150,root:0x8a5423,tip:0xf2bf5d,leaf:[0xb0401f,0xeb7a2b,0xffc04d],glow:0xff8a3d,paint:0xd8622b}
];
function random(seed){return ()=>{seed=seed*16807%2147483647;return seed/2147483647}}

export function scenery(scene,renderer,limited,phone){
  const uniforms={eye:{value:V(0,0,0)},sight:{value:V(0,0,0)},time:{value:0},mood:{value:0}};
  const images=new T.TextureLoader(),aniso=Math.min(limited?2:8,renderer.capabilities.getMaxAnisotropy());
  function texture(name,color=true){
    const t=images.load('/vault/tex/'+name+'.webp');
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;
    if(color)t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  // Pieces between the camera and the player dissolve instead of blocking it.
  function dissolve(material){
    const before=material.onBeforeCompile;
    material.onBeforeCompile=(s,r)=>{
      before?.call(material,s,r);
      Object.assign(s.uniforms,{uEye:uniforms.eye,uSight:uniforms.sight});
      s.vertexShader='varying vec3 vPlace;\n'+s.vertexShader.replace('#include <project_vertex>',
        `#include <project_vertex>
        vec4 place=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          place=instanceMatrix*place;
        #endif
        vPlace=(modelMatrix*place).xyz;`);
      s.fragmentShader='varying vec3 vPlace;uniform vec3 uEye,uSight;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
        `vec3 toPiece=vPlace-uEye;
        float along=clamp(dot(toPiece,uSight)/max(.001,dot(uSight,uSight)),0.,1.);
        float clearance=length(toPiece-uSight*along);
        if(clearance<1.05){
          float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
          if(grain>smoothstep(.5,1.05,clearance))discard;
        }`);
    };
    material.customProgramCacheKey=()=>'dissolve'+(material.userData.key||'');
    return material;
  }
  const surface=(name,options={})=>new T.MeshStandardMaterial({map:texture(name),vertexColors:true,roughness:.92,
    ...(!limited&&{normalMap:texture(name+'-n',false),normalScale:new T.Vector2(.8,.8)}),...options});
  const metal=(color,roughness,metalness=1)=>new T.MeshStandardMaterial({color,roughness,metalness,vertexColors:true});
  const M={
    rock:surface('rock',{emissive:0x5b5560,emissiveIntensity:.16}),grass:surface('grass',{roughness:1}),paver:surface('paver',{roughness:.78}),
    wood:surface('wood',{roughness:.8}),
    panel:dissolve(surface('panel',{roughness:.46,metalness:.12})),
    stone:dissolve(surface('paver',{roughness:.82})),
    bark:dissolve(surface('rock',{roughness:1})),
    gold:dissolve(metal(0xffb54a,.27)),steel:dissolve(metal(0x57606f,.42,.85)),
    light:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  };
  // The same surfaces with simple shading. Most of the picture is matte, so on
  // a phone this looks nearly identical at a fraction of the cost.
  const simple={};
  for(const key of ['rock','grass','paver','wood','panel','stone','bark']){
    const m=new T.MeshLambertMaterial({map:M[key].map,vertexColors:true});
    simple[key]=['panel','stone','bark'].includes(key)?dissolve(m):m;
  }
  const swaps=[];
  function register(mesh,rich,plain){swaps.push({mesh,rich,plain});return mesh}
  const scale={rock:.23,grass:.26,paver:.34,wood:.46,panel:.38,stone:.42,bark:.5,gold:1,steel:1,light:1};
  const tint=new T.Color(),va=V(),vb=V(),vc=V(),normal=V(),edge=V();
  // Merge pieces into one mesh per material. Textures follow world position,
  // so neighbouring pieces keep the same grain and scale.
  function baker(parent){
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
          const m=new T.Mesh(g,M[key]);if(simple[key])register(m,M[key],simple[key]);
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
      const taper=1-.72*Math.pow(t,1.25)-.13*shelf;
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
  function platform(b,x,z,r,depth,seed,color){
    b.add('rock',cliff(r,depth,seed),0xffeedd,x,0,z,1,1,1,0,0,0,depthShade(depth));
    b.add('grass',turf(r,seed),color,x,.004,z);
  }

  // Leaves are small cards around a crown. They share outward normals, so the
  // whole canopy shades as one soft volume.
  const leaf=texture('leaf');leaf.wrapS=leaf.wrapT=T.ClampToEdgeWrapping;
  function sway(material,strength,key){
    material.userData.key=key;
    material.onBeforeCompile=s=>{
      s.uniforms.uTime=uniforms.time;
      s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec4 root=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        #else
          vec4 root=modelMatrix*vec4(position,1.);
        #endif
        float gust=sin(uTime*1.3+root.x*.35+root.z*.28)+.4*sin(uTime*3.1+root.x*1.7);
        transformed.x+=gust*${strength};transformed.z+=gust*${strength}*.6;`);
    };
    return material;
  }
  const foliage=dissolve(sway(new T.MeshStandardMaterial({map:leaf,alphaTest:.46,side:T.DoubleSide,roughness:1,vertexColors:true}),'.03*max(0.,position.y-1.)','leaf'));
  // Both faces of a leaf use the shared normal.
  const compile=foliage.onBeforeCompile;
  foliage.onBeforeCompile=(s,r)=>{compile(s,r);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
  const plainLeaf=dissolve(sway(new T.MeshLambertMaterial({map:leaf,alphaTest:.46,side:T.DoubleSide,vertexColors:true}),'.03*max(0.,position.y-1.)','leaf'));
  const compilePlain=plainLeaf.onBeforeCompile;
  plainLeaf.onBeforeCompile=(s,r)=>{compilePlain(s,r);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
  function canopies(parent,list,colors){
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
    const m=register(new T.Mesh(g,foliage),foliage,plainLeaf);m.castShadow=!limited;m.renderOrder=1;m.receiveShadow=true;parent.add(m);
    m.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaf,alphaTest:.46,side:T.DoubleSide});
  }
  function tree(b,list,x,z,h,seed){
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

  // The bank: an armoured vault door set into the middle of the city.
  {
    const b=baker(world);
    platform(b,0,0,4.42,7.5,2,0x86ab55);
    b.add('paver',annulus(2.95,4.4,72),0xf2e6d8,0,0,0);
    b.add('panel',annulus(2.12,2.95,72),0x46546e,0,.004,0);
    b.add('gold',annulus(2.88,3.02,72),0xffffff,0,.014,0);
    b.add('panel',annulus(0,2.12,48),0x323c55,0,.004,0);
    b.add('gold',annulus(4.08,4.2,72),0xffffff,0,.012,0);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      b.add('gold',post,0xffffff,Math.sin(a)*1.52,.012,Math.cos(a)*1.52,.07,.03,.72,a);
      b.add('steel',drum(.085,.1,.06,8),0xffffff,Math.sin(a+.2)*2.52,.02,Math.cos(a+.2)*2.52);
    }
    b.add('gold',drum(.62,.68,.05,32),0xffffff,0,.02,0);b.add('steel',drum(.46,.46,.07,6),0xffffff,0,.03,0);
    // Four ribs rise off the diagonals and hold the vault's lens overhead.
    for(let i=0;i<4;i++){
      const a=Math.PI/4+i*Math.PI/2,sin=Math.sin(a),cos=Math.cos(a);
      b.add('panel',post,0xfbf6ea,sin*4.12,.36,cos*4.12,.8,.74,.62,a);
      b.add('panel',post,palettes[i].paint,sin*4.12,.78,cos*4.12,.62,.14,.5,a);
      for(let j=0;j<8;j++){
        const r0=4.12-2.55*Math.pow(j/8,2),r1=4.12-2.55*Math.pow((j+1)/8,2),y0=.8+j*.72,y1=y0+.72;
        b.add('panel',post,j%3===1?0x3a4560:0xfbf6ea,sin*(r0+r1)/2,(y0+y1)/2,cos*(r0+r1)/2,.42-.022*j,.82,.3-.014*j,a,-Math.atan2(r0-r1,.72));
        b.add('light',post,0x5fe9ff,sin*((r0+r1)/2-.17),(y0+y1)/2,cos*((r0+r1)/2-.17),.05,.7,.03,a,-Math.atan2(r0-r1,.72));
      }
    }
    const crown=new T.TorusGeometry(1.62,.15,8,48);crown.rotateX(Math.PI/2);
    b.add('panel',crown,0xfbf6ea,0,6.62,0);
    const trim=new T.TorusGeometry(1.62,.06,6,48);trim.rotateX(Math.PI/2);b.add('gold',trim,0xffffff,0,6.78,0);
    b.done();
  }
  // One solid arena floor joins every platform, ringed by a wall that opens
  // into the corner gardens.
  {
    const b=baker(world),patchy=v=>1.02-.13*Math.abs(Math.sin(v.x*.55)*Math.cos(v.z*.48));
    b.add('paver',annulus(4.2,arenaRadius+.3,96),0xe9d8c4,0,-.03,0,1,1,1,0,0,0,patchy);
    b.add('panel',annulus(arenaRadius-.75,arenaRadius+.1,96),0x3a4660,0,-.022,0);
    b.add('gold',annulus(arenaRadius-.86,arenaRadius-.76,96),0xffffff,0,-.018,0);
    for(let i=0;i<4;i++){
      const a=Math.PI/4+i*Math.PI/2,x=Math.sin(a)*10.2,z=Math.cos(a)*10.2;
      b.add('panel',annulus(2.75,3,64),0x3a4660,x,-.012,z);b.add('gold',annulus(2.66,2.74,64),0xffffff,x,-.01,z);
      b.add('grass',annulus(0,2.66,48),palettes[0].ground,x,-.012,z,1,1,1,0,0,0,patchy);
      b.add('light',annulus(3.02,3.07,64),0x67e9ff,x,-.01,z);
    }
    // Gilded radial lanes and enamel compass points, baked into the floor.
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
      for(const sign of [-1,1]){
        const x=s*15.8+sign*c*1.94,z=c*15.8-sign*s*1.94;
        b.add('panel',post,0x294068,x,-.03,z,.28,.022,22.5,a);
        b.add('gold',post,0xffffff,x,-.016,z,.08,.014,22.5,a);
        for(let j=0;j<7;j++){
          const d=2*j-6;
          b.add('light',diamond,i%2?0xffcf78:0x42fff3,x+s*d,-.006,z+c*d,.126,.018,.29,a);
        }
      }
      b.add('gold',diamond,0xffffff,s*3.62,.02,c*3.62,.24,.035,.57,a);
      b.add('light',diamond,0x4ffff6,s*3.62,.046,c*3.62,.12,.024,.34,a);
    }
    // A skyline of lantern towers above the outer ramparts. Keep entrances clear.
    for(let i=0;i<12;i++){
      const a=(i+.5)*Math.PI/6,x=Math.sin(a)*43,z=Math.cos(a)*43,h=i%3===1?11:7;
      const tint=[0x17bacc,0xef5375,0x8563fa,0xf99832][Math.floor(i/3)];
      b.add('panel',drum(1.4,2,h+6,8),0x263456,x,h/2-3,z);
      for(const y of [h-2.8,h]){
        b.add('gold',drum(1.9,1.5,.42,8),0xffffff,x,y,z);
        b.add('panel',drum(1.4,2,.7,8),tint,x,y+.5,z);
      }
      for(let k=0;k<8;k++){
        const yaw=k*Math.PI/4;
        b.add('light',post,0xffdb8a,x+Math.sin(yaw)*1.43,h-1,z+Math.cos(yaw)*1.43,.36,1.42,.08,yaw);
      }
      b.add('panel',drum(.08,1.56,3,8),tint,x,h+2.26,z);
      b.add('gold',drum(.05,.45,1.8,6),0xffffff,x,h+3.81,z);
      b.add('light',diamond,0xffeab1,x,h+5,z,.34,.67,.34);
    }
    const wall=(cx,cz,r,other)=>{
      const n=Math.round(Math.PI*2*r/2),w=Math.PI*2*r/n;
      for(let k=0;k<n;k++){
        const a=k*Math.PI*2/n,sin=Math.sin(a),cos=Math.cos(a),x=cx+sin*(r+.28),z=cz+cos*(r+.28);
        if(other({x:cx+sin*r,z:cz+cos*r}))continue;
        b.add('panel',post,k%2?0xf6f0e4:0xe9e4da,x,.55,z,w+.12,2.5,.5,a);
        b.add('panel',post,0x3a4660,x,.16,z,w+.14,.5,.62,a);
        b.add('gold',post,0xffffff,x,1.86,z,w+.14,.1,.66,a);
        b.add('light',post,0x67e9ff,x-sin*.27,1.36,z-cos*.27,w*.72,.07,.05,a);
        if(k%4===0){
          b.add('panel',post,0x3a4660,x,1.1,z,.5,3.2,.86,a);
          b.add('panel',post,palettes[(k/4)%4].paint,x-sin*.44,1.5,z-cos*.44,.34,1,.04,a);
          b.add('light',post,0xffcf7d,x,2.82,z,.26,.22,.26,a);b.add('gold',post,0xffffff,x,2.98,z,.42,.08,.42,a);
        }
      }
    };
    wall(0,0,arenaRadius,p=>gardens.some(g=>vaultMap.distance(p,g)<gardenRadius));
    for(const g of gardens)wall(g.x,g.z,gardenRadius,p=>Math.hypot(p.x,p.z)<arenaRadius);
    b.done();
  }
  // Four gate islands with their shrine, arch and a mossy approach.
  for(let i=0;i<4;i++){
    const {x,z}=islands[i],b=baker(world),list=[],pal=palettes[0],yaw=-i*Math.PI/2;
    platform(b,x,z,4.12,5.8,i*3+4,pal.ground);
    b.add('grass',annulus(0,4.12,64),pal.ground,x,0,z,1,1,1,0,0,0,v=>1.04-.2*Math.abs(Math.sin(v.x*1.3)*Math.cos(v.z*1.7)));
    const walk=point(i,10.1);b.add('paver',post,0xf0e2d0,walk.x,-.035,walk.z,4.8,.1,2.5,yaw);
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
      const t=point(i,9.15,side*3.15);tree(b,list,t.x,t.z,2.2+.35*((i+side+4)%3),i*2+side+5);
      const g=point(i,12.4,side*3.35);b.add('rock',boulders[(i+1)%3],0xe8d8cb,g.x,.12,g.z,.62,.42,.52,i+side);
      const l=point(i,7.55,side*1.85);lamp(b,l.x,l.z,0xffd28a);
    }
    // The arch leaves a clear line of sight to the shrine below it.
    for(let j=0;j<9;j++){
      const a=(j+.5)*Math.PI/9,p=point(i,14.95,-Math.cos(a)*2.32);
      b.add('panel',post,j%4===0?0x3b465f:0xfaf5ea,p.x,3.2+Math.sin(a)*1.25,p.z,.62,.36,.86,yaw,a-Math.PI/2);
    }
    const key=point(i,14.95);b.add('light',diamond,palettes[i].glow,key.x,4.98,key.z,.2,.34,.2);
    canopies(world,list,pal.leaf);b.done();
  }
  const inner=9.4;
  // Skyways between the gate islands and gardens.
  for(const [n,r] of routes.entries()){
    const b=baker(world),yaw=r.angle;
    for(let j=0;j<Math.ceil((r.length-inner-3.2)/.97);j++){
      const p=r.at(3.62+j*.97);
      b.add('panel',post,j%2?0xe9e4da:0xd6d5d2,p.x,-.1,p.z,.95,.2,3.92,yaw);
      if(j%2===0)b.add('steel',post,0xffffff,p.x,-.38,p.z,.3,.42,3.2,yaw);
      for(const side of [-1,1]){
        const e=r.at(3.62+j*.97,side*1.9);
        b.add('panel',post,0x3a4660,e.x,.05,e.z,.95,.16,.2,yaw);
        b.add('light',post,j%2?0x67e9ff:0xffc56e,e.x,.135,e.z,.6,.025,.05,yaw);
      }
    }
    for(const side of [-1,1]){
      const e=r.at(7,side*1.35);b.add('steel',post,0xffffff,e.x,-.5,e.z,7.6,.2,.2,yaw);
      const k=r.at(7,side*.6);b.add('rock',boulders[n%3],0xcab9b1,k.x,-1.5,k.z,1.5,1.2,.7,yaw);
    }
    b.add('panel',post,0x27324a,r.pad.x,.012,r.pad.z,2.5,.06,2.6,yaw);
    for(const sign of [-1,1])for(const side of [-1,1])for(let k=0;k<2;k++){
      const p=r.at(6.9+sign*(.34+.51*k),side*.52);
      b.add('light',post,0x5ff3ff,p.x,.05,p.z,.17,.03,1.2,yaw-side*sign*.49);
    }
    b.done();
  }
  // Garden groups are built once in the first corner's frame, then dealt to
  // whichever corner this match's tricks call for.
  const base=gardens[0],groups=[],tiles=[],falls=[];
  // Keep the gateway to the main ring clear of trees and rocks.
  const blocked=(dx,dz)=>-(dx+dz)*Math.SQRT1_2>.72||routes.some(r=>r.end===base&&Math.abs(r.dx*dz-r.dz*dx)<.44&&r.dx*dx+r.dz*dz<0);
  for(const [kind,pal] of palettes.entries()){
    const g=new T.Group(),b=baker(g),list=[],{x,z}=base;world.add(g);groups.push(g);
    platform(b,x,z,inner,10.5,kind*5+3,pal.ground);
    b.add('grass',annulus(1.9,inner,72),pal.ground,x,0,z,1,1,1,0,0,0,v=>1.05-.22*Math.abs(Math.sin(v.x*.9+kind)*Math.cos(v.z*1.2)));
    b.add('paver',annulus(1.62,2.42,56),0xf2e5d6,x,.012,z);b.add('panel',annulus(0,1.62,48),0x34405a,x,.016,z);
    b.add('gold',annulus(1.55,1.7,56),0xffffff,x,.022,z);b.add('light',annulus(1.2,1.26,48),pal.glow,x,.024,z);
    for(let k=0;k<9;k++){const a=k*Math.PI*2/9;b.add('paver',drum(.42,.42,.05,7),0xeadccb,x+Math.sin(a)*3.55,-.005,z+Math.cos(a)*3.55,1,1,1,a)}
    for(let k=0;k<20;k++){
      const a=k*Math.PI/10,dx=Math.sin(a),dz=Math.cos(a);
      if(blocked(dx,dz)||Math.abs(a-Math.PI/4)<.5)continue;
      const xx=x+dx*8.85,zz=z+dz*8.85;
      if(k%4===1)tree(b,list,xx,zz,2.7+.5*(k%3),kind*20+k);
      else if(k%4===3)kind===2||k%8===7?crystal(b,xx,zz,kind===2?1.5:.8,pal.glow,k):b.add('rock',boulders[k%3],0xf0dfd0,xx,.22,zz,.8,.72,.72,k);
      else if(k%4===2)b.add('rock',boulders[(k+1)%3],0xe5d4c7,xx+dx*.2,.02,zz+dz*.2,.45,.3,.42,k);
    }
    // A white pavilion fin marks each garden from across the map.
    for(const side of [-1,1]){
      const a=Math.PI/4+side*.62,fx=x+Math.sin(a)*8.65,fz=z+Math.cos(a)*8.65;
      b.add('panel',post,0xfaf5ea,fx,.3,fz,.95,.6,.7,a);
      for(let j=0;j<5;j++)b.add('panel',post,j===3?pal.paint:j%2?0xf2ede2:0xfbf7ee,fx+Math.sin(a)*.05*j*j*.6,.95+j*.78,fz+Math.cos(a)*.05*j*j*.6,.62-.07*j,.86,.32,a,.03*j);
      b.add('gold',post,0xffffff,fx+Math.sin(a)*.62,4.72,fz+Math.cos(a)*.62,.32,.1,.36,a);
      b.add('light',post,pal.glow,fx-Math.sin(a)*.12,2.2,fz-Math.cos(a)*.12,.07,2.1,.2,a);
    }
    canopies(g,list,pal.leaf);
    if(kind===1)for(const a of [Math.PI/4-1.5,Math.PI/4+1.5]){
      const fx=x+Math.sin(a)*5.6,fz=z+Math.cos(a)*5.6;
      lamp(b,fx,fz,pal.glow,2.9);
    }
    if(kind===2){
      const frost=new T.Mesh(annulus(2.42,8.15,64),new T.MeshStandardMaterial({color:0xaee9ff,roughness:.06,metalness:.25,transparent:true,opacity:.78}));
      frost.position.set(x,.02,z);frost.receiveShadow=true;g.add(frost);
    }
    if(kind===3)for(let k=0;k<6;k++){
      const p=ring(0,k);
      b.add('light',annulus(1.1,1.2,40),0xff7a2e,p.x,.016,p.z);
      const pit=new T.Mesh(annulus(0,1.12,40),new T.MeshBasicMaterial({color:0x190b10}));pit.position.set(p.x,.012,p.z);g.add(pit);
      const coal=new T.Mesh(annulus(0,.8,32),new T.MeshBasicMaterial({color:0x6b1f0f}));coal.position.set(p.x,.014,p.z);g.add(coal);
      const lid=new T.Mesh(drum(1.08,1.0,.16,32),new T.MeshStandardMaterial({color:0xc98d62,roughness:.55,metalness:.35,emissive:0xff4a12,emissiveIntensity:0,map:M.panel.map}));
      lid.position.set(p.x,-.045,p.z);lid.receiveShadow=true;g.add(lid);tiles.push(lid);
    }
    b.done();
  }
  // All moving mushroom caps, stems and spots share one instanced draw.
  const parts=[],normals=[],colors=[];
  function padPart(geo,tint){
    const g=geo.index?geo.toNonIndexed():geo,col=new T.Color(tint);
    parts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);
    for(let i=0;i<g.attributes.position.count;i++)colors.push(col.r,col.g,col.b);
  }
  padPart(new T.SphereGeometry(.86,20,8,0,Math.PI*2,0,Math.PI/2).scale(1,.5,1).translate(0,.17,0),0xff3824);
  padPart(drum(.84,.4,.18,20).translate(0,.09,0),0xffdb93);
  for(let k=0;k<7;k++){
    const a=k*Math.PI/3,r=k?.49:0;
    padPart(new T.SphereGeometry(.14,8,5).scale(1,.4,1).translate(r*Math.sin(a),k?.525:.59,r*Math.cos(a)),0xfff7e9);
  }
  const padGeo=new T.BufferGeometry();
  for(const [name,data] of Object.entries({position:parts,normal:normals,color:colors}))padGeo.setAttribute(name,new T.Float32BufferAttribute(data,3));
  const caps=new T.InstancedMesh(padGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:.44}),PAD_COUNT);
  const padPose=new T.Object3D();caps.frustumCulled=false;caps.count=0;world.add(caps);
  // The outer turf of each garden.
  const slabs=[],band=(gardenRadius-inner)/3;
  for(let j=0;j<3;j++){
    const ringIn=inner+band*j,out=ringIn+band+.012,n=20,p=[];
    const quad=(a,b,c,d)=>{for(const v of [a,b,c,c,b,d])p.push(v.x,v.y,v.z)};
    const s=Math.PI/n,at=(r,a,y)=>V(Math.sin(a)*r,y,Math.cos(a)*r);
    for(let k=0;k<3;k++){
      const a=-s+k*s*2/3,c=a+s*2/3,deep=1.5-.36*j;
      quad(at(ringIn,a,0),at(out,a,0),at(ringIn,c,0),at(out,c,0));
      quad(at(out,a,0),at(out-.12,a,-deep-.2*(k%2)),at(out,c,0),at(out-.12,c,-deep-.2*((k+1)%2)));
      quad(at(out-.12,a,-deep-.2*(k%2)),at(ringIn,a,-deep-.5),at(out-.12,c,-deep-.2*((k+1)%2)),at(ringIn,c,-deep-.5));
    }
    const top=new T.BufferGeometry();top.setAttribute('position',new T.Float32BufferAttribute(p,3));top.computeVertexNormals();
    // The upper quads take turf, the rest bare rock.
    const uv=[],col=[];for(let i=0;i<p.length;i+=3){uv.push((p[i])*.26,(p[i+2]+p[i+1])*.26);const face=Math.floor(i/18)%3;const v=face?.42:1;col.push(v,face?.36:1,face?.34:1)}
    top.setAttribute('uv',new T.Float32BufferAttribute(uv,2));top.setAttribute('color',new T.Float32BufferAttribute(col,3));
    const m=register(new T.InstancedMesh(top,M.grass,n*4),M.grass,simple.grass);m.receiveShadow=true;m.frustumCulled=false;scene.add(m);
    slabs.push({m,n});
  }

  // Short grass, brightest at the tips, moving with the wind.
  const blade=[],shade=[];
  for(let k=0;k<(limited?4:7);k++){
    const a=k*2.4,x=Math.sin(a)*.1*(k%3),z=Math.cos(a)*.1*(k%3),w=.022,h=.62+.38*((k*7)%5)/4,l=.16*Math.sin(a*2);
    const s=Math.cos(a)*w,c=Math.sin(a)*w;
    blade.push(x-s,0,z-c,x+s,0,z+c,x+l,h,z+l*.6);shade.push(0,0,1);
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute('position',new T.Float32BufferAttribute(blade,3));tuft.setAttribute('tip',new T.Float32BufferAttribute(shade,1));
  const turfMat=(root,tip)=>new T.ShaderMaterial({
    side:T.DoubleSide,fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uRoot:{value:new T.Color(root)},uTip:{value:new T.Color(tip)},uTime:{value:0},uEye:{value:V()},uSun:{value:new T.Color()}}]),
    vertexShader:`attribute float tip;uniform float uTime;uniform vec3 uEye;varying float vTip;varying float vTone;
      #include <fog_pars_vertex>
      void main(){
        vec4 root=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float gone=smoothstep(${limited?'11.,8.':'19.,13.'},distance(root.xyz,uEye));
        vec4 at=modelMatrix*instanceMatrix*vec4(position*gone,1.);
        float gust=sin(uTime*1.9+root.x*.6+root.z*.45)+.5*sin(uTime*4.3+root.x*2.);
        at.x+=tip*gust*.045;at.z+=tip*gust*.03;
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
    const m=new T.InstancedMesh(tuft,turfMat(pal.root,pal.tip),spots.length),o=new T.Object3D(),rand=random(spots.length+9);
    spots.forEach((p,i)=>{o.position.set(p.x,-.015,p.z);o.rotation.y=rand()*6;const h=.2+.2*rand();o.scale.set(1.1,h,1.1);o.updateMatrix();m.setMatrixAt(i,o.matrix)});
    m.computeBoundingSphere();parent.add(m);lawns.push(m.material);lawnMeshes.push({m,full:spots.length});
  }
  const density=limited?230:phone?520:1050;
  for(const [kind,pal] of palettes.entries()){
    const rand=random(kind*51+13),spots=[];
    for(let i=0;i<density*(kind===2?.35:1);i++){
      const a=rand()*Math.PI*2,r=kind===2?5.4+rand()*.8:2.5+Math.sqrt(rand())*3.75,p={x:base.x+Math.sin(a)*r,z:base.z+Math.cos(a)*r};
      if(kind===3&&[0,1,2,3,4,5].some(k=>vaultMap.distance(p,ring(0,k))<1.25))continue;
      spots.push(p);
    }
    lawn(groups[kind],pal,spots);
  }
  {
    const rand=random(99),spots=[];
    for(let i=0;i<density*1.5;i++){
      const k=i%4,a=rand()*Math.PI*2,r=Math.sqrt(rand())*4.05,x=Math.sin(a)*r,z=Math.cos(a)*r;
      const p=point(k,11+x,z);
      if(Math.abs(z)<1.32&&x<1.4||vaultMap.distance(p,shrines[k])<2.4)continue;
      spots.push(p);
    }
    lawn(world,palettes[0],spots);
  }

  // The rest of the city: towers, ruined isles and a ring gate on the horizon.
  const far=new T.Group();scene.add(far);
  {
    const b=baker(far),list=[],rand=random(41);
    for(let i=0;i<14;i++){
      const a=i*2.4+.3,d=58+rand()*30,x=Math.sin(a)*d,z=Math.cos(a)*d,y=-9+rand()*15,r=4+rand()*5;
      b.add('rock',cliff(r,r*(1.5+rand()*.6),i+20,26,7),0xd8c6bd,x,y,z,1,1,1,0,0,0,v=>Math.max(.45,1.05+(v.y-y)/r*.35));
      b.add('grass',annulus(0,r,26),palettes[i%4].ground,x,y,z);
      for(let k=0;k<3+i%3;k++){
        const u=k*2.2+i,w=1+rand()*1.3,h=4+rand()*(i%3?7:14),tx=x+Math.sin(u)*r*.45,tz=z+Math.cos(u)*r*.45;
        b.add('panel',post,0xf4eee2,tx,y+h/2,tz,w,h,w,u);b.add('panel',post,palettes[(i+k)%4].paint,tx,y+h*.8,tz,w*1.06,h*.07,w*1.06,u);
        b.add('panel',post,0x46526b,tx,y+h,tz,w*.7,h*.2,w*.7,u);
        for(let f=0;f<4;f++)b.add('light',post,0xffdf9c,tx,y+h*(.18+.15*f),tz,w*1.02,.09,w*1.02,u);
        b.add('gold',drum(.03,.1,2.6,6),0xffffff,tx,y+h*1.1+1.2,tz);
      }
      list.push({x:x+r*.5,y:y+1.3,z:z-r*.3,r:1.7},{x:x-r*.55,y:y+1.1,z:z+r*.35,r:1.5});
    }
    const gx=-34,gz=-62;
    for(let j=0;j<30;j++){
      if(j>21&&j<25)continue;
      const a=j*Math.PI/15;
      b.add('panel',post,j%5?0xf6f0e4:0x46526b,gx+Math.cos(a)*19,9+Math.sin(a)*19,gz+Math.cos(a)*6,4.1,2.7,2.6,-.3,0,a+Math.PI/2);
      b.add('light',post,0x8df0ff,gx+Math.cos(a)*17.5,9+Math.sin(a)*17.5,gz+Math.cos(a)*5.4+.3,3.3,.16,.5,-.3,0,a+Math.PI/2);
    }
    b.done(false);canopies(far,list,palettes[1].leaf);
  }

  // Waterfalls pour from three garden rims into the clouds.
  const water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uTime:uniforms.time},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.x*=1.+.7*(1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec2 vUv;uniform float uTime;
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define H(a) fract(sin(dot(a,vec2(27.1,61.7)))*43758.5)
        return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
      void main(){
        float s=n(vec2(vUv.x*9.,vUv.y*5.+uTime*1.9))*.6+n(vec2(vUv.x*23.,vUv.y*11.+uTime*3.1))*.4;
        float side=smoothstep(0.,.22,vUv.x)*smoothstep(1.,.78,vUv.x);
        gl_FragColor=vec4(mix(vec3(.55,.80,.93),vec3(1.),s),side*smoothstep(.0,.45,vUv.y)*(.35+.6*s));
        #include <colorspace_fragment>
      }`});
  for(let i=0;i<4;i++){
    const a=vaultMap.outward(i)+(i%2?.95:-.95),g=gardens[i],m=new T.Mesh(new T.PlaneGeometry(1.5,13,1,8),water);
    m.position.set(g.x+Math.cos(a)*(inner+.2),-6.7,g.z+Math.sin(a)*(inner+.2));m.rotation.y=Math.PI/2-a;scene.add(m);falls.push(m);
  }

  // Soft cumulus banks: a cloud sea underfoot and tall fronts on the horizon.
  const puffs=[],rand=random(5);
  for(let i=0;i<30;i++){const a=i*Math.PI/15+rand()*.2,d=92+rand()*16;puffs.push([Math.sin(a)*d,i%3?-3+rand()*9:16+rand()*18,Math.cos(a)*d,i%3?46+rand()*30:26+rand()*14,.62,1])}
  for(let i=0;i<(limited?26:phone?44:96);i++){const a=i*2.4,d=12+Math.sqrt(i)*8.4;puffs.push([Math.sin(a)*d,-13-rand()*6,Math.cos(a)*d,20+rand()*16,.46,1])}
  const cloudGeo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
  cloudGeo.index=quad.index;cloudGeo.setAttribute('position',quad.attributes.position);cloudGeo.setAttribute('uv',quad.attributes.uv);
  cloudGeo.setAttribute('at',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(0,3))),3));
  cloudGeo.setAttribute('form',new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(p=>p.slice(3))),3));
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

  const sunDir=V(.52,.50,-.70).normalize();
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
  const moods=[
    {top:0x2a6fbd,mid:0x86bfe6,low:0xf6dfc0,glow:0xffc47a,sun:0xffe2b8,power:3.3,up:0xbfdcff,down:0xb99a72,lit:0xfffaf0,shade:0xa9bdd9},
    {top:0x2b4c93,mid:0xc48fa6,low:0xffc68a,glow:0xffa04a,sun:0xffc583,power:3.2,up:0xc9c4ee,down:0xb5805c,lit:0xffe8cb,shade:0xa48fb6},
    {top:0x271f4f,mid:0xa04a63,low:0xff8a52,glow:0xff6a2c,sun:0xff9c62,power:3.0,up:0xaa9ada,down:0x9a5240,lit:0xffc199,shade:0x7b5a86}
  ].map(m=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,k==='power'?v:new T.Color(v)])));
  const blend=(target,key,f)=>{const i=Math.min(1,Math.floor(f));target.copy(moods[i][key]).lerp(moods[i+1][key],f-i);return target};
  let mood=0,shown=-1;
  function light(f){
    const u=skyMat.uniforms;
    blend(u.uTop.value,'top',f);blend(u.uMid.value,'mid',f);blend(u.uLow.value,'low',f);blend(u.uGlow.value,'glow',f);
    blend(sun.color,'sun',f);blend(ambient.color,'up',f);blend(ambient.groundColor,'down',f);
    const i=Math.min(1,Math.floor(f));sun.intensity=moods[i].power+(moods[i+1].power-moods[i].power)*(f-i);
    scene.fog.color.copy(u.uLow.value).lerp(u.uMid.value,.45);
    blend(cloud.uniforms.uLit.value,'lit',f);blend(cloud.uniforms.uShade.value,'shade',f);cloud.uniforms.uHaze.value.copy(scene.fog.color);
    for(const m of lawns)m.uniforms.uSun.value.copy(sun.color).multiplyScalar(1.12);
  }
  // Reflections come from the same sky, so gold and glass sit in the scene.
  function reflect(){
    const room=new T.Scene(),dome=new T.Mesh(sky.geometry,skyMat);room.add(dome);
    const ground=new T.Mesh(new T.CircleGeometry(60,24),new T.MeshBasicMaterial({color:0x8b8f78}));ground.rotation.x=-Math.PI/2;ground.position.y=-14;room.add(ground);
    const maker=new T.PMREMGenerator(renderer),target=maker.fromScene(room,.02,.1,400);
    scene.environment=target.texture;scene.environmentIntensity=.62;maker.dispose();
  }
  light(0);reflect();
  // 2: full shading and moving shadows. 1: simple shading with shadows that
  // refresh as you travel. 0: simple shading, no shadow map.
  function setTier(tier){
    for(const {mesh,rich,plain} of swaps)mesh.material=tier===2?rich:plain;
    sun.castShadow=!limited&&tier>0;
    ambient.intensity=tier===2?.55:1.5;scene.environmentIntensity=tier===2?.62:.4;
    for(const {m,full} of lawnMeshes)m.count=tier?full:Math.min(full,Math.ceil(full*.45));
    clouds.geometry.instanceCount=tier?puffs.length:Math.ceil(puffs.length*.7);
  }
  const pose=new T.Object3D(),dealt=[-1,-1,-1,-1];
  let slabState='';
  const kinds=new Array(4).fill(0).map((_,i)=>i);
  return {setTier,register,sun,sunDir,uniforms,M,surface,metal,texture,dissolve,boulders,bevel,sky,
    // left is the time to go; tricks deals the garden looks.
    update({t,dt,eye,aim,focus,left,tricks,run}){
      uniforms.time.value=t;uniforms.eye.value.copy(eye);uniforms.sight.value.copy(aim).sub(eye);
      for(const m of lawns){m.uniforms.uTime.value=t;m.uniforms.uEye.value.copy(focus)}
      const goal=!run?0:left>vaultMap.WAKE?0:left>vaultMap.RUN?1:2;
      mood+=(goal-mood)*(1-Math.exp(-dt*.7));if(!run)mood=0;
      if(Math.abs(mood-shown)>.004){light(mood);shown=mood}
      sky.position.copy(eye);
      for(let i=0;i<4;i++){
        const kind=tricks?.[i]??kinds[i];
        if(dealt[kind]!==i){dealt[kind]=i;groups[kind].rotation.y=-i*Math.PI/2;slabState=''}
      }
      const state='rim'+(tricks||'');
      if(state!==slabState){
        slabState=state;
        for(const {m,n} of slabs){
          for(let i=0;i<4;i++)for(let k=0;k<n;k++){
            pose.position.set(gardens[i].x,0,gardens[i].z);pose.rotation.set(0,k*Math.PI*2/n,0);pose.scale.setScalar(1);pose.updateMatrix();
            m.setMatrixAt(i*n+k,pose.matrix);
            m.setColorAt(i*n+k,tint.set(palettes[tricks?.[i]??i].ground));
          }
          m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
        }
      }
      tiles.forEach((m,k)=>{
        const s=run?vaultMap.tile(k,left):0;
        m.position.y=-.045-(s===2?.05:0);
        m.material.emissiveIntensity=s===2?2.4+.4*Math.sin(t*23+k):s===1?.7+.55*Math.sin(t*16):0;
      });
    },
    // The light moves only when its shadows are redrawn, so they stay put.
    follow(focus){sun.target.position.copy(focus);sun.position.copy(focus).addScaledVector(sunDir,36)},
    jumpPads(pads,people,now){
      caps.count=pads?.length||0;
      for(let i=0;i<caps.count;i++){
        const pad=pads[i];
        const hero=people.find(p=>p.bounce>now-420&&vaultMap.distance(p,pad)<2.6);
        const age=hero?(now-hero.bounce)/420:1;
        const amount=Math.sin(age*Math.PI*3)*(1-age);
        padPose.position.set(pad.x,0,pad.z);padPose.scale.set(1+amount*.22,1-amount*.5,1+amount*.22);
        padPose.updateMatrix();caps.setMatrixAt(i,padPose.matrix);
      }
      if(caps.count)caps.instanceMatrix.needsUpdate=true;
    },
    caps,groups,tiles
  };
}
