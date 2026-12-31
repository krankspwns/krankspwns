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
function server(path,graceMs=12000){
  const {roomSeat}=require('./rooms.cjs');
  const {randomBytes}=require('node:crypto');
  // Only detached seats can be resumed. Handles never enter the game view,
  // logs or disk, and every successful reconnection rotates the handle.
  const detached=new Map();
  let serial=0;
  const fresh=()=>roomSeat('Player '+(++serial));
  return net.createServer(async socket=>{
    socket.on('error',()=>socket.destroy());
    let seat,key,last;
    try{
      for await(const raw of readline.createInterface({input:socket})){
        if(!seat&&raw.startsWith('~')){
          if(raw==='~open')seat=fresh();
          else{
            const entry=raw.length===65&&detached.get(raw);
            if(!entry)break;
            detached.delete(raw);
            clearTimeout(entry.timer);
            seat=entry.seat;
          }
          key='~'+randomBytes(32).toString('hex');
          socket.write(key+'\n');
          continue;
        }
        seat??=fresh();
        const input=parseInput(raw,last);
        const action=input.index;
        if(!Number.isSafeInteger(action)||action< -4||action>=0&&(!last||action>=last.options.length))break;
        if(action===-3){key=null;break;}
        last=await seat(action,input.text,input.avatar);
        socket.write(JSON.stringify(last)+'\n');
      }
    }catch{ /* A broken connection may still have a recoverable seat. */ }
    finally{
      if(key&&last?.localRoom){
        const timer=setTimeout(()=>{
          detached.delete(key);
          void seat(-3).catch(()=>{});
        },graceMs);
        timer.unref();
        detached.set(key,{seat,timer});
      }else if(seat)await seat(-3);
      socket.end();
    }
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
