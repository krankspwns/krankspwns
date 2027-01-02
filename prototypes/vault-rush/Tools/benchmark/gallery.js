// Use the real Classic scenery and full geometry at fixed camera positions.
// Direct draw bypasses gameplay, post-processing, HUD and dynamic culling.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {scenery} from '/vault/scenery.js';

export async function gallery(canvas,snap){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,16/9,.19,300);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(1920,1080,false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const kit=scenery(scene,renderer,false,false,true,true,false);
  const {shots}=await (await fetch('/lenses.json')).json();
  await kit.maps.ready();
  if(!await kit.comparison.ready)throw Error('Classic not loaded');
  kit.comparison.show(true);
  for(const shot of shots){
    const eye=camera.position.fromArray(shot.eye),aim=new T.Vector3(...shot.aim);
    camera.fov=shot.fov;camera.lookAt(aim);camera.updateProjectionMatrix();
    kit.update({t:1,dt:.016,eye,aim,focus:aim,left:300000,run:true,tricks:[0,1,2,3]});
    kit.follow(aim);
    renderer.render(scene,camera);
    if(renderer.getContext().isContextLost())throw Error('WebGL context lost');
    await snap('web-'+shot.id);
  }
  renderer.dispose();
}
