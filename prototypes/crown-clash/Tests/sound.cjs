// Runs the legacy src/audio.js against a recording stand-in for the Web
// Audio API and compares each sound's graph with the one CrownSound builds.
// Both sides draw their random numbers from the same mulberry32 sequence.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const file=path.resolve(__dirname,'../../../src/audio.js');
const source=fs.existsSync(file)?fs.readFileSync(file,'utf8'):
 require('node:child_process').execFileSync('git',['show','HEAD:src/audio.js'],{cwd:__dirname,encoding:'utf8'});
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
class P{
 constructor(v){this.value=v;this.e=[];this.m=null;}
 setValueAtTime(v,t){this.e.push([0,t,v]);return this;}
 linearRampToValueAtTime(v,t){this.e.push([1,t,v]);return this;}
 exponentialRampToValueAtTime(v,t){this.e.push([2,t,v]);return this;}
 setTargetAtTime(){throw new Error('setTargetAtTime is not used while rendering');}
 cancelScheduledValues(){throw new Error('cancelScheduledValues is not used while rendering');}
}
class N{
 constructor(ctx,kind){this.kind=kind;this.out=[];this.in=[];}
 connect(x){this.out.push(x);if(x instanceof P)x.m=this;else x.in.push(this);return x;}
}
class Ctx{
 constructor(){this.currentTime=0;this.sampleRate=44100;this.sources=[];this.destination=new N(this,'dest');}
 src(kind,extra){const n=Object.assign(new N(this,kind),extra,{start:(t=0)=>{n.t0=t;},stop:(t)=>{n.t1=t;}});this.sources.push(n);return n;}
 createOscillator(){return this.src('osc',{type:'sine',frequency:new P(440),detune:new P(0)});}
 createBufferSource(){return this.src('noise',{buffer:null,loop:false});}
 createGain(){return Object.assign(new N(this,'gain'),{gain:new P(1)});}
 createBiquadFilter(){return Object.assign(new N(this,'biquad'),{type:'lowpass',frequency:new P(350),Q:new P(1),gain:new P(0)});}
 createDynamicsCompressor(){return Object.assign(new N(this,'comp'),{threshold:new P(-24),ratio:new P(12),attack:new P(.003),release:new P(.25),knee:new P(30)});}
 createBuffer(ch,len){return{getChannelData:()=>new Float32Array(len)};}
}
let last=null;
class Offline extends Ctx{constructor(){super();last=this;}startRendering(){return Promise.resolve({getChannelData:()=>new Float32Array(4)});}}
const noop=()=>{};
const sandbox={console,Math:Object.create(Math),Promise,Uint8Array,DataView,Float32Array,Blob:class{},URL:{createObjectURL:()=>''},
 setTimeout,clearTimeout,setInterval,clearInterval,OfflineAudioContext:Offline,AudioContext:Ctx,
 localStorage:{getItem:()=>null,setItem:noop},navigator:{},performance:{now:()=>0},
 document:{addEventListener:noop,hidden:false},addEventListener:noop};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(source,sandbox,{filename:'audio.js'});
const SND=sandbox.SND;
function param(p){
 const d={v:p.value,e:p.e.map(e=>e.slice())};
 if(p.m){
   const osc=p.m.in[0];assert(osc&&osc.kind==='osc');
   d.m={type:osc.type,f:param(osc.frequency),d:p.m.gain.value,start:osc.t0,stop:osc.t1};
 }
 return d;
}
function node(n){
 if(n.kind==='osc')return{n:'osc',type:n.type,f:param(n.frequency),start:n.t0,stop:n.t1};
 if(n.kind==='noise'){assert(n.loop);return{n:'noise',start:n.t0,stop:n.t1};}
 if(n.kind==='biquad')return{n:'biquad',type:n.type,f:param(n.frequency),q:n.Q.value};
 if(n.kind==='gain')return{n:'gain',g:param(n.gain)};
 throw new Error('unexpected '+n.kind);
}
function graph(ctx){
 const paths=[];
 for(const s of ctx.sources){
   if(s.out.some(g=>g.out.some(x=>x instanceof P)))continue; // a modulator
   assert(s.t0!==undefined&&s.t1!==undefined,'every source starts and stops');
   const walk=(n,trail)=>{
     assert(n.out.length>0,'dangling '+n.kind);
     for(const x of n.out){
       if(x.kind==='comp')paths.push(trail);
       else walk(x,[...trail,node(x)]);
     }
   };
   walk(s,[node(s)]);
 }
 return paths;
}
function close(a,b,where){
 if(typeof a==='number'||typeof b==='number'){
   assert.equal(typeof a,'number',where);assert.equal(typeof b,'number',where);
   assert(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a)),where+': '+a+' vs '+b);return;
 }
 if(Array.isArray(a)||Array.isArray(b)){
   assert(Array.isArray(a)&&Array.isArray(b),where);assert.equal(a.length,b.length,where+' length');
   a.forEach((x,i)=>close(x,b[i],where+'['+i+']'));return;
 }
 if(a&&typeof a==='object'){
   assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort(),where);
   for(const k of Object.keys(a))close(a[k],b[k],where+'.'+k);return;
 }
 assert.equal(a,b,where);
}
const EIGHTH=60/88/2;
let checked=0,voices=0;
const names=new Set();
async function check(t){
 const [kind,...args]=t.soundCase.split(':');
 sandbox.Math.random=mulberry(t.seed);
 last=null;
 if(kind==='music')await SND.render('music',(t.steps-.5)*EIGHTH);
 else await SND.render(kind,2.5,...args.map((a,i)=>i===0?a:+a));
 // The legacy graph ends at the compressor; it should stop there too.
 const mine=graph(last);
 close(mine,t.paths,t.soundCase);
 voices+=mine.length;checked++;names.add(kind==='charge'||kind==='cast'||kind==='voice'||kind==='aftermath'?kind+':'+args[0]:kind);
}
let chain=Promise.resolve();
module.exports=t=>{chain=chain.then(()=>check(t));};
module.exports.names=SND.names;
module.exports.done=()=>chain.then(()=>{
 for(const n of SND.names)if(!['charge','cast','aftermath','voice'].includes(n))assert(names.has(n),'missing '+n);
 assert(checked>=250,'too few sound cases: '+checked);
 console.log({sounds:checked,paths:voices});
});
