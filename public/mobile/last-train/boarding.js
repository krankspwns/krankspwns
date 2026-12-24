// The public platform and private ticket use only each traveller's public look.
import * as T from '/vendor/three-0.170.0.module.min.js';
import { character, studio } from '/avatars3d/studio.js';
import { limited } from '/last-train-resolution.js';

const ease = x => T.MathUtils.smoothstep(x, 0, 1);
function release(scene) {
  scene.traverse(o => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
}

// Two brass vestibules with a raised floor, recessed doors and lit windows.
function platform(scene) {
  const cube = new T.BoxGeometry();
  const materials = new Map();
  function box(color,x,y,z,w,h,d,lit=false) {
    if (!materials.has(color)) materials.set(color,lit ?
      new T.MeshBasicMaterial({color}) : new T.MeshStandardMaterial({color,roughness:.56}));
    const mesh = new T.Mesh(cube,materials.get(color));
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  }
  const navy=0x102541, brass=0xe9a74b, red=0x761e36, lamp=0xffdb89;
  box(0x282436,0,-.1,2,24,.2,11);
  const glow = new T.PlaneGeometry(2.6,4);
  const light = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 v; void main(){float a=1.-smoothstep(.0,.5,abs(v.x-.5));gl_FragColor=vec4(1.,.45,.12,.38*a*v.y*v.y);}'
  });
  for(let i=0;i<12;i++) box(0x514459,0,.002,i*.57-1.3,22,.004,.018);
  for(let i=-8;i<=8;i++) box(0x514459,i*1.4,.002,2,.017,.004,8);
  box(brass,0,.008,-.27,22,.01,.045);
  box(0x130f24,0,2,-3.2,22,4,.15);
  box(navy,0,3.83,-1.96,22,1.1,1.8);
  box(brass,0,3.31,-1.01,22,.065,.1);
  box(0x301524,0,.21,-1.6,22,.43,1);
  for(const x of [-6,0,6]) {
    const width=x?6.35:2.35;
    box(navy,x,1.88,-1.55,width,2.84,.88);
    box(red,x,.86,-1.06,width,.74,.06);
    for(const y of [.51,1.16,1.25,3.13]) box(brass,x,y,-1.01,width,.035,.05);
    for(const offset of x?[-2,0,2]:[0]) {
      box(brass,x+offset,2.19,-1.06,1.68,1.5,.10);
      box(0x372035,x+offset,2.19,-.99,1.58,1.41,.06);
      box(lamp,x+offset,2.19,-.945,1.42,1.24,.05,true);
      box(0x80432b,x+offset,2.48,-.90,1.46,.055,.04);
      for(const sign of [-1,1]) box(red,x+offset+sign*.62,2.16,-.89,.24,1.28,.06).rotation.z=sign*.14;
    }
  }
  const doors=[];
  for(const side of [-1,1]) {
    const x=2*side;
    const pool = new T.Mesh(glow,light);
    pool.rotation.x=-Math.PI/2;
    pool.position.set(x,.015,1.67);
    scene.add(pool);
    box(0xaa5933,x,1.93,-3,1.68,2.76,.1);
    box(lamp,x,2.27,-2.91,1.28,1.38,.04,true);
    box(brass,x,1.45,-2.89,1.46,.055,.05);
    box(brass,x,1.01,-2.89,1.46,.035,.05);
    box(0x9c593b,x,.39,-2,1.72,.22,2);
    for(const sign of [-1,1]) {
      box(brass,x+sign*.83,1.88,-1.02,.09,2.84,.16);
      doors.push({x,sign,mesh:box(navy,x,1.86,-1.19,.84,2.83,.09)});
    }
    for(let i=0;i<3;i++) {
      box(0x52324a,x,.07+i*.16,-.47-i*.27,1.71,.15,.31);
      box(brass,x,.14+i*.16,-.32-i*.27,1.71,.035,.04);
    }
    box(lamp,x,3.17,-.99,1.4,.10,.11,true);
  }
  return doors;
}

