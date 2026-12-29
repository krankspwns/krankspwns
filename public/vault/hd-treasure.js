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

// ---- garden landmarks ----
// The orrery's globe: a glass sky with a spiral galaxy inside, seen a little deeper than its surface.
export function starGlobe(shared,SKY,AIR,END){
  return new T.ShaderMaterial({uniforms:shared,vertexShader:'varying vec3 vP,vN,vW,vIn;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vP=normal;vIn=transpose(mat3(modelMatrix))*(w.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 vP,vN,vW,vIn;uniform float uTime;uniform vec3 uSun,uSunColor;${SKY}${AIR}
      float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float soft(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float stars(vec3 d,float n,float keep){vec3 q=d*n,c=floor(q)+.5;float h=hash(c);vec3 o=(vec3(hash(c+3.1),hash(c+7.7),hash(c+1.9))-.5)*.5;float r=length(q-c-o);return step(keep,h)*(smoothstep(.17,.0,r)+.35*smoothstep(.42,.0,r))*(.7+.3*sin(uTime*(1.+h*3.)+h*40.));}
      void main(){
        vec3 N=normalize(vN),V=normalize(cameraPosition-vW),p=normalize(vP),d=normalize(vIn);float nv=max(dot(N,V),0.);
        vec3 deep=normalize(p+d*.55*nv);                                  // the galaxy hangs inside the glass
        vec3 g=deep;g.y+=.30*g.x;float r=length(g.xz)*.0+acos(clamp(dot(normalize(g),normalize(vec3(.25,.20,.95))),-1.,1.)),a=atan(g.y,g.x);
        float cloud=soft(deep*3.2+uTime*.02)*.6+soft(deep*7.+3.)*.3+soft(deep*15.)*.1;
        float arm=pow(.5+.5*cos(a*2.-log(r+.16)*5.2-uTime*.10),2.)*exp(-r*1.35)*(.45+1.1*cloud);
        float band=smoothstep(.45,.0,abs(g.y*.9-.25*sin(g.x*2.+g.z)))*cloud;
        vec3 c=mix(vec3(.012,.010,.060),vec3(.10,.03,.26),cloud*1.2);
        c+=vec3(.34,.10,.78)*band*.55+vec3(.95,.30,.80)*pow(band*cloud*1.5,3.)*.55;
        c+=mix(vec3(.42,.35,1.),vec3(1.,.55,.85),smoothstep(.1,1.2,r))*arm*1.5+vec3(1.,.86,.66)*exp(-r*r*26.)*1.7;
        c+=vec3(.86,.90,1.)*(stars(p,15.,.80)*1.25+stars(deep,27.,.72)*.7);
        float f=.05+.95*pow(1.-nv,4.);
        c+=vec3(.50,.28,1.)*pow(1.-nv,2.5)*.85+skyAt(reflect(-V,N),1.5)*f*.75;
        vec3 H=normalize(uSun+V);c+=uSunColor*(pow(max(dot(N,H),0.),700.)*3.+pow(max(dot(N,H),0.),60.)*.10);
        gl_FragColor=vec4(air(c,vW),1.);${END}}`});
}
// Lava under a cooling crust: dark plates ride the flow and part along white-hot seams.
export function moltenRock(shared,AIR,END){
  return new T.ShaderMaterial({side:T.DoubleSide,uniforms:shared,vertexShader:'varying vec3 vW,vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vP=position;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec3 vW,vP;uniform float uTime;uniform vec3 uSun,uSunColor;${AIR}
      vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);}
      float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y);}
      void main(){
        // Down the falls and then outwards, whichever way the surface faces.
        float run=uTime*.55;vec2 q=vec2(vP.x*1.5,(vP.y-vP.z)*.85+run);q+=.9*vec2(soft(q*.9)-.5,soft(q*.9+9.)-.5);
        float a=soft(q*1.6),b=soft(q*3.7+4.),d=soft(q*9.),e=soft(vec2(vP.x*2.6,vP.y*.35-vP.z*.35+run*.6));
        float crust=smoothstep(.44,.66,a*.55+b*.28+d*.17+.12*(e-.5));               // dark skin, broken by currents
        float vein=1.-abs(soft(q*2.3+3.)*2.-1.);vein=pow(vein,7.)*(1.-.4*d);
        float heat=clamp((1.-crust)*(.45+.75*e)+vein*.8,0.,1.);
        vec3 c=mix(vec3(.050,.018,.016)*(.6+.9*d),vec3(.62,.035,.004),smoothstep(.02,.40,heat));
        c=mix(c,vec3(1.35,.30,.012),smoothstep(.34,.78,heat));c=mix(c,vec3(1.9,.85,.12),smoothstep(.80,1.,heat));
        gl_FragColor=vec4(air(c,vW),1.);${END}}`});
}

// ---- Guardians ----
let wear;
const records=()=>wear||=fetch(AT+'guardians.dat'+V).then(async r=>{
  if(!r.ok)throw new Error('Guardian finish '+r.status);
  const all=await r.arrayBuffer(),n=new Uint32Array(all,0,1)[0],head=JSON.parse(new TextDecoder().decode(new Uint8Array(all,4,n))),data=new Uint8Array(all,4+n);let at=0;const out={};
  for(const kind in head)out[kind]=head[kind].map(count=>{const a=data.subarray(at,at+count*2);at+=count*2;return a});
  return out;
});
// Finer gear, bolted onto the same joints, and the boxes that say which old pieces it replaces.
let gear;
const outfits=()=>gear||=fetch(AT+'gear.dat'+V).then(async r=>{
  if(!r.ok)throw new Error('Guardian gear '+r.status);
  const all=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),n=new Uint32Array(all,0,1)[0],head=JSON.parse(new TextDecoder().decode(new Uint8Array(all,4,n)));let at=4+n;
  const take=(Kind,count)=>{const a=new Kind(all,at,count);at+=count*Kind.BYTES_PER_ELEMENT;return a};
  for(const kind of ['golden','obsidian'])head[kind].parts=head[kind].parts.map(([joint,part,n,m,home])=>{
    const from=at,P=take(Int16Array,n*3),I=take(Uint16Array,m),N=take(Int8Array,n*3),C=take(Uint8Array,n*3),W=take(Uint8Array,n*2),g=new T.BufferGeometry();at=from+Math.ceil((at-from)/4)*4;
    g.setAttribute('position',new T.BufferAttribute(Float32Array.from(P,x=>x/8192),3));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(N,x=>x/127),3));
    g.setAttribute('color',new T.BufferAttribute(Float32Array.from(C,x=>(x/255)**2),3));g.setAttribute('wear',new T.BufferAttribute(W,2,true));g.setIndex(new T.BufferAttribute(I,1));
    return {joint,part,home,geometry:g};
  });
  return head;
});
export async function guardianFinish(kind,shared,chunks,aniso){
  try{
    const dark=kind==='obsidian',[all,image,grain,extra]=await Promise.all([records(),picture(dark?'chipped':'engraved'),picture('stone'),outfits().catch(e=>{console.warn('Guardians keep their plain gear',e);return null})]);
    const tile=i=>{const t=new T.Texture(i);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;t.needsUpdate=true;return t};
    return {parts:all[kind],gear:extra?.[kind],shared,chunks,dark,uniforms:{uTile:{value:tile(image)},uWorn:{value:tile(grain)},uClock:shared.uTime}};
  }catch(error){console.warn('Guardians keep their plain armour',error);return null}
}
// Eyes and hearts are lit from within, with depth behind a wet or polished surface. `uHeat` follows the charge of an attack.
const GLASS=({SKY,AIR})=>`varying vec3 vP,vN,vW,vEye;uniform float uTime;uniform vec3 uSun,uSunColor,uHeat;uniform vec2 uLook;${SKY}${AIR}
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float ring(vec2 p,float n,float s){float a=atan(p.y,p.x)/6.2831853+.5,r=length(p);return mix(soft(vec2(a*n,r*s)),soft(vec2((a-1.)*n,r*s)),smoothstep(.85,1.,a));}
  vec3 coat(vec3 c,vec3 n,vec3 V,float gain){vec3 R=reflect(-V,n),H=normalize(uSun+V);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);return c+skyAt(R,1.)*f*gain+uSunColor*(pow(max(dot(n,H),0.),500.)*2.5+pow(max(dot(n,H),0.),40.)*.06);}`;
