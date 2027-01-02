import * as T from '/vendor/three-0.170.0.module.min.js';

// The reference court marked the centre with a stone drum and twin columns.
// Keep the centre traversable and drop the markers from view inside the bank.
export function bank(scene,make){
  const group=new T.Group();
  scene.add(group);
  const stone=make.std(0x9c9186,.83), wine=make.std(0x671e35,.6);
  const plate=(radius,height,y,mat)=>make.add(group,make.drum(radius,radius+.03,height,16),mat,0,y,0);
  plate(1.96,.7,.35,stone);
  plate(2.01,.065,.42,make.gold);
  plate(1.9,.14,.73,make.dark);
  plate(1.65,.04,.81,make.gold);
  for(let i=0;i<16;i++){
    const a=Math.PI*i/8;
    make.add(group,make.box,i%3===1?make.dark:stone,1.86*Math.sin(a),.64,1.86*Math.cos(a),.71,.32,.2,0,a);
  }
  for(const sign of [-1,1]){
    const x=sign*1.85,z=sign*.93;
    for(const [y,w,h,mat] of [[.32,.73,.64,stone],[1.77,.44,2.5,make.dark],[1,.56,.32,wine],[2.97,.6,.24,make.dark],[3.13,.62,.09,make.gold]]){
      make.add(group,make.box,mat,x,y,z,w,h,w,0,.785);
    }
    for(const side of [-1,1])make.add(group,make.box,make.gold,x+.16*side,2,z+.16*side,.11,1.45,.11,0,.785);
  }
  return (player,jewels,t)=>{
    group.visible=!!player&&Math.hypot(player.x,player.z)>2.9;
    if(group.visible)jewels.put(0,1.4,0,2,t,1.7);
  };
}
