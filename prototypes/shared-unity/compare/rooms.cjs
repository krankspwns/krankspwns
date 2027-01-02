// A room's own API, for the players a comparison does not show.
const crypto=require('node:crypto');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function api(base,route){
  const url=base+'/api/'+route;
  const post=async(seat,action,extra={})=>{
    const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...(seat?{code:seat.code,pid:seat.pid,tok:seat.tok}:{}),requestId:crypto.randomBytes(16).toString('hex'),...extra})});
    const j=await r.json();if(r.status!==200)throw Error(action+' '+r.status+' '+j.error);return j;};
  const get=async(seat,q='')=>{const r=await fetch(url+`?code=${seat.code}&pid=${seat.pid}${q}`,{headers:{'x-tok':seat.tok}});const j=await r.json();if(r.status!==200)throw Error('state '+r.status+' '+j.error);return j;};
  const enter=async(action,name,avatar,code,more={})=>{const j=await post(null,action,{name,avatar,...(code?{code}:{}),...more});return{code:j.code,pid:j.meId,tok:j.tok,name,avatar};};
  return{post,get,enter,clock:ms=>fetch(base+'/__clock?advance='+ms,{method:'POST'}).then(r=>r.json())};
}
module.exports={sleep,api};
