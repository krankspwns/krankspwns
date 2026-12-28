// Use identical Blender surfaces for the procedural mesh and Three.js rigs.
const dies = require('../blender/dies.json');
const {createMesh, pushVert, transformMesh} = require('../mesh');

function plate(key,x,y,z,w,h,d,roll=0,section='whole'){
  const [vertices,rim,face]=dies[key], m=createMesh();
  const indices=section==='rim'?rim:section==='face'?face:rim.concat(face);
  const local=new Map();
  for(const index of indices){
    if(!local.has(index)){
      const [a,b,c,nx,ny,nz]=vertices[index];
      local.set(index,local.size);
      pushVert(m,[a,b,c],[nx,ny,nz],[(a+1)/2,(b+1)/2]);
    }
    m.indices.push(local.get(index));
  }
  return transformMesh(m,{pos:[x,y,z],scl:[w,h,d],rot:[0,0,roll]});
}
function smith(T){
  return (parent,metal,enamel,key,x,y,z,w,h,d,roll=0)=>{
    for(const [material,section] of [[metal,'rim'],[enamel,'face']]){
      const m=plate(key,x,y,z,w,h,d,roll,section),g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(m.positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(m.normals,3));
      g.setIndex(m.indices);
      parent.add(new T.Mesh(g,material));
    }
  };
}
module.exports={plate,smith};