const LOOKS={
  // Golden: two ember eyes burning behind a dark visor. Each is a slanted almond with a slit pupil.
  goldeneye:`vec2 q=vP.xy-V3.xy*.055;q.x=abs(q.x);vec2 e=q-vec2(.292,-.085);float t=.42;e=vec2(e.x*cos(t)+e.y*sin(t),-e.x*sin(t)+e.y*cos(t));
    float lid=.062*(1.-pow(abs(e.x)/.235,3.2)),lo=-.088*(1.-pow(abs(e.x)/.235,2.)),d=min(lid-e.y,e.y-lo);
    float open=smoothstep(0.,.012,d);vec2 i=e-vec2(-.020,-.004)-uLook*.03;float r=length(i*vec2(1.,.92)),fib=ring(i,34.,16.);
    float slit=smoothstep(.016,.028,abs(i.x*cos(t)-i.y*sin(t))+.8*i.y*i.y);
    vec3 iris=mix(vec3(1.,.66,.12),vec3(.95,.16,.01),smoothstep(.02,.10,r))*(.35+.95*fib);iris=mix(iris,vec3(.22,.01,.01),smoothstep(.080,.106,r));
    vec3 white=mix(vec3(.30,.02,.01),vec3(.62,.13,.02),smoothstep(.0,.05,d));vec3 eye=mix(iris*1.7*slit+vec3(.03,.0,.01)*(1.-slit),white,smoothstep(.104,.114,r));
    eye*=.55+.55*smoothstep(0.,.045,d)+.35*uHeat.x;
    float halo=exp(-max(-d,0.)*17.);vec3 glass=vec3(.016,.010,.030)+vec3(.10,.03,.18)*pow(1.-nv,2.);
    glass+=vec3(1.,.30,.05)*halo*(.30+.30*uHeat.x)+vec3(1.,.55,.18)*smoothstep(.022,.0,abs(d+.004))*.75;
    glass+=vec3(.16,.06,.02)*pow(soft(vec2(vP.x*7.,vP.y*3.5-uTime*.35)),3.)*smoothstep(.1,-.6,vP.y);
    c=coat(mix(glass,eye,open),N,V,1.25);`,
  // Obsidian: one great eye. The iris sits under a clear cornea and its pupil narrows as it charges.
  darkeye:`vec3 k=normalize(vP*vec3(1.,1.,1.));vec2 q=vP.xy-V3.xy/max(V3.z,.35)*.085;float r=length(q);
    float pupil=mix(.088,.050,clamp(uHeat.x*.35-.4,0.,1.))+.004*sin(uTime*2.1),rim=.262;vec2 p2=q;
    float f1=ring(q,46.,9.),f2=ring(q,120.,22.),f3=ring(q,17.,5.),u=clamp((r-pupil)/(rim-pupil),0.,1.);
    vec3 iris=mix(vec3(.62,1.15,1.35),vec3(.42,.12,1.05),smoothstep(.12,.72,u+.22*(f3-.5)));iris=mix(iris,vec3(.95,.35,1.2),smoothstep(.62,.9,u)*.5);
    iris*=.42+.95*pow(f1,1.4)+.45*f2;iris+=vec3(.55,1.3,1.4)*smoothstep(.10,.0,abs(u-.24-.10*(f3-.5)))*.75;
    iris*=mix(1.,.10,smoothstep(.80,1.,u))*(.72+.30*uHeat);iris*=1.+.55*dot(normalize(q+1e-4),vec2(-.35,-.85))*u;
    vec3 c0=mix(vec3(.004,.002,.016),iris,smoothstep(pupil-.006,pupil+.010,r));c0+=vec3(.5,1.4,1.5)*smoothstep(.018,.0,abs(r-pupil))*.55;
    float vein=pow(1.-abs(soft(vP.xy*13.+soft(vP.xy*29.)*1.6)*2.-1.),9.);vec3 ball=mix(vec3(.050,.030,.105),vec3(.11,.055,.20),soft(vP.xy*7.))+vec3(.55,.12,1.1)*vein*.55*smoothstep(.37,.27,length(vP.xy));
    c=mix(c0,ball,smoothstep(rim-.010,rim+.012,r));c+=vec3(.45,.12,1.)*exp(-abs(r-rim)*38.)*.30;c*=mix(.35,1.,smoothstep(-.05,.10,vP.z+.10));
    vec3 key=normalize(vec3(-.42,.55,.75));c=coat(c,N,V,1.5);vec2 g1=vP.xy-vec2(-.105,.125),g2=vP.xy-vec2(.10,-.115);
    c+=vec3(1.05,1.1,1.25)*(smoothstep(.052,.036,length(g1*vec2(1.,1.25)))+.45*smoothstep(.024,.014,length(g2)));`,
  // The heart of each: light moving inside a cut stone.
  core:`vec2 q=(vP.xy-HOME)/RAD;q-=V3.xy*.30;float r=length(vec2(q)),a=atan(q.y,q.x);float swirl=soft(vec2(r*4.-uTime*.9,a*1.2+r*2.))*.6+soft(q*5.+uTime*.35)*.5;
    float facet=abs(fract((a+r*.5)*FACES/6.2831853)-.5)*2.;vec3 deep=DEEP,mid=MID,hot=HOT;
    c=mix(hot,mid,smoothstep(.05,.42,r+.22*(swirl-.5)));c=mix(c,deep,smoothstep(.40,1.0,r+.25*(swirl-.5)));c*=.72+.40*facet+.35*uHeat.x;c+=mid*smoothstep(.05,.0,abs(r-.62-.05*sin(uTime*1.5)))*.55;
    c+=hot*pow(max(0.,1.-abs(q.x*q.y)*70.),6.)*smoothstep(.75,.0,r)*.5;c=coat(c,N,V,1.4);`};
