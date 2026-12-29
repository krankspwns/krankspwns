// One worn, engraved finish for everything loose on the HD map: chests, crates, gear, traps and pads.
// Colours, sizes and glows that players read at a glance stay as they were.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {picture,AT,V} from './hd-files.js';

export function propFinish(clock,limited,aniso){
  const blank=rgb=>{const t=new T.DataTexture(new Uint8Array([...rgb,255]),1,1);t.needsUpdate=true;return t};
  const uTile={value:blank([128,128,0])},uWorn={value:blank([120,120,120])};
  const tile=(slot,name)=>picture(name).then(i=>{const t=new T.Texture(i);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;t.needsUpdate=true;slot.value=t}).catch(()=>{});
  tile(uTile,'engraved');tile(uWorn,'stone');
  // Shade and wear measured on the models beforehand. Zero is plain, so a missing file only loses detail.
  const measured=fetch(AT+'props.dat'+V).then(async r=>{
    if(!r.ok)throw new Error('Prop wear '+r.status);
    const all=await r.arrayBuffer(),n=new Uint32Array(all,0,1)[0],head=JSON.parse(new TextDecoder().decode(new Uint8Array(all,4,n))),out={};let at=4+n;
    for(const name in head){out[name]=new Uint8Array(all,at,head[name]*2);at+=head[name]*2}
    return out;
  }).catch(e=>{console.warn('Props keep their plain wear',e);return {}});
  const wear=(name,geometry)=>measured.then(all=>{const a=all[name];if(a?.length===geometry.attributes.position.count*2)geometry.setAttribute('wear',new T.BufferAttribute(a,2,true))});
  // kind: armor (gold, paint and steel told apart by colour), skin, wood, cloth, stone or cap.
  function finish(material,{kind='armor',scale=2.2}={}){
    if(material.userData.fine)return material;
    material.userData.fine=true;
    const before=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=(s,r)=>{
      before?.call(material,s,r);Object.assign(s.uniforms,{uTile,uWorn,uClock:clock});
      s.vertexShader='attribute vec2 wear;varying vec2 vWear;varying vec3 vItem,vSide;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWear=wear;vItem=position;vSide=normal;');
      s.fragmentShader=`varying vec2 vWear;varying vec3 vItem,vSide;uniform sampler2D uTile,uWorn;uniform float uClock;
        vec3 iSlope;float iLine,iWorn,iShut,iEdge,iGold,iPale,iLit,iCarved;
        void study(vec3 tint){
          vec3 w=pow(abs(normalize(vSide)),vec3(6.));w/=w.x+w.y+w.z;vec3 q=vItem*${scale.toFixed(2)};
          vec3 a=texture2D(uTile,q.zy).rgb,b=texture2D(uTile,q.xz).rgb,c=texture2D(uTile,q.xy).rgb;iLine=a.b*w.x+b.b*w.y+c.b*w.z;
          vec3 e=q*.62+.31;iWorn=texture2D(uWorn,e.zy).g*w.x+texture2D(uWorn,e.xz).g*w.y+texture2D(uWorn,e.xy).g*w.z;iWorn=clamp(iWorn*1.7,0.,1.);
          a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;c.xy=c.xy*2.-1.;iSlope=-(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z);
          // How sharply the surface turns here: bevels and rims catch the light even on shapes without measured wear.
          vec3 n1=dFdx(normalize(vSide)),n2=dFdy(normalize(vSide)),p1=dFdx(vItem),p2=dFdy(vItem);float turn=(dot(n1,p1)+dot(n2,p2))/max(dot(p1,p1)+dot(p2,p2),1e-9);
          iShut=smoothstep(.46,1.,vWear.x);iEdge=max(smoothstep(.80,1.,vWear.y)*.6,smoothstep(24.,80.,turn)*.8)*(1.-iShut);
          iGold=smoothstep(.16,.34,tint.r-tint.b)*smoothstep(.15,.28,tint.g);iPale=smoothstep(.26,.42,min(tint.r,min(tint.g,tint.b)));
          float aqua=smoothstep(.45,.75,min(tint.g,tint.b)-tint.r),rose=smoothstep(.25,.38,min(tint.r,tint.b)-tint.g);iLit=max(aqua,rose);
          iCarved=(1.-iEdge)*(1.-.7*iShut)*(1.-iLit)*(1.-iPale);iWorn=mix(iWorn,.62,iPale*.75);
        }
      `+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          study(diffuseColor.rgb);
          ${{armor:`{vec3 base=diffuseColor.rgb;
            vec3 gold=base*mix(.74,1.18,iWorn)*(1.-.50*iLine*iCarved);
            vec3 paint=base*mix(.92,1.40,iWorn);paint=mix(paint,paint*1.35+vec3(.20,.125,.035)*(1.-iPale),iLine*iCarved*.55);   // fine gilded line work
            paint=mix(paint,vec3(.52,.40,.24),iEdge*smoothstep(.55,.80,iWorn)*.55*(1.-iPale));                                  // paint rubbed down to brass
            diffuseColor.rgb=mix(paint,mix(gold,gold*1.30+vec3(.14,.10,.035),iEdge*(.35+.5*iWorn)),iGold);
            diffuseColor.rgb*=mix(vec3(1.),vec3(.44,.34,.32),iShut);diffuseColor.rgb=mix(diffuseColor.rgb,base,iLit);}`,
          wood:'{float ring=.5+.5*sin(vItem.y*60.+7.*iWorn+3.*sin(vItem.x*9.));diffuseColor.rgb*=mix(.62,1.16,iWorn)*mix(.86,1.06,ring);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.4,iEdge*.6);}',
          cloth:'{vec2 t=vItem.xy*150.+vItem.zz*vec2(110.,0.);float weave=.5+.25*sin(t.x)+.25*sin(t.y);float far=clamp(fwidth(t.x)*.5,0.,1.);diffuseColor.rgb*=mix(.62,1.12,iWorn)*mix(mix(.78,1.12,weave),.95,far);}',
          skin:'diffuseColor.rgb*=mix(.74,1.12,iWorn);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.38,.25),smoothstep(.62,.80,iWorn)*.6);',
          stone:'diffuseColor.rgb*=mix(.42,1.30,iWorn)*mix(1.,1.25,iEdge);',
          cap:`{float a=atan(vItem.x,vItem.z),up=smoothstep(.2,.75,normalize(vSide).y),ray=.5+.5*sin(a*90.+1.2*sin(a*7.+vItem.y*9.));ray=mix(ray,.5,clamp(fwidth(a)*60.,0.,1.));
            float spot=smoothstep(.55,.72,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
            diffuseColor.rgb*=mix(mix(.90,1.05,ray)*mix(.70,1.22,iWorn)*mix(.80,1.12,smoothstep(.0,.55,vItem.y)),mix(.86,1.05,iWorn),spot);}`}[kind]}`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          ${{armor:'roughnessFactor=clamp(mix(mix(.20,.46,iWorn),mix(.17,.42,iWorn),iGold)+.34*iShut-.08*iEdge+.14*iLine*iCarved*iGold,.08,1.);',wood:'roughnessFactor=mix(.80,.52,iWorn);',cloth:'roughnessFactor=.96;',stone:'roughnessFactor=mix(.92,.60,iWorn);',skin:'roughnessFactor=mix(.52,.78,iWorn);',
            cap:'roughnessFactor=mix(.14,.32,iWorn);'}[kind]}`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
          ${kind==='armor'?'metalnessFactor=mix(max(.16,metalnessFactor*.55),.88,iGold)*(1.-.7*iPale*(1.-iGold));metalnessFactor=mix(metalnessFactor,.7,iEdge*smoothstep(.55,.80,iWorn)*(1.-iPale));':''}`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${limited?'':`{vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float det=dot(px,r1);
           vec3 g=iSlope*${{armor:'mix(.34,.72,iGold)*iCarved',cap:'0.',stone:'.12',wood:'.05',cloth:'.0',skin:'.0'}[kind]};float grit=${{armor:'.0025*(1.-iPale)',cap:'.012',stone:'.06',wood:'.03',cloth:'.035',skin:'.008'}[kind]}*iWorn;
           vec3 grad=sign(det)*((dot(g,dFdx(vItem))+dFdx(grit))*r1+(dot(g,dFdy(vItem))+dFdy(grit))*r2);normal=normalize(abs(det)*normal-grad);}`}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          ${kind==='cap'?'{float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.5);totalEmissiveRadiance+=diffuseColor.rgb*(.05+.42*rim);}':''}`)
        .replace('#include <aomap_fragment>',`#include <aomap_fragment>
          {float open_=1.-.72*iShut;reflectedLight.indirectDiffuse*=open_;reflectedLight.indirectSpecular*=open_*open_;}`);
    };
    material.customProgramCacheKey=()=>'hd-prop-'+kind+scale+key;material.needsUpdate=true;return material;
  }
  const coloured=(color,kind,scale)=>finish(new T.MeshStandardMaterial({color,roughness:.6,metalness:.1}),{kind,scale});
  // A portal: two worn steps, a gold kerb with claws, and the well itself. `royal` is the golden one.
  function gate(make,royal){
    const o=new T.Group(),{add,box,drum,ball,gold}=make,rock=coloured(royal?0xc9a873:0x8f86a6,'stone',.8),dark=coloured(0x2a2140,'armor',2),n=limited?32:64,turn=-Math.PI/2;
    add(o,drum(1.50,1.58,.045,n),rock,0,.0225,0);add(o,drum(1.40,1.46,.04,n),dark,0,.062,0);
    const kerb=add(o,new T.TorusGeometry(1.42,.034,8,n),gold,0,.072,0,1,1,1,turn);kerb.name='kerb';
    const stud=new T.OctahedronGeometry(1,0),glow=make.lit(royal?0xffe08a:0xcb8aff);
    for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8,x=Math.sin(a),z=Math.cos(a);
      add(o,box,gold,x*1.47,.062,z*1.47,.24,.085,.20,0,a);add(o,box,dark,x*1.475,.098,z*1.475,.16,.022,.12,0,a);add(o,stud,glow,x*1.475,.112,z*1.475,.050,.026,.038,0,a);
      for(const s of [-1,1])add(o,ball,gold,x*1.51+s*z*.085,.100,z*1.51-s*x*.085,.014,.010,.014)}
    make.cast(o);o.traverse(m=>m.castShadow=false);
    const well=new T.Mesh(new T.CircleGeometry(1.36,n),portal(clock));well.rotation.x=turn;well.position.y=.088;well.material.uniforms.uTint.value.setHex(royal?0xffc23a:0xa050ff);o.add(well);
    return o;
  }
  // The supply crate: panelled blue strongbox in a riveted gold frame, lit from inside.
  function parcel(make,glow){
    const o=new T.Group(),{add,box,drum,ball,gold}=make,blue=coloured(0x1d5f96,'armor',1.5),deep=coloured(0x0c2237,'armor',2),half=Math.PI/2;
    add(o,box,deep,0,0,0,1.22,.96,1.22);add(o,box,glow,0,0,0,1.255,.05,1.255);
    for(let f=0;f<4;f++){
      const a=f*half,s=Math.sin(a),c=Math.cos(a),at=(x,y,z)=>[x*c+z*s,y,z*c-x*s];
      for(const y of [-.235,.235])for(const x of [-.275,.275])add(o,box,blue,...at(x,y,.625),.455,.335,.07,0,a);
      for(const y of [-.45,.45])add(o,box,gold,...at(0,y,.655),1.40,.13,.10,0,a);
      add(o,box,gold,...at(0,0,.665),.10,.86,.075,0,a);add(o,box,gold,...at(.655,0,.655),.13,1.02,.13,0,a);
      const boss=add(o,drum(.17,.20,.07,8),gold,...at(0,0,.71));boss.rotation.set(half,0,-a,'YXZ');boss.rotation.order='YXZ';boss.rotation.set(half,a,0);
      add(o,new T.OctahedronGeometry(1),glow,...at(0,0,.755),.085,.12,.045,0,a);
      for(const x of [-.56,-.3,.3,.56])for(const y of [-.45,.45])add(o,ball,deep,...at(x,y,.708),.026,.026,.016,0,a);
    }
    for(const y of [-.51,.51]){add(o,box,gold,0,y,0,1.20,.05,.16);add(o,box,gold,0,y,0,.16,.05,1.20)}
    add(o,drum(.20,.30,.09,8),gold,0,.565,0);
    return make.cast(o);
  }
  return {finish,wear,gate,parcel};
}

