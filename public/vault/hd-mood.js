// Water, lamp glow and valley mist for the HD map. Looks only: nothing here changes where anyone can walk.
import * as T from '/vendor/three-0.170.0.module.min.js';

const NOISE=`float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}`;
// The stream runs across the lawns and slips under the avenues.
const middle=a=>24.2+.38*Math.sin(a*8+.6)+.20*Math.sin(a*20);
const AVENUE=[2.9,3.4];
// Angles, in three.js axes, where a lawn is wide enough. The vault's terrace takes the northern ones.
function banks(){
  const list=[];
  for(let k=0;k<8;k++){
    let from=k*Math.PI/4+Math.asin((AVENUE[k%2]+.1)/24.2),to=(k+1)*Math.PI/4-Math.asin((AVENUE[(k+1)%2]+.1)/24.2);
    const open=[];for(let i=0;i<=40;i++){const a=from+(to-from)*i/40,x=Math.sin(a)*24.2,z=Math.cos(a)*24.2;if(Math.hypot(Math.max(0,Math.abs(x)-3),26+z)>10.2)open.push(a)}
    if(open.length>6)list.push([open[0],open.at(-1),open[0]>from+.001,open.at(-1)<to-.001]);
  }
  return list;
}
export const BANKS=banks();
export const wet=(x,z)=>{
  let a=Math.atan2(x,z);if(a<0)a+=Math.PI*2;
  return Math.abs(Math.hypot(x,z)-middle(a))<1.0&&BANKS.some(b=>a>b[0]-.01&&a<b[1]+.01);
};

export function water({shared,SKY,AIR,END,grain}){
  const P=[],U=[],K=[],I=[];
  // uv: -1..1 across and metres along; fade: where the stream stops short of an avenue
  function ribbon(from,to,half,y,mid,ends){
    const steps=Math.max(8,Math.ceil((to-from)*24.2/.55)),across=4;
    for(let i=0;i<=steps;i++){
      const a=from+(to-from)*i/steps,r=mid(a),fade=Math.min(ends[0]?i/6:1,ends[1]?(steps-i)/6:1,1);
      for(let j=0;j<=across;j++){const s=j/across*2-1,q=r+s*half;P.push(Math.sin(a)*q,y,Math.cos(a)*q);U.push(s,a*r);K.push(fade)}
      if(i)for(let j=0;j<across;j++){const b=P.length/3-across-1+j,c=b-across-1;I.push(c,c+1,b,c+1,b+1,b)}
    }
  }
  for(const [a,b,x,y] of BANKS)ribbon(a,b,1.3,.028,middle,[x,y]);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setAttribute('fade',new T.Float32BufferAttribute(K,1));g.setIndex(I);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...shared,uGrain:grain},
    vertexShader:`attribute float fade;varying vec2 vUv;varying float vFade;varying vec3 vW;void main(){vUv=uv;vFade=fade;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec2 vUv;varying float vFade;varying vec3 vW;uniform float uTime;uniform vec3 uSun,uSunColor,uUp,uPush[4];uniform sampler2D uGrain;${SKY}${AIR}
      void main(){
        float t=uTime,edge=abs(vUv.x),g1=texture2D(uGrain,vec2(vUv.x*.35,vUv.y*.16-t*.075)).g,g2=texture2D(uGrain,vW.xz*.23+vec2(t*.021,-t*.017)).g,rough=g1+g2;
        // Three crossing waves and the drag of the flow.
        vec2 s=.10*vec2(cos(vW.x*3.1+vW.z*1.3+t*1.7),cos(vW.z*3.7-vW.x*1.1-t*1.9))+.07*vec2(cos(vW.x*7.3-vW.z*4.1-t*3.1),cos(vW.z*8.1+vW.x*3.3+t*2.7))+(vec2(g1,g2)-.45)*.42;
        float ring=0.;
        for(int i=0;i<4;i++){vec2 d=vW.xz-uPush[i].xz;float l=length(d),near=smoothstep(1.5,.1,l)*step(abs(uPush[i].y),.35);s+=d/max(l,.05)*sin(l*13.-t*9.)*.34*near;ring+=near*smoothstep(.72,.98,sin(l*13.-t*9.));}
        vec3 n=normalize(vec3(-s.x,1.,-s.y)),V=normalize(cameraPosition-vW),R=reflect(-V,n);R.y=abs(R.y);
        float f=.05+.95*pow(1.-max(dot(n,V),0.),4.),shore=1.-smoothstep(.62,.80,edge+(rough-.9)*.45),deep=smoothstep(.75,.15,edge);
        vec3 light=uSunColor*.42+uUp*.5,bed=mix(vec3(.17,.34,.30),vec3(.02,.17,.22),deep)*light;
        vec3 c=mix(bed,skyAt(R,2.)*1.05,clamp(f,0.,.85))+uSunColor*pow(max(dot(n,normalize(uSun+V)),0.),240.)*1.6;
        float foam=smoothstep(.10,.0,abs(shore-.55)-.14)*smoothstep(.86,1.16,rough)*.7+ring*.45+smoothstep(1.24,1.40,rough)*.3;
        c=mix(c,light*vec3(.95,1.,1.),clamp(foam,0.,.85));
        // Wet earth just outside the waterline.
        float mud=(1.-smoothstep(.74,1.,edge))*(1.-shore);
        float a=max(shore*mix(.62,.92,max(deep,f)),foam);c=mix(vec3(.055,.045,.03)*light,c,clamp(a/max(a+mud*.55,.001),0.,1.));
        gl_FragColor=vec4(air(c,vW),clamp(a+mud*.55*(1.-a),0.,1.)*vFade);${END}
      }`});
  const mesh=new T.Mesh(g,m);mesh.renderOrder=1;mesh.name='hd-water';return mesh;
}

