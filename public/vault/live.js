// HTTP remains the control plane for credentials, recovery and final scores.
// A WebSocket carries inputs and room frames only while a run is active.
export function transport(read,frame,refresh){
  let socket,timer,lastFrame,lastSent,lastKey,retry=0;
  function close(){
    clearInterval(timer);
    const old=socket;
    socket=null;
    old?.close();
  }
  function connect(grant,start){
    if(socket||Date.now()<retry||!window.WebSocket)return;
    let ws;
    try{ws=new WebSocket(grant.url)}catch{retry=Date.now()+6000;return}
    socket=ws;
    lastFrame=lastSent=0;
    const opened=Date.now();
    ws.onopen=()=>{if(socket===ws)ws.send(JSON.stringify({ticket:grant.ticket}))};
    ws.onmessage=e=>{
      if(ws!==socket)return;
      const update=JSON.parse(e.data);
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
    timer=setInterval(()=>{
      if(Date.now()-(lastFrame||opened)>2000)return lost();
      if(!lastFrame||ws.readyState!==1||ws.bufferedAmount>16384)return;
      const {key,input}=read();
      if(key===lastKey&&Date.now()-lastSent<250)return;
      lastSent=Date.now();lastKey=key;
      ws.send(JSON.stringify({start,input}));
    },40);
  }
  return {connect,close,active:()=>!!socket&&!!lastFrame};
}
