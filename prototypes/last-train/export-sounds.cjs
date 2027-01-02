// node export-sounds.cjs: renders the web's own sound recipes (public/last-train-sfx.js) once each into
// Native/Resources/TrainSfx, beside its score, boarding soundtrack and recorded reaction voices.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync:run}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),out=path.join(__dirname,'Native/Resources/TrainSfx'),{chromium}=require(path.join(root,'node_modules/@playwright/test'));
const NAMES='steam horn door creak bell sting rummage nightStep nightCast punch coin stamp tie chime tick good bad letter throw boom wail pop'.split(' ').concat('laugh wow cry cool fire think angry heart trophy rip sus shh eyes'.split(' ').map(n=>'emo_'+n));
(async()=>{
  fs.mkdirSync(out,{recursive:true});const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'train-sfx-'));
  const encode=(from,to,...more)=>run('ffmpeg',['-v','error','-y','-i',from,...more,path.join(out,to+'.wav')]);
  const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage();
  for(const n of NAMES){
    await p.goto('about:blank');
    await p.evaluate(()=>{window.AudioContext=function(){return window.__c=new OfflineAudioContext(1,44100*4,44100);};Object.defineProperty(window,'localStorage',{value:{getItem:()=>'2',setItem(){}}});});
    await p.waitForTimeout(90);await p.addScriptTag({path:path.join(root,'public/last-train-sfx.js')});
    const pcm=await p.evaluate(async n=>{createTrainSfx().play(n);if(!window.__c)return null;const d=(await __c.startRendering()).getChannelData(0);let end=d.length;while(end>1&&Math.abs(d[end-1])<.0006)end--;
      if(end<50)return null;const a=new Int16Array(end);for(let i=0;i<end;i++)a[i]=Math.max(-1,Math.min(1,d[i]))*32767;let s='';const u=new Uint8Array(a.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s);},n);
    if(!pcm){console.log('no recipe:',n);continue;}
    const raw=path.join(tmp,n+'.raw');fs.writeFileSync(raw,Buffer.from(pcm,'base64'));
    run('ffmpeg',['-v','error','-y','-f','s16le','-ar','44100','-ac','1','-i',raw,path.join(out,n+'.wav')]);
  }
  await b.close();
  fs.copyFileSync(path.join(root,'public/last-train/night-carriage.mp3'),path.join(out,'score.mp3'));
  const film=fs.readdirSync(path.join(root,'public/last-train')).find(f=>/^boarding\..*mp4$/.test(f));encode(path.join(root,'public/last-train',film),'boarding','-vn','-ac','1');
  for(const f of fs.readdirSync(path.join(root,'public/audio')))fs.copyFileSync(path.join(root,'public/audio',f),path.join(out,'voice_'+f));
  fs.rmSync(tmp,{recursive:true});console.log(fs.readdirSync(out).length,'sounds');
})();