// Lamps, in each area's own axes: [x,y,z,size]
export const GLOW={court:0xff9d45,vault:0xffa548,verdant:0x7dffac,astral:0xff8fd6,glacier:0x86dcff,inferno:0xff6a26};
export function lampsOf(area,site=0){
  const list=[];
  if(area==='vault'){for(const s of [-1,1])for(const t of [-1,1])list.push([s*15.75+t*2.95,4.88,-29.15,1.5])}
  else if(area==='court'){for(let k=0;k<4;k++){const c=Math.cos(k*Math.PI/2),s=Math.sin(k*Math.PI/2);for(const [x,y,h,size] of [[1.85,12.7,1.69,1.5],[-1.85,12.7,1.69,1.5],[2.32,14.95,2.78,2.1],[-2.32,14.95,2.78,2.1]]){const X=x*c-y*s,Y=x*s+y*c;list.push([X,h,-Y,size])}}}
  else{const a=-3*Math.PI/4,c=Math.cos(a),s=Math.sin(a);for(const [x,y] of [[4.9,7.6],[-4.9,7.6],[4.6,-9.6],[-4.6,-9.6]])list.push([31+x*c-y*s,2.14,31-(x*s+y*c),1.9])}
  return list;
}
const quads=(rows,sizes)=>{
  const q=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  let at=0;for(const [name,n] of sizes){g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(r=>r.slice(at,at+n))),n));at+=n}
  g.instanceCount=rows.length;return g;
};
export function glow(area,uLamp){
  const color=new T.Color(GLOW[area]),m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uLamp,tint:{value:color}},
    vertexShader:`attribute vec4 at;varying vec2 vUv;varying float vA;void main(){vUv=uv*2.-1.;vec4 v=viewMatrix*modelMatrix*vec4(at.xyz,1.);float d=length(v.xyz);v.xyz*=1.-.35/max(d,.6);v.xy+=position.xy*at.w;vA=smoothstep(1.,3.5,d)*(1.-smoothstep(38.,70.,d));gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 vUv;varying float vA;uniform float uLamp;uniform vec3 tint;void main(){float r=length(vUv);float g=pow(max(1.-r,0.),2.6);gl_FragColor=vec4(tint*g*vA*(.30+.42*uLamp),1.);}`});
  const mesh=new T.Mesh(quads(lampsOf(area),[['at',4]]),m);mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='hd-glow';return mesh;
}

// A sea of soft cloud below the islands, drifting round the arena, with thinner wisps at rim height.
export function mist({shared,END,small}){
  const rows=[],n=small?26:40;let seed=7;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let i=0;i<n;i++){const a=i*2.39996+rnd()*.3,r=38+30*Math.sqrt((i+.5)/n)+rnd()*4;rows.push([Math.sin(a)*r,-15-rnd()*6,Math.cos(a)*r,26+rnd()*14,.40+rnd()*.12,.62+rnd()*.2,rnd()*40])}
  for(let i=0;i<8;i++){const a=(Math.floor(i/2)+.5+(i%2?.19:-.19)+.5)*Math.PI/2,r=47+rnd()*8;rows.push([Math.sin(a)*r,-4.5-rnd()*3,Math.cos(a)*r,17+rnd()*7,.34,.42,rnd()*40])}
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...shared},
    vertexShader:`attribute vec3 at;attribute vec4 form;uniform float uTime;varying vec2 vUv,vSeed;varying float vA,vUp;void main(){float a=uTime*.0035;vec3 p=at;p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p.y+=sin(uTime*.11+form.w)*.5;vec4 v=viewMatrix*vec4(p,1.);float d=length(v.xyz);v.xy+=position.xy*form.x*vec2(1.,form.y);vUv=uv*2.-1.;vSeed=vec2(form.w,form.w*1.7);vUp=uv.y;vA=form.z*smoothstep(9.,24.,d);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 vUv,vSeed;varying float vA,vUp;uniform float uTime;uniform vec3 uSunColor,uUp,uAir;${NOISE}
      void main(){
        float r=dot(vUv,vUv);if(r>1.)discard;vec2 q=vUv*vec2(2.3,1.5)+vSeed+vec2(uTime*.02,0.);
        float d=noise(q)*.55+noise(q*2.3+3.1)*.30+noise(q*5.1)*.15,a=smoothstep(.16,.78,d*(1.-r*r)+.32*(1.-r)-.10)*(1.-r)*1.25;
        vec3 c=mix(uAir*.92+uUp*.10,uAir+uSunColor*.17,clamp(vUp*.7+d*.6-.15,0.,1.));
        gl_FragColor=vec4(c,clamp(a*vA,0.,.9));${END}
      }`});
  const mesh=new T.Mesh(quads(rows,[['at',3],['form',4]]),m);mesh.frustumCulled=false;mesh.renderOrder=3;mesh.name='hd-mist';return mesh;
}
