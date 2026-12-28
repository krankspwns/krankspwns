// Installed once in Application Support. launchd serializes checks. Never run
// git checkout, build scripts or a remote workflow inside the user's worktree.
'use strict';
const fs=require('node:fs');
const {join,dirname}=require('node:path');
const {homedir}=require('node:os');
const {execFileSync}=require('node:child_process');
const {setTimeout:wait}=require('node:timers/promises');
const repo='https://github.com/krankspwns/krankspwns.git';
const files=['server/vault/index.js','server/vault/package.json','server/vault/package-lock.json',
  'lib/vault.js','lib/vault-input.js','public/vault/map.js','public/vault/simulation.js'];
const base=join(homedir(),'Library/Application Support/VaultRush/cloudflare');
const label='com.krankspwns.vault.cloudflare';
const plist=name=>join(homedir(),'Library/LaunchAgents',label+'.'+name+'.plist');
const installed=join(base,'mac-update.js'),drain=join(base,'drain'),backup=join(base,'previous.plist');
const port='18763',domain='gui/'+process.getuid();
const log=msg=>console.log(new Date().toISOString(),msg);
const run=(bin,args,opts={})=>execFileSync(bin,args,{encoding:'utf8',timeout:60000,...opts});
function write(path,data){
  fs.writeFileSync(path+'.tmp',data,{mode:0o600});
  fs.renameSync(path+'.tmp',path);
}
function xml(job){
  return run('/usr/bin/plutil',['-convert','xml1','-o','-','--','-'],{input:JSON.stringify(job)});
}
function unload(name){
  try{run('/bin/launchctl',['bootout',domain+'/'+label+'.'+name])}
  catch(e){if(![3,113].includes(e.status))throw e}
}
function load(name){
  run('/bin/launchctl',['bootstrap',domain,plist(name)]);
}
function master(){
  const sha=run('/usr/bin/git',['ls-remote','--exit-code',repo,'refs/heads/master'],
    {env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).split(/\s/)[0];
  if(!/^[0-9a-f]{40}$/.test(sha))throw Error('Invalid master revision');
  return sha;
}
async function download(sha,path){
  const res=await fetch('https://raw.githubusercontent.com/krankspwns/krankspwns/'+sha+'/'+path,
    {signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!res.ok)throw Error(path+' download failed: '+res.status);
  return Buffer.from(await res.arrayBuffer());
}
async function prepare(sha,current,read=download){
  const data=await Promise.all(files.map(path=>read(sha,path)));
  if(files.every((path,i)=>fs.existsSync(join(current,path))&&
    fs.readFileSync(join(current,path)).equals(data[i])))return null;
  const dir=join(base,'auto-'+sha);
  if(!fs.existsSync(join(dir,'ready'))){
    fs.mkdirSync(dir,{recursive:true});
    files.forEach((path,i)=>{
      fs.mkdirSync(dirname(join(dir,path)),{recursive:true});
      write(join(dir,path),data[i]);
    });
    run('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd:join(dir,'server/vault')});
    run(process.execPath,['-e',"require('./server/vault/index.js')"],{cwd:dir});
    write(join(dir,'ready'),sha);
  }
  return dir;
}
async function health(origin='http://127.0.0.1:'+port){
  const res=await fetch(origin+'/health',{signal:AbortSignal.timeout(5000),redirect:'error'});
  const body=await res.json();
  if(!res.ok||!body.ok||!body.instance||body.protocol!==1)throw Error('Unexpected local service');
  return body;
}
async function verify(sha){
  for(let i=0;i<25;i++){
    await wait(500);
    try{
      const h=await health();
      if(h.commit===sha&&h.maps?.length&&h.drained)return;
    }catch{}
  }
  throw Error('New server did not become ready');
}
async function idle(instance){
  for(let i=0;i<65;i++){
    write(drain,'waiting');
    const h=await health();
    if(h.instance!==instance)throw Error('Game process changed during update');
    if(h.drained)return;
    await wait(5000);
  }
  throw Error('Still playing, retrying later');
}
function restart(data){
  unload('game');
  write(plist('game'),data);
  load('game');
}
async function activate(job,sha){
  const next=xml(job);
  write(backup,fs.readFileSync(plist('game')));
  try{
    restart(next);
    await verify(sha);
  }catch(e){
    restart(fs.readFileSync(backup));
    fs.unlinkSync(backup);
    throw e;
  }
  fs.unlinkSync(backup);
}
function game(){
  const job=JSON.parse(run('/usr/bin/plutil',['-convert','json','-o','-','--',plist('game')]));
  const env=job.EnvironmentVariables;
  if(job.Label!==label+'.game'||env.VAULT_PORT!==port||
     env.VAULT_MAC_HOST!==fs.readFileSync(join(base,'route'),'utf8').trim()||
     !/^[0-9a-f]{40}$/.test(env.RENDER_GIT_COMMIT))throw Error('Expected the existing Cloudflare game agent');
  return job;
}
async function check(first=false){
  if(fs.existsSync(backup)){
    restart(fs.readFileSync(backup));
    fs.unlinkSync(backup);
    fs.rmSync(drain,{force:true});
    log('Restored prior game after interrupted update');
    if(first)throw Error('Run installation again after the game restarts');
    return;
  }
  const job=game(),env=job.EnvironmentVariables,previous=env.RENDER_GIT_COMMIT;
  const sha=master(),checked=join(base,'checked');
  const key=previous+' '+sha;
  if(!first&&fs.existsSync(checked)&&fs.readFileSync(checked,'utf8')===key)return;
  const current=dirname(dirname(dirname(job.ProgramArguments.at(-1))));
  if(dirname(current)!==base)throw Error('Unexpected game release directory');
  const dir=await prepare(sha,current);
  if(!dir&&env.VAULT_DRAIN_FILE===drain){write(checked,key);return log('No server changes at '+sha)}
  const live=await health();
  if(live.commit!==previous)throw Error('Unexpected active release');
  try{
    if(env.VAULT_DRAIN_FILE===drain)await idle(live.instance);
    else if(!first)throw Error('Reinstall between matches to enable safe draining');
    if(master()!==sha)throw Error('Newer push detected. Retry with the latest release.');
    write(drain,'starting');
    job.ProgramArguments=['/usr/bin/caffeinate','-i',process.execPath,join(dir||current,'server/vault/index.js')];
    env.RENDER_GIT_COMMIT=sha;
    env.VAULT_DRAIN_FILE=drain;
    await activate(job,sha);
  }finally{fs.rmSync(drain,{force:true})}
  write(checked,sha+' '+sha);
  log('Serving '+sha);
  for(const name of fs.readdirSync(base)){
    if(/^auto-[0-9a-f]{40}$/.test(name)&&![current,dir].includes(join(base,name)))
      fs.rmSync(join(base,name),{recursive:true,force:true});
  }
}
async function install(){
  game();
  const source=process.argv[1]==='-'?run('git',['show','FETCH_HEAD:server/vault/mac-update.js']):fs.readFileSync(__filename);
  const job={Label:label+'.update',RunAtLoad:true,StartInterval:120,
    ProgramArguments:[process.execPath,installed,'check'],WorkingDirectory:base,
    EnvironmentVariables:{PATH:dirname(process.execPath)+':/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'},
    StandardOutPath:join(base,'updates.log'),StandardErrorPath:join(base,'updates.log')};
  const data=xml(job);
  if(fs.existsSync(plist('update')))unload('update');
  write(installed,source);
  write(plist('update'),data);
  await check(true);
  load('update');
  log('Installed. Checking master every two minutes. See '+job.StandardOutPath);
  const host=game().EnvironmentVariables.VAULT_MAC_HOST;
  const local=await health();
  for(let i=0;i<5;i++){
    try{
      const remote=await health('https://'+host);
      if(remote.instance===local.instance&&remote.commit===local.commit)
        return log('Cloudflare verified: '+host+' serving '+local.commit);
    }catch{}
    await wait(1500);
  }
  throw Error('Updater installed, but the public Cloudflare endpoint could not be verified');
}
async function main(){
  process.umask(0o077);
  if(process.platform!=='darwin'||!process.getuid()||parseInt(process.versions.node)<22)throw Error('Run in Mac Terminal with Node 22+ without sudo');
  switch(process.argv[2]){
    case 'install':return install();
    case 'check':return check();
    case 'stop':unload('update');fs.rmSync(plist('update'),{force:true});return;
    default:throw Error('Specify install or stop');
  }
}
if(require.main===module||(!require.main&&process.argv[1]==='-'&&process.argv[2]==='install'))main().catch(e=>{log(e.message);process.exitCode=1});
module.exports={prepare,files,check,install};
