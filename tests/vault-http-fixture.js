require('./all-games-fixture');
// Isolate HTTP simulation and browser controls from the external service.
// Accept allocation only, then exercise the existing mid-run HTTP failover.
// Real signed allocation and refusal are covered by server/vault/test.js.
const bridge=require('../lib/vault-live');
const {VERSION}=require('../public/vault/map');
bridge.checkLive=async()=>({authenticated:true,protocol:1,map:VERSION});
bridge.configured=()=>false;
bridge.syncRun=async room=>!room.realtime;
