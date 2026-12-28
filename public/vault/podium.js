import * as T from '/vendor/three-0.170.0.module.min.js';
import {studio,character,standAt} from '/avatars3d/studio.js';

// Same fixed orthographic stage as the approval render. Centre the leader,
// then alternate left and right, nearest to farthest.
function places(members){
  const seats=[];
  members.forEach((p,i)=>i%2?seats.unshift(p):seats.push(p));
  const gap=Math.min(2.1,6.5/seats.length);
  return seats.map((p,i)=>{
    const rank=members.findIndex(other=>other.score===p.score);
    const x=(i-(seats.length-1)/2)*gap;
    const h=rank===0?1.72:Math.max(1.04,1.34-rank*.13);
    const r=Math.min(rank?1.02:1.13,gap*.51);
    return {p,i,x,h,r,rank};
  });
}

function platform(scene,{x,h,r,rank},coral){
  const root=new T.Group();
  root.position.set(x,0,rank?0:.35);
  scene.add(root);
  const gold=[0xffb92a,0xa9d4ff,0xe78346][rank]??0xc49967;
  const teal=coral?0xff516e:0x18d2ba;
  function disk(y,radius,t,color,metal=.45){
    const o=new T.Mesh(new T.CylinderGeometry(radius,radius,t,48),new T.MeshStandardMaterial({color,metalness:metal,roughness:.32}));
    o.position.y=y;root.add(o);return o;
  }
  disk(h/2+.12,r*.93,h-.24,coral?0x531b38:0x093b50,.23);
  for(const [y,w,t,c] of [
    [.25,1,.13,0x102947],[.34,1.02,.065,gold],[.41,.96,.05,teal],
    [h-.18,.97,.08,teal],[h-.105,1,.11,gold],[h-.04,.99,.06,0xffe592],
    [h,.9,.04,0x135367],[h+.024,.77,.015,teal],[h+.034,.73,.012,0x0d5861]
  ])disk(y,r*w,t,c);
  if(r>.9)for(const sign of [-1,1])for(let a=0;a<3;a++){
    const angle=sign*(.69+a*.23);
    const o=new T.Mesh(new T.BoxGeometry(.09,.09,.04),new T.MeshStandardMaterial({color:gold}));
    o.rotation.set(0,angle,.785,'YXZ');
    o.position.set(r*.935*Math.sin(angle),(h+.15)/2,r*.935*Math.cos(angle));
    root.add(o);
  }
  disk(h+.049,.43*r,.012,0x082938,0).scale.z=.69;
  return root;
}

function confetti(ctx,t,coral){
  ctx.clearRect(0,0,710,590);
  const colors=['#ffdc59','#ffab43',coral?'#ff7086':'#42f6c3','#fffbce'];
  for(let i=0;i<106;i++){
    const y=(i*167+t*(65+i%6*13))%590,x=(i*97+18*Math.sin(t*2+i))%710;
    if((y<175&&Math.abs(x-355)<220)||y>490)continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(i+t*3);
    ctx.fillStyle=colors[i%4];ctx.fillRect(-2,-4,4*Math.cos(t*4+i),8);ctx.restore();
  }
}

export function celebrate(stage,team,options){
  const seats=places(team.members),coral=team.side===1;
  let view,frame,disposed=false;
  const actors=[];
  const canvas=document.createElement('canvas'),conf=document.createElement('canvas');
  conf.width=710;conf.height=590;
  const ctx=conf.getContext('2d');
  stage.append(conf,canvas);
  for(const seat of seats){
    const {p,x,h,r,rank}=seat;
    const plate=document.createElement('div'),name=document.createElement('b'),gold=document.createElement('span');
    plate.className='vrPlate';
    plate.style.left=(355+x*100)/7.1+'%';
    plate.style.top=(590-(h+.17)*50+(seats.length>4?2:rank?11:16))/5.9+'%';
    plate.style.width=r*(r>.9?17:24)+'%';
    name.textContent=p.name;gold.textContent=p.score.toLocaleString('en-US')+' G';
    plate.append(name,gold);
    if(window.AvatarArt){
      const face=window.AvatarArt.el(p.av||'fox',p.acc);
      plate.prepend(face);
    }
    stage.append(plate);
  }
  function stop(){
    disposed=true;
    cancelAnimationFrame(frame);
    view?.dispose();
    view=null;
  }
  function fallback(){
    stop();
    canvas.hidden=conf.hidden=true;
    delete stage.dataset.ready;
  }
  function draw(ms){
    if(disposed)return;
    const still=options.gentle;
    if(!document.hidden&&stage.clientWidth&&ms-last>=1000/30-1){
      last=ms;
      const t=still ? .6 : ms/1000;
      for(const {m,i,x,base,period} of actors){
        const u=t/period+i*.16;
        m.mixer.setTime(u*period);
        m.scene.rotation.y=-x*.15+.12*Math.sin(Math.PI*2*u);
        m.scene.position.y=base+.27*Math.pow(Math.max(0,Math.sin(Math.PI*2*u)),2);
      }
      view.draw();
      if(!still)confetti(ctx,t,coral);
      stage.dataset.ready='yes';
      if(still)return;
    }
    frame=requestAnimationFrame(draw);
  }
  let last=-Infinity;
  async function start(){
    const models=await Promise.all(seats.map(({p,rank})=>character(p.av||'fox',rank?p.acc:'crown')));
    if(disposed||!stage.isConnected)return;
    view=studio(canvas,710);
    const density=Math.max(1,Math.min(2,stage.clientWidth*devicePixelRatio/710));
    view.resize(Math.round(710*density),Math.round(590*density));
    view.frame(0,2.95,5.9,.14);
    view.camera.left=-3.55;view.camera.right=3.55;view.camera.updateProjectionMatrix();
    seats.forEach((seat,index)=>{
      const {i,x,h,r,rank}=seat,m=models[index];
      const root=platform(view.scene,seat,coral);
      const bounds=m.standingBounds;
      const width=bounds.max.x-bounds.min.x,height=bounds.max.y-bounds.min.y;
      const gear=m.gearBounds||bounds;
      const fit=Math.min(rank?1.86:2.01,1.86*r*height/Math.max(width,gear.max.x-gear.min.x),
        (3.95-h)*height/(gear.max.y-bounds.min.y));
      standAt(m,fit,h+.06);
      root.add(m.scene);
      const clip=m.animations.find(a=>a.name==='Celebrate')||m.animations[0];
      m.mixer.clipAction(clip).play();
      actors.push({m,i,x,base:m.scene.position.y,period:clip.duration});
    });
    canvas.addEventListener('webglcontextlost',()=>{if(!disposed)fallback()},{once:true});
    draw(performance.now());
  }
  start().catch(fallback);
  return stop;
}
