const assert=require('node:assert/strict');
const strategy=require('../../../public/last-train-test-strategy');
let count=0;
module.exports=t=>{
 const {role,round,scenario,power,names,pid}=t;
 const players=names.map((name,id)=>({name,id:String(id),alive:true}));
 const choice={power,targetId:'2'},blocked=scenario===3;
 const reports=[];
 function report(type,data){
   reports.push({type:blocked?type+'-blocked':type,round,...(blocked?{}:data)});
 }
 if(power==='check')report('check',{targetId:'2',alignment:scenario===5?'bad':'good'});
 if(power==='manifest')report('manifest',{targetId:'2',walked:scenario!==4});
 if(power==='watch')report('watch',{targetId:'2'});
 if(power==='post'&&!blocked)report('post',{targetId:'2',ids:['3']});
 const me={role,group:t.bad?'saboteur':'crew',reports,nightChoice:choice,allies:[],
   used:{lock:t.spent,cover:t.spent,double:t.spent,signal:t.spent}};
 const bot={pid,memory:{match:1,round,blocked,medicine:choice,attackId:'2'}};
 const line=strategy.statement(bot,{match:1,meId:'1',players,me,round,mix:t.mix.map(role=>({role}))});
 // Browser personas vary the greeting and role introduction. Compare the actual statement.
 const body=t.text.slice(t.text.indexOf('. ')+2);
 assert(line.includes(body),JSON.stringify({role,scenario,line,body}));
 count++;
};
module.exports.finish=()=>{assert.equal(count,133);console.log('133 role statements matched the browser strategy');};
