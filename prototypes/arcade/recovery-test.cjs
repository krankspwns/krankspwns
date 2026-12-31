// Exercise transport lifetime separately from the room rules.
const assert=require('node:assert/strict');
const {once}=require('node:events');
const net=require('node:net'), readline=require('node:readline');
const {server}=require('./local.cjs');
module.exports=async function checkRecovery(path){
  const sockets=new Set();
  const service=server(path,350);
  await once(service,'listening');
  function wire(){
    const s=net.createConnection(path);
    sockets.add(s);
    const lines=readline.createInterface({input:s})[Symbol.asyncIterator]();
    return async function exchange(line,dropReply=false){
      if(dropReply||line===null||line==='-3'){
        s.end(line===null?'':line+'\n');
        await once(s,'close');
        return;
      }
      s.write(line+'\n');
      const result=await lines.next();
      return result.value;
    };
  }
  async function refused(key){
    const reply=await wire()(key);
    assert(reply===undefined,'Unexpected seat recovery');
  }
  async function open(game='Crown Clash'){
    const send=wire(),key=await send('~open');
    assert(/^~[a-f0-9]{64}$/.test(key));
    const menu=JSON.parse(await send('-1'));
    const index=menu.options.indexOf('Create • '+game);
    assert(index>=0);
    const view=await send(index);
    assert(!view.includes(key));
    return {send,key,room:JSON.parse(view)};
  }
  try{
    const {send,key,room}=await open();
    await refused(key); // still connected
    await send(null);
    const second=wire(),rotated=await second(key);
    assert(rotated&&rotated!==key);
    const restored=JSON.parse(await second('-2'));
    assert.equal(restored.title,room.title);
    assert.deepEqual(restored.names,room.names);
    await second(null);
    await refused(key);
    const third=wire(),latest=await third(rotated);
    assert(latest&&latest!==rotated);
    await third('-2');
    await third('-3');
    await refused(latest);
    // The server accepted a move but the caller never consumed its result.
    const train=await open('Last Train');
    const add=train.room.options.indexOf('Add bot');
    assert(add>=0);
    await train.send(add,true);
    const resumed=wire();
    assert(await resumed(train.key));
    const settled=JSON.parse(await resumed('-2'));
    assert.equal(settled.names.length,2);
    assert.equal(settled.names[0],train.room.names[0]);
    await resumed('-3');
    const expired=await open();
    await expired.send(null);
    await new Promise(resolve=>setTimeout(resolve,450));
    await refused(expired.key);
    const menu=wire();
    const listed=JSON.parse(await menu('-1'));
    for(const game of [room,expired.room])
      assert(!listed.options.some(o=>o.endsWith(game.title.slice(-4))));
    await menu('-3');
    console.log('Recovery exclusivity, rotation, exit, expiry and lobby removal passed');
  }finally{
    for(const socket of sockets)socket.destroy();
    service.close();
  }
};
