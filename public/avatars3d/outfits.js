// Shared game, portrait and fitting-room wardrobe.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { lay, clothe, knitScarf } from './fabric.js';

export const looks={
  cat:'Moonlight detective',dog:'Air mail pilot',fox:'Woodland ranger',bear:'Honey beekeeper',
  panda:'Bamboo master',rabbit:'Carrot gardener',frog:'Rainy day',lion:'Royal drum major',
  pig:'Parisian painter',koala:'Field photographer',owl:'Academy scholar',tiger:'Track champion',
  penguin:'Iceberg captain',monkey:'Treasure pirate',elephant:'Star conductor',mouse:'Clockmaker',
  chicken:'Pastry chef',cow:'Prairie rancher',dino:'Fossil hunter',unicorn:'Aurora dancer',
  dragon:'Volcanic sentinel',robot:'Rescue engineer',alien:'Orbital navigator',ghost:'Midnight bellkeeper',
  wizard:'Constellation sage',ninja:'Crimson crane'
};
export const shop=Object.keys(looks).slice(20);

// Fabrics by colour, where an outfit differs from the usual ones.
const MATERIALS={
  cat:{0x995536:'wool',0x542c28:'leather',0xf6b965:'wool',0xc78345:'wool'},
  dog:{0xa45e3b:'leather',0xfff2d1:'wool'},
  fox:{0x165e52:'wool',0x99bf60:'cotton',0x239c79:'wool',0xd9f272:null},
  bear:{0xf3a420:'knit',0x763820:'knit',0xfff2d1:null},
  panda:{0xf6ecdb:'cotton',0x19233f:'cotton',0x73a740:null,0xaec151:null},
  rabbit:{0x4080ae:'denim',0x24527e:'denim',0x26567c:'denim',0xff7933:'wool',0x239c79:'wool'},
  frog:{0xffca24:'rubber',0xe78225:'rubber',0xffdf49:'rubber',0xffe266:'rubber',0x239c79:null},
  lion:{0xb41e31:'wool',0xfff2d1:null},
  pig:{0x3052aa:'knit',0xfff2d1:'knit',0xcd2546:'satin',0xde974e:'wood',0x763820:'wood',0x367ef0:null,0x239c79:null},
  koala:{0x8aab76:'cotton',0xf5d085:'cotton',0xe4b96f:'straw',0x19233f:'leather',0xfff2d1:null},
  owl:{0x242453:'wool',0x982350:'satin',0x302660:'wool',0xfff2d1:'satin'},
  tiger:{0xbb2233:'mesh',0xfffcfa:'cotton',0x19233f:null,0xcd2546:'knit'},
  penguin:{0x172348:'wool',0xcd2546:'satin'},
  monkey:{0x763738:'leather',0xfff2d1:'cotton'},
  elephant:{0x31447d:'wool',0x273568:'wool',0x223055:'wool',0x6694d3:'satin',0xcd2546:'satin',0xfff2d1:null},
  mouse:{0x166b76:'cotton',0xfff2d1:null},
  chicken:{0x763820:'wood',0xeaa966:'wood',0xcd2546:null},
  cow:{0x3e6ba0:'denim',0x924321:'leather',0xffd885:'straw'},
  dino:{0xb27332:'cotton',0x553621:'leather',0xe9d8a4:'cotton',0xaf773a:'leather',0xebbe7f:'leather',0xfff2d1:null},
  unicorn:{0xa473dc:'satin',0xf2b3eb:'satin',0xb394ff:'satin',0x7feafa:'satin',0xfff2d1:null},
  dragon:{0x31243b:'leather'}, robot:{0x304264:null,0xfff2d1:null,0xfffcfa:null}, alien:{0x443093:'mesh',0xfff2d1:null},
  ghost:{0x43268e:'wool',0xfff2d1:null}, wizard:{0x252064:'wool',0xfff2d1:null}, ninja:{0x373c5d:'leather'}
};
const SCARVES={bear:0xd83a46,cat:0x14a299,chicken:0xd83a46,cow:0xd83a46,dino:0xf06c23,dog:0xd73a46,elephant:0x3768c9,fox:0x14a198,frog:0x14a299,koala:0x2d9e4f,lion:0xd83a46,monkey:0x2d9d4f,mouse:0xd33b6d,owl:0x14a299,panda:0x2e9d4f,penguin:0xd93a46,pig:0x3769ca,rabbit:0xea4f86,tiger:0xd83a46,unicorn:0x7f54bc};
// Keep a small CPU-side cache. Each rig owns its disposable geometry and materials.
const patterns=new Map();
export function fit(scene,id,primitives){
  if(!Object.hasOwn(looks,id))return;
  if(!patterns.has(id)){
    if(patterns.size>=8)patterns.delete(patterns.keys().next().value);
    patterns.set(id,tailor(id));
  }
  scene.updateMatrixWorld(true);
  const pieces=[];
  for(const [name,batches] of patterns.get(id)){
    const bone=scene.getObjectByName(name), group=new T.Group();
    group.name=name==='Head'?'Headpiece':'Outfit_'+name;
    group.position.copy(bone.getWorldPosition(new T.Vector3())).negate();
    for(const {geometry,material} of batches){
      const mesh=new T.Mesh(geometry.clone(),clothe(material.clone()));
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
      // Include outfits in Vault Rush’s joint batches and aura silhouettes.
      primitives.push({mesh,key:-1});
    }
    bone.add(group);pieces.push(group);
  }
  // Tuck the original sculpt's scarf tail under the jacket in this viewer.
  // Keep the original buffer for the before/after toggle, including skin weights.
  const lining=[];
  if(!shop.includes(id)){
    scene.getObjectByName('Body').traverse(o=>{
      if(!o.isMesh)return;
      if(o.material.map)knitScarf(o.material,SCARVES[id]);
      const original=o.geometry.attributes.position, tucked=original.clone();
      for(let i=0;i<tucked.count;i++){
        const x=tucked.getX(i),y=tucked.getY(i),z=tucked.getZ(i);
        if(y>.24 && y<.504 && Math.abs(x)<.154 && z>.104){
          const fade=Math.min(1,(.504-y)/.025,(.154-Math.abs(x))/.026);
          tucked.setZ(i,z-fade*Math.max(0,z-.124));
        }
      }
      lining.push([o.geometry,original,tucked]);
      o.geometry.setAttribute('position',tucked);
    });
  }
  return visible=>{
    for(const piece of pieces)piece.visible=visible;
    for(const [geo,original,tucked] of lining)geo.setAttribute('position',visible?tucked:original);
  };
}

