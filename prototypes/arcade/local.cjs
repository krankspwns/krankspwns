// A private Unix socket shared only by players launched together on this Mac.
const net=require('node:net'),readline=require('node:readline');
const {AVATARS}=require('../../lib/catalog');
function parseInput(raw,last){
  if(!last&&raw.startsWith('{')&&raw.length<=128){
    const hello=JSON.parse(raw);
    if(hello.index===-1&&AVATARS.includes(hello.avatar)&&Object.keys(hello).length===2)return hello;
    throw Error('Invalid seat selection');
  }
  return require('../shared-unity/room-input.cjs')(raw,last);
}
function server(path){
  const {roomSeat}=require('./rooms.cjs');
  let serial=0;
  return net.createServer(async socket=>{
    socket.on('error',()=>socket.destroy());
    const seat=roomSeat('Player '+(++serial));
    try{
      let last;
      for await(const raw of readline.createInterface({input:socket})){
        const input=parseInput(raw,last);
        const action=input.index;
        if(!Number.isSafeInteger(action)||action< -4||action>=0&&(!last||action>=last.options.length))break;
        last=await seat(action,input.text,input.avatar);
        if(action===-3)break;
        socket.write(JSON.stringify(last)+'\n');
      }
    }catch(e){console.error('Local table ended',e.message);}
    finally{await seat(-3);socket.end();}
  }).listen(path);
}
function connect(path){
  const socket=net.createConnection(path);
  let pending,ended=false;
  function abort(){ended=true;pending?.reject(Error('Room service closed'));pending=null;}
  socket.on('error',abort).on('close',abort);
  readline.createInterface({input:socket}).on('error',abort).on('line',line=>{
    const current=pending;pending=null;
    if(current)current.resolve(JSON.parse(line));
  });
  return i=>{
    if(i===-3){socket.end('-3\n');return;}
    if(ended||pending)throw Error('Seat unavailable');
    return new Promise((resolve,reject)=>{
      pending={resolve,reject};
      socket.write(JSON.stringify(i??-1)+'\n');
    });
  };
}
module.exports={server,connect,parseInput};
if(require.main===module)server(process.argv[2]);
