// One local socket per player. A replacement connection must never consume
// replies or close events belonging to its predecessor.
const net=require('node:net');
const {setTimeout:delay}=require('node:timers/promises');
const disconnected=()=>Error('Room service closed');
function channel(path){
  const socket=net.createConnection(path);
  let pending,frame='',closed=false;
  function fail(){
    if(closed)return;
    closed=true;
    socket.destroy();
    pending?.reject(disconnected());
    pending=null;
  }
  socket.on('error',fail).on('end',fail).on('close',fail).on('timeout',fail);
  socket.setEncoding('utf8');
  socket.on('data',chunk=>{
    frame+=chunk;
    if(!pending||frame.length>1024*1024)return fail();
    const end=frame.indexOf('\n');
    if(end<0)return;
    if(end!==frame.length-1)return fail();
    socket.setTimeout(0);
    pending.resolve(frame.slice(0,end));
    pending=null;
    frame='';
  });
  return {
    async exchange(line){
      if(closed||pending)throw disconnected();
      return new Promise((resolve,reject)=>{
        pending={resolve,reject};
        socket.setTimeout(6000);
        socket.write(line+'\n');
      });
    },
    close(leave){
      if(leave&&!closed&&!pending)socket.end('-3\n');
      else fail();
    }
  };
}

module.exports=function connect(path){
  let wire,handle,ended=false,busy=false;
  async function open(hello){
    if(ended)throw disconnected();
    wire=channel(path);
    const reply=await wire.exchange(hello);
    if(!/^~[a-f0-9]{64}$/.test(reply))throw disconnected();
    handle=reply;
  }
  async function refresh(){
    // A lost reply can follow a committed move. Only poll the resumed seat.
    for(const wait of [60,120,180]){
      wire.close(false);
      await delay(wait);
      try{
        await open(handle);
        return await wire.exchange('-2');
      }catch{
        if(ended)break;
      }
    }
    throw disconnected();
  }
  return async action=>{
    if(action===-3){
      ended=true;handle=null;
      wire?.close(true);
      return;
    }
    if(busy||ended)throw Error('Seat unavailable');
    busy=true;
    // Unity stops waiting at ten seconds. Bound the whole exchange, including
    // every handshake and refresh, so a stalled service returns to the menu.
    const limit=setTimeout(()=>{
      ended=true;handle=null;
      wire?.close(false);
    },8000);
    try{
      const line=JSON.stringify(action??-1);
      let reply,unconfirmedAction=false;
      if(!handle){
        await open('~open');
        reply=await wire.exchange(line);
      }else{
        try{reply=await wire.exchange(line);}
        catch{reply=await refresh();unconfirmedAction=line!=='-2';}
      }
      const view=JSON.parse(reply);
      if(!Array.isArray(view?.options))throw disconnected();
      if(unconfirmedAction)view.unconfirmedAction=true;
      return view;
    }catch{
      ended=true;handle=null;
      wire?.close(false);
      throw disconnected();
    }finally{clearTimeout(limit);busy=false;}
  };
};