// Merge by joint and surface finish so multicolour details cost no extra draws.
function batch(group){
  group.updateMatrixWorld(true);
  const bins=new Map();
  group.traverse(o=>{
    if(!o.isMesh)return;
    const key=o.material.metalness+':'+o.material.emissive.getHex();
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(o);
  });
  return Array.from(bins.values(),objects=>{
    const count=objects.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
    const pos=new Float32Array(count*3),norm=new Float32Array(count*3),colors=new Float32Array(count*3),cloth=new Float32Array(count*3);
    const indices=[],v=new T.Vector3(),normal=new T.Matrix3();
    let offset=0;
    for(const o of objects){
      const {attributes:{position,normal:n},index}=o.geometry;
      normal.getNormalMatrix(o.matrixWorld);
      for(let i=0;i<position.count;i++){
        const j=3*(offset+i);
        v.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).toArray(pos,j);
        v.fromBufferAttribute(n,i).applyNormalMatrix(normal).toArray(norm,j);
        o.material.color.toArray(colors,j);
      }
      cloth.set(lay(o.geometry,o.scale,o.userData.cloth),3*offset);
      for(let i=0;i<(index?.count??position.count);i++)indices.push(offset+(index?index.getX(i):i));
      offset+=position.count;
    }
    const geometry=new T.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',norm],['color',colors],['cloth',cloth]])
      geometry.setAttribute(name,new T.BufferAttribute(data,3));
    geometry.setIndex(indices);
    const material=objects[0].material.clone();
    material.color.setHex(0xffffff);material.vertexColors=true;
    return {geometry,material};
  });
}

