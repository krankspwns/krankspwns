// World-space effects. Every position comes from the frozen server zones;
// joining midway through a cast needs no local timers or particle history.
import * as T from '/vendor/three-0.170.0.module.min.js';
import {guardianPower} from './guardian-power.js';
import {guardianStrikes} from './guardian-strikes.js';

const smooth=T.MathUtils.smoothstep;
export function arenaCasts(scene,make,dark,limited){
  const group=new T.Group();
  group.name='Guardian cast';group.visible=false;scene.add(group);
  const {lit}=make;
  const tint=dark?0x985aff:0xff790d,hot=dark?0x89ffff:0xfff39a;
  const strikes=new T.Group(),special=new T.Group();
  group.add(strikes,special);
  const powerCast=guardianPower(special,make,dark,limited);
  const strikeCast=guardianStrikes(strikes,make,dark,limited);
  // Bake the facet highlights once, without a light per shard.
  const cut=new T.OctahedronGeometry(1),tones=[];
  for(let i=0;i<8;i++){
    const shade=[1,.54,.86,.45,.62,.97,.44,.78][i];
    for(let v=0;v<3;v++)tones.push(shade,shade,shade);
  }
  cut.setAttribute('color',new T.Float32BufferAttribute(tones,3));
  // Reserve the last facets for the rotating sun seal and the iris discharge.
  // They share the existing shard draw and never replace the ground sparks.
  const shards=limited?24:48,rays=24;
  const bits=new T.InstancedMesh(cut,lit(0xffffff,{vertexColors:true}),shards+rays);
  bits.frustumCulled=false;group.add(bits);
  const color=new T.Color();
  for(let i=0;i<bits.count;i++)bits.setColorAt(i,color.setHex(i%3?tint:hot));
  return function draw(model,g,ms,gentle){
    group.visible=false;
    strikeCast.restore();
    if(!g?.kind||!g.zones?.length||!['wind','rest'].includes(g.mode))return;
    const t=(ms-(g.mode==='wind'?g.until:g.at))/1000;
    if(t>.9)return;
    group.visible=true;
    const name=g.skill,cast=vaultSimulation.casts[name];
    const flight=cast.flight/1000||.25,travel=smooth(t,-flight,0);
    const build=smooth(t,-cast.wind/1000,-flight),fade=1-smooth(t,.02,.74);
    const power=build*fade,clock=gentle?t*.3:t;
    special.visible=dark?name==='gravity':name==='judgment'||name==='barrage'||name==='titan';
    strikes.visible=!special.visible;
    bits.count=gentle?Math.floor(shards/2):shards+rays;
    const castDraw=special.visible?powerCast:strikeCast.draw;
    castDraw(model,g,t,clock,power,travel,gentle,bits);
  };
}