export function mount(canvas, cast, ticket, timeline, slots=[]) {
  const view=studio(canvas,ticket?320:512);
  const {scene,camera}=view;
  if (!ticket) scene.background=new T.Color(0x182344);
  const doors=ticket ? [] : platform(scene);
  const actors=[];
  let dead=false, frame, previous=-1, last=0, dirty=true, w=0, h=0;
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
      const bounds=new T.Box3().setFromObject(model.scene,true);
      const scale=1.56/Math.max(bounds.max.y-bounds.min.y,(bounds.max.x-bounds.min.x)*.85);
      model.scene.scale.setScalar(scale);
      model.scene.position.y=-bounds.min.y*scale;
      const root=new T.Group();
      root.add(model.scene);
      const patch=new T.Mesh(shadow,shadowMat);
      patch.rotation.x=-Math.PI/2;
      patch.scale.set(.60,.34,1);
      patch.position.y=.024;
      root.add(patch);
      scene.add(root);
      const clip=name=>model.mixer.clipAction(model.animations.find(a=>a.name===name)).play();
      actors.push({root,i,mixer:model.mixer,idle:clip('Idle'),walk:clip('Walk')});
      dirty=true;
    }).catch(()=>{}); // Keep the equipped portrait or station artwork as fallback.
  });
  function draw(now) {
    if (dead || !canvas.isConnected) return stop();
    frame=requestAnimationFrame(draw);
    if (document.hidden || !actors.length || now-last<30) return;
    if (canvas.closest('.boarding-departure')) return;
    const {calm,paused,elapsed,duration}=timeline();
    const time=calm ? 0 : ticket ? (now-started)/1000 : elapsed;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if (!width || !height) return;
    if (width!==w || height!==h) {
      w=width; h=height;
      const factor=Math.min(devicePixelRatio,limited?1.25:2,Math.sqrt(490000/(w*h)));
      view.resize(w*factor,h*factor);
      const aspect=w/h, span=ticket?Math.max(2.08,1.92/aspect):Math.max(6.55, (calm ? 7.2 : 9.1)/aspect);
      camera.top=span/2; camera.bottom=-span/2;
      camera.right=span*aspect/2; camera.left=-camera.right;
      camera.updateProjectionMatrix();
      dirty=true;
    }
    if (!dirty && (calm || paused && time===previous)) return;
    const dirtyLayout=dirty;
    dirty=false; previous=time; last=now;
    const t=Math.min(1,time/duration);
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
    } else if (ticket) {
      camera.position.set(0,1.57,8);
      camera.lookAt(0,.78,0);
    } else {
      camera.position.set(calm?0:.64-1.28*t,calm?8:6.25,10);
      camera.lookAt(0,1.02,.45);
      for (const {x,sign,mesh} of doors) mesh.position.x=x+sign*(.415+.86*(calm?1:ease(t/.14)*(1-ease((t-.93)/.07))));
    }
    for (const {root,i,mixer,idle,walk} of actors) {
      const side=i%2?1:-1;
      if (ticket) {
        root.rotation.y=calm?0:.21*Math.sin(time*1.45)-.74*(1-ease(time/.65));
        walk.weight=0;
      } else {
        // Face the platform first. Each pair turns towards its own doorway,
        // merges into the aisle and climbs the three treads before disappearing.
        const row=Math.floor(i/2), back=row>=3;
        const start=.13+row*.48/Math.max(1,Math.ceil(cast.length/2)-1);
        const u=calm ? 0 : (t-start)/.33;
        root.visible=u<1;
        if (!root.visible) continue;
        const turn=ease((u+.22)/.34);
        const fromX=[2,.67,3.33][row%3], fromZ=back?2.57:1.05;
        const z=calm ? -.24+Math.floor(i/4)*1.38 : T.MathUtils.lerp(fromZ,-2.5,Math.max(0,u));
        const x=calm ? (i%4-1.5)*1.48 : side*T.MathUtils.lerp(fromX,2,ease(u/.45));
        root.scale.setScalar(calm?.8:.94);
        const y=calm ? (i<4?.16:0) : .16*(ease((.06-z)/.38)+ease((-.21-z)/.38)+ease((-.48-z)/.38));
        root.position.set(x,y,z);
        const direction=fromX<2?side:-side;
        root.rotation.y=calm ? -x*.1 : T.MathUtils.lerp(-x*.065,direction*(Math.PI-Math.abs(fromX-2)*.57*(1-ease(u/.45))),turn);
        walk.weight=turn;
      }
      idle.weight=1-walk.weight;
      mixer.setTime(time*(ticket?1:1.45)+i*.27);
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