// A shallow well of violet light turning under glass, with runes set round its rim.
function portal(clock){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uClock:clock,uTint:{value:new T.Color()}},
    vertexShader:'varying vec2 vP;varying vec3 vE;void main(){vP=position.xy;vec4 w=modelMatrix*vec4(position,1.);vE=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`varying vec2 vP;varying vec3 vE;uniform float uClock;uniform vec3 uTint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float layer(vec2 p,float spin,float k){float r=length(p),a=spin-2.6*log(r+.12);p=mat2(cos(a),-sin(a),sin(a),cos(a))*p;return soft(p*k)*.65+soft(p*k*2.3+4.)*.35;}
      void main(){
        float r=length(vP),a=atan(vP.y,vP.x);vec3 e=normalize(vE);vec2 lean=vec2(-e.x,e.z)*.35;
        float deep=layer(vP+lean*.6,uClock*.5,2.4),near=layer(vP+lean*.15,uClock*.8,4.2);
        float heart=exp(-dot(vP+lean*.5,vP+lean*.5)*4.5),arms=smoothstep(.45,.85,deep)*.8+smoothstep(.55,.9,near)*.7;
        vec3 c=uTint*(.10+arms*1.05)*smoothstep(1.08,.55,r)+(uTint*.6+.6)*heart*1.4;
        float n=16.,cell=floor((a/6.2831853+.5)*n),u=fract((a/6.2831853+.5)*n)-.5,h=hash(vec2(cell,3.));vec2 g=vec2(u*r*6.2831853/n,r-1.16);
        float mark=max(smoothstep(.016,.006,abs(g.x+(h-.5)*.09))*step(abs(g.y),.075),max(smoothstep(.016,.006,abs(g.y-(h-.5)*.07-g.x*(h>.5?1.:-1.)*.8))*step(abs(g.x),.085),smoothstep(.016,.006,abs(length(g-vec2(.03,.02))-.045))*step(.6,h)));
        float beat=.65+.35*sin(uClock*2.-cell*.79);c+=uTint*mark*2.2*beat;
        c+=uTint*(smoothstep(.020,.004,abs(r-1.03))+smoothstep(.020,.004,abs(r-1.29))*.7);
        gl_FragColor=vec4(c,clamp(smoothstep(1.06,.98,r)*.92+max(mark,smoothstep(.020,.004,abs(r-1.29))),0.,1.)*step(r,1.32));
        #include <colorspace_fragment>
      }`});
}
