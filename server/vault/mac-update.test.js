'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const {once}=require('node:events');
const vm=require('node:vm');
const {createServer}=require('./index');
const {change}=require('../../lib/vault');
const {VERSION}=require('../../public/vault/map');

async function testDrain(home){
  const drainFile=join(home,'drain'),secret='test'.repeat(10);
  const server=createServer({secret,drainFile,origins:['http://localhost']});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port;
  const snapshot={phase:'lobby',code:'TEST',hostId:'a',meId:'a',players:[{id:'a'}]};
  change(snapshot,snapshot.players[0],{action:'start'},Date.now());
  const sync=async code=>(await fetch(url+'/sync',{method:'POST',headers:{authorization:'Bearer '+secret},
    body:JSON.stringify({snapshot:{...snapshot,code},map:VERSION,protocol:1})})).status;
  const drained=async()=>(await (await fetch(url+'/health')).json()).drained;
  try{
    assert.equal(await drained(),false);
    fs.writeFileSync(drainFile,'waiting');
    assert.equal(await drained(),true);
    assert.equal(await sync('TEST'),503);
    fs.unlinkSync(drainFile);
    assert.equal(await sync('TEST'),200);
    fs.writeFileSync(drainFile,'waiting');
    assert.equal(await drained(),false);
    assert.equal(await sync('TEST'),200);
    assert.equal(await sync('NEXT'),503);
    fs.utimesSync(drainFile,1,1);
    assert.equal(await sync('NEXT'),200);
  }finally{server.close()}
}

// Exercise the real release state machine without touching a developer's agents,
// home directory, Git checkout or network. plutil is represented by JSON here.
async function testUpdate(home){
  const base=join(home,'Library/Application Support/VaultRush/cloudflare');
  const agents=join(home,'Library/LaunchAgents'),label='com.krankspwns.vault.cloudflare';
  const game=join(agents,label+'.game.plist'),host='vault.example.test';
  const old='a'.repeat(40),next='b'.repeat(40),failed='c'.repeat(40);
  let sha=next,running=old,starts=0,downloads=0;
  fs.mkdirSync(base,{recursive:true});fs.mkdirSync(agents,{recursive:true});
  fs.writeFileSync(join(base,'route'),host);
  fs.writeFileSync(game,JSON.stringify({Label:label+'.game',ProgramArguments:[join(base,old,'server/vault/index.js')],
    EnvironmentVariables:{VAULT_PORT:'18763',VAULT_MAC_HOST:host,RENDER_GIT_COMMIT:old}}));
  let loaded=true,retiring=0,transient=2,blocked=false,retries=0;
  const fail=status=>{throw Object.assign(Error('launchctl '+status),{status})};
  function execFileSync(bin,args,opts){
    if(bin==='/usr/bin/plutil')return opts.input||fs.readFileSync(args.at(-1),'utf8');
    if(bin==='/usr/bin/git'){assert.equal(args.at(-1),'refs/heads/master');return sha+' refs/heads/master'}
    if(bin==='npm'){assert.ok(args.includes('--ignore-scripts'));return}
    if(bin===process.execPath)return;
    assert.equal(bin,'/bin/launchctl');
    if(args[0]==='print'){
      if(args[1].endsWith('.update'))fail(113);
      if(retiring&&!--retiring)loaded=false;
      if(!loaded)fail(3);
      return 'loaded';
    }
    if(args[0]==='bootout'){
      assert.ok(loaded,'must not unload an absent job');
      retiring=3;
      return;
    }
    if(args[0]==='bootstrap'&&args.at(-1)===game){
      assert.equal(retiring,0,'must finish unloading before bootstrap');
      if(transient>0){transient--;retries++;fail(5)}
      if(blocked&&fs.readFileSync(game,'utf8').includes(failed))fail(5);
      loaded=true;
      starts++;
      running=JSON.parse(fs.readFileSync(game)).EnvironmentVariables.RENDER_GIT_COMMIT;
    }
  }
  const fetch=async url=>{
    if(url.startsWith('http://127.0.0.1:18763/')||url==='https://'+host+'/health'){
      if(!loaded||running===failed)throw Error('startup failed');
      return {ok:true,json:()=>({ok:true,protocol:1,instance:'id',commit:running,maps:[VERSION],
        drained:fs.existsSync(join(base,'drain'))})};
    }
    assert.ok(url.startsWith('https://raw.githubusercontent.com/krankspwns/krankspwns/'+sha+'/'));
    downloads++;
    return {ok:true,arrayBuffer:()=>Buffer.from(sha===failed?'bad release':'good release')};
  };
  const mocks={'node:os':{homedir:()=>home},'node:child_process':{execFileSync},
    'node:timers/promises':{setTimeout:async()=>{}}};
  const file=join(__dirname,'mac-update.js'),mod={};
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{__filename:file,require:id=>mocks[id]||require(id),
    module:mod,process,AbortSignal,Buffer,fetch,console});
  const {install,check,files}=mod.exports;
  await install();
  assert.equal(retries,2);
  assert.equal(running,next);
  assert.equal(JSON.parse(fs.readFileSync(join(agents,label+'.update.plist'))).StartInterval,120);
  await check();
  assert.equal(downloads,files.length);
  sha='d'.repeat(40);
  await check();
  assert.equal(starts,1,'unchanged files must not restart the game');
  sha=failed;
  await assert.rejects(check(),/did not become ready/);
  assert.equal(starts,3);
  assert.equal(running,next);
  assert.ok(!fs.existsSync(join(base,'drain')));
  blocked=true;
  await assert.rejects(check(),/after retries/);
  assert.ok(loaded);
  assert.equal(running,next);
  assert.equal(starts,4,'rollback bootstraps the prior server exactly once');
  assert.ok(!fs.existsSync(join(base,'previous.plist')));
}
(async()=>{
  const home=fs.mkdtempSync(join(require('node:os').tmpdir(),'vault-agent-'));
  try{await testDrain(home);await testUpdate(home)}finally{fs.rmSync(home,{recursive:true,force:true})}
  console.log('Mac updater staging, idle handoff and rollback passed');
})().catch(e=>{console.error(e);process.exitCode=1});
