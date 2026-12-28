// Architecture uses the same material batches as the terrain. Each landmark
// has a local front (+Z) so it can face the entrance wherever it is dealt.
import * as T from '/vendor/three-0.170.0.module.min.js';
const pi=Math.PI,tau=pi*2,cos=Math.cos,sin=Math.sin;
const cream=0xffe3b5,ivory=0xfff4d9,teal=0x087589,navy=0x123756,gold=0xffbc39;
const crown=new T.Shape();
crown.moveTo(-.86,-.47);
for(const [x,y] of [[-1,.45],[-.45,.04],[0,.77],[.45,.04],[1,.45],[.86,-.47]])crown.lineTo(x,y);
crown.closePath();
const crest=new T.ExtrudeGeometry(crown,{depth:.08,bevelSize:.035,bevelThickness:.04,bevelSegments:1});
const orb=new T.SphereGeometry(1,12,8),rock=new T.DodecahedronGeometry(1);
const jewel=new T.OctahedronGeometry(1);
const fin=new T.Shape();fin.moveTo(-1,0);fin.lineTo(0,1);fin.lineTo(1,0);fin.closePath();
const ray=new T.ShapeGeometry(fin);
function tools(b,kit,x0=0,z0=0,angle=0){
  const {post,drum}=kit;
  const add=(geo,c,x,y,z,w=1,h=1,d=1,roll=0,pitch=0,yaw=0,key='enamel')=>{
    b.add(key,geo,c,x0+cos(angle)*x+sin(angle)*z,y,z0-sin(angle)*x+cos(angle)*z,w,h,d,angle+yaw,pitch,roll);
  };
  const box=(...a)=>add(post,...a);
  const disc=(r,h,c,x,y,z,vertical=false,n=36)=>add(drum(r,r,h,n),c,x,y,z,1,1,1,0,vertical?pi/2:0);
  const hoop=(r,t,c,x,y,z,tilt=0,yaw=0)=>add(new T.TorusGeometry(r,t,6,40),c,x,y,z,1,1,1,0,tilt,yaw);
  function banner(x,y,z,s){
    box(gold,x,y,z,2.5*s,4.2*s,.13);
    box(teal,x,y+.05,z+.09,2.32*s,4.04*s,.1);
    add(ray,gold,x,y-2.02*s,z+.07,1.26*s,.92*s,1,pi);
    add(ray,teal,x,y-2*s,z+.13,1.14*s,.77*s,1,pi);
    add(crest,gold,x,y-.1*s,z+.18,.8*s,.8*s,.55);
    box(gold,x,y+2.12*s,z+.08,2.96*s,.15*s,.24);
  }
  function arch(r,h,t,z,c){
    for(const s of [-1,1])box(c,s*r,h/2,z,t,h,1.3*t);
    for(let i=0;i<19;i++){
      const a=(i+.5)*pi/19;
      box(i===9?gold:c,r*cos(a),h+r*sin(a),z,t,(r+t*.46)*pi/19,1.31*t,a);
    }
  }
  return {box,disc,hoop,add,banner,arch};
}

