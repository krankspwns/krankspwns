// node export-medals.cjs: the web's award medals, map, role and reaction buttons for Native/Resources/TrainArt.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..'),out=path.join(__dirname,'Native/Resources/TrainArt');
const {chromium}=require(path.join(root,'node_modules/@playwright/test'));
(async()=>{
  const js=fs.readFileSync(path.join(root,'public/last-train.js'),'utf8'),from=js.indexOf('const AWARDS = [');
  const medals=[...js.slice(from,js.indexOf('\n  ];',from)).matchAll(/'(<svg[\s\S]*?<\/svg>)'/g)].map(m=>m[1]);
  const b=await chromium.launch({channel:'chrome',headless:true}),p=await b.newPage({viewport:{width:384,height:128}});
  await p.setContent('<body style="margin:0;display:flex">'+medals.map(s=>s.replace('<svg','<svg width="128" height="128"')).join(''));
  await p.screenshot({path:path.join(out,'medals.png'),omitBackground:true});
  // The two sheets are plain copies of the web's files as PNG.
  for(const n of['controls','verdict-good','verdict-bad']){
    await p.setContent('<img src="data:image/webp;base64,'+fs.readFileSync(path.join(root,'public/last-train',n+'.webp')).toString('base64')+'">');
    const data=await p.evaluate(async()=>{const i=document.querySelector('img');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;c.getContext('2d').drawImage(i,0,0);return c.toDataURL();});
    fs.writeFileSync(path.join(out,n+'.png'),Buffer.from(data.split(',')[1],'base64'));
  }
  console.log(medals.length,'medals');await b.close();
})();
