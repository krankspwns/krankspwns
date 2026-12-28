// Copy changed branches only. Prediction may still be reading older frames.
// Negotiated compact v1. Order must match the server's packed fields.
const motionFields=['x','z','y','dx','dz','vy','angle','run','grounded','seq'];
function apply(source,ops){
  const out=Array.isArray(source)?source.slice():{...source};
  for(const op of ops){
    const [key,value,children]=op;
    if(key==='__proto__')throw Error('Invalid frame');
    if(op.length===1)delete out[key];
    else if(children&&value){
      const player=out[key]=apply(source[key],children);
      let n=3;
      for(let i=0;i<motionFields.length;i++)if(value&(1<<i))player[motionFields[i]]=op[n++];
    }else out[key]=children?apply(source[key],children):value;
  }
  return out;
}
export function decode(previous,message){
  if(!message.ops)return message;
  if(!previous||previous.frameId!==message.base)return null;
  return {...apply(previous,message.ops),frameId:message.frameId};
}
// HTTP remains the control plane for credentials, recovery and final scores.
// A WebSocket carries inputs and room frames only while a run is active.
export function transport(read,frame,refresh){
  let socket,timer,lastFrame,lastSent,lastKey,retry=0,flush;
  function close(){
    clearInterval(timer);flush=null;
    const old=socket;
    socket=null;
    old?.close();
  }
  function connect(grant,start){
    if(socket&&(socket.url!==grant.url||socket.run!==start))close();
    if(socket||Date.now()<retry||!window.WebSocket)return;
    let ws;
    try{ws=new WebSocket(grant.url)}catch{retry=Date.now()+6000;return}
    socket=ws;
    ws.run=start;
    let previous;
    lastFrame=lastSent=0;
    const opened=Date.now();
    ws.onopen=()=>{if(socket===ws)ws.send(JSON.stringify({ticket:grant.ticket,delta:1,compact:1}))};
    ws.onmessage=e=>{
      if(ws!==socket)return;
      let update;
      try{update=decode(previous,JSON.parse(e.data))}catch{return lost()}
      if(!update)return lost();
      previous=update;
      if(update.start!==start)return;
      if(update.done){close();refresh();return}
      lastFrame=Date.now();
      frame(update);
    };
    const lost=()=>{
      if(socket!==ws)return;
      retry=Date.now()+3000;
      close();refresh();
    };
    ws.onclose=lost;
    flush=()=>{
      if(Date.now()-(lastFrame||opened)>2000)return lost();
      if(!lastFrame||Date.now()-lastSent<20||ws.readyState!==1||ws.bufferedAmount>16384)return;
      const {key,input}=read();
      if(key===lastKey&&Date.now()-lastSent<250)return;
      lastSent=Date.now();lastKey=key;
      ws.send(JSON.stringify({start,input}));
    };
    timer=setInterval(flush,20);
  }
  return {connect,close,send:()=>flush?.(),active:()=>!!socket&&!!lastFrame};
}

// Keep confirmed motion separate from the speculative combat simulation.
// Play back about one packet behind, growing the cushion on uneven links.
export function peerMotion(){
  const frames=[];
  let last,offset,jitter=0,interval=33,cursor=-Infinity;
  function reset(){frames.length=0;last=offset=undefined;jitter=0;interval=33;cursor=-Infinity}
  function push({players,tick,start},at){
    const prev=frames.at(-1);
    if(prev&&(prev.start!==start||at-last>250||tick-prev.tick>250))reset();
    else if(prev&&tick<=prev.tick)return;
    if(last===undefined)offset=tick-at;
    else{
      // Follow the rate actually delivered to this socket, including
      // recovery after temporary congestion or a switch to a legacy host.
      interval+=.2*(Math.min(60,Math.max(16,tick-prev.tick))-interval);
      jitter+=.15*(Math.abs(at-last-interval)-jitter);
      offset+=Math.max(-3,Math.min(3,(tick-at-offset)*.15));
    }
    last=at;
    frames.push({tick,start,players});
    if(frames.length>8)frames.shift();
  }
  function sample(at){
    if(last===undefined||at-last>180)return;
    const latest=frames.at(-1);
    cursor=Math.max(cursor,Math.min(latest.tick+24,at+offset-interval-Math.min(45,jitter*1.5)));
    while(frames.length>1&&frames[1].tick<=cursor)frames.shift();
    return position;
  }
  function position(id,out){
    const [a,b]=frames,p=a.players.find(v=>v.id===id);
    if(!p||p.departed||p.out)return false;
    const q=b?.players.find(v=>v.id===id);
    if(q){
      if(q.up!==p.up||Math.hypot(p.x-q.x,p.z-q.z)>4)return false;
      const f=Math.max(0,(cursor-a.tick)/(b.tick-a.tick));
      out.x=p.x+(q.x-p.x)*f;out.z=p.z+(q.z-p.z)*f;
    }else{
      const dt=Math.max(0,cursor-a.tick)/1000;
      out.x=p.x+(p.dx||0)*dt;out.z=p.z+(p.dz||0)*dt;
    }
    return true;
  }
  return {reset,push,sample};
}
