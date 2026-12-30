const assert=require('node:assert/strict');
const step=require('./game.cjs')();
let v=step(),inspected=0,voted=0;
for(let match=0;match<100;match++){
 assert.equal(v.phase,'Cabin inspection');
 assert(!v.detail.includes('Inspector'));
 assert(v.secret.includes('Inspector'));
 for(let i=0;i<150&&!v.phase.endsWith('wins');i++){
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
 assert.match(v.phase,/wins$/);
 assert(v.detail.includes('Saboteur'));
 v=step(0);
}
assert(inspected&&voted);
console.log('100 journeys passed',inspected,'private checks',voted,'ballots');
