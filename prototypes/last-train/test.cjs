const assert=require('node:assert/strict');
const end=/^(Saboteur wins|Travellers win)$/;
const step=require('./game.cjs')('inspector');
let v=step(),inspected=0,voted=0;
for(let match=0;match<100;match++){
 assert.equal(v.phase,'Cabin inspection');
 assert(!v.detail.includes('Inspector'));
 assert(v.secret.includes('Inspector'));
 for(let i=0;i<150&&!end.test(v.phase);i++){
  assert(v.options.length);
  const cabin=v.phase==='Cabin inspection';
  if(v.phase==='Ballot results')voted++;
  const pick=i===0?0:Math.floor(Math.random()*v.options.length);
  const target=v.options[pick];
  v=step(pick);
  assert(!JSON.stringify(v).includes('undefined'));
  if(cabin&&pick===0){
    assert.equal(v.phase,'Morning roll call');
    assert(!v.detail.includes(target+"   good")||v.names[pick+1].endsWith("OUT"));
    assert(!v.detail.includes(target+"   bad")||v.names[pick+1].endsWith("OUT"));
    if(v.names[0]==='You'){assert(v.secret.includes(target));inspected++;}
  }
 }
 assert.match(v.phase,end);
 assert(v.detail.includes('Saboteur'));
 v=step(0);
}
assert(inspected&&voted);
console.log('100 journeys passed',inspected,'private checks',voted,'ballots');
for(let i=0;i<11;i++){
 const play=require('./game.cjs')();
 const menu=play();
 let current=play(i);
 for(let round=0;round<15;round++){
  for(let t=0;t<120&&!end.test(current.phase);t++){
    assert(current.options.length);
    current=play(Math.floor(Math.random()*current.options.length));
  }
  assert.match(current.phase,end,menu.options[i]);
  assert.deepEqual(current.options,['Board again']);
  current=play(0);
 }
}
console.log('11 role paths x 15 journeys passed');
