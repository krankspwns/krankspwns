// The replay is a fixed-rate capture. Only measure the live WebGL canvas.
const button=document.querySelector('button'),status=document.querySelector('#status');
const video=document.querySelector('video'),canvas=document.querySelector('canvas');
const scores=[document.querySelector('#fixed'),document.querySelector('#sharp')];
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
let draw;

async function setup(){
  const [T,{scenery}]=await Promise.all([import('/vendor/three-0.170.0.module.min.js'),import('../scenery.js')]);
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,2,.08,260);
  const kit=scenery(scene,renderer,false,true);
  kit.setTier(1);
  if(!await kit.comparison.ready)throw Error('Missing scenery');
  await kit.maps.ready();
  const focus=new T.Vector3(),frustum=new T.Frustum(),clip=new T.Matrix4();
  return (t,sharp,clock,dt)=>{
    if(renderer.getContext().isContextLost())throw Error('WebGL interrupted');
    const x=(-4+t*6.1)*Math.SQRT1_2,step=t*10;
    focus.set(x,vaultMap.floor({x,z:x}),x);
    camera.position.set(x+.04*Math.sin(step),focus.y+1.85+.035*Math.sin(2*step),x-.04*Math.sin(step));
    camera.lookAt(x+12,focus.y+2.75,x+12);camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    kit.follow(focus);renderer.shadowMap.needsUpdate=true;
    kit.update({t:clock,dt,eye:camera.position,aim:camera.position,focus,left:210000,run:true,gentle:false});
    kit.optimize(camera,frustum);kit.filterCourt(frustum,true);
    // Both passes use the corrected depth calculation. Only image sizing changes.
    const cards=kit.impostors(camera,true,sharp?1:0);
    renderer.render(scene,camera);
    return cards;
  };
}

button.onclick=async()=>{
  button.disabled=true;video.pause();video.hidden=true;canvas.hidden=false;
  scores.forEach(s=>s.textContent='— FPS');
  status.textContent='Loading the court and warming up the renderer…';
  let interrupted=false;
  const check=()=>{if(document.hidden)interrupted=true};
  document.addEventListener('visibilitychange',check);
  try{
    draw??=await setup();
    for(const t of [0,3,6,0])draw(t,1,(await tick())/1000,1/60);
    const frames=[0,0],times=[0,0];
    for(const [i,sharp] of [0,1,1,0].entries()){
      status.textContent='Walk '+(i+1)+' of 4 · '+(sharp?'Sharper':'Fixed');
      for(let j=0;j<3;j++){
        if(!draw(0,sharp,(await tick())/1000,1/60))throw Error('Unsupported');
      }
      const start=await tick();
      let now=start,dt=1/60;
      while(now-start<8000){
        draw((now-start)/1000,sharp,now/1000,dt);
        const next=await tick();
        if(interrupted)throw Error('Hidden');
        frames[sharp]++;dt=(next-now)/1000;now=next;
      }
      times[sharp]+=now-start;
      scores[sharp].textContent=(frames[sharp]*1000/times[sharp]).toFixed(1)+' FPS';
    }
    status.textContent='Average live FPS over two walks each. Browser refresh limits apply.';
  }catch(error){
    scores.forEach(s=>s.textContent='— FPS');
    status.textContent=error.message==='Unsupported'?'This browser uses full island geometry. No image comparison is available.':
      interrupted?'Keep this tab visible and try again.':'The scene could not load. Reload the page to try again.';
  }finally{
    document.removeEventListener('visibilitychange',check);
    button.textContent='Run again';button.disabled=false;
    canvas.hidden=true;video.hidden=false;video.play().catch(()=>{});
  }
};
