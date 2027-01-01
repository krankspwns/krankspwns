const root='../../../';
process.env.LAST_TRAIN_AUTO_SHUFFLE='off';process.env.LAST_TRAIN_EVENTS='off';
if(!process.env.TEST_AAC) throw new Error("Supply a silent AAC test file");
const server=require(root+'prototypes/shared-unity/web-rooms.cjs').createHost({});
const {call}=require(root+'tests/helpers'),handler=require(root+'api/last-train'),rules=require(root+'lib/last-train-rules'),store=require(root+'lib/last-train-store');
const enter=async(action,extra)=>(await call(handler,{action,requestId:require('node:crypto').randomUUID(),...extra})).j;
server.listen(0,'127.0.0.1',async()=>{
 let host=await enter('create',{name:'Host'}),seats=[host];
 for(let i=1;i<6;i++)seats.push(await enter('join',{code:host.code,name:'Guest '+i}));
 let room=await store.load(host.code);room.settings.discussion='chat';rules.start(room);rules.beginDiscussion(room);await store.save(room);
 const a=seats.find(s=>s.meId===rules.speakerId(room)),b=seats.find(s=>s.meId!==a.meId);
 const child=require('node:child_process').spawn('dotnet',['bin/Debug/net8.0/Speech.dll'],{stdio:['pipe','inherit','inherit']});
 child.stdin.end(['http://127.0.0.1:'+server.address().port,host.code,a.meId,a.tok,b.meId,b.tok].join('\n')+'\n');
 child.on('exit',c=>{server.close();process.exitCode=c??1;});
});