export function treasury(b,kit){
  // Behind the north transit seal, outside the collision rim.
  const {box,disc,hoop,add,banner,arch}=tools(b,kit,0,-33);
  box(cream,0,2,-2,36,16,5);
  box(cream,0,-2,1,38,3.92,8);
  for(let i=0;i<3;i++)box(ivory,0,.17*i,4.5-i*.4,13-i,.22,.86);
  for(let i=0;i<15;i++){
    const a=pi*i/14,x=10.2*cos(a),y=8.8+10.1*sin(a);
    box(teal,x,y,.74,1.32,2.13,1,a);
    box(gold,x,y,.95,1.58,.19,1.26,a);
    if(i%3===0)add(jewel,0xffc74a,x,y,1.64,.48,.64,.33,0,0,a);
  }
  box(navy,0,5,.6,20,10,1);
  arch(10.8,8,2.4,0,ivory);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const x=s*(11.8+i*2.6),h=15-i*2,z=.35+i*.74;
      box(i%2?ivory:cream,x,h/2-2,z,3,h+4,3.25);
      for(const y of [1,h-2,h])box(y===h-2?gold:ivory,x,y,z,3.38,.66,3.6);
      box(teal,x,h-.8,z,3.1,.83,3.4);
      add(orb,gold,x,h+.56,z,.55,.6,.55);
    }
    for(let j=0;j<8;j++){
      const h=1+(j%3)*.71;
      add(rock,j%2?0x2d9c52:0x7ed24e,s*(12.2+j*.78),14.7-j*.48,1.9,1.12,h,1.28,j);
      add(rock,j%2?0x277646:0x62b238,s*(15.9+j*.38),h*.57,4.68,1.7,h,1.48,j);
    }
    banner(s*12.4,8.4,2.25,1.55);
    for(let i=0;i<7;i++){
      const x=s*(6.3+i*1.05),h=1+(i*11%7)*.59,z=3.52+.6*sin(i*7);
      disc(.87,h,0xe68a19,x,h/2,z,false,12);
      for(let j=0;j<h;j+=.55)disc(.9,.15,gold,x,j+.15,z,false,12);
    }
  }
  for(const [r,z,c] of [[10.6,.7,teal],[9.14,1,navy],[8.84,1.35,gold],[8.21,1.65,0x9c4514],[7.9,1.9,0xf18c16],[6.9,2.04,0xffae14]]){
    disc(r,.48,c,0,8.7,z,true,64);
  }
  for(let i=0;i<32;i++){
    const a=i*tau/32,x=-sin(a),y=cos(a);
    add(ray,gold,x*8.84,8.7+y*8.84,1.28,.67,i%2?.85:1.64,1,a);
    add(orb,0xffea92,8.5*x,8.7+8.5*y,1.67,.14,.14,.14);
    if(i%4===0){
      box(0x8e411c,x*5.23,8.7+y*5.23,2.31,.84,5.8,.32,a);
      box(0xffdc58,x*5.23,8.7+y*5.23,2.56,.48,5.75,.46,a);
      box(gold,x*6.9,8.7+y*6.9,2.76,1.38,1.5,.7,a);
      add(orb,0xfff3aa,x*6.9,8.7+y*6.9,3.15,.27,.27,.13);
    }
  }
  for(const r of [7.86,6.95,3.24])hoop(r,.18,0xffda54,0,8.7,2.33);
  disc(3.38,1.26,0x9c4a16,0,8.7,2.67,true);
  disc(3.1,.48,0xe78b18,0,8.7,3.28,true);
  hoop(3,.24,0xffd555,0,8.7,3.52);
  add(crest,0xffec76,0,8.7,3.6,2.12,2.12,3);
  box(gold,0,7.33,3.7,3.45,.29,.42);
  add(jewel,0x9eeaff,0,2.6,4.2,1.52,1.91,1.52,.07,0,.45);
}

