// The sculpted attack cast. Meshes come from tools/crown/beasts; +X is the bite
// axis and units match the card table. One creature is resident at a time.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { MOVES } from './moves.js?v=9';
const FILES = 7;                       // bump with the .bin files
const accents = [0, 0x42efff, 0xff7735, 0xbf8bff];
// Four paints per material: main, second, accent, dark. One row per tier.
const PAINT = {
  wolf: {
    fur: [[0x4d6285,0xdfeaf7,0x7fdcff,0x18203a],[0x6e2230,0xe9c4b0,0xffa24a,0x230a16],[0x37318c,0xc4c4f2,0x8ff4ff,0x120e34]],
    metal: [[0xbcd2ee,0x7d95bd],[0xffc062,0xb5622a],[0xe3d4ff,0x9b7cf0]], eye: [0x4fe8ff,0xffb52e,0xc9a0ff], glow: [0x5cecff,0xff6a2a,0xb98bff] },
  kitsune: {
    fur: [[0xf0812a,0xfff1dc,0xd3162f,0x3a1420],[0xf3b57c,0xfff8ec,0xd3162f,0x5a1c26],[0xf4efff,0xffffff,0x7a3bff,0x43308e]],
    metal: [[0xffc64a,0xc77a1c],[0xffd15a,0xc7701c],[0xffe6a0,0xc79a4c]], eye: [0xffb52e,0xff5a3a,0x7ff0ff], glow: [0x74e2ff,0xff8a4a,0xb98bff],
    cloth: [[0xc21d35,0xffe9d0,0xd8283f,0x5c0d1e],[0xc21d35,0xffe9d0,0xd8283f,0x5c0d1e],[0x5b2fc4,0xe9e0ff,0x7340e8,0x24104f]] },
};
Object.assign(PAINT, {
  dragon: {
    skin: [[0x1fa065,0xf6d98a,0xff8a3a,0x07503f],[0xc8202a,0xffcf86,0xffa030,0x5a0618],[0x5a35d6,0xffe6a8,0x7cf0ff,0x1d0c5c]],
    fur: [[0xff8c2e,0xffe08a,0xf0641e,0x7a2410],[0xffb52e,0xfff0a8,0xff8a1c,0x7a1c10],[0x7ce8ff,0xffffff,0x5cb8ff,0x2a2a9a]],
    metal: [[0xffc84a,0xb8702a],[0xffd24a,0xb8602a],[0xffe6a0,0xb08aff]], eye: [0xffc43a,0xffe25a,0x7ff4ff], glow: [0xffa02a,0xff5a1c,0x7cd8ff] },
  eagle: {
    feather: [[0x8a5228,0xfff4df,0xf0b45c,0x35190f],[0xc42a22,0xffe6b8,0xffb02e,0x4a0a14],[0x5a33b8,0xf6ecff,0x7ce8ff,0x1c0e52]],
    fur: [[0x8a5228,0xfff8ea,0xf0b45c,0x9a7a5c],[0xc42a22,0xffe9c0,0xffb02e,0x8a2a1c],[0x5a33b8,0xf8f2ff,0x7ce8ff,0x6a52b0]],
    horn: [[0xfff3d8,0xd9b98a,0xffb424,0x1c1420],[0xfff3d8,0xd9b98a,0xffc83a,0x2a0c14],[0xfff3d8,0xd9b98a,0xffe07a,0x1a1040]], skin: [[0x9a6a2a,0xffffff,0xd8901c,0x2a1810],[0x9a2a2a,0xffffff,0xff8a1c,0x2a0810],[0x5a33b8,0xffffff,0xffd25a,0x140a38]],
    eye: [0xffc12e,0xffe45a,0x8ff6ff], glow: [0xffd25a,0xff7a2a,0x9adfff] },
  shark: {
    wet: [[0x3f7fa6,0xeef6f8,0xc93a55,0x123a5c],[0xa8323c,0xffe4d4,0xff5a3c,0x3c0c1c],[0x3446b8,0xdff2ff,0x52e8ff,0x0d1450]], eye: [0xff7a2a,0xffd23a,0x6cf6ff], glow: [0x5cf0ff,0xff7a3a,0x9a8aff] },
  ninja: {
    cloth: [[0x2c2f66,0x8d95cf,0xd8213f,0x0f1130],[0x3a1a34,0xc08a8a,0xff7a1c,0x160a18],[0x3a2a8c,0xb8a8f0,0x8f4dff,0x120c38]], skin: [[0xf2bf94,0xffffff,0xf0605a,0x2a1a30],[0xeab184,0xffffff,0xff6a4c,0x2a141c],[0xf0c4a8,0xffffff,0xe06ad8,0x221444]],
    metal: [[0xb9c6e6,0xe0b45c],[0xffc25a,0xc0702a],[0xcdbcff,0xffe29a]], eye: [0x5ce8ff,0xffc23a,0xc79aff], glow: [0x5cf0ff,0xffb52e,0xc58aff] },
  kraken: {
    wet: [[0x26c4c0,0xffb8c4,0xb4fff0,0x1f7fc0],[0xf0605c,0xffc9b0,0xffe0a0,0xb02850],[0x9a6cf0,0xffc0ea,0xa8f6ff,0x5a34c0]], metal: [[0xffc64a,0xb8702a],[0xffd25a,0xb8602a],[0xffe6a0,0xb08aff]],
    eye: [0xffb43c,0xffc93c,0x54e6ff], glow: [0x6cf6e6,0xff8a3a,0xb98bff] },
});
const KIND = ['skin','fur','feather','horn','metal','eye','glow','wet','web','cloth'];
const BASE = { horn: [0xfff3d8,0xd9b98a,0x8a5a3a,0x2a2030], wet: [0x1b1c28,0xffffff,0xc83a55,0x14131d], metal: [0xffd06a,0xb8702a,0xfff2c0,0x5a2f12], skin: [0x888888,0xffffff,0xff5533,0x181420], web: [0x666666,0xffffff,0xffaa44,0x222222], cloth: [0x333366,0xffffff,0xdd3344,0x111122], feather: [0x7a4a2a,0xfff6e6,0xffc24a,0x2a1812], fur: [0x888888,0xffffff,0xff8844,0x222222] };
const vertex = `
attribute vec4 tint; attribute vec2 kind;
uniform vec3 paint[40]; uniform vec3 eyes, glowing;
varying vec3 vN, vP, vRest, vRestN, vA, vB, vX, vY, vZ; varying vec2 vUv; varying float vKind, vShade; varying vec4 vTint;
#include <skinning_pars_vertex>
void main(){
  #include <skinbase_vertex>
  vec3 transformed = position, objectNormal = normal;
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  int k = int(kind.x + .5) * 4;
  vA = paint[k]*tint.x + paint[k+1]*tint.y + paint[k+2]*tint.z + paint[k+3]*tint.w; vB = paint[k+1];
  vKind = kind.x; vShade = kind.y; vTint = tint; vUv = uv; vRest = position; vRestN = normal;
  vec4 mv = modelViewMatrix * vec4(transformed, 1.); vP = mv.xyz; vN = normalMatrix * objectNormal;
  // Carry the posed axes along so surface relief can be worked out exactly, pixel by pixel.
  vX = normalMatrix * (skinMatrix * vec4(1,0,0,0)).xyz; vY = normalMatrix * (skinMatrix * vec4(0,1,0,0)).xyz; vZ = normalMatrix * (skinMatrix * vec4(0,0,1,0)).xyz;
  gl_Position = projectionMatrix * mv;
}`;
const fragment = `
precision highp float; precision highp sampler3D; uniform sampler3D dabs;
uniform vec3 eyes, glowing, accent, vSpot; uniform vec3 lidTone; uniform vec4 marks; uniform float time, charge, slit, unitScale, blink, fierce, glad, front, sharkish, scaly;
varying vec3 vN, vP, vRest, vRestN, vA, vB, vX, vY, vZ; varying vec2 vUv; varying float vKind, vShade; varying vec4 vTint;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 studio(vec3 r){ // soft boxes for polished metal and wet skin
  vec3 c=mix(vec3(.10,.09,.20),vec3(.55,.66,.95),smoothstep(-.4,.9,r.y));
  c+=vec3(2.6,2.3,1.9)*smoothstep(.55,.92,dot(r,normalize(vec3(.45,.75,.55))));
  c+=vec3(.5,.9,1.4)*smoothstep(.6,.95,dot(r,normalize(vec3(-.85,.25,.2))));
  c+=vec3(1.1,.5,.25)*smoothstep(.55,1.,-r.y)*.6; return c;}
vec3 bump(vec3 n,float h,float amount){ // height field to normal, no tangents needed
  vec3 dx=dFdx(vP),dy=dFdy(vP); vec3 a=cross(dy,n),b=cross(n,dx); float d=dot(dx,a);
  vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-amount*g);}
vec3 relief(vec3 n,vec3 g){vec3 d=vX*g.x+vY*g.y+vZ*g.z;return normalize(n-(d-n*dot(d,n)));} // g is a slope in sculpt space
vec4 scales(vec2 q){ // rows of rounded scales: shade, slope along, slope across, tone
  float w=max(fwidth(q.x),fwidth(q.y)),seen=clamp(1.5-w*1.9,0.,1.),row=floor(q.x);q.y+=.5*mod(row,2.);
  vec2 f=vec2(fract(q.x),fract(q.y)-.5);float e=f.x-.65*(1.-2.56*f.y*f.y),edge=smoothstep(-.06-w,.06+w,e);
  return vec4(mix(1.,mix(.84+.34*f.x,.60,edge),seen),(1.-edge)*.34*seen,-1.1*f.y*(1.-edge)*seen,hash(vec2(row,floor(q.y))));}
vec4 strokes(vec3 p){return texture(dabs,p/8.);}   // flat dabs of paint: a random lean and tone for each
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; vec3 v=vec3(0,0,1),col=vA; int k=int(vKind+.5);
  float gloss=.25,power=24.,rim=1.,metal=0.,wrap=.35; vec3 emit=vec3(0);
  if(k==5){
    if(vUv.x>1.8){col=vec3(.05,.04,.07);}
    else{
      // Large bright irises, a generous pupil and two catchlights read as lively, not staring.
      float r=length(vUv),a=atan(vUv.y,vUv.x);
      float fibre=.90+.16*noise(vec3(cos(a)*7.,sin(a)*7.,r*3.));
      float p=mix(r*1.62,length(vUv*vec2(2.5,1.5)),slit);
      vec3 iris=mix(eyes*.42,eyes*1.25,smoothstep(.55,-.65,vUv.y))*fibre;
      iris=mix(iris,eyes*.10,smoothstep(.76,.90,r)); col=mix(vec3(.97,.96,.95),iris,1.-smoothstep(.88,.93,r));
      col=mix(vec3(.02,.014,.04),col,smoothstep(.90,1.06,p)); emit=eyes*.22*smoothstep(1.,1.2,p)*(1.-smoothstep(.78,.90,r));
      col*=1.-.38*smoothstep(.35,.95,vUv.y);
      float shine=max(1.-smoothstep(.17,.23,length(vUv-vec2(-.26,.36))),.75*(1.-smoothstep(.07,.12,length(vUv-vec2(.26,-.26)))));
      col=mix(col,vec3(1.),shine); emit+=vec3(.55)*shine;
    }
    gloss=.5;power=130.;wrap=1.2;rim=.1;
    if(vUv.x<1.8){ // lids narrow for the strike, close for a blink and lift from below for a grin
      float inner=clamp(mix(vUv.x*sign(vRest.z),-vUv.x*sign(vRest.x),front),-1.,1.);
      float upper=1.22-2.35*blink-fierce*(.52+.42*inner),lower=-1.25+glad*(.30+.34*(1.-vUv.x*vUv.x))+fierce*.12;
      float edge=min(upper-vUv.y,vUv.y-lower);
      if(edge<.09){col=mix(lidTone*(.82+.18*vUv.y),vec3(.03,.02,.05),smoothstep(-.03,.02,edge));emit=vec3(0);gloss=.08;wrap=.6;}
    }
  }else if(k==1){
    float strand=noise(vec3(vRest.x*.10,vRest.y*1.15,vRest.z*1.15))*.6+noise(vec3(vRest.x*.22,vRest.yz*2.5))*.4;
    if(vUv.y>0.||vUv.x>0.){strand=.6*strand+.4*(.5+.5*sin(vUv.y*38.+vUv.x*2.));col*=.72+.40*vUv.x;};
    col*=.62+.72*strand; n=bump(n,strand,.34); gloss=.07;power=12.;rim=.85;wrap=.55;
  }else if(k==2){
    float across=abs(fract(vUv.y*2.)-.5)*2.; float barb=.5+.5*sin((vUv.x*46.+across*7.));
    col*=.78+.30*barb*(1.-vUv.x*.4); float shaft=1.-smoothstep(.0,.10,abs(across-1.)); if(vUv.x>0.)col=mix(col,vB,shaft*.30);
    n=bump(n,barb,.18); gloss=.08;power=16.;rim=.30;wrap=.45;
  }else if(k==0){
    if(vUv.x+vUv.y>0.||scaly>.5){
      bool body=vUv.x+vUv.y>0.; vec3 a=abs(vRestN);
      vec2 q=body?vUv*vec2(54.,20.):vec2(-vRest.x,vRest.y+vRest.z*.7)*.21; vec4 c=scales(q);
      if(body){vec3 px=dFdx(vP),py=dFdy(vP);vec2 ux=dFdx(vUv),uy=dFdy(vUv);float det=ux.x*uy.y-ux.y*uy.x,s=sign(det)+.0001;
        vec3 along=normalize((px*uy.y-py*ux.y)*s+1e-6),round=normalize((py*ux.x-px*uy.x)*s+1e-6); n=normalize(n-along*c.y-round*c.z);
      }else{float soft=1.-smoothstep(.25,.7,vTint.y); c.x=mix(1.,c.x,soft); n=relief(n,vec3(-c.y,c.z,c.z*.7)*soft);}
      col*=c.x*(.92+.14*c.w); gloss=.34;power=30.;
    }else{col*=.90+.16*noise(vRest*.25);gloss=.3;power=30.;}
    rim=1.1;
  }else if(k==3){
    float ring=.5+.5*sin(vUv.x*42.+noise(vRest*.5)*3.); col*=(.86+.18*ring)*mix(.74,1.12,smoothstep(0.,.45,vUv.x)); n=bump(n,ring,.35); gloss=.9;power=60.;wrap=.5;
  }else if(k==4){
    float g=noise(vRest*.9); n=bump(n,g,.14); metal=1.; gloss=1.2;power=70.;
  }else if(k==6){ emit=mix(glowing,vec3(1),.45*pow(max(n.z,0.),2.))*(1.15+.35*sin(time*.006)+charge*.6); col=glowing*.4; rim=.4;
  }else if(k==7){
    // Smooth, satin sea skin: broad soft colour drift and one clean sheen, no grain to break it up.
    float drift=noise(vRest*.045)*.65+noise(vRest*.13)*.35; col*=.86+.28*drift; gloss=.26;power=22.;rim=.8;wrap=.5;
    if(front>.5&&vTint.y<.5&&(vRest.y<-50.||vRest.y>62.)){ // round octopus spots, each with a soft halo
      vec3 q=vRest*.052,b=floor(q);float near=9.,size=0.;
      for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){vec3 o=b+vec3(x,y,z)+floor(fract(q)-.5);float h=hash3(o+7.);vec3 c=o+.5+.36*(vec3(h,hash3(o+19.),hash3(o+41.))-.5);float d=length(q-c);if(h>.22&&d<near){near=d;size=.12+.16*hash3(o+3.);}}
      float spot=1.-smoothstep(size-.035,size+.035,near),halo=1.-smoothstep(size,size+.16,near);
      col=mix(col,col*.72,halo*(1.-vTint.y*2.));col=mix(col,vSpot,spot*.72*(1.-vTint.y*2.));
    }
  }else if(k==8){
    float vein=noise(vec3(vRest.x*.05,vRest.yz*.32)); col*=.7+.6*vein; emit=vA*.22; gloss=.4;rim=1.4;wrap=.8;
  }else{
    float weave=noise(vRest*vec3(1.6,.5,1.6)); col*=.84+.28*weave; n=bump(n,weave,.12); gloss=.10;power=14.;wrap=.40;rim=.42;
  }
  if(marks.w>0.&&(k==1||k==7)&&vRestN.y>-.35){ // tiger bars on the stronger forms, glowing on the strongest
    float s=sharkish,along=vRest.x*mix(.20,.135,s)+sin(vRest.y*mix(.10,.07,s)+1.)*1.1,bar=smoothstep(.62,.80,sin(along));
    bar*=smoothstep(mix(-4.,4.,s),mix(8.,16.,s),vRest.y)*(1.-smoothstep(mix(34.,44.,s),mix(46.,56.,s),vRest.x))*smoothstep(mix(-70.,-96.,s),mix(-52.,-80.,s),vRest.x);
    col=mix(col,marks.rgb*(marks.w>1.?1.:.8),bar*.88);if(marks.w>1.)emit+=marks.rgb*bar*(.75+.25*sin(time*.007));
  }
  vec3 lit; bool eye=k==5;
  if(scaly>.5){ // the dragon keeps its polished scales and only shares the gold edge
  vec3 key=normalize(vec3(.42,.78,.55)),back=normalize(vec3(-.55,.35,-.62)),low=normalize(vec3(.3,-.8,.25));
  float shade=vShade*vShade*.35+vShade*.65,d=max(0.,(dot(n,key)+wrap)/(1.+wrap));
  vec3 sky=mix(vec3(.10,.08,.20),vec3(.27,.32,.50),n.y*.5+.5);
  lit=col*(vec3(1.02,.92,.80)*d*mix(.55,1.,shade)+sky*shade*.95+vec3(.45,.20,.12)*max(0.,dot(n,low))*.5*shade);
  float sp=pow(max(0.,dot(n,normalize(key+v))),power)*gloss; lit+=vec3(1.,.95,.86)*sp*shade;
  float fres=pow(1.-max(0.,n.z),3.);
  if(metal>0.){vec3 r=reflect(-v,n);lit=col*studio(r)*mix(.35,1.05,shade)+col*fres*.6;}
  else if(k==7||k==5||k==0)lit+=studio(reflect(-v,n))*(.02+.20*fres)*shade*min(gloss,1.);
  lit+=mix(vec3(.75,.88,1.15),accent*1.5,.62)*fres*rim*(.25+.9*max(0.,dot(n,back)+.55))*mix(.4,1.,shade)*(1.+.7*charge);
  if(!eye){float g=1.-max(0.,normalize(vN).z*(gl_FrontFacing?1.:-1.))+(noise(vRest*.4)-.5)*.05,leaf=smoothstep(.58,.64,g)*(1.-smoothstep(.76,.81,g));
    lit=mix(lit,vec3(1.02,.62,.17)*(.65+.6*smoothstep(-.3,.6,dot(n,key))),leaf*.85);lit=mix(lit,col*.07+vec3(.012,.010,.045),smoothstep(.77,.84,g)*.9);}
  }else{
  // ---- hand painted: light is laid down in brush dabs, warm over cool, with broken dark edges
  vec3 smoothN=normalize(vN); if(!gl_FrontFacing)smoothN=-smoothN; 
  vec4 dab=strokes(vRest*vec3(.062,.135,.135)),fine=strokes(vRest*vec3(.15,.33,.33)+9.);
  vec3 turn=((dab.xyz-.5)*.40+(fine.xyz-.5)*.34)*0.38; vec3 pn=eye?smoothN:normalize(mix(smoothN,n,k==1||k==2?.75:.55)+turn);
  vec3 key=normalize(vec3(.50,.78,.30)),back=normalize(vec3(-.62,.30,-.55));
  float occl=mix(.45,1.,vShade),lum=dot(pn,key)*.5+.5; lum=clamp(lum*mix(.62,1.,occl)+(dab.w-.5)*.07,0.,1.);
  float bristle=strokes(vRest*vec3(.30,1.5,1.5)).x-.5; lum+=eye?0.:bristle*.07;
  float face=front*(eye?0.:1.)*smoothstep(-60.,-20.,vRest.y)*smoothstep(-6.,20.,vRest.z)*(1.-smoothstep(62.,96.,vRest.y))*(1.-smoothstep(40.,62.,abs(vRest.x))),cup=front*step(.7,vTint.y);
  lum=mix(lum,.44+.40*lum,face*.9);
  float t1=smoothstep(.27,.43,lum),t2=smoothstep(.50,.67,lum),t3=smoothstep(.76,.93,lum);
  float grey=dot(col,vec3(.3,.55,.15)); vec3 rich=max(mix(vec3(grey),col,1.28),0.);
  vec3 dark=rich*vec3(.13,.12,.30)+vec3(.012,.012,.050),mid=rich*vec3(.42,.36,.56)+vec3(.012,.008,.030),light=rich*vec3(.98,.84,.74),top=rich*vec3(1.42,1.22,.96)+vec3(.075,.048,.018);
  lit=mix(mix(mix(dark,mid,t1),light,t2),top,t3);
  lit*=1.+((dab.w-.5)*.26+(fine.w-.5)*.26)*0.38; lit=mix(lit,lit*mix(vec3(1.12,.96,.88),vec3(.88,1.0,1.14),dab.x),.55);
  if(eye)lit=col*(.62+.55*smoothstep(-.5,.7,dot(smoothN,key)));
  if(metal>0.)lit=mix(rich*vec3(.20,.13,.20),mix(rich*vec3(.85,.62,.42),vec3(1.25,1.02,.62),smoothstep(.70,.80,lum)),smoothstep(.36,.48,lum));
  float edge=1.-max(0.,smoothN.z),rimBand=smoothstep(.52,.60,edge+(fine.w-.5)*.22)*smoothstep(.05,.35,dot(smoothN,back)+.25);
  if(!eye){lit=mix(lit,mix(accent,vec3(.62,.86,1.),.35)*1.05,rimBand*.30*mix(.5,1.,occl));
    float ink=smoothstep(.72,.88,edge+(fine.w-.5)*.18)*(1.-rimBand); lit=mix(lit,rich*.10+vec3(.012,.008,.03),ink*.85);}
  if(!eye){ // engraved lines, only where the paint falls into shadow; they fade out before they get too thin to draw
    float u=(vRest.y+vRest.x*.55+vRest.z*.3)*.30+(dab.x-.5)*.10,v=(vRest.y-vRest.x*.55+vRest.z*.3)*.30,fu=fwidth(u),fv=fwidth(v);
    float l1=abs(fract(u)-.5)*2.,l2=abs(fract(v)-.5)*2.,a1=smoothstep(.66,.30,lum)*.62,a2=smoothstep(.40,.16,lum)*.55;
    float h1=(1.-smoothstep(a1-fu*2.,a1+fu*2.,l1))*step(.02,a1)*(1.-smoothstep(.25,.5,fu)),h2=(1.-smoothstep(a2-fv*2.,a2+fv*2.,l2))*step(.02,a2)*(1.-smoothstep(.25,.5,fv));
    vec3 inkc=rich*.07+vec3(.012,.010,.045); lit=mix(lit,inkc,max(h1,h2*.8)*0.92*(1.-face)*(1.-cup*.8));
    lit=mix(lit,lit*vec3(1.10,.98,.80)+vec3(.030,.018,.0),0.8);
    float g=edge+(fine.w-.5)*.07,leaf=smoothstep(.56,.62,g)*(1.-smoothstep(.76,.81,g)),glint=.62+.75*smoothstep(.35,.85,lum)+(dab.y-.5)*.35;
    lit=mix(lit,vec3(1.02,.62,.17)*glint,leaf*0.95*(1.-face)*(1.-cup)); lit=mix(lit,inkc,smoothstep(.77,.84,g)*0.9);
  }
  lit+=accent*charge*.10*edge;
  }
  lit+=emit; lit=lit*(2.51*lit+.03)/(lit*(2.43*lit+.59)+.14);
  gl_FragColor=vec4(pow(clamp(lit,0.,1.),vec3(.4545)),1.);
}`;
const LID = { wolf: 4, kitsune: 4, dragon: 0, eagle: 5, shark: 28, kraken: 28, ninja: 0 };     // paint slot for each eyelid
const MARKS = { wolf: [0, 0x4a0f1e, 0x8ff4ff], shark: [0, 0x40101c, 0x52e8ff] };
const ease = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const linear = hex => new T.Color(hex);     // three converts sRGB hex to linear
let renderer, scene, camera, current;
function init() {
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;   // the shader writes display values
  scene = new T.Scene(); camera = new T.OrthographicCamera(-250, 250, 180, -180, 1, 1300); camera.position.z = 700;
}
// The brush pattern is worked out once and repeats every eight dabs, so painting costs one lookup per pixel.
let dabs, brushing;
const breath = () => new Promise(done => setTimeout(done));
const brushwork = () => brushing ??= brush();
async function brush() {
  const size = 64, cells = 8, k = cells / size, out = new Uint8Array(size ** 3 * 4), seeds = new Float32Array(cells ** 3 * 7);
  let seed = 11; for (let i = 0; i < seeds.length; i++) { seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1640531527 | 0; seeds[i] = ((seed ^ seed >>> 13) >>> 0) / 4294967296; }
  const wave = (a, b) => .20 * Math.sin(a * Math.PI * .5 + 2 * Math.sin(b * Math.PI * .25));     // a wavering edge that still repeats
  for (let z = 0, at = 0; z < size; z++) { if (z % 4 === 3) await breath(); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++, at += 4) {
    const px = x * k + wave(y * k, z * k), py = y * k + wave(z * k, x * k), pz = z * k + wave(x * k, y * k), bx = Math.floor(px - .5), by = Math.floor(py - .5), bz = Math.floor(pz - .5);
    let near = 9, best = 0;
    for (let c = 0; c < 8; c++) {
      const cx = bx + (c & 1), cy = by + (c >> 1 & 1), cz = bz + (c >> 2), id = ((cz & 7) * 64 + (cy & 7) * 8 + (cx & 7)) * 7;
      const dx = cx + .15 + .7 * seeds[id] - px, dy = cy + .15 + .7 * seeds[id + 1] - py, dz = cz + .15 + .7 * seeds[id + 2] - pz, d = dx * dx + dy * dy + dz * dz;
      if (d < near) { near = d; best = id; }
    }
    for (let c = 0; c < 4; c++) out[at + c] = seeds[best + 3 + c] * 255;
  } }
  dabs = new T.Data3DTexture(out, size, size, size); dabs.format = T.RGBAFormat; dabs.wrapS = dabs.wrapT = dabs.wrapR = T.RepeatWrapping;
  dabs.minFilter = dabs.magFilter = T.LinearFilter; dabs.needsUpdate = true; renderer.initTexture(dabs); return dabs;
}
const files = new Map();
async function load(style) {
  if (!files.has(style)) files.set(style, (async () => {
    const res = await fetch(`/models/crown/beast-${style}.bin?v=${FILES}`); if (!res.ok) throw Error(style);
    // Some hosts already undo gzip, so look at the bytes themselves.
    let raw = await res.arrayBuffer(); const b = new Uint8Array(raw, 0, 2);
    if (b[0] === 31 && b[1] === 139) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return raw;
  })().catch(e => { files.delete(style); throw e; }));
  return files.get(style);
}
function unpack(raw) {
  const len = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, len)));
  let at = 4 + len; const n = head.n, geo = new T.BufferGeometry();
  const take = (Type, items, normalised, scale) => {
    const src = new Type(raw.slice(at, at + n * items * Type.BYTES_PER_ELEMENT)); at += src.byteLength;
    const out = scale ? new Float32Array(n * items) : new Type(n * items);
    for (let c = 0; c < items; c++) for (let i = 0; i < n; i++) out[i * items + c] = src[c * n + i] * (scale || 1);
    return new T.BufferAttribute(out, items, normalised);
  };
  geo.setAttribute('position', take(Int16Array, 3, false, head.size / 32767)); geo.setAttribute('normal', take(Int8Array, 3, true)); geo.setAttribute('tint', take(Uint8Array, 4, true));
  const kind = take(Uint8Array, 2, false), k2 = new Float32Array(n * 2); for (let i = 0; i < n; i++) { k2[i * 2] = kind.array[i * 2]; k2[i * 2 + 1] = kind.array[i * 2 + 1] / 255; }
  geo.setAttribute('kind', new T.BufferAttribute(k2, 2)); geo.setAttribute('uv', take(Int16Array, 2, false, 1 / 4095));
  geo.setAttribute('skinIndex', take(Uint8Array, 4, false)); geo.setAttribute('skinWeight', take(Uint8Array, 4, true));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(at, at + head.i * 2)), 1));
  return { geo, joints: head.joints };
}
// Every creature shares one material, so its shader is built once a visit instead of once an attack.
let coat;
function wear(values) {
  const uniforms = {}; for (const key in values) uniforms[key] = { value: values[key] };
  if (!coat) return coat = new T.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms, side: T.DoubleSide });
  for (const key in values) coat.uniforms[key].value = values[key];
  return coat;
}
function outfit(style, tier) {
  const look = PAINT[style] || {}, paint = [];
  for (const key of KIND) { const set = look[key]?.[tier - 1] || []; for (let i = 0; i < 4; i++) paint.push(linear(set[i] ?? BASE[key]?.[i] ?? 0xffffff)); }
  return { paint: paint, dabs, eyes: linear(look.eye[tier - 1]), glowing: linear(look.glow[tier - 1]), accent: linear(accents[tier]),
    time: 0, charge: 0, slit: MOVES[style].slit ?? 0, blink: 0, fierce: 0, glad: 0, front: style === 'kraken' ? 1 : 0, sharkish: style === 'shark' ? 1 : 0, scaly: style === 'dragon' ? 1 : 0, vSpot: paint[30],
    lidTone: paint[LID[style]], marks: new T.Vector4(...(MARKS[style]?.[tier - 1] ? [...linear(MARKS[style][tier - 1]).toArray(), tier - 1] : [0, 0, 0, 0])), unitScale: 1 };
}
// Called while everyone is still at the table, so the first attack has only its own creature left to load.
// A single stand-in triangle builds the shader and makes the browser's slow first copy from 3D to flat.
export async function ready() {
  if (!renderer) init();
  await brushwork(); await breath();
  if (current || turn) return;
  const geo = new T.BufferGeometry(), bone = new T.Bone(), stage = new T.Scene(), gl = renderer.getContext();
  for (const [name, items, Type, normalised] of [['position', 3, Float32Array], ['normal', 3, Int8Array, true], ['tint', 4, Uint8Array, true], ['kind', 2, Float32Array], ['uv', 2, Float32Array], ['skinIndex', 4, Uint8Array], ['skinWeight', 4, Uint8Array, true]]) geo.setAttribute(name, new T.BufferAttribute(new Type(items * 3), items, normalised));
  geo.attributes.position.array.set([-9, -9, 0, 9, -9, 0, 0, 9, 0]);
  for (let i = 0; i < 3; i++) { geo.attributes.normal.array[i * 3 + 2] = 127; geo.attributes.skinWeight.array[i * 4] = 255; }
  const mesh = new T.SkinnedMesh(geo, wear(outfit('wolf', 1)));
  mesh.frustumCulled = false; mesh.add(bone); stage.add(mesh); mesh.bind(new T.Skeleton([bone]));
  await renderer.compileAsync(stage, camera);
  const done = () => { geo.dispose(); mesh.skeleton.dispose(); };
  if (turn || gl.isContextLost()) return done();
  renderer.setSize(360, 240, false); renderer.render(stage, camera);
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  for (let i = 0; i < 200 && !turn && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise(next => setTimeout(next, 20));
  gl.deleteSync(fence); done();
  if (turn || gl.isContextLost()) return;
  const flat = document.createElement('canvas').getContext('2d'); flat.imageSmoothingQuality = 'high'; flat.rotate(.3);
  flat.drawImage(renderer.domElement, 0, 0, 100, 66);
}
let turn = 0;
export async function prepare(style, tier) {
  const mine = ++turn;       // a newer attack replaces one that is still loading
  if (!renderer) init();
  if (renderer.getContext().isContextLost()) return;
  if (current?.style === style && current.tier === tier) return current;
  const [packed] = await Promise.all([load(style), brushwork()]);
  if (mine !== turn || renderer.getContext().isContextLost()) return;
  const { geo, joints } = unpack(packed);
  if (current) { scene.remove(current.root); current.root.traverse(m => { m.geometry?.dispose(); m.skeleton?.dispose(); }); current = null; }
  const root = new T.Group(), bones = {}, order = [];
  for (const [name, parent, p] of joints) {
    const b = new T.Bone(), from = parent ? joints.find(j => j[0] === parent)[2] : [0, 0, 0];
    b.name = name; b.position.set(p[0] - from[0], p[1] - from[1], p[2] - from[2]); b.userData = { at: new T.Vector3(...p), rest: b.position.clone() };
    (parent ? bones[parent] : root).add(b); bones[name] = b; order.push(b);
  }
  const material = wear(outfit(style, tier)), uniforms = material.uniforms;
  const mesh = new T.SkinnedMesh(geo, material);
  mesh.frustumCulled = false; root.add(mesh); scene.add(root); root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(order));
  const move = MOVES[style].rig(bones, root, tier, T), [width, height] = MOVES[style].size;
  let sharp = .25; renderer.setSize(width * sharp, height * sharp, false); renderer.domElement.dataset.beast = style;
  function draw(g, state, project) {
    if (renderer.getContext().isContextLost()) return false;
    // Paint only as many pixels as the table will show; growing in steps avoids resizing every frame.
    const m = g.getTransform(), need = Math.min(1.5, Math.max(.25, Math.ceil(Math.hypot(m.a, m.b) * (project ? .4 : 1) * 4) / 4));     // projected copies are small
    g.imageSmoothingQuality = 'high';
    if (need > sharp) { sharp = need; renderer.setSize(width * sharp, height * sharp, false); }
    // Determined on the way in, fierce at the strike, pleased afterwards.
    const push = state.cast != null ? ease(.2, .5, state.cast) * (1 - ease(.88, 1, state.cast)) : Math.max(state.bite || 0, state.dive || 0, state.squeeze || 0), pleased = state.pleased || 0;
    const calm = style === 'kitsune' ? .8 : style === 'kraken' ? .1 : .42, fierce = (calm + (1 - calm) * ease(.1, .7, push)) * (1 - .85 * pleased), beat = ((state.t || 0) + 500) % 2700, blink = push > .4 ? 0 : Math.max(0, 1 - Math.abs(beat - 90) / 90);
    uniforms.fierce.value = fierce; uniforms.glad.value = pleased; uniforms.blink.value = blink;
    if (bones.browl) for (const s of [1, -1]) {
      const q = bones[s > 0 ? 'browl' : 'browr'], tilt = -.10 + .42 * fierce;
      if (style === 'kraken') q.rotation.z = s * tilt; else if (style === 'ninja') q.rotation.x = s * -tilt; else q.rotation.z = -tilt;
      q.position.y = q.userData.rest.y - 2.6 * fierce + 2 * pleased;
    }
    move(state); uniforms.time.value = state.t || 0; uniforms.charge.value = Math.min(1, Math.max(0, state.bite ?? state.squeeze ?? 0));
    const w = Math.max(width, Math.abs(state.x || 0) * 2 + 140), h = Math.max(height, Math.abs(state.y || 0) * 2 + 120);
    camera.right = w / 2; camera.left = -w / 2; camera.top = h / 2; camera.bottom = -h / 2; camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (bones.handl) { bones.handl.getWorldPosition(held); rig.hold = [held.x, -held.y]; }   // where the ninja grips its star
    if (project) project(renderer.domElement, w, h); else g.drawImage(renderer.domElement, -w / 2, -h / 2, w, h);
    return true;
  }
  const held = new T.Vector3(), rig = { style, tier, draw, root, move, hold: null };
  current = rig;
  // Draw it once out of sight: the first draw builds the shader and hands over the skin, too slow for mid-attack.
  await renderer.compileAsync(scene, camera);
  if (mine === turn && !renderer.getContext().isContextLost()) renderer.render(scene, camera);
  return rig;
}
