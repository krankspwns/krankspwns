import * as T from '/vendor/three-0.170.0.module.min.js';
import {scenery} from './scenery.js';

const button=document.querySelector('button'),status=document.querySelector('[role=status]');
const scores=[document.querySelector('#before'),document.querySelector('#after')];
const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function setup(){
  const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),powerPreference:'high-performance'});
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,2,.08,260);
  const kit=scenery(scene,renderer,true,true);
  kit.setTier(1);
  if(!await kit.comparison.ready)throw Error('Missing scenery');
  let interrupted=false;
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupted=true});
  function draw(on,elapsed){
    camera.position.set(3*Math.sin(elapsed*Math.PI/1500),3,2);
    camera.lookAt(0,5,31);camera.updateMatrixWorld();
    kit.update({t:performance.now()/1000,dt:1/60,eye:camera.position,aim:camera.position,
      focus:camera.position,left:210000,run:true,gentle:true});
    const count=kit.impostors(camera,on);
    renderer.render(scene,camera);
    return count;
  }
  draw(false,0);
  await tick();
  if(!draw(true,0)){
    status.textContent='This browser uses the full island models. The comparison needs floating-point render targets.';
    return;
  }
  draw(true,0);
  button.disabled=false;status.textContent='Four 3-second passes. Keep this tab visible.';
  button.onclick=async()=>{
    interrupted=false;button.disabled=true;
    const frames=[0,0],times=[0,0];
    scores.forEach(score=>score.textContent='— FPS');
    try{
      for(const [pass,on] of [false,true,true,false].entries()){
        status.textContent='Pass '+(pass+1)+' of 4 · '+(on?'After':'Before');
        for(let i=0;i<3;i++){await tick();draw(on,0)}
        const start=await tick();
        let elapsed=0;
        do{
          if(interrupted||renderer.getContext().isContextLost())throw Error('Interrupted');
          draw(on,elapsed);
          frames[+on]++;
          elapsed=await tick()-start;
        }while(elapsed<3000);
        times[+on]+=elapsed;
        scores[+on].textContent=(frames[+on]*1000/times[+on]).toFixed(1)+' FPS';
      }
      status.textContent='Average FPS across two runs each. Browser refresh limits apply.';
      button.textContent='Run again';
    }catch{
      scores.forEach(score=>score.textContent='— FPS');
      status.textContent='Test interrupted. Keep the page open and try again.';
    }finally{button.disabled=false}
  };
}
setup().catch(()=>status.textContent='Unable to load the WebGL scene. Reload to try again.');
