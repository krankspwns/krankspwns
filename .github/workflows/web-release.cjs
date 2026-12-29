'use strict';
const fs = require('node:fs');
const {execFileSync,spawnSync} = require('node:child_process');
const {setTimeout:wait} = require('node:timers/promises');
const env = process.env;
const project = 'prj_Ec6ipvS1X0ScDWTebMCUvN6bwVWQ';
const teamId = 'team_K7IjhIJogRD0VM8e2mutJNZT';
const repo = 'krankspwns/krankspwns';
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const gh = path => JSON.parse(execFileSync('gh',['api','repos/'+repo+'/'+path],{encoding:'utf8',maxBuffer:8e6}));
const head = () => gh('git/ref/heads/master').object.sha;
function output(key,value) {
  fs.appendFileSync(env.GITHUB_ENV,key+'='+value+'\n');
}
function deadline(at,message='',headers={},reset=0) {
  const after=headers['retry-after'];
  const candidates=[Number(reset)*1000,Number(headers['x-ratelimit-reset'])*1000,
    /^\d+$/.test(after)?at+Number(after)*1000:Date.parse(after)];
  let duration=0;
  for(const [,count,unit] of message.matchAll(/(\d+)\s*(days?|hours?|minutes?|seconds?)/gi))
    duration+=Number(count)*({d:86400,h:3600,m:60,s:1})[unit[0].toLowerCase()]*1000;
  candidates.push(at+duration);
  return Math.max(0,...candidates.filter(t=>Number.isFinite(t)&&t>at)) || at+86400000;
}
function record(time) {
  console.log('Cooldown through',new Date(time).toISOString());
  fs.writeFileSync('.web-cooldown',String(time));
  output('RETRY_AT',time);
}
function latest() {
  let until=0;
  for(let page=1;;page++){
    const {artifacts}=gh('actions/artifacts?per_page=100&page='+page);
    for(const a of artifacts){
      if(a.expired||!/^web-cooldown-\d+$/.test(a.name)||a.workflow_run?.head_branch!=='master')continue;
      const time=Number(a.name.slice('web-cooldown-'.length));
      if(time<=until)continue;
      const run=gh('actions/runs/'+a.workflow_run.id);
      if((run.event==='status'&&run.path==='.github/workflows/vercel-limit.yml')||
         (['schedule','workflow_dispatch','push'].includes(run.event)&&run.path==='.github/workflows/vercel-retry.yml'))until=time;
    }
    if(artifacts.length<100||Date.parse(artifacts.at(-1).created_at)<Date.now()-7*86400000)break;
  }
  return until;
}
async function vercel(path,body) {
  const url=new URL(path,'https://api.vercel.com');
  url.searchParams.set('teamId',teamId);
  const res=await fetch(url,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+env.VERCEL_TOKEN,'Content-Type':'application/json'},
    body:body&&JSON.stringify(body)});
  const data=await res.json().catch(()=>({}));
  if(res.status===429){
    record(deadline(Date.now(),data.error?.message,Object.fromEntries(res.headers),data.error?.limit?.reset));
    return null;
  }
  if(!res.ok)throw Error('Vercel HTTP '+res.status+' '+(data.error?.code||''));
  return data;
}
async function health(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(75000)});
  if(!response.ok)throw Error('Health check HTTP '+response.status);
  return response.json();
}
// A canceled ignored build can become targets.production without ever
// serving traffic. Compare the live alias to READY to protect rollbacks.
function isLive(alias,id){
  return !!id && alias?.projectId===project && alias.deploymentId===id;
}
function eligible(list,sha){
  const ready=list.find(d=>d.state==='READY');
  if(!ready||ready.meta?.githubCommitSha===sha)return false;
  if(list.some(d=>['QUEUED','INITIALIZING','BUILDING','PENDING'].includes(d.state)))return false;
  if(list.some(d=>d.meta?.githubCommitSha===sha&&
    !(d.state==='ERROR'&&/rate limit|retry in/i.test(d.errorMessage||''))))return false;
  return true;
}
function prepare(){
  const until=latest();
  output('CHECKED_UNTIL',until);
  if(!until){
    console.log('No pending limit. Timer will be disabled.');
    if(!env.VERCEL_TOKEN)console.log('::warning::Set VERCEL_TOKEN before the first rate-limit retry.');
    return;
  }
  if(Date.now()<until)return output('WAITING','yes');
  output('DUE','yes');
}
async function retry(){
  const until=Number(env.CHECKED_UNTIL);
  if(!until||until>Date.now())throw Error('No expired cooldown');
  if(!env.VERCEL_TOKEN)throw Error('Set VERCEL_TOKEN in GitHub Actions secrets, then enable and dispatch this workflow.');
  const sha=head();
  if(sha!==git('rev-parse','HEAD'))return output('WAITING','yes');
  const runs=gh('actions/workflows/checks.yml/runs?event=push&branch=master&head_sha='+sha).workflow_runs;
  if(!runs.length||runs[0].status!=='completed')return output('WAITING','yes');
  if(runs[0].conclusion!=='success')return;
  const projectInfo=await vercel('/v9/projects/'+project);
  if(!projectInfo||projectInfo.paused||projectInfo.rollbackDescription?.targetDeploymentId)return;
  const history=await vercel('/v6/deployments?target=production&limit=100&projectId='+project);
  if(!history||!eligible(history.deployments,sha))return;
  for(const d of history.deployments){
    if(d.state==='READY')break;
    if(!/rate limit|retry in/i.test(d.errorMessage||''))continue;
    const reset=deadline(d.ready||d.createdAt||d.created,d.errorMessage);
    if(reset>Date.now())return record(reset);
  }
  const ready=history.deployments.find(d=>d.state==='READY');
  const alias=await vercel('/v4/aliases/krankspwns.vercel.app');
  if(!isLive(alias,ready.uid))return;
  const base=ready.meta?.githubCommitSha;
  if(!/^[0-9a-f]{40}$/.test(base))throw Error('Missing production SHA');
  git('merge-base','--is-ancestor',base,sha);
  const ignore=spawnSync('sh',['tools/vercel-ignore.sh'],{env:{...env,VERCEL_GIT_COMMIT_REF:'master',VERCEL_GIT_PREVIOUS_SHA:base}});
  if(ignore.status===0)return;
  if(ignore.status!==1)throw Error('Ignore check failed');
  const map=require('../../public/vault/map.js').VERSION;
  if(git('diff','--name-only',base,sha).split('\n').some(path=>/vault/i.test(path))){
    const h=await health('https://krankspwns-vault-rush.onrender.com/health');
    if(!h.ok||h.commit!==sha||!h.maps?.includes(map))throw Error('Render is not ready for this revision');
  }
  const status=gh('commits/'+sha+'/statuses').find(s=>s.creator?.id===35613825&&s.context==='Vercel');
  if(status){
    if(!/rate limit|retry in/i.test(status.description)||status.state==='pending')return;
    const reset=deadline(Date.parse(status.created_at),status.description);
    if(reset>Date.now())return record(reset);
  }
  if(latest()>until||head()!==sha)return output('WAITING','yes');
  const d=await vercel('/v13/deployments',{name:'krankspwns',project,target:'production',
    gitSource:{type:'github',repoId:357212882,ref:'master',sha}});
  if(!d)return;
  if(!d.id)throw Error('No deployment ID');
  for(let n=0;n<48;n++){
    await wait(10000);
    const check=await vercel('/v13/deployments/'+d.id);
    if(!check)return;
    if(['ERROR','CANCELED'].includes(check.readyState))throw Error('Deployment '+check.readyState);
    if(check.readyState!=='READY')continue;
    if(check.meta?.githubCommitSha!==sha)throw Error('Wrong production revision');
    const h=await health('https://krankspwns.vercel.app/api/vault?health=1');
    if(!h.authenticated||h.map!==map)throw Error('Production gateway mismatch');
    console.log('Verified production',sha);return;
  }
  throw Error('Deployment still pending. Inspect Vercel before retrying.');
}
async function main(command){
  if(command==='arm'){
    const e=JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH));
    if(!['ahead','identical'].includes(gh('compare/'+e.sha+'...master?per_page=1').status))return;
    return record(deadline(Date.parse(e.created_at),e.description));
  }
  if(command==='stop'){
    const toggle=action=>execFileSync('gh',['workflow',action,'vercel-retry.yml']);
    toggle('disable');
    if(env.CHECKED_UNTIL && latest()>Number(env.CHECKED_UNTIL))toggle('enable');
    return;
  }
  if(command==='prepare')return prepare();
  if(command==='retry')return retry();
  throw Error('Unknown command');
}
module.exports={deadline,eligible,isLive};
if(require.main===module)main(process.argv[2]).catch(err=>{console.error(err.message);process.exitCode=1});
