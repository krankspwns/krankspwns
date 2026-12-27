import * as T from '/vendor/three-0.170.0.module.min.js';
import {loadGLB} from '/avatars3d/glb-loader.js';

export function loadTreasure(){
  return loadGLB(T,'/models/vault/treasure.glb').then(({scene})=>{
    scene.updateMatrixWorld(true);
    const parts={};
    for(const name of ['Brilliant','Coffer','Canopy','Seal']){
      scene.getObjectByName(name).traverse(m=>{
        if(m.isMesh)parts[name]=m.geometry.applyMatrix4(m.matrixWorld);
      });
      if(!parts[name])throw Error('Missing treasure part '+name);
    }
    // Barycentric coordinates let the shader catch light along the cut edges.
    const cut=parts.Brilliant.toNonIndexed(),edges=new Float32Array(cut.attributes.position.count*3);
    for(let i=0;i<edges.length/3;i++)edges[i*3+i%3]=1;
    cut.setAttribute('edge',new T.BufferAttribute(edges,3));
    parts.Brilliant=cut;
    return parts;
  }).catch(e=>{console.warn('Using basic treasure',e);return null});
}

// Simulate internal reflections with a second, mirrored facet and a moving
// studio highlight. Opaque instanced surfaces avoid a scene copy per gem.
export function prism(){
  return new T.ShaderMaterial({vertexColors:true,
    vertexShader:`
      attribute vec3 edge;
      varying vec3 tint,p,bary;
      varying float cut;
      void main(){
        tint=instanceColor;cut=color.r;bary=edge;
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        p=v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec3 tint,p,bary;
      varying float cut;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 ray=reflect(normalize(p),n);
        vec3 facets=smoothstep(vec3(0.), .69*fwidth(bary),bary);
        float rim=1.-min(facets.x,min(facets.y,facets.z));
        float bounce=abs(sin(ray.x*5.+ray.y*2.+cut*4.));
        float light=pow(max(0.,dot(ray,normalize(vec3(-.52,.81,.25)))),14.);
        float flash=pow(bounce,9.)*.74+light;
        vec3 depth=mix(vec3(.013,.046,.31),vec3(.37,.009,.046),tint.r);
        vec3 rgb=mix(depth,tint*1.16,smoothstep(.12,.91,cut*.8+bounce*.48));
        rgb+=tint*tint*.25*cut;
        rgb+=vec3(.035,.022,.12)*(1.-cut)+flash*(.34+.66*cut)+rim*(.035+.32*cut);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`});
}

// One points batch for the glints and pickup showers across all gems.
export function glints(parent,max){
  const geometry=new T.BufferGeometry();
  const coords=new T.BufferAttribute(new Float32Array(max*3),3);
  const sizes=new T.BufferAttribute(new Float32Array(max),1);
  geometry.setAttribute('position',coords);geometry.setAttribute('size',sizes);
  const stars=new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float size;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(size*190./max(.5,-v.z),1.,62.);
      }`,
    fragmentShader:`void main(){
      vec2 q=abs(gl_PointCoord*2.-1.);
      float rays=1.-smoothstep(.05,1.,q.x+q.y+9.*q.x*q.y);
      gl_FragColor=vec4(1.,.97,.86,rays);
    }`
  }));
  stars.frustumCulled=false;parent.add(stars);
  let count=0;
  return {
    add(x,y,z,size){
      if(count>=max||size<.055)return;
      coords.setXYZ(count,x,y,z);sizes.setX(count++,size);
    },
    flush(){
      geometry.setDrawRange(0,count);stars.visible=!!count;
      if(count)coords.needsUpdate=sizes.needsUpdate=true;
      count=0;
    }
  };
}

export function animateChest(root,ready,glow,beam,limited){
  const model=new T.Group(),fallback=[...root.children];
  const shine=glow(model,0xffb328,2.6,0,.86,.23,0);
  const light=beam(model,0xffbc36,.51,1.75,.6);
  light.position.y+=.68;
  const stars=glints(model,28);
  const lid=new T.Group(),lock=new T.Group();
  model.add(lid,lock);
  lid.position.set(0,.67,-.47);
  ready.then(parts=>{
    if(!parts)return;
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.28});
    for(const [part,parent] of [[parts.Coffer,model],[parts.Canopy,lid],[parts.Seal,lock]]){
      const mesh=new T.Mesh(part,material);
      mesh.castShadow=!limited;mesh.receiveShadow=true;parent.add(mesh);
    }
    root.remove(...fallback);root.add(model);
  });
  root.pose=(age,t,quiet)=>{
    const open=age>=0;
    const u=open?(quiet?1:T.MathUtils.smoothstep(age,45,225)):0;
    const fade=open?1-T.MathUtils.smoothstep(age,760,1100):1;
    root.scale.setScalar(fade);
    lock.position.set(0,.59-.26*u,.53+.11*Math.sin(Math.PI*u));
    lock.rotation.z=open&&!quiet?T.MathUtils.smoothstep(age,0,93)*Math.PI/4:0;
    lid.rotation.x=-1.83*u-(quiet||age<225?0:.15*Math.sin((age-225)*.024)*Math.exp(-(age-225)/185));
    shine.material.opacity=open?.86*u:quiet?.09:.1+.07*Math.sin(t*3);
    light.visible=open&&u>0;
    light.material.uniforms.uPower.value=u*(quiet?.26:.62);
    if(open&&!quiet)for(let i=0;i<28;i++){
      const f=(age-i%6*23-70)/710;
      if(f<0||f>1)continue;
      const radius=f*(.5+i%7*.15),a=i*2.4;
      stars.add(radius*Math.cos(a),.75+f*(2.4+i%5*.4)-2*f*f,radius*Math.sin(a),.48*Math.sin(f*Math.PI));
    }
    stars.flush();
  };
}