export function citadel(b,k,site){
  const old=site.batch;
  const {annulus,cliff}=k,{arenaRadius:r,bridge}=vaultMap;
  site.cliff(0,0,0,r,23,17);
  site.place('Paving',0,0,0);
  site.place('Compass',0,0,0);
  site.place('Grand stair',0,0,0);
  // Keep collision heights visible even before the stonework downloads.
  const l=vaultMap.levels;
  for(let i=0;i<2*l.steps;i++){
    const r=l.radius-i*l.run-(i>=l.steps?l.landing:0);
    const y=(i+.5)*l.rise-.12;
    old.add('enamel',k.post,cream,0,y,-l.axis+r/2,2*l.half,.24,r);
    old.add('enamel',k.post,cream,0,y,-l.axis-3,2*(l.half+r),.24,6);
    for(const s of [-1,1])old.add('enamel',k.drum(r,r,.24,48),cream,s*l.half,y,-l.axis);
  }
  old.add('rock',cliff(r,23,17,96),0xb0a2ae,0,-.06,0,1,1,1,0,0,0,v=>Math.max(.26,1+v.y*.04));
  for(const [inner,outer,c,key] of [[0,r,0xffe3c3,'paver'],[10.6,11,teal],[11,11.16,gold],[17,27,0x95c75e,'grass'],[27,r,cream,'paver'],[28,28.28,gold],[7.3,7.55,gold],[6.7,7.28,teal],[1.96,2.12,gold],[0,1.96,teal]]){
    (outer<8?old:b).add(key||'enamel',annulus(inner,outer,112),c,0,key==='grass'?-.019:key?-.03:.003,0);
  }
  // Ring of dressed stone around a recessed compass.
  for(let j=0;j<56;j++){
    const a=tau*j/56;
    const t=tools(old,k,0,0,a);
    t.box(j%2?cream:ivory,0,-.07,9.94,1.07,.11,.95);
    t.box(gold,0,.012,7.18,.07,.03,j%7===0?.9:.42);
  }
  for(let i=0;i<8;i++){
    const a=i*pi/4,cardinal=i%2===0;
    const {box}=tools(b,k,0,0,a),{add:local}=tools(old,k,0,0,a);
    box(ivory,0,-.074,21.6,cardinal?5.8:6.8,.12,13.4,0,0,0,'paver');
    for(const s of [-1,1])box(gold,s*(cardinal?2.88:3.38),-.008,21.6,.14,.043,13.4);
    for(let j=0;j<2;j++){
      const r=j?6.6:7.96;
      local(ray,j?0xffeb8a:0xd08314,0,.016+j*.004,-1.53,j?.58:1.48,r,1,0,-pi/2);
    }
    // Hang the crest between the two fountains. The stone sill sits
    // below the deck, leaving the portal and its approach unobstructed.
    if(cardinal){
      const front=tools(b,k,0,0,a);
      front.box(cream,0,-1.19,r+.15,3.66,2.28,1.14);
      front.box(gold,0,-.21,r+.76,3.82,.22,.4);
      front.banner(0,-3.48,r+.86,1.51);
    }
    for(let j=0;j<6;j++){
      const t=a+(j+.5)*pi/24;
      if(Math.abs(t-a-pi/8)>.19)continue;
      const wall=tools(b,k,0,0,t);
      wall.box(cream,0,-.56,r+.09,4,2.18,.76);
      wall.box(gold,0,.56,r+.09,4,.15,.82);
      if(j%2)wall.add(orb,gold,0,.86,r+.09,.33,.33,.33);
    }
    for(const s of [-1,1]){
      const t=tools(b,k,0,0,a+.39+s*.21);
      t.box(cream,0,-1.16,r,1.22,3.89,1.28);
      t.box(gold,0,.86,r,1.45,.25,1.42);
      t.add(orb,gold,0,1.31,r,.5,.52,.5);
    }
    // Follow the curve with offset courses and mossy, fractured ledges.
    for(let j=0;j<6;j++){
      const t=a+.227+j*.066;
      const ledge=tools(b,k,0,0,t);
      const drop=2.24+.7*cos(11*t)+.42*sin(j*8);
      ledge.box(j%2?cream:0xebbb94,0,-1.97,r+.12,1.91,1.09,.81);
      ledge.add(rock,0x996879,0,-drop-1.91,r-.75,1.54,2.82,1.28,t);
      ledge.add(rock,0x39764a,0,-drop,r+.12,1.21,.52,.78,t);
    }
    for(const delta of [.232,.32,.406,.49,.56]){
      const t=a+delta;
      site.place('Ivy cascade',sin(t)*(r+.47),-.3,cos(t)*(r+.47),t,.93,1.2+.6*sin(t*13),1);
    }
  }
  for(let i=0;i<4;i++){
    const a=pi/4+i*pi/2,{box,add}=tools(old,k,0,0,a);
    const length=bridge.end-bridge.start,mid=bridge.start+length/2,w=bridge.width;
    site.place("Causeway",mid*sin(a),0,mid*cos(a),a,w/5.65,1,length/13);
    box(cream,0,-.65,mid,2*w,1.26,length,0,0,0,'paver');
    box(teal,0,-.035,mid,3.2,.09,length);
    for(const s of [-1,1]){
      box(gold,1.58*s,-.016,mid,.14,.08,length);
      box(ivory,w*s,.19,mid,.48,.73,length);
      box(gold,w*s,.59,mid,.51,.12,length);
      for(const z of [28.6,bridge.end-1.55]){
        box(cream,w*s,-.95,z,1.24,4.6,1.37);
        box(gold,w*s,1.36,z,1.37,.18,1.52);
        add(orb,gold,w*s,1.85,z,.48,.48,.48);
      }
      for(let j=0;j<9;j++){
        const u=(j+.5)*pi/9;
        box(ivory,(w-.31)*s,-5.9+4.83*sin(u),mid+4.83*cos(u),.62,.76,1.89,0,u-pi/2);
      }
    }
    for(let j=0;j<4;j++)add(jewel,gold,0,.035,29.5+j*2.5,.52,.05,.99);
  }
}

