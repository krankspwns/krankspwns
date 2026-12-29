const assert=require('node:assert/strict');
const {deadline,eligible,isLive}=require('../.github/workflows/web-release.cjs');
const at=Date.parse('2026-12-27T17:16:49Z');
const day=86400000;
assert.equal(deadline(at,'Deployment rate limited — retry in 24 hours.'),at+day);
assert.equal(deadline(at,'Unknown'),at+day);
assert.equal(deadline(at,'retry in 2 hours 5 minutes'),at+7500000);
assert.equal(deadline(at,'retry in 4 minutes',{'retry-after':'3600'}),at+3600000);
assert.equal(deadline(at,'',{'retry-after':new Date(at+day).toUTCString()}),at+day);
assert.equal(deadline(at,'retry in 24 hours',{},(at+day*2)/1000),at+day*2);
const ready={state:'READY',meta:{githubCommitSha:'live'}};
assert(!eligible([ready],'live'));
assert(!eligible([],'new'));
assert(eligible([ready],'new'));
const failed={state:'ERROR',meta:{githubCommitSha:'new'}};
assert(!eligible([failed,ready],'new'));
assert(eligible([{...failed,errorMessage:'Rate limited'},ready],'new'));
for(const state of ['INITIALIZING','QUEUED','BUILDING','PENDING'])
  assert(!eligible([{state},ready],'new'));

const live={projectId:'prj_Ec6ipvS1X0ScDWTebMCUvN6bwVWQ',deploymentId:'ready'};
assert(isLive(live,'ready'));
assert(!isLive(live,'canceled'));
assert(!isLive({...live,projectId:'other'},'ready'));
assert(!isLive(null,'ready'));
assert(!isLive({},undefined));
