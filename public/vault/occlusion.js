import * as T from '/vendor/three-0.170.0.module.min.js';

// Both occluders are convex. Every corner must project inside the same
// inset surface. Never reject an object crossing the occluder's plane.
export function covered(eye,corners,treasury){
  let floor=eye.y>.1,wall=treasury&&eye.z>-32;
  for(const p of corners){
    if(floor){
      const t=eye.y/(eye.y-p.y);
      const x=eye.x+t*(p.x-eye.x),z=eye.z+t*(p.z-eye.z);
      floor=p.y<-.2&&x*x+z*z<26*26;
    }
    if(wall){
      // Interior of Treasury's solid backing slab in tools/vault/kingdom.py.
      const t=(-35-eye.z)/(p.z-eye.z);
      const x=eye.x+t*(p.x-eye.x),y=eye.y+t*(p.y-eye.y);
      wall=p.z<-36&&Math.abs(x)<16&&y>0&&y<12;
    }
    if(!floor&&!wall)return false;
  }
  return floor||wall;
}

// Match the shader's rotating, camera-facing quads. Compact the instance
// buffers in original order so blending stays stable from every angle.
export function cloudVisibility(geo,puffs){
  const {at,form}=geo.attributes,quad=Array.from({length:4},()=>new T.Vector3());
  const right=new T.Vector3(),up=new T.Vector3(),sphere=new T.Sphere();
  let filtered=false;
  return (camera,frustum,t,count,treasury)=>{
    if(!frustum&&!filtered)return;
    filtered=!!frustum;
    const c=Math.cos(t*.004),s=Math.sin(t*.004);
    let n=0;
    for(let i=0;i<count;i++){
      const p=puffs[i];
      if(frustum){
        const center=sphere.center.set(p[0]*c+p[2]*s,p[1],p[2]*c-p[0]*s);
        sphere.radius=p[3]*.6;
        if(!frustum.intersectsSphere(sphere))continue;
        right.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(.5*p[3]);
        up.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(.5*p[3]*p[4]);
        for(let j=0;j<4;j++)quad[j].copy(center).addScaledVector(right,j&1?1:-1).addScaledVector(up,j&2?1:-1);
        if(covered(camera.position,quad,treasury))continue;
      }
      at.setXYZ(n,p[0],p[1],p[2]);form.setXYZ(n++,p[3],p[4],p[5]);
    }
    geo.instanceCount=n;
    at.needsUpdate=form.needsUpdate=true;
  };
}