function tailor(id){
  const pieces=[], mats=new Map(), sides=[-1,1], pi=Math.PI;
  const gold=0xffbd49, cream=0xfff2d1, dark=0x19233f, red=0xcd2546, brass=0xc97928,
    sky=0x5ee9ff, pink=0xff669e, green=0x239c79, brown=0x763820, white=0xfffcfa;
  function joint(name){
    const g=new T.Group();
    g.name=name;pieces.push(g);return g;
  }
  // What each colour of this outfit is made of. Metal, gems and glowing parts stay smooth.
  const made={[brown]:'leather',[cream]:'cotton',[white]:'cotton',[dark]:'wool',[red]:'cotton',[pink]:'satin',[green]:'cotton',...MATERIALS[id]};
  const body=joint('Torso'),head=joint('Head'),arms=[joint('Arm_R'),joint('Arm_L')];
  const arm=s=>arms[s===1?1:0];
  function put(p,geo,c,x=0,y=0,z=0,roll=0){
    if(!mats.has(c)){
      const metal=c===gold||c===brass;
      mats.set(c,new T.MeshStandardMaterial({color:c,metalness:metal ? .46 : .04,roughness:metal ? .29 : .5,
        emissive:c===sky?0x14728e:0}));
    }
    const m=new T.Mesh(geo,mats.get(c));
    m.position.set(x,y,z);m.rotation.z=roll;m.userData.cloth=made[c];p.add(m);return m;
  }
  const sphere=new T.SphereGeometry(1,16,10);
  function oval(p,c,x,y,z,w,h=w,d=w,a=0){
    const o=put(p,sphere,c,x,y,z,a);o.scale.set(w,h,d);return o;
  }
  function hoop(p,c,x,y,z,r,t,flat=false){
    const o=put(p,new T.TorusGeometry(r,t,7,28),c,x,y,z);
    if(flat)o.rotation.x=pi/2;
    return o;
  }
  function trim(p,c,r,...points){
    const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    return put(p,new T.TubeGeometry(curve,points.length*5,r,8),c);
  }
  function plate(p,c,x,y,z,points,a=0,b=.005){
    const path=new T.Shape(points.map(v=>new T.Vector2(...v)));
    return put(p,new T.ExtrudeGeometry(path,{depth:.01,bevelThickness:b,bevelSize:b,bevelSegments:3}),c,x,y,z,a);
  }
  function box(p,c,x,y,z,w,h,d=.03,a=0){
    const r=Math.min(w,h)*.19, path=new T.Shape();
    path.moveTo(-w/2+r,-h/2);path.lineTo(w/2-r,-h/2);path.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);
    path.lineTo(w/2,h/2-r);path.quadraticCurveTo(w/2,h/2,w/2-r,h/2);
    path.lineTo(-w/2+r,h/2);path.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);
    path.lineTo(-w/2,-h/2+r);path.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
    return put(p,new T.ExtrudeGeometry(path,{depth:d,bevelThickness:.005,bevelSize:.005,bevelSegments:3}),c,x,y,z,a);
  }
  function star(p,c,x,y,z,r,n=5){
    return plate(p,c,x,y,z,Array.from({length:n*2},(_,i)=>{
      const t=pi*i/n,k=i%2?r*.44:r;return [Math.sin(t)*k,Math.cos(t)*k];
    }),0,.002);
  }
  function brooch(p,x,y,z,c,r=.04){
    hoop(p,gold,x,y,z,r,.009);oval(p,c,x,y,z,r,r,.019);
  }
  function bow(p,x,y,z,c){
    for(const s of sides)oval(p,c,x+s*.054,y,z,.064,.043,.03,s*.33);
    oval(p,gold,x,y,z+.022,.032,.034,.021);
  }
  function flower(p,x,y,z,c,r=.042){
    for(let i=0;i<5;i++){
      const t=i*pi*.4;oval(p,c,x+r*.68*Math.sin(t),y+r*.68*Math.cos(t),z,r*.48,r*.62,r*.26,-t);
    }
    oval(p,gold,x,y,z+r*.2,r*.44);
  }
  function hat(p,c,x,y,z,r,h,a=0){
    const g=new T.Group();p.add(g);g.position.set(x,y,z);g.rotation.z=a;
    oval(g,c,0,0,0,r,.023,r*.87);
    put(g,new T.CylinderGeometry(r*.55,r*.69,h,40),c,0,h*.48,0);
    oval(g,c,0,h*.95,0,r*.555,.022,r*.555);
    hoop(g,gold,0,.029,0,r*.68,.012,true);
    return g;
  }
  // The animals share a sculpt. A rolled hem follows the belly while the
  // sleeve caps move independently of the front panel.
  function coat(c,edge,style='coat',sleeve=c){
    const flare=style==='skirt', short=style==='vest';
    const profile=[[.16,short ? .255 : .192],[flare ? .27 : .204,short ? .262 : .20],[flare ? .262 : .208,short ? .288 : .23],
      [.211,.32],[.196,.397],[.182,.455],[.145,.491],[.13,.493]];
    const g=put(body,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),48),c);
    g.scale.z=.97;
    hoop(body,edge,0,profile[1][1]+.008,0,profile[1][0],.012,true).scale.y=.97;
    if(!short)for(const s of sides){
      oval(arm(s),sleeve,.213*s,.433,.002,.098,.119,.099,s*.45);
      hoop(arm(s),edge,.243*s,.365,.009,.082,.014,true).rotation.set(pi/2,0,s*.45,'ZXY');
    }
  }
  function lapels(c){
    for(const s of sides)plate(body,c,.094*s,.41,.189,[[-.064,.05],[.061,.05],[.047,-.008],[0,-.097]],-s*.59);
  }
  function buttons(c,x=0){
    for(let j=0;j<3;j++)oval(body,c,x,.26+j*.052,.217,.014,.015,.009);
  }
  function sash(c,s=1){
    trim(body,c,.025,[.16*s,.487,.106],[.093*s,.424,.203],[0,.35,.218],[-.105*s,.265,.187],[-.18*s,.225,.13]);
  }
  function goggles(c){
    trim(head,brown,.019,[-.26,1.046,.051],[0,1.076,.221],[.26,1.046,.051]);
    for(const s of sides){
      const g=new T.Group();head.add(g);g.position.set(.103*s,1.067,.203);g.rotation.y=s*.32;
      oval(g,brown,0,0,0,.103,.074,.026);
      oval(g,c,0,0,.021,.089,.059,.02);
      hoop(g,gold,0,0,.035,.082,.008).scale.y=.69;
      oval(g,white,-.025,.019,.043,.024,.007,.004,.42);
    }
  }
  function belt(c){
    hoop(body,c,0,.256,0,.209,.023,true).scale.y=.975;
    box(body,gold,0,.256,.226,.075,.047,.009);
    box(body,c,0,.256,.242,.042,.02,.006);
  }
  function leaf(p,c,x,y,z,a){
    oval(p,c,x,y,z,.038,.086,.018,a);
    trim(p,cream,.004,[x+.06*Math.sin(a),y-.06*Math.cos(a),z+.011],[x,y,z+.019],[x-.058*Math.sin(a),y+.058*Math.cos(a),z+.011]);
  }
  switch(id){
    case 'cat':
      coat(0x995536,0x542c28);lapels(0xf6b965);buttons(gold,-.055);buttons(gold,.055);
      oval(head,brown,.062,1.123,.096,.19,.098,.168,-.13);
      oval(head,0xc78345,.073,1.087,.171,.185,.02,.123,-.13);
      oval(head,gold,.069,1.198,.043,.026);
      trim(arm(1),brown,.022,[.266,.24,.094],[.32,.336,.121]);
      hoop(arm(1),gold,.356,.41,.121,.082,.014);
      trim(arm(1),cream,.007,[.302,.41,.121],[.317,.445,.121],[.345,.461,.121]);break;
    case 'dog':
      coat(brown,cream);goggles(0x23516d);
      hoop(body,cream,0,.468,0,.188,.039,true);
      trim(body,gold,.008,[0,.223,.204],[0,.325,.215],[0,.433,.201]);
      box(body,0xa45e3b,-.109,.33,.191,.139,.102,.021,-.12);
      plate(body,cream,-.109,.338,.22,[[-.061,.03],[.061,.03],[0,-.02]],-.12);
      oval(body,red,-.106,.317,.239,.016);break;
    case 'fox':
      coat(0x165e52,0x99bf60,'vest');sash(brown);
      hat(head,green,.074,1.08,.065,.222,.084,-.17);
      leaf(head,0xd9f272,.233,1.179,.125,-.54);
      belt(brown);brooch(body,.042,.389,.239,0x173454,.056);
      star(body,cream,.042,.389,.259,.043,4);
      box(body,brown,-.143,.278,.176,.103,.087,.024,.13);break;
    case 'bear':
      coat(0xf3a420,brown);
      for(const y of [.31,.379])hoop(body,brown,0,y,0,y>.35 ? .201 : .21,.019,true);
      for(const s of sides)oval(body,cream,.254*s,.461,-.11,.106,.194,.036,-.91*s);
      oval(body,brass,0,.284,.243,.092,.091,.068);
      hoop(body,gold,0,.348,.243,.071,.014,true);
      oval(body,gold,-.023,.33,.304,.018,.032,.009);
      flower(head,.22,1.036,.174,cream,.06);
      for(const s of sides) trim(head,brown,.009,[s*.045,1.101,.105],[s*.083,1.209,.102],[s*.115,1.235,.105]);
      for(const s of sides) oval(head,gold,s*.115,1.235,.105,.027);
      oval(body,gold,0,.277,.308,.047,.032,.009);
      star(body,brown,0,.278,.319,.021,6);break;
    case 'panda':
      coat(0xf6ecdb,dark);
      sash(dark);sash(green,-1);belt(dark);
      for(const s of sides)leaf(head,s===1?green:0x73a740,-.208+s*.048,1.062,.165,-s*.71);
      for(let j=0;j<3;j++) {
        const x=.294+j*.061;
        trim(body,green,.024,[.205,.22,-.12],[x,.61,-.16]);
        for(const y of [.46,.562])oval(body,0xaec151,x-(.61-y)*(x-.205)/.39,y,-.155,.03,.012,.029);
      }break;
    case 'rabbit':
      coat(0x4080ae,0xeab146,'skirt',cream);
      for(const s of sides){box(body,0x24527e,s*.106,.421,.175,.04,.146,.014,-s*.26);oval(body,gold,s*.087,.377,.213,.018);}
      box(body,0x26567c,0,.312,.207,.185,.097,.015);
      for(const s of sides)oval(body,green,s*.021,.385,.244,.017,.043,.01,-s*.48);
      plate(body,0xff7933,0,.328,.24,[[-.037,.03],[.037,.03],[0,-.059]]);
      flower(head,-.199,1.029,.172,cream,.061);break;
    case 'frog':
      coat(0xffca24,0xe78225);
      hoop(body,0xffdf49,0,.493,-.019,.21,.056,true);
      buttons(0x326085);
      for(const s of sides)box(body,0xffe266,s*.13,.297,.161,.085,.079,.023,-s*.27);
      oval(head,green,-.026,1.157,.048,.181,.025,.162,.1);
      flower(head,-.053,1.207,.081,pink,.045);break;
    case 'lion':
      coat(0xb41e31,gold,'coat',dark);
      for(let j=0;j<3;j++){
        const y=.272+j*.063;
        trim(body,gold,.01,[-.114,y,.181],[0,y-.019,.216],[.114,y,.181]);
        for(const s of sides)oval(body,cream,.114*s,y,.185,.016);
      }
      for(const s of sides){
        oval(arm(s),gold,.237*s,.465,.026,.126,.047,.114,s*.13);
        for(let j=-2;j<=2;j++)oval(arm(s),gold,.242*s+j*.034,.413,.105,.013,.052,.014);
      }
      hat(head,dark,0,1.188,.081,.17,.146);star(head,gold,0,1.254,.206,.055);
      oval(head,red,.065,1.338,.024,.046,.098,.036,-.52);break;
    case 'pig':
      coat(cream,0x3052aa);
      for(const y of [.27,.347,.417])hoop(body,0x3052aa,0,y,0,.208-(y>.39?.012:0),.013,true);
      bow(body,0,.424,.218,red);
      oval(arm(-1),0xde974e,-.272,.264,.149,.142,.098,.025,.42);
      [red,gold,green,0x367ef0].forEach((c,i)=>oval(arm(-1),c,-.365+i*.054,.24+Math.sin(i)*.068,.175,.023));
      trim(arm(1),brown,.014,[.221,.155,.128],[.353,.417,.12]);
      oval(arm(1),red,.363,.447,.12,.027,.061,.025,-.43);break;
    case 'koala':
      coat(0x8aab76,0xf5d085,'vest');
      hat(head,0xe4b96f,0,1.094,.047,.289,.109);
      for(const s of sides)trim(body,brown,.015,[s*.162,.487,.11],[s*.119,.381,.203],[s*.095,.306,.221]);
      box(body,dark,0,.317,.225,.265,.148,.052);box(body,cream,-.068,.403,.23,.079,.032,.044);
      brooch(body,0,.316,.29,0x23466a,.067);
      oval(body,sky,-.02,.333,.307,.015);oval(body,red,.096,.361,.282,.012);break;
    case 'owl':
      coat(0x242453,gold,'skirt');
      lapels(0x982350);bow(body,0,.421,.222,cream);
      box(head,dark,0,1.109,0,.338,.032,.302).position.z=-.15;
      plate(head,0x302660,0,1.128,.138,[[-.339,0],[0,.103],[.339,0],[0,-.069]]);
      trim(head,gold,.009,[0,1.142,.16],[.249,1.114,.16],[.269,.976,.151]);
      oval(head,gold,.269,.966,.151,.019,.047,.017);
      for(const s of sides)box(body,cream,s*.076,.305,.22,.142,.116,.024,s*.124);
      trim(body,red,.01,[0,.356,.249],[0,.219,.253]);break;
    case 'tiger':
      coat(0xbb2233,dark,'coat',cream);
      for(const s of sides){
        trim(body,white,.012,[.137*s,.439,.157],[.13*s,.332,.182],[.145*s,.223,.16]);
        hoop(arm(s),red,s*.266,.304,.023,.079,.018,true);
      }
      box(body,cream,0,.34,.206,.179,.135,.01);
      plate(body,dark,0,.339,.22,[[-.038,.044],[.039,.044],[.039,.025],[-.005,-.047],[-.029,-.047],[.014,.025],[-.038,.025]]);
      trim(head,red,.025,[-.288,.949,.172],[-.162,.97,.294],[0,.97,.326],[.162,.97,.294],[.288,.949,.172]);
      star(head,cream,0,.97,.354,.037);break;
    case 'penguin':
      coat(0x172348,gold);lapels(white);bow(body,0,.41,.223,red);
      hat(head,white,0,1.09,.043,.222,.115);
      oval(head,dark,0,1.111,.204,.192,.021,.115);
      star(head,gold,0,1.15,.193,.045);
      for(const s of sides)buttons(gold,.058*s);
      trim(body,gold,.009,[.075,.374,.21],[.138,.316,.195],[.2,.39,.118]);break;
    case 'monkey':
      coat(0x763738,brass,'vest');sash(cream);belt(brown);
      oval(head,brown,0,1.128,0,.196,.083,.174);
      plate(head,brown,0,1.121,.136,[[-.31,.058],[-.148,.03],[0,.142],[.148,.03],[.31,.058],[.228,-.079],[-.228,-.079]],0,.014);
      oval(head,cream,0,1.145,.174,.064,.052,.015);
      for(const s of sides){oval(head,dark,.027*s,1.147,.19,.014);trim(head,cream,.007,[-.074*s,1.107,.169],[.072*s,1.069,.17]);}
      hoop(head,gold,.387,.735,.05,.045,.009);
      box(body,brown,.132,.277,.179,.114,.101,.02,-.16);star(body,gold,.132,.277,.213,.041);
      break;
    case 'elephant':
      coat(0x31447d,gold,'coat',0x273568);lapels(0x6694d3);
      hat(head,0x223055,0,1.106,.027,.206,.152);star(head,gold,0,1.18,.18,.058);
      bow(body,0,.373,.215,red);
      for(const s of sides){buttons(gold,.099*s);hoop(arm(s),cream,s*.267,.302,.039,.077,.016,true).rotation.set(pi/2,0,s*.32,'ZXY');}
      trim(arm(1),cream,.009,[.251,.208,.113],[.429,.536,.14]);
      star(arm(1),gold,.429,.536,.14,.046,4);break;
    case 'mouse':
      coat(0x166b76,brass,'vest');lapels(brown);
      for(const s of sides)box(body,brown,s*.118,.33,.172,.048,.22,.018,-s*.13);
      brooch(body,.028,.329,.219,cream,.09);
      for(let i=0;i<12;i++)oval(body,brown,.028+.075*Math.sin(i*pi/6),.329+.075*Math.cos(i*pi/6),.238,.007);
      trim(body,dark,.007,[-.019,.356,.242],[.028,.329,.242],[.057,.386,.242]);
      trim(body,gold,.009,[-.056,.332,.217],[-.133,.261,.201],[-.185,.318,.116]);
      hoop(head,brass,-.218,1.041,.2,.071,.014);star(head,gold,-.218,1.041,.22,.042,6);break;
    case 'chicken':
      coat(white,red);lapels(cream);buttons(red,-.06);buttons(red,.06);
      box(head,cream,0,1.127,-.08,.31,.099,.256);
      for(let j=-1;j<=1;j++)oval(head,white,j*.115,1.203-.028*Math.abs(j),.053,.111,.119,.139);
      trim(arm(1),brown,.019,[.25,.192,.079],[.39,.388,.117]);
      oval(arm(1),0xeaa966,.415,.426,.115,.05,.078,.023,-.61);break;
    case 'cow':
      coat(0x3e6ba0,brown,'vest');belt(brown);
      hat(head,0x924321,0,1.079,.005,.35,.143);
      plate(body,red,0,.408,.206,[[-.16,.054],[.16,.054],[0,-.101]]);
      star(body,gold,-.12,.344,.222,.068,6);
      for(let j=0;j<3;j++)hoop(body,0xffd885,.202,.27,.145+j*.012,.087,.008);
      break;
    case 'dino':
      coat(0xb27332,0x553621,'coat',0xe9d8a4);sash(brown);
      hat(head,0xaf773a,-.027,1.069,.074,.275,.143,-.08);
      for(const s of sides)box(body,0xebbe7f,s*.119,.294,.18,.101,.088,.032);
      oval(body,cream,0,.367,.23,.077,.064,.023);
      trim(body,brown,.008,...Array.from({length:20},(_,i)=>[.0029*i*Math.sin(i*.49),.367+.0024*i*Math.cos(i*.49),.256]));
      break;
    case 'unicorn':
      coat(0xa473dc,0xffdb9c,'skirt',0xf2b3eb);
      for(let i=0;i<12;i++){
        const t=i*pi/6;
        oval(body,[pink,0xb394ff,0x7feafa][i%3],.21*Math.sin(t),.229,.208*Math.cos(t),.076,.091,.062);
      }
      for(const s of sides){
        trim(body,cream,.014,[.15*s,.462,.13],[.089*s,.39,.206],[0,.33,.226]);
        for(let j=0;j<3;j++)oval(body,cream,s*(.214+j*.052),.429+j*.05,-.146,.055,.166,.032,-s*(.86-j*.21));
      }
      star(body,gold,0,.35,.229,.084,4);flower(head,.194,1.014,.17,pink,.063);break;
    case 'dragon':{
      const obsidian=0x31243b, ember=0xff571e;
      oval(body,obsidian,0,.425,.148,.188,.166,.094);
      for(const s of sides){
        for(let j=0;j<3;j++){
          const x=s*(.12+.007*j),y=.361+j*.072;
          plate(body,brass,x,y,.223,[[-.082,.055],[.08,.048],[.063,-.023],[0,-.067],[-.062,-.03]],s*.27);
          plate(body,obsidian,x,y,.238,[[-.071,.042],[.066,.035],[.05,-.016],[0,-.049],[-.05,-.014]],s*.27);
        }
        oval(arm(s),obsidian,s*.269,.507,.027,.131,.11,.149);
        hoop(arm(s),brass,s*.269,.478,.027,.133,.014,true);
        for(let j=0;j<2;j++)oval(arm(s),ember,.274*s,.512-j*.046,.174,.061,.009,.008,s*.19);
        hoop(arm(s),brass,s*.246,.341,.06,.088,.015,true);
        for(let k=0;k<2;k++){
          const x=s*(.284+k*.076),y=.604-.045*k;
          put(arm(s),new T.ConeGeometry(.043,.155,14),gold,x,y,.051,-s*(.5+k*.41));
        }
      }
      plate(body,gold,0,.441,.259,[[0,.133],[.091,.033],[0,-.123],[-.091,.033]]);
      put(body,new T.OctahedronGeometry(.069),ember,0,.448,.278).scale.y=1.46;
      star(body,cream,0,.45,.345,.032,4);break;
    }
    case 'robot':{
      const orange=0xff6724, steel=0x304264;
      for(const s of sides){
        box(arm(s),steel,.27*s,.467,-.087,.167,.158,.188,s*.24);
        box(arm(s),orange,.27*s,.481,.106,.171,.118,.024,s*.24);
        for(let j=-1;j<=1;j++)box(arm(s),cream,s*.27+j*.04,.478,.138,.012,.057,.006,-.43);
        box(body,orange,.154*s,.406,.158,.063,.214,.034);
        oval(body,sky,.154*s,.458,.197,.019);
        box(body,steel,.116*s,.261,.128,.095,.068,.043);
      }
      hoop(body,steel,0,.418,.202,.101,.021);
      hoop(body,sky,0,.418,.217,.082,.007);
      box(body,white,0,.414,.226,.095,.027,.009);
      box(body,white,0,.414,.226,.027,.095,.009);
      const wrench=new T.Group();arm(1).add(wrench);wrench.position.set(.312,.344,.094);wrench.rotation.z=-.53;
      box(wrench,steel,0,.035,0,.049,.297,.029);
      put(wrench,new T.TorusGeometry(.067,.025,10,28,pi*1.56),0xb0c6d8,0,.199,.012,pi*.72);break;
    }
    case 'alien':{
      const plum=0x443093;
      for(const s of sides){
        oval(arm(s),plum,s*.235,.466,.04,.111,.072,.112,-s*.16);
        hoop(arm(s),sky,s*.235,.451,.04,.105,.009,true);
        plate(body,plum,s*.132,.409,.189,[[-.047,.097],[.048,.076],[.052,-.059],[0,-.106],[-.044,-.067]],-s*.19);
        for(let j=0;j<3;j++)oval(body,j===1?pink:sky,s*.136,.374+.032*j,.214,.009);
      }
      hoop(body,sky,0,.404,.228,.088,.008);
      const orbit=arm(-1);
      oval(orbit,0x8756ed,-.417,.51,.166,.084);
      for(const a of [-.47,.6])hoop(orbit,a<0?sky:gold,-.417,.51,.166,.133,.008).rotation.set(1.18,0,a,'ZXY');
      oval(orbit,cream,-.499,.597,.164,.021);
      trim(orbit,sky,.007,[-.312,.326,.091],[-.381,.367,.118],[-.417,.431,.162]);break;
    }
    case 'ghost':{
      const velvet=0x43268e, glow=0xffcd65;
      for(const s of sides){
        plate(body,velvet,.164*s,.437,.222,[[-.067,.068],[.064,.059],[.053,-.02],[0,-.112],[-.061,-.036]],s*.32);
        for(let j=0;j<5;j++)hoop(body,gold,s*(.026+.037*j),.401+j*j*.004,.286-.003*j*j,.024,.005).rotation.y=j%2 ? .73 : 0;
        star(body,cream,s*.162,.435,.244,.039,4);
      }
      const lantern=arm(1);
      hoop(lantern,brass,.301,.462,.085,.063,.01);
      oval(lantern,glow,.301,.321,.09,.076,.103,.076);
      for(const y of [.23,.402])oval(lantern,velvet,.301,y,.09,.101,.033,.096);
      for(const s of sides)trim(lantern,gold,.008,[.301+s*.06,.233,.117],[.301+s*.081,.322,.114],[.301+s*.06,.4,.117]);
      star(lantern,white,.301,.322,.168,.054,4);break;
    }
    case 'wizard':{
      const blue=0x252064;
      for(const s of sides){
        oval(arm(s),blue,s*.213,.522,.064,.116,.071,.104);
        hoop(arm(s),gold,s*.213,.507,.069,.11,.012,true);
        star(arm(s),cream,s*.227,.521,.177,.043,4);
        trim(body,gold,.009,[.055*s,.421,.207],[.098*s,.319,.223],[.18*s,.181,.215]);
        for(let j=0;j<3;j++)star(body,sky,s*(.076+j*.022),.37-j*.062,.243,.022+j*.004);
      }
      brooch(body,0,.417,.221,sky,.055);
      const book=new T.Group();arm(1).add(book);book.position.set(.325,.371,.168);book.rotation.z=-.23;
      box(book,brass,0,0,0,.214,.262,.062);
      box(book,blue,0,0,.066,.186,.233,.012);
      hoop(book,gold,0,0,.089,.064,.006);
      star(book,cream,0,0,.093,.054,6);
      for(const s of sides)box(book,gold,-.094,s*.076,.074,.03,.023,.014);break;
    }
    case 'ninja':{
      const iron=0x373c5d;
      for(const s of sides){
        for(let j=0;j<3;j++){
          box(arm(s),j===2?red:iron,s*.275,.383+j*.057,.096,.142,.054,.028,s*.25);
          oval(arm(s),gold,s*.316,.393+j*.057,.134,.01);
        }
        plate(body,cream,0,.401,.229,[[0,-.044],[s*.121,.049],[s*.172,.071],[s*.109,-.016]],0,.002);
        trim(body,red,.01,[.012*s,.375,.228],[.065*s,.33,.209],[.172*s,.312,.144]);
      }
      plate(body,gold,0,.389,.244,[[0,.076],[.033,0],[0,-.069],[-.033,0]]);
      for(const s of sides)box(body,iron,.086*s,.205,.136,.104,.082,.032,s*.1);
      break;
    }
  }
  return pieces.filter(g=>g.children.length).map(g=>[g.name,batch(g)]);
}
