// Both avatar builders use the same Blender bevels. Bake each piece into
// the owning joint's existing material batch, including mirrored limbs.
const dies = require('../blender/dies.json');
const {createMesh, pushVert, transformMesh} = require('../mesh');
function plate(key,x,y,z,w,h,d,roll=0){
  const [vertices,indices]=dies[key], m=createMesh();
  for(const [a,b,c,nx,ny,nz] of vertices)
    pushVert(m,[a,b,c],[nx,ny,nz],[(a+1)/2,(b+1)/2]);
  m.indices=indices.slice();
  return transformMesh(m,{pos:[x,y,z],scl:[w,h,d],rot:[0,0,roll]});
}
function smith(T){
  return (parent,material,...args)=>{
    const m=plate(...args),g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(m.positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(m.normals,3));
    g.setIndex(m.indices);
    parent.add(new T.Mesh(g,material));
  };
}
module.exports={plate,smith};