// Local origin at each garden's outer edge. No solid landmarks on the
// approach or on the six rotating treasure positions.
export function landmark(b,k,kind,base,fallback){
  const basic=tools(fallback,k,base.x+vaultMap.levels.offset,base.z+vaultMap.levels.offset,-3*pi/4);
  const {box,add}=tools(b,k,base.x+vaultMap.levels.offset,base.z+vaultMap.levels.offset,-3*pi/4);
  const dark=0x422b4a;
  // Dress the back of each terrace as well as the side facing the bank.
  // These hang beyond the boundary, leaving all pickup lanes open.
  const trim=[0x20b7b2,0xbe74ff,0x99ecff,0xff6d1a][kind];
  for(let i=-7;i<=7;i++){
    const a=i*.224,x=8*sin(a),z=-1-8*cos(a);
    const h=1+1.4*(.5+.5*sin(i*8.5));
    if(kind===1){
      box(cream,x,.31,z,1.93,.78,.75,0,0,-a);
      box(gold,x,.74,z,1.88,.12,.87,0,0,-a);
      if(i%3===0){
        box(ivory,x,1.94,z,.57,3.9,.57);
        add(orb,gold,x,3.97,z,.44,.48,.44);
      }
      add(jewel,trim,x,-2,z-.57,.62,3,.7);
    }else{
      add(rock,kind===0?0x6eaa46:kind===2?0xabedff:dark,x,.06,z,1.41,h,1.56,i);
      if(kind===0){
        for(let j=0;j<3;j++)add(rock,j%2?0x27864b:0x61b731,x+.42*j,-j*1.46,z-1.22,.9,1.68,.93,j);
      }else add(jewel,trim,x,h,z,.45,h,.46,i*.14);
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i*2.2,z=-5+.24*i*i;
    if(kind===0||kind===1){
      box(cream,x,.21,z,2.16,.47,1.22,i*.03,0,-i*.21);
      add(rock,kind===0?0x1c8b53:0xa344d3,x,.72,z,1.2,.95,1.28,i);
      add(rock,kind===0?0x8bcc32:0xe96afb,x,.77,z+.73,.81,.92,.86,i);
    }
  }
  // Frame the stairs from off the main path. The two wings point inwards.
  for(const s of [-1,1]){
    const x=s*6.8;
    if(kind===2){
      // Snow shelves overhanging three layers of pine needles.
      for(let j=0;j<3;j++){
        const px=x+s*(j===1?2:-.4),pz=1.4+j*2.4,h=[5.5,3.6,2.9][j];
        add(rock,0xe1faff,px,.18,pz,1.95,.68,1.64);
        box(0x593345,px,.9,pz,.44,1.9,.44);
        for(let n=0;n<3;n++){
          const y=h*(.36+n*.23),w=h*(.32-.05*n);
          basic.add(k.drum(.05,w,h*.48,9),0x086175,px,y,pz);
          basic.add(k.drum(.02,w*.94,h*.39,9),0xf2ffff,px,y+.09*h,pz);
        }
      }
    }else if(kind===1){
      const frame=[k,base.x+vaultMap.levels.offset-(x+3)*Math.SQRT1_2,
        base.z+vaultMap.levels.offset+(x-3)*Math.SQRT1_2,-3*pi/4-s*.38];
      const wing=tools(fallback,...frame);
      wing.arch(1.53,3.48,.48,0,cream);
      wing.box(gold,0,3.59,.38,2.13,3.84,.12);
      wing.box(0x59218d,0,3.59,.46,1.94,3.65,.1);
      wing.add(crest,gold,0,3.6,.57,.76,.76,.5);
      for(let j=-1;j<=1;j++){
        wing.add(jewel,j?0xc563ff:0x8632ea,j*.83,1.13,1,.68,j?1.39:2.21,.67,-j*.4);
      }
    }else if(kind===3){
      for(let j=0;j<6;j++){
        const h=1.8+2.9*(.5+.5*cos(j*4)),px=x+s*sin(j*2),pz=.6+j*1.31;
        basic.add(k.drum(.98,1.14,h,6),0x402438,px,h/2,pz);
        basic.add(k.drum(1,1,.13,6),0xff6508,px,h-.48,pz,1,1,1,0,0,0,'light');
        basic.add(k.drum(.78,.93,.2,6),0x713438,px,h,pz);
      }
    }else{
      add(orb,0x006d72,x,.05,3,3.14,.52,3.48);
      add(orb,0x0ddac8,x,.31,3,3,.31,3.36);
      for(let j=0;j<7;j++){
        const px=x+1.78*sin(2.4*j),pz=3+1.9*cos(2.4*j);
        basic.add(orb,0x8bdc27,px,.58,pz,.58,.07,.55);
        if(j%2)for(let n=0;n<6;n++){
          const a=n*pi/3;
          basic.add(rock,0xff6699,px+.14*sin(a),.74,pz+.14*cos(a),.13,.21,.13);
        }
      }
    }
  }
  // The ring stays clear of the six hazard tiles and the gateway.
  const surface=[0x14cdc5,0x9627cb,0x77dcff,0xff5612][kind];
  const {add:floor}=tools(b,k,base.x,base.z);
  floor(k.annulus(7.99,8.42,64),surface,0,.028,0,1,1,1,0,0,0,'light');
  for(const r of [7.95,8.49])floor(k.annulus(r,r+.09,64),gold,0,.033,0);
  for(let i=0;i<24;i++){
    const a=i*pi/12;
    if(cos(a)<-.76)continue;
    const x=10.68*sin(a),z=11.16-10.68*cos(a);
    box(kind===3?dark:cream,x,.24,z,2.75,.49,.62,0,0,-a);
    box(gold,x,.55,z,2.75,.14,.64,0,0,-a);
    if(i%3===0){
      box(cream,x,1,z,.82,2,.82);
      add(orb,gold,x,2.12,z,.47,.49,.47);
    }
    if(kind===1||kind===2)(kind===1?basic.add:add)(jewel,kind===2?0x68dbff:0xa84bff,x,1.02,z,.52,1.45,.52,i*.38);
  }
}

export function basicLandmark(b,k,kind,base){
  const {box,add,disc,hoop,arch}=tools(b,k,base.x+vaultMap.levels.offset,base.z+vaultMap.levels.offset,-3*pi/4);
  const dark=0x422b4a;
  if(kind===3){
    // A gilded mallet hung above the smithy's anvil.
    for(let j=-5;j<=5;j++){
      const h=3+2.3*Math.cos(j*2);
      add(rock,j%2?dark:0x882e2d,j*1.51,h/2,-2,1.66,h,1.69,j*.17);
      box(0xff5a0c,j*1.51,.36,.06,.24,1.26,.44,0,0,0,'light');
    }
    box(dark,0,1,1,6.2,2,3);
    box(0xff5404,0,1,2.57,3.8,1.4,.16,0,0,0,'light');
    for(let i=-3;i<=3;i++)box(dark,i*.5,.95,2.71,.13,1.6,.14);
    box(0xff7024,0,2,1,6.55,.18,3.15,0,0,0,'light');
    box(0x692b22,0,6,1,.97,8.5,1,-.33);
    for(let i=0;i<6;i++)box(gold,(i-3)*.31,6+(i-3)*.9,1,1.18,.17,1.18,-.33);
    box(gold,1.31,9.8,1,7.4,3.6,3.35,-.33);
    for(const s of [-1,1])box(0xffdd70,1.31+s*3.2,9.8-s*1.1,1,.9,4.03,3.7,-.33);
    add(crest,0xffef86,1.31,9.8,2.77,1.62,1.62,2,-.33);
  }else if(kind===1){
    for(let j=0;j<4;j++)disc(4.5-j*.48,.65,j%2?gold:0x9063cd,0,j*.65,0);
    disc(1.4,2,gold,0,3,0);
    add(new T.IcosahedronGeometry(1,1),0x9530fa,0,7,0,2.81,2.81,2.81);
    for(let j=0;j<4;j++)hoop(4.32+j*.21,.21,gold,0,7,0,j*.81,j*1.12);
    for(let j=0;j<8;j++)add(orb,0xffe2a1,4.32*sin(j*pi/4),7+4.32*cos(j*pi/4),0,.38,.38,.38);
    for(let j=0;j<5;j++)add(jewel,0xe7adff,1.9*sin(j*2.5),7+1.6*cos(j*2.5),2.49,.2,.41,.21);
  }else{
    const ice=kind===2;
    arch(2.88,3.4,1.1,0,ice?0xc5f5ff:0xffe1ab);
    add(crest,gold,0,6.33,.93,1.28,1.28,1);
    for(const s of [-1,1]){
      box(gold,2.88*s,1,0,1.43,.41,1.66);
      if(ice){
        for(let j=0;j<5;j++){
          const h=3+3.8*sin((j+1)*.61);
          add(jewel,[0x6ceaff,0x2794ff,0x3fccff][j%3],s*(3+j*1.35),h*.74,-1,1.56,h,1.57,-s*(j-1)*.16,0,j);
        }
      }else{
        for(let j=0;j<5;j++){
          add(rock,0x6eb732,s*(j*.68),6.44-.12*j*j,.39,.75,.66,.82,j);
          add(rock,0x328642,s*(2.2+j*.22),4.9-j*.78,.81,.43,.9,.51,j);
        }
        for(let i=0;i<5;i++)box(0x93552e,s*(6+.29*i),.8+i*1.44,2,.63,1.65,.65,-s*.23);
        for(let i=0;i<10;i++){
          const a=tau*i/10;
          add(rock,i%2?0x258449:0x69bd44,7.38*s+cos(a)*1.65,7.22+sin(i*4)*.52,2+sin(a)*1.65,2.55,.54,.75,0,.07,-a);
        }
      }
    }
    for(let i=-3;i<=3;i++){
      const y=ice?4.2+cos(i*3)*1.5:1.7+.32*cos(i*2);
      add(rock,ice?0x209ade:0x466444,i*.82,y/2,-1,.81,y*.65,.94,i);
      add(rock,ice?0xccfaff:0x87ba34,i*.82,y,-1,.94,.44,.81,i);
    }
    disc(2.48,.07,ice?0x81efff:0x10bcbf,0,.024,1.9);
  }
}
