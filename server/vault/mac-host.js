// Run after installing and checking the named tunnel. Review both changes
// together before publishing. No production credentials are needed here.
const fs=require('node:fs');
const path=require('node:path');
const backup='krankspwns-vault-rush.onrender.com';
const validName=host=>host.length<=253&&host!==backup&&!host.endsWith('.trycloudflare.com')&&
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host);
const valid=host=>{
  const [name,port,...extra]=host.split(':');
  return validName(name)&&!extra.length&&(port===undefined||
    (name.endsWith('.ts.net')&&['8443','10000'].includes(port)));
};
function configure(host,root=path.resolve(__dirname,'../..')){
  if(host&&!valid(host))throw Error('Use a permanent DNS hostname without scheme or path');
  const config=path.join(root,'lib/vault-primary.json'),file=path.join(root,'vercel.json');
  const old=JSON.parse(fs.readFileSync(config)).host;
  const anchor='wss://'+backup;
  let src=fs.readFileSync(file,'utf8');
  if(!src.includes("connect-src 'self' "+anchor+' '))throw Error('Check Render CSP first');
  if(old)src=src.replace(' wss://'+old+' ',' ');
  if(host)src=src.replace(anchor,anchor+' wss://'+host);
  JSON.parse(src);
  fs.writeFileSync(file,src);
  fs.writeFileSync(config,JSON.stringify({host})+'\n');
}
module.exports={valid,configure};
if(require.main===module){
  const host=process.argv[2];
  if(!host)throw Error('Pass the permanent tunnel hostname or --disable');
  configure(host==='--disable'?'':host);
}
