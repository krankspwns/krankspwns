// Joint space uses the same units as the card table. +X is the bite axis.
import * as T from '/vendor/three-0.170.0.module.min.js';
const V=T.Vector3, pi=Math.PI, {sin,cos}=Math;
const gold=0xffaa28, pale=0xffed99, pearl=0xfff5df, ink=0x101329, gum=0x911339, cyan=0x36fbff;
function joint(p,x=0,y=0,z=0){
  const j=new T.Group(); j.position.set(x,y,z);p.add(j);return j;
}
const enamel=new T.MeshPhongMaterial({vertexColors:true,shininess:42,specular:0x333346});
const light=new T.MeshBasicMaterial({vertexColors:true});
function add(p,geo,col){
  const mesh=new T.Mesh(geo,col<0?light:enamel);
  const c=new T.Color(Math.abs(col)), a=new Float32Array(geo.attributes.position.count*3);
  for(let i=0;i<a.length;i+=3)c.toArray(a,i);
  geo.setAttribute('color',new T.BufferAttribute(a,3));p.add(mesh);return mesh;
}
function oval(p,c,x,y,z,w,h,d,r=0){
  const m=add(p,new T.SphereGeometry(1,20,14),c);
  m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=r;return m;
}
// Parallel-transport elliptical cross sections along a curved spine.
// Flexible limbs reuse the same vertex/index buffers throughout the attack.
function loft(p,c,points,flex=false){
  const n=12, steps=(points.length-1)*5, geo=new T.BufferGeometry();
  const pos=new T.BufferAttribute(new Float32Array((steps+1)*n*3),3), idx=[];
  for(let i=0;i<steps;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n;idx.push(a,b,a+n,b,b+n,a+n);
  }
  for(let i=1;i<n-1;i++){
    const end=steps*n;
    idx.push(0,i+1,i,end,end+i,end+i+1);
  }
  geo.setIndex(idx);geo.setAttribute('position',pos);
  const mesh=add(p,geo,c);mesh.userData.flex=flex;
  const path=new T.CatmullRomCurve3(points.map(q=>new V(...q)) ,false,'catmullrom');
  const axis=new V(),side=new V(),up=new V(),v=new V(),before=new V();
  function bend(q){
    q.forEach((pt,i)=>path.points[i].set(...pt));
    side.set(0,0,1);
    for(let i=0;i<=steps;i++){
      const t=i/steps,k=Math.min(q.length-2,Math.floor(i/5)),f=i/5-k;
      path.getPoint(t,v);path.getPoint(Math.max(0,t-.001),before);
      path.getPoint(Math.min(1,t+.001),axis).sub(before).normalize();
      if(Math.abs(side.dot(axis))>.999)side.set(1,0,0);
      up.crossVectors(side,axis).normalize();side.crossVectors(axis,up);
      const a=q[k],b=q[k+1],h=a[3]*(1-f)+b[3]*f,d=(a[4]??a[3])*(1-f)+(b[4]??b[3])*f;
      for(let j=0;j<n;j++){
        const u=cos(j*2*pi/n)*h,w=sin(j*2*pi/n)*d;
        pos.setXYZ(i*n+j,v.x+up.x*u+side.x*w,v.y+up.y*u+side.y*w,v.z+up.z*u+side.z*w);
      }
    }
    pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
  }
  bend(points);return bend;
}
// Bake rigid detail into one coloured surface per material and moving joint.
function batch(p){
  for(const j of [...p.children])if(j.isGroup)batch(j);
  for(const mat of [enamel,light]){
    const parts=p.children.filter(m=>m.material===mat&&!m.userData.flex);
    if(parts.length<2)continue;
    const geo=new T.BufferGeometry(),indices=[],data={position:[],normal:[],color:[]};
    for(const m of parts){
      m.updateMatrix();const g=m.geometry.applyMatrix4(m.matrix),offset=data.position.length/3;
      for(const i of g.index.array)indices.push(i+offset);
      for(const k in data)data[k].push(...g.attributes[k].array);
      p.remove(m);g.dispose();
    }
    for(const k in data)geo.setAttribute(k,new T.Float32BufferAttribute(data[k],3));
    geo.setIndex(indices);p.add(new T.Mesh(geo,mat));
  }
}
function jewel(p,x,y,z,s,c){
  oval(p,gold,x,y,z,s,s,s*.65);
  oval(p,ink,x,y,z*1.01,s*.81,s*.81,s*.72);
  oval(p,-c,x,y,z*1.02,s*.59,s*.59,s*.78);
  oval(p,-0xffffff,x-s*.15,y+s*.23,z+Math.sign(z)*s*.8,s*.2,s*.2,s*.15);
}
function eye(p,x,y,z,s,c){
  const j=joint(p,x,y,z);j.rotation.y=Math.sign(z)*.44;
  oval(j,ink,0,0,0,13*s,8*s,4*s,-.42);
  oval(j,-c,1*s,0,0,10*s,5*s,5*s,-.42);
  oval(j,ink,3*s,-s,0,2*s,4*s,5.3*s);
  oval(j,-0xffffff,0,s,0,2*s,2*s,5.5*s);
}
function fang(p,x,y,z,l,r){
  loft(p,pearl,[[x,y,z,r],[x+1,y+l*.48,z,r*.75],[x-2,y+l,z,0]]);
}
function hound(root,fox,accent,tier){
  const fur=fox?[0,0xff9d30,0xffd297,0xfff2d5][tier]:[0,0x507194,0x9b233e,0x344788][tier];
  const ruff=fox?0xffbb68:tier===2?0xffbd7c:0xa8dfff,mark=fox?0xc81738:0x22204a;
  const body=joint(root,-6,0),head=joint(body,66,17),jaw=joint(head,9,-12);
  oval(body,fur,-3,0,0,66,28,26);oval(body,pearl,32,1,0,31,36,31);
  oval(head,fur,0,4,0,35,34,33);
  oval(head,pearl,21,-6,0,29,13,21);oval(head,ink,46,-1,0,7,6,10);
  oval(jaw,mark,16,-2,0,22,7,15);oval(jaw,pearl,17,-6,0,21,6,16);
  const legs=[],tails=[];
  for(const a of [-1,1]){
    const ear=joint(head,-10,21,17*a);ear.rotation.x=a*.24;
    loft(ear,mark,[[0,-6,0,18,13],[-3,16,0,15,11],[-15,42,0,0]]);
    loft(ear,fox?0xf77c68:0x8598f9,[[6,1,7*a,11,5],[-1,17,7*a,8,5],[-12,36,4*a,0]]);
    for(let i=0;i<4;i++){
      loft(body,i%2?ruff:pearl,[[42,15-i*9,a*16,15],[24,21-i*13,27*a,13],[2-i*4,32-i*21,31*a,0]]);
      loft(head,i%2?fur:ruff,[[4,-2-i*4,a*20,10],[-13,2-i*7,a*30,8],[-34,12-i*11,a*38,0]]);
    }
    loft(head,mark,[[29,10,17*a,1],[15,14,29*a,4],[-4,25,25*a,0]]);
    loft(head,mark,[[23,0,22*a,0],[10,-5,31*a,3],[-6,-4,35*a,0]]);
    eye(head,19,6,26*a,1,fox?0xff9420:cyan);
    fang(head,38,-13,12*a,-11,3.5);
    fang(jaw,28,-1,12*a,7,3);
    jewel(body,31,-7,a*33,11,accent);
    if(!fox){
      // Swept silver cheek guard and layered hackles.
      for(let i=0;i<3;i++){
        loft(head,i===1?0x526dad:0xbbefff,[[10,-9-i*2,a*29,3],[-13,-4-i*7,a*34,6],[-45,7-i*11,a*35,0]]);
        loft(body,i===1?0x4d71a5:0x91ceff,[[26-i*10,19,a*11,11],[17-i*10,32,a*15,8],[-6-i*10,44-i*4,a*17,0]]);
      }
    }
    for(const f of [-1,1]){
      const leg=joint(body,39*f,-4,a*18);legs.push({leg,f,a});
      loft(leg,fur,[[0,9,0,13],[-6,-11,0,14],[f*5,-26,0,7],[f*10,-40,0,7]]);
      oval(leg,gold,f*8,-34,0,9,5,9);oval(leg,mark,f*9,-39,0,9,5,9);
      for(let i=-1;i<=1;i++)oval(leg,pearl,f*10+6,-45,i*6,11,7,5);
    }
  }
  loft(head,gold,[[26,15,0,0],[11,33,0,5,11],[-9,41,0,0]]);
  const count=fox?tier*3:1;
  for(let i=0;i<count;i++){
    const j=joint(body,-48,5,0),a=fox?(i-(count-1)/2)*.30:.36;
    tails.push({j,a});
    const tip=fox?(i%2?0xff502e:0xffb528):0x84ecff;
    loft(j,fur,[[0,0,0,8],[-35,3,0,13],[-67,14,0,fox?16:22],[-95,12,0,12],[-114,15,0,0]]);
    loft(j,tip,[[-74,13,0,0],[-91,12,0,14],[-110,12,0,9],[-133,26,0,0]]);
    loft(j,gold,[[-76,14,0,15],[-80,14,0,15],[-82,14,0,13]]);
  }
  return ({stride,bite=0,t})=>{
    root.rotation.y=-.58+.38*sin(t*.006);
    body.rotation.z=.095*cos(stride);
    head.rotation.z=.12*sin(stride)-.09+bite*.19;
    jaw.rotation.z=-.07-bite*.68;
    for(const {leg,a,f} of legs)leg.rotation.z=f*(.7+.57*sin(stride+a*.65));
    for(const {j,a} of tails){
      j.rotation.z=-a-.18-.13*sin(t*.009+a*3);j.rotation.y=.45*sin(a*5+t*.003);
    }
  };
}
function winged(root,dragon,accent,tier){
  const coat=dragon?[0,0x328747,0x94192c,0x008674][tier]:[0,0x824521,0xb11b29,0x542167][tier];
  const trim=dragon?(tier===2?0xffc441:0x51f5bf):0xe58232;
  const body=joint(root,dragon?-86:-14,dragon?-29:0);
  oval(body,coat,0,0,0,56,34,34);oval(body,dragon?gold:pearl,12,-10,0,43,24,28);
  const face=joint(root,dragon?18:49,dragon?3:13),jaw=joint(face,10,-10);
  const wings=[],feet=[],tail=joint(body,-35,0);
  if(dragon){
    loft(root,coat,[[-113,-26,0,14],[-61,-23,0,36],[-28,3,0,27],[15,2,0,27]]);
    for(let i=0;i<5;i++)loft(root,gold,[[-74+i*14,4+i*5,0,9],[-84+i*14,23+i*5,0,5],[-100+i*14,33+i*5,0,0]]);
    loft(tail,coat,[[0,0,0,25],[-52,0,0,19],[-88,39,0,12],[-79,85,0,6],[-51,108,0,0]]);
    oval(face,coat,0,3,0,46,40,41);
    oval(face,trim,43,0,0,37,16,27);oval(face,coat,56,4,0,25,14,26);
    oval(jaw,coat,29,-9,0,38,11,24);oval(jaw,gum,30,-3,0,36,7,21);
    oval(jaw,-0xff7124,26,3,0,24,5,15);
  }else{
    oval(face,pearl,0,0,0,34,33,32);
    loft(face,gold,[[14,0,0,14,18],[39,0,0,12,14],[53,-6,0,8],[55,-22,0,0]]);
    loft(jaw,0xff7309,[[0,0,0,8,12],[21,-5,0,6],[37,1,0,0]]);
    for(let i=-4;i<=4;i++)loft(tail,i%2?trim:gold,[[0,0,0,8],[-44,i*6,i*5,10,6],[-88+Math.abs(i)*7,i*9,i*8,0]]);
  }
  for(const a of [-1,1]){
    for(let i=0;i<5;i++)loft(face,dragon?(i%2?gold:0xe95028):pearl,
      [[-6,16-i*8,18*a,13],[-26,21-i*10,25*a,11],[-56,35-i*18,31*a,0]]);
    if(dragon){
      loft(face,gold,[[-8,30,a*23,12],[-29,53,a*32,9],[-66,76,a*37,0]]);
      if(tier===3)loft(face,pale,[[-28,50,a*31,7],[-36,71,a*37,4],[-32,86,a*38,0]]);
      oval(face,ink,67,9,a*19,6,3,4,.33);
      for(let i=0;i<4;i++){
        fang(face,30+i*12,-9,19*a,i===3?-20:-12,6);
        fang(jaw,25+i*11,-1,18*a,10,4);
      }
      loft(face,gold,[[61,-2,20*a,3],[26,-16,50*a,2],[-16,-28,63*a,1],[-62,-10,76*a,0]]);
    }
    const z=dragon?36:26;
    eye(face,18,8,z*a,dragon?1.23:.96,dragon?0xffc835:cyan);
    loft(face,dragon?gold:0xffc353,[[33,8,a*(z-8),1],[14,18,a*z,6],[-21,33,a*(z+1),0]]);
    const w=joint(body,1,14,a*21);w.scale.z=a;wings.push({w,a});
    loft(w,coat,[[0,0,0,17],[12,43,37,15],[-17,76,72,9],[-97,105,102,0]]);
    for(let i=0;i<11;i++){
      const y=32+i*8,z=20+i*7,x=-100-i*3;
      loft(w,dragon?(i%3?0x056578:gold):(i%2?coat:0x792791),
        [[9,i*6,i*6,9,8],[-32,y*.63,z*.86,13,7],[x*.75,y*.91,z*1.21,11,6],[x,y,z*1.5,0]]);
      if(!dragon)loft(w,i%2?gold:trim,[[x*.6,y*.8,z*1.1,0],[x*.81,y*.94,z*1.31,10,7],[x-9,y+5,z*1.55,0]]);
    }
    for(let i=0;i<6;i++)loft(w,i%2?trim:gold,[[1,i*8,i*7+6,9],[-28,i*10+9,i*10+20,11],[-69,i*13+11,i*11+33,0]]);
    jewel(w,0,21,26,14,accent);
    const f=joint(body,15,-10,a*18);feet.push(f);
    loft(f,coat,[[0,2,0,15],[8,-19,0,11],[23,-26,0,7]]);
    for(let j=-1;j<2;j++){
      oval(f,gold,24,-26,j*7,13,6,5);
      loft(f,ink,[[31,-26,j*7,5],[39,-30,j*7,3],[38,-39,j*7,0]]);
    }
  }
  return ({flap,dive=0,bite=0,t})=>{
    const phase=dragon?t*.011:flap;
    root.rotation.y=-.44+.29*sin(t*.005);
    body.rotation.z=.06*sin(phase);face.rotation.z=.09*cos(phase)+bite*.14;
    jaw.rotation.z=-.07-.63*bite-.28*dive;
    for(const {w,a} of wings)w.rotation.x=a*(.25+.72*sin(phase)+.46*dive);
    for(const f of feet)f.rotation.z=.88*dive+.19*sin(phase);
    tail.rotation.y=.47*cos(phase);tail.rotation.z=.17*sin(phase);
  };
}
function shark(root,accent,tier){
  const blue=[0,0x0b90aa,0xa73539,0x1753a4][tier],fin=tier===2?0x590d29:0x103369;
  const jaw=joint(root,36,-10),tail=joint(root,-67,0);
  loft(root,blue,[[-96,2,0,10],[-48,2,0,31],[3,5,0,44],[53,11,0,37,43],[101,9,0,21,29],[134,1,0,0]]);
  loft(root,pearl,[[-70,-6,0,5],[-21,-18,0,21,33],[33,-16,0,24,38],[70,-4,0,10,34],[130,0,0,0]]);
  loft(root,fin,[[3,27,0,29,13],[-6,60,0,19,9],[-38,97,0,0]]);
  loft(tail,blue,[[0,0,0,22],[-46,2,0,10],[-73,7,0,6]]);
  for(const a of [-1,1]){
    loft(tail,fin,[[-55,2,0,11,7],[-76,24*a,0,14,6],[-103,(a>0?68:-41),0,0]]);
    loft(root,blue,[[3,-8,25*a,17,11],[-24,-26,55*a,13,8],[-68,-42,91*a,0]]);
    for(let j=0;j<3;j++)loft(root,ink,[[11+j*9,23,39*a,0],[5+j*9,7,44*a,3],[9+j*9,-9,42*a,0]]);
    eye(root,66,14,40*a,1.18,0xff5317);
    loft(root,-accent,[[61,24,39*a,0],[35,22,44*a,2],[4,32,34*a,0]]);
    oval(root,ink,108,9,23*a,5,2,3);
    for(let i=0;i<6;i++){
      fang(root,59+i*11,-7+i, a*(28-i*2),-14,6);
      fang(jaw,22+i*10,-2,a*(25-i*2),13,5);
    }
  }
  oval(jaw,pearl,40,-12,0,48,14,32);oval(jaw,gum,41,-5,0,45,9,29);
  oval(jaw,0xff545b,32,0,0,30,6,19);
  return ({bite,t})=>{
    root.rotation.y=-.22-.17*sin(t*.009);root.rotation.x=.15*sin(t*.007);
    tail.rotation.y=.78*sin(t*.016);jaw.rotation.z=-bite*.68;
  };
}
function kraken(root,accent,tier){
  const hide=[0,0x146882,0x98213e,0x6b218e][tier], mantle=[0,0x2c9ca8,0xdd5348,0xa436a0][tier];
  const head=joint(root), arms=[];
  oval(head,hide,0,51,-7,64,78,55);
  oval(head,mantle,0,19,1,65,42,53);
  for(const a of [-1,1]){
    const socket=joint(head,a*31,31,44);socket.rotation.z=a*.44;
    oval(socket,ink,0,0,0,24,15,9);
    oval(socket,-0xff9f12,0,1,4,19,10,9);
    oval(socket,ink,-a*3,0,10,4,10,5);
    oval(socket,-0xfffba8,-a*7,4,15,3,3,2);
    loft(head,gold,[[0,42,55,5],[38*a,53,42,8],[63*a,78,17,0]]);
    loft(head,gold,[[0,71,46,8],[40*a,79,33,9],[63*a,112,12,0]]);
    for(let i=0;i<4;i++)oval(head,0xff82be,a*(8+i*10),112-i*5,29+i,3,4,4);
    for(let i=0;i<4;i++){
      if((tier===1 && i===1)||(tier<3 && i===3))continue;
      const pts=Array.from({length:9},(_,j)=>[a*(10+j),0,0,19-j*2]);
      const bend=loft(root,tier===3?(i%2?0x912eb2:0x571b94):(i%2?hide:mantle),pts,true);
      const cups=pts.slice(1,-1).map(()=>{
        const cup=joint(root);
        oval(cup,0xff99ad,0,0,0,7,7,4);oval(cup,gum,0,0,3,4,4,2);return cup;
      });
      arms.push({a,i,pts,bend,cups});
    }
  }
  loft(head,gold,[[0,55,49,12],[0,86,43,19],[0,135,27,0]]);
  jewel(head,0,78,52,16,accent);
  loft(head,ink,[[0,22,46,13],[0,10,60,10],[0,-3,66,0]]);
  return ({rise,reach,squeeze,t,x,y})=>{
    head.rotation.y=.34*sin(t*.005);head.position.y=6*sin(t*.009);
    root.scale.setScalar(Math.max(.01,rise));
    for(const {a,i,pts,bend,cups} of arms){
      const theta=t*.006+i*1.4+a;
      for(let j=0;j<=8;j++){
        const u=j/8,k=u*(.32+.68*reach),r=20*(1-u)+.24;
        const q=pts[j],sway=sin(theta)*14;
        // Two rising curls behind each shoulder and two arms that
        // uncoil beneath the face before closing around the card.
        if(i<2){
          const angle=k*4.7;
          q[0]=a*(24+(140-i*38+sway)*sin(k*2.15)+23*sin(angle*1.5)*k);
          q[1]=-9-29*sin(k*6)+k*(122-i*51+sway)-34*k**6;
          q[2]=-25-i*16+22*sin(theta+k*6);
        }else{
          const f=i===2?1:-1,span=(1-squeeze*.72);
          const target=reach*reach*u*u*(3-2*u);
          q[0]=a*(12+(138+sway)*sin(u*2.5)*(.52+reach*.48))*(1-target)
            +target*(x+a*span*(42+35*sin(u*9)));
          q[1]=(-16-(38+f*18)*sin(u*3.5)+sway*u)*(1-target)
            +target*(y+f*span*(27+29*cos(u*8)));
          q[2]=39+f*20+22*sin(theta+k*5)+u*31;
        }
        q[3]=r;
        if(j&&j<8){
          const c=cups[j-1];c.scale.setScalar(r/16);
          c.position.set(q[0],q[1]-r*.32,q[2]+r*.86);
        }
      }
      bend(pts);
    }
  };
}
let renderer,scene,camera,current;
function init(){
  renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  scene=new T.Scene(); camera=new T.OrthographicCamera(-250,250,180,-180,1,1300);
  camera.position.z=700;
  scene.add(new T.HemisphereLight(0xfff5ff,0x98a1ff,1.35));
  for(const [c,p,x,y,z] of [[0xffedce,2.1,4,6,4],[0x67dcff,3,-3,4,-4],[0xff9b48,1.6,1,-1,-2]]){
    const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
  }
}
export function prepare(style,tier){
  if(!renderer)init();
  if(renderer.getContext().isContextLost())return;
  if(current?.style===style&&current.tier===tier)return current;
  if(current){
    scene.remove(current.root);current.root.traverse(m=>m.geometry?.dispose());current=null;
  }
  const root=joint(scene),accent=[0,cyan,0xff6734,0xc48aff][tier];
  const animate=style==='kraken'?kraken(root,accent,tier):style==='shark'?shark(root,accent,tier):
    ['wolf','kitsune'].includes(style)?hound(root,style==='kitsune',accent,tier):winged(root,style==='dragon',accent,tier);
  batch(root);
  const width=style==='dragon'?600:style==='kraken'?580:500,height=style==='eagle'?420:360;
  renderer.setSize(width*1.5,height*1.5,false);
  renderer.domElement.dataset.beast=style;
  function draw(g,state,project){
    if(renderer.getContext().isContextLost())return false;
    animate(state);
    const w=Math.max(width,Math.abs(state.x||0)*2+140),h=Math.max(height,Math.abs(state.y||0)*2+120);
    camera.right=w/2;camera.left=-w/2;camera.top=h/2;camera.bottom=-h/2;camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    if(project)project(renderer.domElement,w,h);
    else g.drawImage(renderer.domElement,-w/2,-h/2,w,h);
    return true;
  }
  renderer.compile(scene,camera);
  current={style,tier,draw,root};return current;
}
