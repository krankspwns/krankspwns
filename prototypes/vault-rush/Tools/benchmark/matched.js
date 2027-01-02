import * as T from '/vendor/three-0.170.0.module.min.js';
const rad=Math.PI/180;
async function load(id){
 const buf=await new Response((await fetch('/'+id+'.bytes')).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),end=new Uint8Array(buf).indexOf(10);
 let p=end+1;const read=n=>buf.slice(p,p+=n),h=JSON.parse(new TextDecoder().decode(buf.slice(0,end)));
 const textures=await Promise.all(h.textures.map(async n=>{let t=new T.Texture(await createImageBitmap(new Blob([read(n)]),{imageOrientation:'flipY',premultiplyAlpha:'none'}));t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t}));
 for(let m of h.meshes){
 const g=m.g=new T.BufferGeometry(),stride=m.skin?20:12,d=new Float32Array(read(m.count*stride*4)),origin=h.nodes[m.node].pos;
 for(let i=0;i<d.length;i+=stride)for(let k=0;k<3;k++)d[i+k]-=origin[k];
 const b=new T.InterleavedBuffer(d,stride);
 for(let [name,size,offset] of [['position',3,0],['normal',3,3],['color',4,6],['uv',2,10],...(m.skin?[['skinIndex',4,12],['skinWeight',4,16]]:[])])g.setAttribute(name,new T.InterleavedBufferAttribute(b,size,offset));
 g.setIndex(new T.BufferAttribute(new Uint32Array(read(m.tri*4)),1));
 m.mat=new T.MeshStandardMaterial({vertexColors:true,metalness:m.metal,roughness:.55,alphaTest:.3,map:textures[m.texture]||null});
 if(m.glow)m.mat.onBeforeCompile=s=>s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','outgoingLight+=diffuseColor.rgb*1.3;\n#include <opaque_fragment>');
 }
 if(p!==buf.byteLength)throw Error(id);
 return ()=>{
 let obj=new T.Group(),bones=[],j={};
 for(let a of h.nodes){let b=new T.Bone();(bones[a.parent]||obj).add(b);b.position.fromArray(a.pos);if(a.parent>=0)b.position.sub(new T.Vector3(...h.nodes[a.parent].pos));bones.push(b);j[a.name]=b}
 obj.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);
 for(let m of h.meshes){let mesh=new (m.skin?T.SkinnedMesh:T.Mesh)(m.g,m.mat);bones[m.node].add(mesh);mesh.updateMatrixWorld(true);if(m.skin){mesh.bind(skeleton);mesh.frustumCulled=false}mesh.castShadow=mesh.receiveShadow=true}
 obj.j=j;return obj}
}
export async function matched(){
 const canvas=document.querySelector('canvas'),r=new T.WebGLRenderer({canvas,antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(27,16/9,.3,1000);
 scene.background=new T.Color(0x94d1ff);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;
 const sun=new T.DirectionalLight(0xfff0d1,3.45);sun.position.set(-18,27,15);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,far:90});sun.shadow.normalBias=.015;
 scene.add(sun,new T.HemisphereLight(0xcadbf5,0x998b91,3.1));
 const [court,vault,g,...a]=await Promise.all(['court','vault','golden','fox','panda','rabbit'].map(load)),v=vault();v.position.set(0,2.15,-34.5);scene.add(court(),v);
 const party=Array.from({length:12},(_,i)=>a[i%3]()),boss=[g(),g()],rings=boss.map(()=>{let m=new T.Mesh(new T.RingGeometry(.98,1.02,100),new T.MeshBasicMaterial({color:0xff5908,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;return m});
 scene.add(...party,...boss,...rings);
 const shots=[[0, 10, 23, 0, 1, 0], [1, 3.6, 8, -0.95, 2.85, -0.8], [-0.4, 1.7, 5, 1.75, 1.26, 1.7], [1.7, 1.75, 4.7, 3, 1.24, 1], [-1.6, 1.75, 5.5, -3.35, 1.42, 1.5], [0, 7, -3, 0, 7, -34], [0, 4.6, 13.4, 0, 2.02, 0], [0, 6, 12, 0, 1.8, 0], [-3, 1.9, 3.4, 1, 1.18, 1], [-4.2, 2.3, 4.4, 0.05, 1.45, 0.1]];
 return {resize(w,h){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()},draw(ms,s,index=-1){
 const t=ms/1000,c=t%4,f=s=='C'||s=='E',many=s=='D'||s=='E',cycle=Math.min(1,Math.max(0,(c-1.7)/1.59)),smooth=x=>T.MathUtils.smoothstep(x,0,1),lift=smooth(cycle*1.5)*(1-smooth((cycle-.86)/.14)),hit=Math.max(0,1-(c-3.29)*3);
 const [x,y,z,...target]=shots[index]||shots[6];cam.position.set(x,y,z);cam.lookAt(...target);
 party.forEach((m,i)=>{
 m.visible=i<(many?12:s=='A'?0:3);if(!m.visible)return;
 let [x,z,yaw]=many?[(i%4-1.5)*2.4,Math.floor(i/4)*2-2,0]:[[1.75,1.7,-50],[3,1,-50],[-3.35,1.5,48]][i];
 let stride=0,punch=0;if(many){x+=.4*Math.sin(t*3+i);stride=28*Math.sin(t*13+i);if(f)punch=Math.max(0,Math.sin(t*7+i))}
 else if(f&&!i){let u=smooth(c)-smooth((c-3.3)/.7);x-=1.35*u;z-=1.35*u;yaw=-130;stride=c<1||c>3.3?28*Math.sin(t*13):0;punch=c>=1&&c<3.3?Math.max(0,Math.sin((c-1)*7)):0}
 m.position.set(x,.15,z);m.rotation.y=yaw*rad;
 let j=m.j;j.Leg_L.rotation.x=-stride*rad;j.Leg_R.rotation.x=j.Arm_L.rotation.x=stride*rad;j.Arm_R.rotation.x=-(stride+98*punch)*rad;j.Torso.rotation.set(12*punch*rad,-25*punch*rad,0,'YXZ')
 });
 boss.forEach((m,i)=>{let ring=rings[i];ring.visible=false;m.visible=i<(s=='E'?2:s=='A'||s=='D'?0:1);if(!m.visible)return;
 m.position.set(i?3:-.95,.15,i?-3:-.8);m.rotation.y=(i?-32:32)*rad;
 m.j['Upper arm -1'].rotation.x=m.j['Upper arm 1'].rotation.x=f?-143*lift*rad:0;m.j.Chest.rotation.x=f?(-12*lift+25*(c>=3.29?hit:0))*rad:0;
 ring.visible=f&&c>1.7&&hit>0;ring.position.copy(m.position);ring.position.y=.28;ring.scale.setScalar(3.05*(c<3.29?1:1-hit))});
 r.render(scene,cam);return r.info.render}}
}
