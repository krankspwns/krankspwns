// node export-seals.cjs: the rune ring the web opens behind each winning hand (src/showdown.js paintCardSeal), one per
// attack and rank, flat and unturned, with lines for a card (and -wide for the fusion), in Native/Resources/Crown/Seals. CrownSeals.cs adds its glow, tilt and spin.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),{chromium}=require(path.join(root,'node_modules/@playwright/test'));
(async()=>{
  const src=fs.readFileSync(path.join(root,'src/showdown.js'),'utf8'),a=src.indexOf('function paintCardSeal('),b=src.indexOf('\n}\n',a)+3;
  let code=src.slice(a,b);
  const cut=(from,to)=>{const i=code.indexOf(from),j=code.indexOf(to,i);if(i<0||j<0)throw Error('seal moved: '+from);code=code.slice(0,i)+code.slice(j);};
  cut('  // dimensional dark rift core','  // tilted perspective magic circle');
  code=code.replace('g.scale(1, 0.78);','');
  // Its colours, for the glow.
  code=code.replace('const sc = 0.45','globalThis.pal = pal; const sc = 0.45').replace("g.translate(x, y); g.globalAlpha","g.globalCompositeOperation = 'lighter'; g.translate(x, y); g.globalAlpha");
  const chrome=await chromium.launch({channel:'chrome',headless:true}),p=await chrome.newPage();
  const styles=['dragon','eagle','thunder','comet','meteors','shark','ninja','blackhole','fist','ice','cannon','ufo','katana','kitsune','wolf','cards','kraken','swords'];
  const out=path.join(__dirname,'Native/Resources/Crown/Seals');fs.mkdirSync(out,{recursive:true});
  const made=await p.evaluate(({code,styles})=>{
    const paint=eval('(()=>{const BattleArt={gild(){},engrave(){}};'+code+';return paintCardSeal;})()'),r=[];
    for(const s of styles)for(const t of [1,2,3])for(const big of [0,1]){const R=big?100:40,c=document.createElement('canvas');c.width=c.height=400;const g=c.getContext('2d');g.scale(168/R,168/R);paint(g,200*R/168,200*R/168,R,0,1,s,t);
      r.push([s,t,big,c.toDataURL('image/png'),pal.c0,pal.c1,pal.core]);}
    return r;},{code,styles});
  let lines='';const seen=new Map();
  for(const[s,t,big,url,c0,c1,core]of made){let name=s+'-'+t;if(big){const own=lines.trim().split('\n').pop().split(' ')[1];fs.writeFileSync(path.join(out,own+'-wide.png'),Buffer.from(url.split(',')[1],'base64'));continue;}if(seen.has(url))name=seen.get(url);else{seen.set(url,name);fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64'));}
    lines+=[s+'-'+t,name,...c0.split(','),...c1.split(','),parseInt(core.slice(1),16)].join(' ')+'\n';}
  fs.writeFileSync(path.join(out,'seals.txt'),lines);console.log(seen.size,'seals');await chrome.close();
})().catch(e=>{console.error(e);process.exit(1);});
