import * as T from '/vendor/three-0.170.0.module.min.js';

// A distant terrace (including its grove and ivy) is one depth-aware card.
// Use the actual camera position for the capture. Turning the camera then
// costs nothing and a bridge or a runner can still pass in front of the trees.
// Match the projected footprint, including a little headroom for filtering.
// Round up in steps and shrink only after a substantial change in coverage.
export function islandResolution(pixels,phone,tier,previous=0){
  const floor=phone?384:512;
  const ceiling=tier===0?floor:phone?704:896;
  const wanted=Math.min(ceiling,Math.max(floor,Math.ceil(pixels*1.2/128)*128));
  if(previous<=ceiling&&previous>=wanted&&wanted>previous*.65)return previous;
  return wanted;
}

function card(size){
  const target=new T.WebGLRenderTarget(size,size,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(size,size)
  });
  const material=new T.ShaderMaterial({
    fog:true,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),range:{value:new T.Vector2()},image:{value:target.texture},depthMap:{value:target.depthTexture},unproject:{value:new T.Matrix4()}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D image,depthMap;
      uniform mat4 unproject;
      uniform vec2 range;
      uniform float fogDensity;
      uniform vec3 fogColor;
      void main(){
        vec4 pixel=texture2D(image,coord);
        if(pixel.a<.45)discard;
        float z=texture2D(depthMap,coord).r;
        vec4 clip=unproject*vec4(vec3(coord,z)*2.-1.,1.);
        gl_FragDepth=z<1.?clamp(.5+.5*clip.z/clip.w,0.,1.):gl_FragCoord.z;
        gl_FragColor=vec4(pixel.rgb/pixel.a,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float distanceZ=z<1.?clip.w*range.x*range.y/mix(range.y,range.x,z):1./gl_FragCoord.w;
        gl_FragColor.rgb=mix(fogColor,gl_FragColor.rgb,exp(-pow(fogDensity*distanceZ,2.)));
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(),material);
  mesh.visible=false;
  return {mesh,target,origin:new T.Vector3(),inverse:new T.Matrix4()};
}

export function islandViews(scene,renderer,groups,sun,ambient,phone){
  if(!renderer.extensions.has('EXT_color_buffer_float')&&
     !renderer.extensions.has('EXT_color_buffer_half_float'))return ()=>0;
  const stage=new T.Scene(),key=new T.DirectionalLight(),fill=new T.HemisphereLight();
  stage.add(key,key.target,fill);
  const lens=new T.PerspectiveCamera(),clip=new T.Matrix4(),frustum=new T.Frustum();
  const views=groups.map(group=>({group,bounds:new T.Sphere(new T.Vector3(),26)}));
  const clear=new T.Color();
  renderer.domElement.addEventListener('webglcontextrestored',()=>{
    for(const v of views)v.valid=false;
  });
  // The visibility sphere includes the whole waterfall and the tops of the
  // trees. Crop its projection to the occupied area instead of spending most
  // of each target on transparent padding. Work only on recapture.
  const captureClip=new T.Matrix4(),extent=new T.Box3(),box=new T.Box3(),local=new T.Matrix4(),pose=new T.Matrix4();
  const center=new T.Vector3(),span=new T.Vector3();
  function frameIsland(group,lens){
    group.updateWorldMatrix(true,true);
    captureClip.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
    extent.makeEmpty();
    group.traverseVisible(o=>{
      if(!o.isMesh)return;
      const g=o.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        local.multiplyMatrices(captureClip,o.matrixWorld);
        if(o.isInstancedMesh){
          o.getMatrixAt(i,pose);
          local.multiply(pose);
        }
        extent.union(box.copy(g.boundingBox).applyMatrix4(local));
      }
    });
    // Space for wind, rippling water and billboards. Never enlarge the
    // original frustum when a loose bounding box crosses the lens.
    extent.expandByScalar(.055);
    extent.min.clampScalar(-1,1);extent.max.clampScalar(-1,1);
    extent.getCenter(center);extent.getSize(span);
    if(!(span.x>0 && span.y>0)){center.set(0,0,0);span.set(2,2,2)}
    lens.setViewOffset(2,2,1+extent.min.x,1-extent.max.y,span.x,span.y);
  }
  function capture(v,eye,distance,light,tier,camera){
    const {group,bounds}=v;
    const r=bounds.radius;
    lens.position.copy(eye);lens.lookAt(bounds.center);
    lens.near=distance-r;lens.far=distance+r;
    lens.fov=T.MathUtils.radToDeg(2*Math.asin(r/distance));
    lens.clearViewOffset();lens.updateMatrixWorld();
    frameIsland(group,lens);
    // Measure in drawing-buffer pixels, accounting for zoom and adaptive resolution.
    const focal=renderer.domElement.height*camera.projectionMatrix.elements[5]*.5;
    const tangent=Math.tan(T.MathUtils.degToRad(lens.fov*.5));
    const pixels=focal*tangent*Math.max(span.x,span.y);
    const size=islandResolution(pixels,phone,tier,v.target?.width);
    if(!v.mesh){
      Object.assign(v,card(size));
      scene.add(v.mesh);
    }else if(v.target.width!==size){
      v.target.setSize(size,size);
    }
    stage.environment=scene.environment;stage.environmentIntensity=scene.environmentIntensity;

    key.position.copy(sun.position);key.target.position.copy(sun.target.position);
    key.color.copy(sun.color);key.intensity=sun.intensity;
    fill.color.copy(ambient.color);fill.groundColor.copy(ambient.groundColor);fill.intensity=ambient.intensity;
    const parent=group.parent,previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
    renderer.getClearColor(clear);
    stage.add(group);
    try{
      renderer.setClearColor(0,0);
      renderer.setRenderTarget(v.target);
      renderer.render(stage,lens);
    }finally{
      parent.add(group);
      renderer.setRenderTarget(previous);
      renderer.setClearColor(clear,alpha);
    }
    v.mesh.position.copy(bounds.center);v.mesh.quaternion.copy(lens.quaternion);
    const width=2*distance*tangent;
    v.mesh.translateX(center.x*width*.5);v.mesh.translateY(center.y*width*.5);
    v.mesh.scale.set(width*span.x*.5,width*span.y*.5,1);
    v.mesh.material.uniforms.range.value.set(lens.near,lens.far);
    v.inverse.multiplyMatrices(lens.matrixWorld,lens.projectionMatrixInverse);
    v.origin.copy(eye);v.rotation=group.rotation.y;v.light=light;v.tier=tier;v.valid=true;
  }
  let next=0;
  return (camera,enabled,light,tier,time)=>{
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    const eye=camera.position;
    let count=0,budget=1;
    // Only one visible island can be refreshed per frame. Others retain
    // their real geometry when a teleport or a new deal invalidates them.
    for(let i=0;i<views.length;i++){
      const v=views[(next+i)%views.length],{group,bounds}=v;
      group.visible=true;
      const was=v.mesh?.visible;
      if(v.mesh)v.mesh.visible=false;
      if(!enabled)continue;
      bounds.center.set(vaultMap.gardens[0].x+3,-1,vaultMap.gardens[0].z+3).applyQuaternion(group.quaternion);
      const d=eye.distanceTo(bounds.center);
      if(d<(was?40:43)||!frustum.intersectsSphere(bounds))continue;
      const moved=v.valid?eye.distanceToSquared(v.origin):Infinity;
      const stale=!v.valid||v.rotation!==group.rotation.y||v.tier!==tier;
      if(budget&&(stale||moved>(d*.024)**2||Math.abs(v.light-light)>.09||time-v.time>.45)){
        capture(v,eye,d,light,tier,camera);
        v.time=time;budget--;
      }else if(stale||moved>(d*(was?.085:.045))**2)continue;
      v.mesh.material.uniforms.unproject.value.multiplyMatrices(clip,v.inverse);
      v.mesh.visible=true;group.visible=false;count++;
    }
    next=(next+1)%views.length;
    return count;
  };
}