function lens(name,finish,heat,look,defs={}){
  const {shared,chunks}=finish;let body=LOOKS[name];for(const k in defs)body=body.replaceAll(k,defs[k]);
  return new T.ShaderMaterial({uniforms:{...shared,uHeat:{value:heat},uLook:{value:look}},
    vertexShader:'varying vec3 vP,vN,vW,vEye;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=position;vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-position;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:GLASS(chunks)+`void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),V3=normalize(vEye),c;float nv=max(dot(N,V),0.);${body}gl_FragColor=vec4(air(c,vW),1.);${chunks.END}}`});
}
export function dressGuardian(finish,asset,meshes,shell,energy){
  if(!finish||finish.parts.length!==meshes.length||meshes.some((m,i)=>finish.parts[i].length!==m.geometry.attributes.position.count*2))return {};
  meshes.forEach((m,i)=>m.geometry.setAttribute('wear',new T.BufferAttribute(finish.parts[i],2,true)));
  const out={look:new T.Vector2()};
  if(finish.gear){
    const model=asset.scene,box=new T.Box3(),p=new T.Vector3(),local=new T.Matrix4(),inside=(mesh,name)=>{let up=mesh.parent;while(up&&!/^(Chest|Crest|Helmet|Iris|Shoulder|Upper arm|Gauntlet|Fist|Leg)( -?1)?$/.test(up.name))up=up.parent;return up?.name===name&&up};
    model.updateMatrixWorld(true);
    model.traverse(m=>{
      if(!m.isMesh)return;
      for(const [name,part,b] of finish.gear.cut){
        const joint=inside(m,name);if(!joint||part!=='*'&&part!==(m.material===energy?'Energy':'Armor'))continue;
        box.min.fromArray(b);box.max.fromArray(b,3);local.copy(joint.matrixWorld).invert().multiply(m.matrixWorld);const pos=m.geometry.attributes.position,ids=m.geometry.index.array,keep=[];
        for(let i=0;i<ids.length;i+=3)if(![0,1,2].every(j=>box.containsPoint(p.fromBufferAttribute(pos,ids[i+j]).applyMatrix4(local))))keep.push(ids[i],ids[i+1],ids[i+2]);
        m.geometry.setIndex(keep);
      }
    });
    const {dark}=finish,heat=energy.color,eye=lens(dark?'darkeye':'goldeneye',finish,heat,out.look);
    for(const {joint,part,home,geometry} of finish.gear.parts){
      let parent=model.getObjectByName(joint);
      if(joint==='Gear'){if(!out.wheel){out.wheel=new T.Group();out.wheel.name='Gear';out.wheel.position.fromArray(home);model.getObjectByName('Chest').add(out.wheel)}parent=out.wheel}
      const brow=joint==='Helmet',material=part==='eye'?eye:part==='core'?lens('core',finish,heat,out.look,dark?{HOME:'vec2(0.,2.46)',RAD:'.345',FACES:'16.',DEEP:'vec3(.10,.01,.34)',MID:'vec3(.52,.10,1.35)',HOT:'vec3(.75,1.5,1.7)'}
        :{HOME:brow?'vec2(0.,.325)':'vec2(0.,2.43)',RAD:brow?'.052':'.214',FACES:'12.',DEEP:'vec3(.42,.04,.01)',MID:'vec3(1.35,.36,.04)',HOT:'vec3(1.9,1.35,.62)'}):part==='Energy'?energy:shell;
      const mesh=new T.Mesh(geometry,material);mesh.castShadow=shell.userData.casts&&material===shell;parent.add(mesh);asset.primitives.push({mesh});
    }
  }
  // The eye stays smooth and dark: it is what players watch.
  else if(finish.dark)for(const m of meshes){let up=m;while(up&&up.name!=='Iris')up=up.parent;if(up)m.geometry.setAttribute('wear',new T.BufferAttribute(new Uint8Array(m.geometry.attributes.position.count*2),2,true))}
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
  shell.customProgramCacheKey=()=>'hd-guardian-'+dark;shell.needsUpdate=true;return out;
}
