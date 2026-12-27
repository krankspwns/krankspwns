const {valid}=require('./mac-host');
const ports=[443,8443,10000];
function select(config,host,saved='',stop=false){
  if(!valid(host)||!host.endsWith('.ts.net'))throw Error('Expected the Mac Tailscale DNS name.');
  const endpoint=p=>p===443?host:host+':'+p;
  const used=new Set(),owned=[];
  function inspect(c,background){
    for(const p of ports){
      const key=host+':'+p;
      const routes=Object.keys(c.Web||{}).filter(k=>k.endsWith(':'+p));
      const handlers=c.Web?.[key]?.Handlers||{};
      const tcp=c.TCP?.[p];
      if(tcp||routes.length||Object.keys(c.AllowFunnel||{}).some(k=>k.endsWith(':'+p))){
        if(background&&routes.length===1&&tcp?.HTTPS&&!tcp.TCPForward&&c.AllowFunnel?.[key]&&
          Object.keys(handlers).length===1&&handlers['/']?.Proxy?.replace(/\/$/,'')==='http://127.0.0.1:18761')owned.push(p);
        used.add(p);
      }
    }
  }
  for(const c of Object.values(config.Foreground||{}))inspect(c,false);
  const foreground=new Set(used);
  inspect(config,true);
  const matches=p=>owned.includes(p)&&!foreground.has(p);
  if(saved){
    const p=ports.find(p=>endpoint(p)===saved);
    if(!p||used.has(p)&&!matches(p))throw Error('Saved Funnel has changed. Leaving the current routes untouched.');
    return stop&&!used.has(p)?0:p;
  }
  if(stop)throw Error('Missing saved Funnel address.');
  const port=ports.find(matches)||ports.find(p=>!used.has(p));
  if(!port)throw Error('All Tailscale Funnel ports are busy (443, 8443, 10000). No routes changed.');
  return port;
}
module.exports=select;
if(require.main===module){
  try{
    const config=JSON.parse(require('fs').readFileSync(0,'utf8'))||{};
    console.log(select(config,process.argv[2],process.argv[3],process.argv[4]==='stop'));
  }catch(e){console.error(e.message);process.exitCode=1}
}