// The unreachable sky temples are baked offline (tools/vault/temples.cjs).
// Eight tapered strips follow each roof and cliff, all in a single draw.
export function skyline(scene,far,temples){
  let cards;
  new T.TextureLoader().load('/vault/tex/temples.webp',map=>{
    map.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map,alphaTest:.46,toneMapped:false});
    const geometry=new T.BufferGeometry(),positions=[],uv=[],centers=[],indices=[];
    const width=[2,3.7,4.3,5.7,6.6,6.6,6.6,5.8,4.4];
    for(const [i,p] of temples.entries()){
      for(let row=0;row<=8;row++){
        const j=positions.length/3;
        for(const side of [-1,1]){
          const x=side*width[row];
          positions.push(x,12-row*3,0);centers.push(p.x,p.y,p.z);
          uv.push((i%4+.5+x/16)/4,1-(Math.floor(i/4)+row/8)/4);
        }
        if(row)indices.push(j-2,j,j-1,j-1,j,j+1);
      }
    }
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('centerPoint',new T.Float32BufferAttribute(centers,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec3 centerPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 right=normalize(cross(vec3(0.,1.,0.),cameraPosition-centerPoint));
        vec3 transformed=centerPoint+right*position.x+vec3(0.,position.y,0.);`);
    };
    cards=new T.Mesh(geometry,material);cards.frustumCulled=false;cards.visible=false;
    scene.add(cards);
  });
  return (camera,enabled,mood)=>{
    if(!cards)return;
    cards.visible=enabled&&!temples.some(p=>p.distanceToSquared(camera.position)<32*32);
    far.visible=!cards.visible;
    cards.material.color.setRGB(1,1-.08*mood,1-.16*mood);
  };
}
