// The HD map. Same floor plan and rules as the classic one: only what you see changes.
// Sun and sky were baked apart (tools/vault/hd), so each pixel recolours them for the time of
// day and lets moving players add their own shadows on top.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {loaded} from './hd-choice.js';
import {FAR,lighter,parts,unpackFar} from './hd-far.js';
import {AREAS,CARDS,MARKS,SKY as PANO,far,finished,lightsOf,pack as geometry,picture,small} from './hd-files.js';
import {gemstones,greatDiamond,guardianFinish,starGlobe,moltenRock} from './hd-treasure.js';
import {GLOW,glow,mist,water,wet} from './hd-mood.js';

const UNIT=1/512;
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};

export function hdWorld({scene,world,groups,renderer,uniforms,sunDir,limited,phone,sky,reflect}){
  const map=async(name,{color=false,tile=true,flip=false,aniso=1}={})=>{
    const t=new T.Texture(await picture(name));
    if(color)t.colorSpace=T.SRGBColorSpace;if(tile)t.wrapS=t.wrapT=T.RepeatWrapping;
    t.flipY=flip;t.anisotropy=aniso;t.needsUpdate=true;return t;
  };
  const shared={uTime:uniforms.time,uSun:{value:sunDir},uSunColor:{value:new T.Color()},uUp:{value:new T.Color()},uDown:{value:new T.Color()},uAir:{value:new T.Color()},uTone:{value:new T.Color(1,1,1)},
    uSky:{value:null},moss:{value:null},uEye:uniforms.eye,uSight:uniforms.sight,uLamp:{value:.5},uPush:{value:Array.from({length:4},()=>new T.Vector3(0,-9,0))}};
  const SKY=`uniform sampler2D uSky;uniform vec3 uTone;vec3 skyAt(vec3 d,float lod){return textureLod(uSky,vec2(atan(d.x,-d.z)*.1591549+.5,asin(clamp(d.y,-1.,1.))*.3183099+.5),lod).rgb*uTone;}`;
  const AIR=`uniform vec3 uAir;vec3 air(vec3 c,vec3 p){vec3 q=p-cameraPosition;float far=length(q);float low=smoothstep(-5.,-24.,p.y);
    // Haze with distance, and mist that thickens down in the valley.
    return mix(c,uAir+uSunColor*.10*pow(max(dot(q/far,uSun),0.),4.),1.-exp(-max(far-9.,0.)*.0052)*(1.-.80*low));}`;
  const END=`
    gl_FragColor.rgb=max(vec3(0.),mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1))),gl_FragColor.rgb,1.14));gl_FragColor.rgb*=gl_FragColor.rgb/(gl_FragColor.rgb+.022);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;
  // Shadows of players, chests and moving landmarks fall over the baked light.
  const LIT=`#include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
  `;
  const uniformsFor=extra=>Object.assign(T.UniformsUtils.clone(T.UniformsLib.lights),shared,extra);
  function surface(kind,{lamp=null,glow=0xff9d45,map=null,bumpMap=null,bump=1,a=null,b=null,pick=null,ice=false,ash=false,cliff=false,cut=true,spun=false,range=6}={}){
    const m=new T.ShaderMaterial({lights:true,vertexColors:true,
      defines:{[kind.toUpperCase()]:1,...(map&&{MAP:1}),...(map&&!limited&&{BUMP:1}),...(a&&{BAKED:1}),...(lamp&&{LAMP:1}),...(spun&&{SPUN:1}),...(b&&{FOUR:1}),...(ice&&{ICE:1}),...(ash&&{ASH:1}),...(cliff&&{CLIFF:1}),ROCKY:cliff?'true':'false',...(cut&&{CUT:1}),...(limited&&{LEAN:1})},
      uniforms:uniformsFor({map:{value:map},bumpMap:{value:bumpMap},lampMap:{value:lamp},uGlow:{value:new T.Color(glow).multiplyScalar(b||glow===GLOW.vault?1:1.9)},lightA:{value:a},lightB:{value:b},uPick:pick||{value:new T.Vector4(1,0,0,0)},uBump:{value:bump}}),
      vertexShader:`attribute vec2 uv1;varying vec2 vUv,vL;varying vec3 vW,vN,vC;
        #include <common>
        #include <shadowmap_pars_vertex>
        void main(){
          vUv=uv*16.;vL=uv1*.5*(65534./65535.)+.5;vC=color.rgb*color.rgb;
          vec4 worldPosition=modelMatrix*vec4(position,1.);vW=worldPosition.xyz;vN=mat3(modelMatrix)*normal;
          vec3 transformedNormal=normalize(normalMatrix*normal);
          #include <shadowmap_vertex>
          gl_Position=projectionMatrix*viewMatrix*worldPosition;
        }`,
      fragmentShader:LIT+`varying vec2 vUv,vL;varying vec3 vW,vN,vC;uniform sampler2D map,bumpMap,lightA,lightB,moss,lampMap;uniform vec3 uGlow;uniform float uLamp;uniform vec3 uSun,uSunColor,uUp,uDown,uEye,uSight;uniform vec4 uPick;uniform float uBump,uTime;${SKY}${AIR}
        void main(){
          #ifdef CUT
            vec3 toPiece=vW-uEye;float along=clamp(dot(toPiece,uSight)/max(.001,dot(uSight,uSight)),0.,1.),clearance=length(toPiece-uSight*along);
            if(clearance<1.05&&vW.y>.35&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(.5,1.05,clearance))discard;
          #endif
          vec3 N=normalize(vN),V=normalize(cameraPosition-vW),c=vC,n=N;float up=N.y,ao=.75,sun=max(dot(N,uSun),0.),worn=0.;
          #ifdef BAKED
            vec3 A=texture2D(lightA,vL).rgb;
            #ifdef FOUR
              vec3 B=texture2D(lightB,vL).rgb;sun=dot(vec4(A,B.b),uPick);ao=B.r;worn=B.g;
            #else
              sun=A.r;ao=A.g;worn=A.b;
            #endif
            sun*=sun;ao*=ao;
            #ifdef SPUN
              sun=max(dot(N,uSun),0.)*smoothstep(.15,.6,ao); // these turn, so their sun cannot be baked
            #endif
            #ifdef FOUR
              ao=ao*.9+.1;
            #endif
          #endif
          sun*=getShadowMask();float lit=smoothstep(.10,.45,sun),gloss=0.,wet=0.,green=0.;
          float big=.5+.26*sin(vW.x*.71+1.4*sin(vW.z*.53))+.24*sin(vW.z*.63+1.3*sin(vW.x*.47)+vW.y);
          vec2 slope=vec2(0.);float grain=.5;
          #ifdef MAP
            #ifdef TURF
              vec2 st=vW.xz*.55;
            #else
              vec2 st=vUv;
            #endif
            vec3 t=texture2D(map,st).rgb;
            #ifdef BUMP
              vec3 h=texture2D(bumpMap,st).rgb;slope=(h.rg*2.-1.)*uBump;grain=h.b;
            #endif
            c*=t;
          #endif
          #ifdef CLIFF
            // Layered rock: wavy bands, dark cracks, moss on the ledges and up near the lawns.
            float split=vL.x*2.-1.,band=vW.y*1.15+1.1*big+.5*sin(vW.x*.33+vW.z*.41),layer=.5+.5*sin(band*2.1),thin=.5+.5*sin(band*7.3+grain*2.);
            float cover=smoothstep(-13.,-1.,vW.y);
            c*=1.55*mix(vec3(.74,.70,.78),vec3(1.16,1.05,.94),layer*.75+thin*.25)*(.78+.44*grain);ao=(.62+.40*smoothstep(-20.,-1.,vW.y)+.16*up)*(1.-.60*split);
            #if !defined(ICE) && !defined(ASH)
              float mossy=smoothstep(.62,.88,max(up,0.)*.62+cover*.34+big*.26+grain*.16-split*.25);
            #endif
          #endif
          #ifdef STONE
            float edge=worn*smoothstep(.25,.7,ao);
            float plaza=length(vW.xz);green=smoothstep(.70,.90,(1.-ao)*.58+max(up,0.)*.04+big*.44+grain*.18-clamp(vW.y,0.,5.)*.03-.20*smoothstep(17.5,15.,plaza)-.24*smoothstep(-17.,-18.5,vW.z)*step(abs(vW.x),13.)*step(plaza,31.)-.30*smoothstep(.1,.25,vC.b-vC.r));
            c*=mix(vec3(1.),vec3(.62,.54,.50),smoothstep(.45,1.,1.-ao)*.6);c*=mix(vec3(1.10,1.04,.96),vec3(.82,.78,.82),big);c=mix(c,c*1.22+.07,edge*.8*(1.-green));gloss=.12+edge*.12;
            #if defined(ICE) || defined(ASH)
              green=0.;
            #endif
            #if !defined(ICE) && !defined(LEAN)
              wet=smoothstep(.36,.20,big+grain*.14)*smoothstep(.97,.99,up)*(1.-smoothstep(.1,.4,vW.y));c*=1.-.36*wet;slope*=1.-.95*wet;
            #endif
          #endif
          #ifdef CLIFF
            green=0.;wet=0.;gloss=.10;
            #if !defined(ICE) && !defined(ASH)
              green=mossy;
            #endif
          #endif
          #ifdef TURF
            #ifdef ICE
              c=vec3(.80,.88,.96)*(.86+.22*grain);slope*=.45;gloss=.25;
            #elif defined(ASH)
              c=mix(vec3(.17,.085,.07),vec3(.30,.13,.075),big)*(.55+.9*grain);
            #else
              c*=mix(vec3(.80,.86,.52),vec3(1.12,1.16,.62),big);c=mix(c,vec3(.23,.15,.10)*(.6+grain),smoothstep(.55,.9,(1.-ao)*.7+grain*.2));
            #endif
          #endif
          #ifdef BARK
            green=smoothstep(.55,.75,max(up,0.)*.35+big*.40+(1.-ao)*.30);c=mix(vec3(dot(c,vec3(.33))),c,.62)*1.3;
            #if defined(ICE) || defined(ASH)
              green=0.;
            #endif
          #endif
          if(green>.01)c=mix(c,texture2D(moss,ROCKY||vW.y>.3?vUv*1.7:vW.xz*.8).rgb*vec3(1.,1.05,.7),green);
          #ifdef ICE
            float frost=smoothstep(.35,.9,up)*(.45+.55*smoothstep(.3,.7,big));
            #ifndef GOLD
              c=mix(c,vec3(.84,.91,.98),frost*.72);
            #endif
          #endif
          #ifdef BUMP
            #ifdef TURF
              n=normalize(N+vec3(slope.x,0.,-slope.y)*.8);
            #else
              vec3 dx=dFdx(vW),dy=dFdy(vW);vec2 ux=dFdx(vUv),uy=dFdy(vUv);vec3 p1=cross(dy,N),p2=cross(N,dx),tx=p1*ux.x+p2*uy.x,ty=p1*ux.y+p2*uy.y;n=normalize(N+(tx*slope.x+ty*slope.y)*inversesqrt(max(max(dot(tx,tx),dot(ty,ty)),1e-12))*(1.+.5*green));
            #endif
          #endif
          float bent=clamp((.32+max(dot(n,uSun),0.))/(.32+max(dot(N,uSun),0.)),.3,1.8);
          vec3 fill=mix(uDown,uUp,n.y*.5+.5)*ao*(.82+.18*n.y+.5*(n.y-N.y)),L=uSunColor*sun*bent+fill;
          #ifdef LAMP
            float lamp=texture2D(lampMap,vL).r;lamp*=lamp;L+=uGlow*lamp*uLamp*5.*(.8+.2*n.y);
          #endif
          vec3 o=c*L;
          // Sunlight coming off warm stone fills the shade beside it.
          o+=c*uSunColor*uDown*ao*(1.-lit)*.10;
          #if defined(CLIFF) && defined(ASH)
            o+=vec3(2.4,.52,.07)*smoothstep(.35,.95,split)*(.55+.45*sin(uTime*.7+vW.y*.8+vW.x*.5));
          #endif
          vec3 H=normalize(uSun+V);float seen=clamp(sun*.5+ao*.75,.08,1.);
          #ifdef GOLD
            float dull=smoothstep(.35,.95,(1.-ao)*.8+big*.35);c*=mix(1.,.5,dull);vec3 R=reflect(-V,n);float f=pow(1.-max(dot(n,V),0.),4.);
            o=c*L*.32+mix(vec3(1.),vec3(1.6),f)*c*skyAt(R,mix(3.,5.5,dull))*seen*1.9+c*uSunColor*lit*(pow(max(dot(n,H),0.),mix(150.,24.,dull))*mix(4.,.8,dull)+.2*max(dot(n,uSun),0.));
          #elif defined(ENAMEL)
            vec3 R=reflect(-V,n);float f=.045+.80*pow(1.-max(dot(n,V),0.),4.);c*=.66+.12*big;
            o=c*L+skyAt(R,3.5)*f*seen+uSunColor*lit*(pow(max(dot(n,H),0.),260.)*.45+pow(max(dot(n,H),0.),30.)*.05);
          #elif defined(CLOTH)
            o=c*L*(.94+.12*big);
          #else
            o+=uSunColor*lit*pow(max(dot(n,H),0.),22.)*gloss*(1.-green);
            if(wet>.01){vec3 R=reflect(-V,n);R.y=abs(R.y);float f=.04+.96*pow(1.-max(dot(n,V),0.),4.);o+=wet*(f*skyAt(R,2.5)*(.35+.65*seen)*1.2+uSunColor*lit*pow(max(dot(n,H),0.),420.)*5.);}
          #endif
          gl_FragColor=vec4(air(o,vW),1.);${END}
        }`});
    return m;
  }
  const crystal=new T.ShaderMaterial({vertexColors:true,uniforms:shared,vertexShader:`varying vec3 vW,vN,vC;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=color.rgb*color.rgb;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 vW,vN,vC;uniform vec3 uSun,uSunColor;uniform float uTime;${SKY}${AIR}void main(){
      vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float nv=max(dot(N,V),0.),f=pow(1.-nv,3.),warm=step(1.6,vC.r/max(vC.b,.01));vec3 q=(vW-V*.35)*4.5+N*1.7;float vein=sin(q.x+sin(q.y*1.7+q.z))*sin(q.z*1.3+sin(q.x*.8))*.5+.5,thru=pow(max(dot(-V,uSun),0.),2.);
      vec3 inner=mix(vC*vC,vC,.35)*mix(1.5,.72,smoothstep(.1,.9,nv))*(.75+.5*vein),sheen=mix(mix(vC,vec3(1.),.25),vec3(1.,.55,.18),warm);
      vec3 o=inner*(.62+.75*max(dot(N,uSun),0.)+1.1*thru)+sheen*(pow(vein,5.)*.4+f*.8+warm*1.3+(1.-warm)*.18*smoothstep(1.3,.0,vW.y))*(.88+.12*sin(uTime*1.4+vW.x))+skyAt(reflect(-V,N),2.)*(.05+.55*f)+uSunColor*pow(max(dot(N,normalize(uSun+V)),0.),90.);
      o=mix(o,vec3(1.45,.24,.012)*(.70+.55*vein+.12*sin(uTime*2.3+vW.x*2.)),step(40.,vC.r/max(vC.b,.01))); // coals
      gl_FragColor=vec4(air(o,vW),1.);${END}}`});

  // ---- plants ----
  const fans=new Map(),geometries={};
  function shape(P,N,U,I){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g}
  function tuft(n,h,w){
    const P=[],N=[],U=[],I=[];
    for(let k=0;k<n;k++){
      const a=k*2.4+.3,r=.05+.05*(k%3),lean=.1+.16*((k*.618)%1),H=h*(.65+.5*((k*.377)%1)),dx=Math.cos(a),dz=Math.sin(a),x=dx*r,z=dz*r,b=P.length/3;
      for(const [t,q] of [[0,1],[.55,.7]])for(const s of [-1,1]){P.push(x-dz*w*q*s+dx*lean*t*t,H*t,z+dx*w*q*s+dz*lean*t*t);N.push(dx*.3,1,dz*.3);U.push(0,t)}
      P.push(x+dx*lean,H,z+dz*lean);N.push(dx*.3,1,dz*.3);U.push(0,1);I.push(b,b+1,b+2,b+1,b+3,b+2,b+2,b+3,b+4);
    }
    return shape(P,N,U,I);
  }
  function cross(w,h,n){
    const P=[],N=[],U=[],I=[];
    for(let k=0;k<n;k++){const a=k*Math.PI/n,c=Math.cos(a)*w/2,s=Math.sin(a)*w/2,b=P.length/3;P.push(-c,0,-s,c,0,s,c,h,s,-c,h,-s);for(let i=0;i<4;i++)N.push(0,1,0);U.push(0,0,1,0,1,1,0,1);I.push(b,b+1,b+2,b,b+2,b+3)}
    return shape(P,N,U,I);
  }
  // Cards bent along their length, round a trunk: rows of [how many, height, length, width, rise, droop].
  function crown(rows,bends){
    const P=[],N=[],U=[],I=[];
    for(const [n,up,long,wide,rise,droop,turn] of rows)for(let k=0;k<n;k++){
      const a=(k+turn)*Math.PI*2/n,c=Math.cos(a),s=Math.sin(a),q=.9+.2*((k*.618+turn)%1),b=P.length/3;
      for(let i=0;i<=bends;i++){const t=i/bends,r=long*q*(t-.12*t*t*Math.abs(droop)*2),y=up+long*q*(rise*t-droop*t*t);
        for(const e of [-1,0,1]){P.push(c*r-s*e*wide/2,y-Math.abs(e)*wide*.20,s*r+c*e*wide/2);N.push(c*.35-s*e*.5,1,s*.35+c*e*.5);U.push(e*.5+.5,t)}
        if(i)for(let e=0;e<2;e++){const v=b+i*3+e;I.push(v-3,v,v-2,v-2,v,v+1)}}
    }
    return shape(P,N,U,I);
  }
  function daisy(heads,size,tall){
    const P=[],N=[],U=[],I=[];
    for(let f=0;f<heads;f++){
      const ox=[0,.13,-.1][f],oz=[.05,-.08,-.1][f],h=[.34,.26,.22][f]*tall;
      for(let k=0;k<6;k++){const a=k*Math.PI/3,b=P.length/3;P.push(ox,h,oz);for(const d of [-.42,.42])P.push(ox+Math.cos(a+d)*size,h+size*.35,oz+Math.sin(a+d)*size);N.push(0,1,0,0,1,0,0,1,0);U.push(0,.55,0,1,0,1);I.push(b,b+1,b+2)}
    }
    return shape(P,N,U,I);
  }
  geometries.cup=(()=>{const g=new T.PlaneGeometry(1,1,small?1:2,small?1:2),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,-.55*(p.getX(i)**2+p.getY(i)**2));g.computeVertexNormals();return g})();
  geometries.tuft=tuft(small?6:9,.34,small?.015:.012);geometries.fern=cross(1.15,.95,3);geometries.daisy=daisy(3,.062,1);geometries.bloom=daisy(2,.085,1.35);geometries.petal=new T.PlaneGeometry(1,1.25);
  geometries.palm=crown([[5,0,.82,.36,1.05,.75,.1],[7,0,1,.42,.72,1.0,.4],[7,-.01,1.02,.42,.36,1.05,.0],[6,-.03,.88,.38,.02,.95,.5]],small?5:7);
  geometries.fir=crown(Array.from({length:9},(_,i)=>{const t=i/8;return [Math.round(9-4*t),.17+.70*t,.345*(1-t)**.85+.055,.24*(1-t)+.07,.05,.42+.25*t,i*.37]}).concat([[4,.90,.10,.06,.75,.1,.2]]),2);
  const KIND={
    leaf:{g:'cup',map:'leaf',sway:.03,back:.7,tint:[0xffffff,0xe8f5c0,0xc9e29a],shine:1.15,loose:1},blossom:{g:'cup',map:'blossom',sway:.035,back:1,tint:[0xffffff,0xfff2f6,0xffe2ec],shine:1.3,loose:1},maple:{g:'cup',map:'maple',sway:.035,back:1,tint:[0xffffff,0xffd9b0,0xff9c80],shine:1.2,loose:1},
    palm:{g:'palm',map:'palm',up:1,sway:.0022,back:.6,tint:[0xe4ecd0],shine:1},fir:{g:'fir',map:'fir',up:1,sway:.0008,back:.3,tint:[0xffffff],shine:1.05},
    ivy:{g:'cup',map:'ivy',sway:.012,back:.4,tint:[0xffffff,0xf4ffd8,0xd8f0d0]},fern:{g:'fern',map:'fern',up:1,sway:.05,back:.5,tint:[0xe0e4a8,0xc6d89c]},
    grass:{g:'tuft',up:1,sway:.1,back:.55,tint:[0x7fae3c,0x6f9c38,0x9dbb4c,0x5d8c34],near:small?15:26},flower:{g:'daisy',up:1,sway:.08,back:.4,tint:[0xffffff,0xd9a5ff,0xffd76a,0xffa3cf],shine:1.2,near:30},
    bloom:{g:'bloom',up:1,sway:.06,back:.4,tint:[0xff5d86,0xffffff,0xffb43d,0xff86b8,0xd13a6a],shine:1.15},petal:{g:'petal',back:.3,tint:[0xffa9ca,0xffc7dc,0xf58fb8],near:30}
  };
  const ROOTS={astral:{grass:[0x9a9a4c,0x86a04a,0xb49a62]},glacier:{grass:[0xc9e3ee,0xa9cbdc,0xe6f4fa],fern:[0xbfe0e6,0xe2f3f5],petal:[0xffffff]},inferno:{grass:[0xc07a30,0xa85a28,0xd89a40],fern:[0xd89a50,0xb86a38],flower:[0xff7a3c,0xffc04a],petal:[0xd8481c,0xf0742c]},verdant:{petal:[0xbfd86a,0x9fc050]},court:{}};
  const sifts=[];
  const PICK=[0,1,2,3].map(i=>new T.Vector4(+(i===0),+(i===1),+(i===2),+(i===3)));
  function field(kind,area,pack,cards,parent,pick){
    const spec=KIND[kind],{n:all,q,b}=pack.plants[kind],share=small?({grass:.62,leaf:.7,blossom:.7,maple:.7,petal:.5,flower:.8}[kind]||1):1,n=Math.floor(all*share),source=geometries[spec.g],g=new T.InstancedBufferGeometry();
    g.index=source.index;for(const k in source.attributes)g.setAttribute(k,source.attributes[k]);
    // A thinned crown needs slightly larger leaves.
    const at=new Float32Array(n*4),nose=new Float32Array(n*4),hue=new Uint8Array(n*4),light=new Uint8Array(n*4),color=new T.Color(),tints=(ROOTS[area]?.[kind]||spec.tint),grow=spec.g==='cup'?share**-.4:1,middle=new T.Vector3(),low=new T.Vector3(1e3,1e3,1e3),high=low.clone().negate();
    for(let i=0;i<n;i++){
      const j=Math.floor(i/share),x=q[j*6]*UNIT,y=q[j*6+1]*UNIT,z=q[j*6+2]*UNIT,drowned=area==='court'&&y<.4&&kind!=='ivy'&&wet(x,z);at.set([x,y,z,drowned?0:(q[j*6+3]&65535)/8192*grow],i*4);low.min(middle.set(x,y,z));high.max(middle);
      nose.set([(b[j*8]-128)/127,(b[j*8+1]-128)/127,(b[j*8+2]-128)/127,q[j*6+4]/4096],i*4);
      color.setHex(tints[i%tints.length]);const v=.84+.16*((i*.618)%1);hue.set([Math.sqrt(color.r*v)*255,Math.sqrt(color.g*v)*255,Math.sqrt(color.b*v)*255,b[j*8+3]],i*4);light.set(b.subarray(j*8+4,j*8+8),i*4);
      if(kind==='fir'){light.fill(185,i*4,i*4+4);hue[i*4+3]=200} // its light was measured down inside the trunk
    }
    g.setAttribute('at',new T.InstancedBufferAttribute(at,4));g.setAttribute('nose',new T.InstancedBufferAttribute(nose,4));g.setAttribute('hue',new T.InstancedBufferAttribute(hue,4,true));g.setAttribute('sunny',new T.InstancedBufferAttribute(light,4,true));g.instanceCount=n;
    g.boundingSphere=new T.Sphere(low.clone().add(high).multiplyScalar(.5),low.distanceTo(high)/2+1);
    const texture=spec.map&&cards[spec.map];
    const m=new T.ShaderMaterial({side:T.DoubleSide,defines:{...(texture&&{MAP:1}),...(spec.up&&{UP:1}),...(spec.loose&&{LOOSE:1})},uniforms:{...shared,map:{value:texture||null},uPick:pick},
      vertexShader:`attribute vec4 at,nose,hue,sunny;varying vec2 vUv,vL;varying vec3 vN,vC,vP;uniform float uTime;uniform vec3 uPush[4];uniform vec4 uPick;
        void main(){
          vUv=uv;vec3 root=(modelMatrix*vec4(at.xyz,1.)).xyz;mat3 turn=mat3(modelMatrix);vec3 n=normalize(turn*nose.xyz);float s=sin(nose.w),c=cos(nose.w);vec3 p=position,nn=normal;float gust=sin(uTime*1.1+root.x*.5+root.z*.35)*.6+sin(uTime*2.7+root.x*1.3+root.z)*.4;
          #ifdef UP
            p.xz=mat2(c,s,-s,c)*p.xz;nn.xz=mat2(c,s,-s,c)*nn.xz;p*=at.w;${spec.near?`p*=1.-smoothstep(${(spec.near*.7).toFixed(1)},${spec.near.toFixed(1)},distance(root,cameraPosition));`:''}
            p.xz+=vec2(.8,.5)*gust*p.y*p.y*${((spec.sway||0)*6).toFixed(3)};
            for(int i=0;i<4;i++){vec2 away=root.xz+p.xz-uPush[i].xz;float near=smoothstep(.75,.0,length(away))*step(abs(root.y-uPush[i].y),.7);p.xz+=normalize(away+.001)*near*p.y*.9;p.y*=1.-near*.55;}
            p+=root;
          #else
            #ifdef LOOSE
              n=normalize(n+.95*normalize(vec3(sin(at.x*91.7+at.z*37.1),cos(at.y*83.3+at.x*51.9),sin(at.z*71.3+at.y*29.7))+.001));
            #endif
            vec3 t=normalize(cross(abs(n.y)>.9?vec3(1.,0.,0.):vec3(0.,1.,0.),n)),b=cross(n,t);p.xy=mat2(c,s,-s,c)*p.xy;p=root+(t*p.x+b*p.y+n*p.z)*at.w+(t*.7+b*.4)*gust*${(spec.sway||0).toFixed(3)};nn=normalize(t*nn.x+b*nn.y+n*nn.z);nn=normalize(nn*.30+turn*nose.xyz);
          #endif
          vN=nn;vC=hue.rgb*hue.rgb;vL=vec2(dot(sunny,uPick),hue.a);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying vec2 vUv,vL;varying vec3 vN,vC,vP;uniform sampler2D map;uniform vec3 uSun,uSunColor,uUp,uDown,uEye,uSight;${AIR}
        void main(){
          vec3 toPiece=vP-uEye;float along=clamp(dot(toPiece,uSight)/max(.001,dot(uSight,uSight)),0.,1.);
          if(vP.y>1.2&&length(toPiece-uSight*along)<.9)discard;
          vec3 c=vC;
          #ifdef MAP
            vec4 t=texture2D(map,vUv);if(t.a<.45)discard;c*=t.rgb;
          #else
            c*=mix(.45,1.15,vUv.y);
          #endif
          float d=dot(normalize(vN),uSun);vec3 v=normalize(cameraPosition-vP);float thru=pow(max(dot(-v,uSun),0.),3.);
          vec3 l=uSunColor*vL.x*(max(d,0.)*.85+${(spec.back||.4).toFixed(2)}*(.16+max(-d,0.)*.32+thru*.9))+mix(uDown,uUp,vN.y*.5+.5)*(.34+.75*vL.y);
          gl_FragColor=vec4(air(c*l*${(spec.shine||1).toFixed(2)},vP),1.);${END}
        }`});
    const mesh=new T.Mesh(g,m);mesh.renderOrder=2;parent.add(mesh);
    // Small plants shrink to nothing with distance. Past that, leave them out: refilled as the camera travels.
    if(!spec.near)return;
    const all4=[at,nose,hue,light].map(a=>a.slice()),names=['at','nose','hue','sunny'],from=new T.Vector3(1e6,0,0),eye=new T.Vector3(),back=new T.Matrix4(),reach=(spec.near+2)**2;let was;
    for(const k of names)g.attributes[k].setUsage(T.DynamicDrawUsage);
    sifts.push(camera=>{
      const w=mesh.matrixWorld.elements,spot=w[12]+w[14]*7.3+w[0]*91; // gardens are dealt to new corners each match
      if(spot===was&&from.distanceToSquared(camera.position)<2.2)return;was=spot;from.copy(camera.position);
      eye.copy(from).applyMatrix4(back.copy(mesh.matrixWorld).invert());let k=0;const P=all4[0];
      for(let i=0;i<n;i++){
        const j=i*4;if((P[j]-eye.x)**2+(P[j+1]-eye.y)**2+(P[j+2]-eye.z)**2>reach)continue;
        for(let a=0;a<4;a++){const to=g.attributes[names[a]].array,src=all4[a];for(let c=0;c<4;c++)to[k*4+c]=src[j+c]}
        k++;
      }
      g.instanceCount=k;mesh.visible=k>0;
      if(k)for(const a of names){const b=g.attributes[a];b.clearUpdateRanges();b.addUpdateRange(0,k*4);b.needsUpdate=true}
    });
  }

  // Nearest first across all materials: what is hidden never gets shaded. The picture is the same.
  renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||a.z-b.z||a.id-b.id);
  let built;const vault=new Promise(r=>built=r);const marked=[],marks=AREAS.map((_,i)=>new Promise(r=>marked[i]=r));
  const weight=lighter(T,renderer,UNIT,shared.uSight),distant={};
  let ready;const picks=AREAS.map(()=>({value:PICK[0]}));
  const grain={value:new T.DataTexture(new Uint8Array([170,165,155,255]),1,1)};grain.value.colorSpace=T.SRGBColorSpace;grain.value.needsUpdate=true;
  const lens=new T.PerspectiveCamera(),turn=()=>new Promise(r=>setTimeout(r));
  // Hand pictures to the graphics chip in small bites, so the game keeps moving.
  // On a slow phone a pause costs a whole slow frame, so work at least as long as the last pause took.
  let since=performance.now(),pause=30;const rest=async()=>{const from=performance.now();if(from-since<pause)return;await turn();since=performance.now();pause=Math.max(30,since-from)};
  const upload=async t=>{if(!t)return;await rest();renderer.initTexture(t)};
  async function install(){
    const bumps=name=>limited?null:map(name); // lean shading does not use them
    const light=name=>map(name,{tile:false,flip:true,aniso:2});
    const tiles=Promise.all([map('stone',{color:true,aniso:small?2:4}),bumps('stone-n'),map('moss',{color:true,aniso:2}),bumps('moss-n'),map('bark',{color:true}),bumps('bark-n')]),leaves=Promise.all(CARDS.map(n=>map(n,{color:true,tile:false,flip:true}))),sky2=map(PANO,{color:true,flip:true});
    for(const p of [tiles,leaves,sky2])p.catch(()=>{});
    const [stone,stoneN,moss,mossN,bark,barkN]=await tiles,cards=Object.fromEntries(CARDS.map((n,i)=>[n,null])),drawn=await leaves;CARDS.forEach((n,i)=>cards[n]=drawn[i]);
    const pano=await sky2;pano.wrapT=T.ClampToEdgeWrapping;shared.uSky.value=pano;shared.moss.value=moss;
    for(const t of [stone,stoneN,moss,mossN,bark,barkN,pano,...drawn])await upload(t);
    grain.value=stone;
    // Each area appears as soon as it is complete, the court first.
    async function area(name,i,mark=false){
      const [pack,lamp,a,b=null]=await Promise.all([geometry(name),light(name+'-l').then(t=>{t.format=T.RedFormat;return t}),...lightsOf(name).map(light)]),parent=i<0?world:groups[i],pick=i<0?{value:PICK[0]}:picks[i],look={a,b,lamp,glow:GLOW[name.replace('-mark','')],pick,cut:name!=='vault',ice:name.startsWith('glacier'),ash:name.startsWith('inferno')},made=new T.Group();
      await upload(lamp);await upload(a);if(b)await upload(b);
      const cloth={stone:{map:stone,bumpMap:stoneN},bark:{map:bark,bumpMap:barkN,bump:1.2}},turning=kind=>kind==='crystal'?crystal:kind==='globe'?starGlobe(shared,SKY,AIR,END):surface(kind,{...look,...(mark&&cloth[kind]),spun:true});
      const finish={stone:()=>surface('stone',{...look,...cloth.stone}),turf:()=>surface('turf',{...look,map:moss,bumpMap:mossN,bump:1.2,cut:false}),bark:()=>surface('bark',{...look,...cloth.bark}),gold:()=>surface('gold',look),enamel:()=>surface('enamel',look),cloth:()=>surface('cloth',look),crystal:()=>crystal,cliff:()=>surface('stone',{...look,a:null,b:null,lamp:null,map:stone,bumpMap:stoneN,bump:1.6,cut:false,cliff:true})},used={};
      const bundles=distant[name]=[],wholes={},same=new Map();let slot=0;bundles.slots=0;
      const uncut=m=>{if(!m.defines?.CUT)return null;const w=m.clone();w.uniforms=m.uniforms;delete w.defines.CUT;return w};
      for(const m of pack.meshes){const ids=parts(name,m);if(!same.has(m.name))same.set(m.name,[]);same.get(m.name).push({...m,ids,slot});slot+=ids.length}
      bundles.slots=slot;
      const layers={}; // the parts that turn, by name
      for(const [full,list] of same){
        const [layer,kind]=full.includes('_')?full.split('_'):['',full],key=(layer&&'spun ')+kind,look=used[key]||=layer?turning(kind):(finish[kind]||finish.stone)();
        await rest();const part=weight.bundle(list,look,wholes[key]??=uncut(look),'hd-'+name+'-'+full);made.add(part);bundles.push(part.userData.bundle);if(layer)(layers[layer]||=[]).push(part);
      }
      for(const kind of Object.keys(pack.plants))field(kind,name,pack,cards,made,pick);
      if(!mark)made.add(glow(name,shared.uLamp));if(name==='court')made.add(water({shared,SKY,AIR,END,grain}),mist({shared,END,small}));
      // Shaders are built in the background where the browser can; otherwise this is as quick as before.
      await renderer.compileAsync(made,lens,scene);
      if(name==='vault'){built({still:made,layers,jewel:gem=>greatDiamond(gem,limited)});return}
      if(mark){marked[i]({still:made,layers,lava:limited?null:moltenRock(shared,AIR,END)});await rest();return}
      for(const child of [...made.children])parent.add(child);
      await rest();
    }
    await area('court',-1);await area('vault',-1);
    await Promise.all(AREAS.map((name,i)=>area(name,i)));
    await Promise.all(MARKS.map((name,i)=>area(name,i,true)));
    // The painted horizon, warmed by the hour.
    sky.material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:shared,vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader:`varying vec3 vD;uniform sampler2D uSky;uniform vec3 uTone,uSun,uSunColor;void main(){vec3 d=normalize(vD);float s=max(dot(d,uSun),0.);vec3 c=textureLod(uSky,vec2(atan(d.x,-d.z)*.1591549+.5,asin(d.y)*.3183099+.5),0.).rgb;c=max(vec3(0.),mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.4))*vec3(.98,1.08,1.16);gl_FragColor=vec4(c*uTone+uSunColor*(.05*pow(s,24.)+.10*pow(s,220.)),1.);
        #include <colorspace_fragment>
      }`});
    finished();reflect();loaded(true);slim();return true;
  }
  // Afterwards, and without hurry: lighter shapes for what is far away. Without them the map only draws slower.
  async function slim(){
    for(const name of Object.keys(distant))try{
      const lists=unpackFar(await far(name));if(lists.length!==distant[name].slots*FAR.length)continue;
      for(const b of distant[name]){await rest();weight.lists(b,lists)}
    }catch(error){console.warn('HD distance shapes unavailable',error.message)}
  }
  ready=install().catch(error=>{console.warn('HD map unavailable',error);finished();built(null);marked.forEach(f=>f(null));loaded(false,error);return false});
  // Give the big vault and the four landmarks the same worn stone as the ground around them.
  function finish(scene){
    const seen=new Set();
    scene.traverse(m=>{
      const material=m.isMesh&&m.material;if(!material?.isMeshStandardMaterial||!material.vertexColors||material.userData.fine||seen.has(material))return;
      seen.add(material);const before=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.onBeforeCompile=(s,r)=>{
        before?.call(material,s,r);s.uniforms.uGrain=grain;
        s.vertexShader='varying vec3 vSpot,vFace;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vSpot=(modelMatrix*vec4(transformed,1.)).xyz;vFace=mat3(modelMatrix)*objectNormal;');
        s.fragmentShader='varying vec3 vSpot,vFace;uniform sampler2D uGrain;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          {vec3 w=pow(abs(normalize(vFace)),vec3(4.));w/=w.x+w.y+w.z;vec3 grain=texture2D(uGrain,vSpot.zy*.42).rgb*w.x+texture2D(uGrain,vSpot.xz*.42).rgb*w.y+texture2D(uGrain,vSpot.xy*.42).rgb*w.z;
          float plain=1.-smoothstep(.60,.80,vColor.r-vColor.b),big=.5+.28*sin(vSpot.x*.9+1.4*sin(vSpot.y*.8))+.22*sin(vSpot.z*.8+1.3*sin(vSpot.y*1.1));
          diffuseColor.rgb*=mix(vec3(1.),grain*1.75*mix(1.08,.80,big*smoothstep(.0,.6,plain)),plain*.85);}`);
      };
      material.customProgramCacheKey=()=>'hd'+key;material.needsUpdate=true;
    });
  }
  return {ready,vault,marks,finish,look(camera){weight.look(camera);for(const sift of sifts)sift(camera)},
    gems:(parent,max)=>gemstones(parent,max,limited),
    guardian:kind=>guardianFinish(kind,shared,{SKY,AIR,END},limited?2:8),
    light(sun,sky,air,tone,hour=0){
      shared.uLamp.value=.35+.95*Math.min(hour,1.6);
      shared.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity*.86);shared.uUp.value.copy(sky.color).multiplyScalar(1.02);shared.uDown.value.copy(sky.groundColor).multiplyScalar(.66);
      shared.uAir.value.copy(air);shared.uTone.value.copy(tone);
    },
    deal(kind,corner){picks[kind].value=PICK[corner]},
    setTier(){},
    // Grass parts around the nearest feet.
    update(focus,people){
      const near=people.filter(p=>p&&Number.isFinite(p.x)).map(p=>[Math.hypot(p.x-focus.x,p.z-focus.z),p]).sort((a,b)=>a[0]-b[0]);
      for(let i=0;i<4;i++){const p=near[i]?.[1];if(p)shared.uPush.value[i].set(p.x,p.y||0,p.z);else shared.uPush.value[i].set(0,-9,0)}
    }
  };
}
