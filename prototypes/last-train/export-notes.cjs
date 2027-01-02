// node export-notes.cjs: the web notebook's five small line icons, white, for Native/Resources/TrainArt.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..');
const {chromium}=require(path.join(root,'node_modules/@playwright/test'));
(async()=>{
  const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:480,height:96}});
  await p.setContent('<body style="margin:0;display:flex;color:#fff">');
  const art=fs.readFileSync(path.join(root,'public/last-train-art.js'),'utf8');
  const count=await p.evaluate(src=>{
    const from=src.indexOf('window.TRAIN_ART.trustLines'),to=src.indexOf('\n];',src.indexOf('window.TRAIN_ART.noteTags'))+3;
    window.TRAIN_ART={};(0,eval)(src.slice(from,to));const t=window.TRAIN_ART;
    const all=[t.trustLines.trust,t.trustLines.unsure,t.trustLines.suspect,...t.noteTags.map(x=>x[2])];
    document.body.innerHTML=all.map(s=>'<svg width="96" height="96" viewBox="0 0 24 24" fill="none">'+s+'</svg>').join('');return all.length;
  },art);
  await p.screenshot({path:path.join(__dirname,'Native/Resources/TrainArt/notes.png'),omitBackground:true});
  console.log(count,'icons');await b.close();
})();
