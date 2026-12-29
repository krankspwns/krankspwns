// Finer gems and Guardian armour for the HD map. Shapes players aim at stay exactly as they were.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {picture,AT,V} from './hd-files.js';

// ---- gems ----
// Every gem is a convex stone given by its cutting planes: the way it leans, how steep, how far out.
const ring=(n,lift,far,turn=0,wide=1)=>Array.from({length:n},(_,i)=>{const a=(i+turn)/n*Math.PI*2,c=Math.cos(lift);return [Math.cos(a)*c,Math.sin(lift),Math.sin(a)*c,far*(wide===1?1:Math.hypot(Math.cos(a)*wide,Math.sin(a)))]});
const CUTS=[
  // Aquamarine: round brilliant.
  [[0,1,0,.50],...ring(8,.72,.905),...ring(8,1.02,.728,.5),...ring(8,.36,.985,.5),...ring(8,-.80,.80),...ring(8,-.62,.905,.5)],
  // Topaz: stepped emerald cut.
  [[0,1,0,.52],[0,-1,0,.74],...ring(4,.80,.80,.5),...ring(4,.42,.93,.5),...ring(4,.80,.93),...ring(4,.42,1.04),...ring(4,-.30,.90,.5),...ring(4,-.62,.88,.5),...ring(4,-.30,1.02),...ring(4,-.62,1.0)],
  // Ruby: a drop, slim crown over a full belly.
  [...ring(6,.66,.86),...ring(6,.36,.93,.5),...ring(8,-.30,.86,.25),...ring(8,-.78,.80,.75),[0,-1,0,.86]],
  // Amethyst: royal hexagon, pointed at both ends.
  [...ring(6,.62,.86),...ring(6,.98,.94,.5),...ring(6,0,.80),...ring(6,-.56,.84),...ring(6,-.92,.95,.5)]
];
const TINT=[[.16,.93,.90],[1,.56,.035],[1,.07,.24],[.62,.22,1]],ICE=[.45,.80,1];
function stone(planes){
  const P=[],N=[],v=new T.Vector3(),u=new T.Vector3(),n=new T.Vector3();
  planes.forEach(([a,b,c,d],i)=>{
    n.set(a,b,c);u.set(Math.abs(b)>.8?1:0,Math.abs(b)>.8?0:1,0).cross(n).normalize();v.crossVectors(n,u);
    let face=[[-4,-4],[4,-4],[4,4],[-4,4]].map(([x,y])=>n.clone().multiplyScalar(d).addScaledVector(u,x).addScaledVector(v,y));
    planes.forEach(([e,f,g,h],j)=>{
      if(i===j)return;const cut=[];
      face.forEach((p,k)=>{const q=face[(k+1)%face.length],s=p.x*e+p.y*f+p.z*g-h,t=q.x*e+q.y*f+q.z*g-h;if(s<=1e-7)cut.push(p);if(s*t<0&&Math.abs(s)>1e-7&&Math.abs(t)>1e-7)cut.push(p.clone().lerp(q,s/(s-t)))});
      face=cut;
    });
    for(let k=1;k+1<face.length;k++)for(const p of [face[0],face[k],face[k+1]]){P.push(p.x,p.y,p.z);N.push(a,b,c)}
  });
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
  return g;
}
// Light is followed into the stone and off its back facets, so it flashes as it turns.
function cutMaterial(planes,bounces){
  return new T.ShaderMaterial({defines:{SIDES:planes.length,BOUNCES:bounces},uniforms:{uSide:{value:planes.map(p=>new T.Vector4(...p))}},
    vertexShader:`flat varying vec3 vN,vEye;flat varying mat3 vTurn;varying vec3 vP;varying vec3 vTint;
      void main(){
        mat4 M=modelMatrix*instanceMatrix;vP=position;vN=normal;vTint=instanceColor;
        vEye=(inverse(M)*vec4(cameraPosition,1.)).xyz;
        vTurn=mat3(normalize(M[0].xyz),normalize(M[1].xyz),normalize(M[2].xyz));
        gl_Position=projectionMatrix*viewMatrix*M*vec4(position,1.);
      }`,
    fragmentShader:`flat varying vec3 vN,vEye;flat varying mat3 vTurn;varying vec3 vP,vTint;uniform vec4 uSide[SIDES];
      // A jeweller's bench: dark room, bright windows, warm floor.
      float lamp(vec3 d,vec3 l,float k){return smoothstep(k,k+.035,dot(d,l));}
      vec3 room(vec3 q){
        vec3 d=normalize(vTurn*q);
        vec3 c=mix(vec3(.30,.24,.20),vec3(.42,.52,.70),smoothstep(-.35,.55,d.y));
        c*=.35+.65*smoothstep(-.2,.5,sin(d.x*7.+d.y*3.)*sin(d.z*6.-d.y*4.));
        return c+2.6*lamp(d,vec3(-.48,.80,.36),.90)+1.5*lamp(d,vec3(.70,.45,.55),.93)+1.3*lamp(d,vec3(.1,.30,-.95),.91)+1.2*lamp(d,vec3(-.80,-.32,.50),.93)+.9*lamp(d,vec3(.45,-.70,-.55),.90);
      }
      void main(){
        vec3 n=vN,d=normalize(vP-vEye),o=vP;
        float near=9.;for(int i=0;i<SIDES;i++){float s=uSide[i].w-dot(uSide[i].xyz,vP);if(dot(uSide[i].xyz,n)<.9999)near=min(near,s/sqrt(1.-pow(dot(uSide[i].xyz,n),2.)));}
        float edge=1.-smoothstep(.0,.022+fwidth(near)*1.1,near),f=.06+.94*pow(1.-max(dot(-d,n),0.),5.);
        vec3 sheen=room(reflect(d,n))*f,sum=vec3(0.),left=vec3(1.),deep=-log(clamp(vTint,.02,.98))*.50;
        d=refract(d,n,1./1.9);
        for(int b=0;b<BOUNCES;b++){
          float t=9.;vec3 m=n;
          for(int i=0;i<SIDES;i++){float k=dot(uSide[i].xyz,d);if(k>1e-4){float e=(uSide[i].w-dot(uSide[i].xyz,o))/k;if(e<t){t=e;m=uSide[i].xyz;}}}
          t=max(t,0.);o+=d*t;left*=exp(-deep*t);
          vec3 out_=refract(d,-m,1.9);float r=dot(out_,out_)<.01?1.:.08+.92*pow(1.-max(dot(out_,m),0.),5.);
          if(r<1.)sum+=left*(1.-r)*room(out_);
          left*=r;d=reflect(d,-m);
        }
        sum+=left*room(d);
        vec3 c=sum*2.15+vTint*vTint*.22+sheen+edge*(vTint*.26+.07);
        c=c/(1.+max(max(c.r,c.g),c.b)*.16);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}
const plain=new T.Matrix4(),tone=new T.Color();
function batch(cut,max,limited){
  const m=new T.InstancedMesh(stone(CUTS[cut]),cutMaterial(CUTS[cut],limited?2:3),max);
  m.setColorAt(0,tone.setRGB(...TINT[cut]));m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=0;m.frustumCulled=false;m.castShadow=!limited;return m;
}
export function gemstones(parent,max,limited){
  const sets=CUTS.map((_,i)=>batch(i,max,limited));
  sets.forEach((m,i)=>{for(let k=0;k<max;k++)m.setColorAt(k,tone.setRGB(...TINT[i]));parent.add(m)});
  return {
    begin(){for(const m of sets)m.count=0},
    put(tier,matrix){const m=sets[tier];m.setMatrixAt(m.count++,matrix)},
    end(){for(const m of sets){m.visible=!!m.count;if(m.count)m.instanceMatrix.needsUpdate=true}}
  };
}
// The great diamond over the bank, cut like the smallest gem.
export function greatDiamond(gem,limited){
  gem.updateMatrixWorld(true);const back=new T.Matrix4().copy(gem.matrixWorld).invert(),box=new T.Box3(),size=new T.Vector3(),mid=new T.Vector3();
  gem.traverse(m=>{if(m.isMesh){m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox.clone().applyMatrix4(plain.multiplyMatrices(back,m.matrixWorld)));m.visible=false}});
  if(box.isEmpty())return;
  const jewel=batch(0,1,limited);jewel.setColorAt(0,tone.setRGB(...ICE));jewel.geometry.computeBoundingBox();const own=jewel.geometry.boundingBox;
  box.getSize(size).divide(own.getSize(mid));box.getCenter(mid);const shift=own.getCenter(new T.Vector3()).multiply(size);
  jewel.setMatrixAt(0,plain.makeScale(size.x,size.y,size.z).setPosition(mid.sub(shift)));jewel.count=1;gem.add(jewel);
}

// ---- Guardians ----
let wear;
const records=()=>wear||=fetch(AT+'guardians.dat'+V).then(async r=>{
  if(!r.ok)throw new Error('Guardian finish '+r.status);
  const all=await r.arrayBuffer(),n=new Uint32Array(all,0,1)[0],head=JSON.parse(new TextDecoder().decode(new Uint8Array(all,4,n))),data=new Uint8Array(all,4+n);let at=0;const out={};
  for(const kind in head)out[kind]=head[kind].map(count=>{const a=data.subarray(at,at+count*2);at+=count*2;return a});
  return out;
});
export async function guardianFinish(kind,time,aniso){
  try{
    const dark=kind==='obsidian',[all,image,grain]=await Promise.all([records(),picture(dark?'chipped':'engraved'),picture('stone')]);
    const tile=i=>{const t=new T.Texture(i);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;t.needsUpdate=true;return t};
    return {parts:all[kind],dark,uniforms:{uTile:{value:tile(image)},uWorn:{value:tile(grain)},uClock:time}};
  }catch(error){console.warn('Guardians keep their plain armour',error);return null}
}
export function dressGuardian(finish,meshes,shell){
  if(!finish||finish.parts.length!==meshes.length||meshes.some((m,i)=>finish.parts[i].length!==m.geometry.attributes.position.count*2))return;
  meshes.forEach((m,i)=>m.geometry.setAttribute('wear',new T.BufferAttribute(finish.parts[i],2,true)));
  // The eye stays smooth and dark: it is what players watch.
  if(finish.dark)for(const m of meshes){let up=m;while(up&&up.name!=='Iris')up=up.parent;if(up)m.geometry.setAttribute('wear',new T.BufferAttribute(new Uint8Array(m.geometry.attributes.position.count*2),2,true))}
  const {dark}=finish;shell.envMapIntensity=dark?1.5:1.35;
  shell.onBeforeCompile=s=>{
    Object.assign(s.uniforms,finish.uniforms);
    s.vertexShader='attribute vec2 wear;varying vec2 vWear;varying vec3 vSpot,vFace;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;vSpot=position;vFace=normal;');
    s.fragmentShader=`varying vec2 vWear;varying vec3 vSpot,vFace;uniform sampler2D uTile,uWorn;uniform float uClock;
      vec3 gSlope;vec3 gMark;float gWorn,gOpen,gEdge,gPlate;
      void study(vec3 tint){
        vec3 w=pow(abs(normalize(vFace)),vec3(6.));w/=w.x+w.y+w.z;vec3 q=vSpot*${dark?'.50':'1.15'};
        vec3 a=texture2D(uTile,q.zy).rgb,b=texture2D(uTile,q.xz).rgb,c=texture2D(uTile,q.xy).rgb;
        gMark=vec3(a.b*w.x+b.b*w.y+c.b*w.z);
        gWorn=texture2D(uWorn,vSpot.zy*.55).g*w.x+texture2D(uWorn,vSpot.xz*.55).g*w.y+texture2D(uWorn,vSpot.xy*.55).g*w.z;
        a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;c.xy=c.xy*2.-1.;
        ${dark?'if(vWear.x+vWear.y<.004){gMark=vec3(0.);a.xy=b.xy=c.xy=vec2(0.);}':''}
        gSlope=-(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z);
        gOpen=vWear.x;gEdge=smoothstep(.50,.92,vWear.y);
        ${dark?'gPlate=1.;':'gPlate=smoothstep(.16,.34,tint.r-tint.b)*smoothstep(.15,.28,tint.g)*smoothstep(.35,.62,gOpen)*(1.-gEdge*.8);'}
      }
    `+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        study(vColor.rgb);
        ${dark?`diffuseColor.rgb*=mix(.30,.92,gWorn*1.5)*mix(.25,1.,gOpen);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.24,.72),gEdge*.26*gWorn);`
        :`diffuseColor.rgb*=mix(vec3(.30,.17,.10),vec3(1.06),smoothstep(.10,.85,gOpen))*mix(.80,1.16,gWorn*1.5);
        diffuseColor.rgb*=1.-.52*gMark.x*gPlate;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+vec3(.16,.11,.04),gEdge*(.35+.5*gWorn));`}`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(${dark?'.10+.34*gWorn+.25*(1.-gOpen)-.05*gEdge':'.20+.36*gWorn+.34*(1.-gOpen)-.10*gEdge+.16*gMark.x*gPlate'},.07,1.);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        ${dark?'metalnessFactor=.55;':'metalnessFactor=mix(.45,.82,smoothstep(.2,.45,vColor.r-vColor.b));'}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
         vec3 g=gSlope*${dark?'.85':'.75*gPlate'};vec3 grad=sign(det)*(dot(g,dFdx(vSpot))*r1+dot(g,dFdy(vSpot))*r2);
         normal=normalize(abs(det)*normal-grad);}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        ${dark?`{float beat=.55+.45*sin(uClock*1.7+vSpot.y*2.2+vSpot.x);totalEmissiveRadiance+=vec3(.42,.08,1.)*pow(gMark.x,1.5)*(.45+1.3*beat)*smoothstep(.25,.7,gOpen);}`:''}`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
        reflectedLight.indirectDiffuse*=mix(.35,1.,gOpen);reflectedLight.indirectSpecular*=mix(.12,1.,smoothstep(.05,.7,gOpen));`);
  };
  shell.customProgramCacheKey=()=>'hd-guardian-'+dark;shell.needsUpdate=true;
}
