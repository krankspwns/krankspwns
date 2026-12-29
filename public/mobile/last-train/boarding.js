// The private ticket and the ally row. The public platform lives in /last-train-station.js.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { character, studio, standAt } from '/avatars3d/studio.js';
import { limited } from '/last-train-resolution.js';

const ease = x => T.MathUtils.smoothstep(x, 0, 1);
function release(scene) {
  scene.traverse(o => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}

export function mount(canvas, cast, timeline, slots=[]) {
  const view=studio(canvas,320);
  const {scene,camera}=view;
  const actors=[];
  let dead=false, frame, last=0, dirty=true, w=0, h=0;
  const started=performance.now();
  const stop=()=>{
    if (dead) return;
    dead=true;
    cancelAnimationFrame(frame);
    canvas.classList.remove('ready');
    for (const slot of slots) slot.classList.remove('has-model');
    view.dispose();
  };
  canvas.addEventListener('webglcontextlost',stop,{once:true});
  const shadow=new T.CircleGeometry(1,24);
  const shadowMat=new T.MeshBasicMaterial({color:0x080718,transparent:true,opacity:.54,depthWrite:false});
  cast.forEach(({av,acc},i)=>{
    character(av,acc).then(model=>{
      if (dead) return release(model.scene);
      standAt(model, 1.56);
      const root=new T.Group();
      root.add(model.scene);
      const patch=new T.Mesh(shadow,shadowMat);
      patch.rotation.x=-Math.PI/2;
      patch.scale.set(.60,.34,1);
      patch.position.y=.024;
      root.add(patch);
      scene.add(root);
      const clip=name=>model.mixer.clipAction(model.animations.find(a=>a.name===name)).play();
      actors.push({root,i,mixer:model.mixer,idle:clip('Idle')});
      dirty=true;
    }).catch(()=>{}); // Keep the equipped portrait or station artwork as fallback.
  });
  function draw(now) {
    if (dead || !canvas.isConnected) return stop();
    frame=requestAnimationFrame(draw);
    if (document.hidden || !actors.length || now-last<30) return;
    const {calm}=timeline();
    const time=calm ? 0 : (now-started)/1000;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if (!width || !height) return;
    if (width!==w || height!==h) {
      w=width; h=height;
      const factor=Math.min(devicePixelRatio,limited?1.25:2,Math.sqrt(490000/(w*h)));
      view.resize(w*factor,h*factor);
      const aspect=w/h, span=Math.max(2.08,1.92/aspect);
      camera.top=span/2; camera.bottom=-span/2;
      camera.right=span*aspect/2; camera.left=-camera.right;
      camera.updateProjectionMatrix();
      dirty=true;
    }
    if (!dirty && calm) return;
    const dirtyLayout=dirty;
    dirty=false; last=now;
    if (slots.length) {
      // One transparent scene for the entire row. Anchor models to the portrait
      // boxes so wrapped names and changing safe areas cannot shift the cast.
      if (dirtyLayout) {
        const rect=canvas.getBoundingClientRect();
        const unit=(camera.top-camera.bottom)/rect.height;
        for (const {root,i} of actors) {
          const box=slots[i].querySelector('.ally-portrait').getBoundingClientRect();
          const size=box.height*unit;
          root.scale.setScalar(size/1.74);
          root.position.set((box.left+box.width/2-rect.left-rect.width/2)*unit,
            (rect.bottom-box.bottom-rect.height/2)*unit+size*.05,0);
        }
      }
      camera.position.set(0,0,8);
      camera.lookAt(0,0,0);
    } else {
      camera.position.set(0,1.57,8);
      camera.lookAt(0,.78,0);
    }
    for (const {root,i,mixer} of actors) {
      root.rotation.y=calm?0:.21*Math.sin(time*1.45)-.74*(1-ease(time/.65));
      mixer.setTime(time+i*.27);
    }
    view.draw();
    if (+canvas.dataset.loaded !== actors.length) {
      canvas.dataset.loaded=actors.length;
      for (const {i} of actors) slots[i]?.classList.add('has-model');
      canvas.classList.add('ready');
    }
  }
  frame=requestAnimationFrame(draw);
  return stop;
}
