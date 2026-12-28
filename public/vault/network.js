// Time established sockets, excluding DNS, TLS and cold start. Missing
// measurements never override a healthy primary with an unverified backup.
export function preferBackup(mac,render){
  return Number.isFinite(render)&&mac>=85&&mac-render>=35&&render<mac*.75;
}
export function measure(url){
  return new Promise(resolve=>{
    let socket,sent,done=false;
    const samples=[];
    const timeout=setTimeout(()=>finish(Infinity),2100);
    function finish(value){
      if(done)return;
      done=true;clearTimeout(timeout);socket?.close();resolve(value);
    }
    function ping(){
      if(socket.readyState!==1)return finish(Infinity);
      sent=performance.now();socket.send('ping');
    }
    try{socket=new WebSocket(url)}catch{return finish(Infinity)}
    socket.onopen=ping;
    socket.onclose=socket.onerror=()=>finish(Infinity);
    socket.onmessage=e=>{
      if(e.data!=='pong'||done)return;
      samples.push(performance.now()-sent);
      if(samples.length===3)finish(samples.sort((a,b)=>a-b)[1]);
      else ping();
    };
  });
}
export function routeChoice(probe=measure){
  let current;
  function check(routes){
    if(!routes||routes.length!==2){current=null;return}
    if(current&&Date.now()-current.at<20000&&current.key===routes.join())return;
    const entry=current={key:routes.join(),at:Date.now()};
    entry.result=(async()=>{
      // Leave Render asleep on a normal Singapore connection.
      const mac=probe(routes[0]);
      let timer;
      const slow=new Promise(resolve=>{timer=setTimeout(()=>resolve(Infinity),500)});
      const early=await Promise.race([mac,slow]);
      clearTimeout(timer);
      if(early<85||current!==entry)return false;
      const backup=await probe(routes[1]);
      return preferBackup(await mac,backup);
    })().catch(()=>false);
  }
  async function useBackup(){
    const entry=current;
    if(!entry||Date.now()-entry.at>35000)return false;
    const prefer=await entry.result;
    return current===entry&&prefer;
  }
  return {check,useBackup};
}
