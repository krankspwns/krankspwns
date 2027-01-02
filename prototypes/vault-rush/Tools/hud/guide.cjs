// Packs the web's How to play guide for Unity: words, icons, still pictures and replay videos.
// Run from the repository with the web game checked out: CHROMIUM_PATH=... node Tools/hud/guide.cjs [web root]
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const {chromium}=require('playwright');
const here=path.resolve(__dirname,'../..'),web=path.resolve(process.argv[2]||path.join(here,'../..'),'public/vault');
const assets=path.join(here,'Unity6/Assets'),hud=path.join(assets,'Resources/HUD'),films=path.join(assets,'StreamingAssets/Lessons'),stills=path.join(assets,'Resources/Guide');
const guid=n=>crypto.createHash('md5').update('vault-rush-guide/'+n).digest('hex');
const meta=(file,body)=>fs.writeFileSync(file+'.meta',`fileFormatVersion: 2\nguid: ${guid(path.relative(assets,file))}\n${body}`);
const plain='DefaultImporter:\n  externalObjects: {}\n  userData: \n  assetBundleName: \n  assetBundleVariant: \n';
const folder='folderAsset: yes\n'+plain,text=plain.replace('DefaultImporter','TextScriptImporter');
(async()=>{
  const source=fs.readFileSync(path.join(web,'guide.js'),'utf8');
  const chapters=new Function(source.slice(source.indexOf('function chapters'),source.indexOf('const art='))+';return chapters')();
  const names=new Function(source.match(/const names=.*;/)[0]+'return names')();
  const pack=pc=>chapters(pc).map((s,i)=>s.map(([label,icon,tag,body,tip,film=icon])=>({label,title:i===1?names[icon]||label:label,icon,tag,body,tip,film})));
  const guide={desktop:pack(true),touch:pack(false)},all=guide.desktop.flat();
  const icons=[...new Set(all.map(t=>t.icon))],clips=[...new Set(all.map(t=>t.film))];
  for(const d of [path.dirname(films),films,stills]){fs.mkdirSync(d,{recursive:true});meta(d,folder);}
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
  const page=await browser.newPage();
  const data=(f,t)=>`data:${t};base64,`+fs.readFileSync(path.join(web,f)).toString('base64');
  const js=fs.readFileSync(path.join(web,'action-icons.js'),'utf8').replace(/import .*spear-icons.*/,fs.readFileSync(path.join(web,'spear-icons.js'),'utf8').replace(/^export /gm,''));
  const art=(await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'))).portraits;
  const size=128,across=6,down=Math.ceil(icons.length/across);
  const cells=icons.map(n=>n==='coin'?`<img src="${data('velocity-coin.svg','image/svg+xml')}">`:art[n]);
  if(cells.some(c=>!c))throw Error('no icon for '+icons[cells.findIndex(c=>!c)]);
  await page.setViewportSize({width:size*across,height:size*down});
  await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${across},${size}px)}div{width:${size}px;height:${size}px;padding:4px;box-sizing:border-box}svg,img{width:100%;height:100%;display:block}</style>`+cells.map(c=>`<div>${c}</div>`).join(''));
  await page.waitForTimeout(200);
  await page.screenshot({path:path.join(hud,'guide.png'),omitBackground:true});
  fs.writeFileSync(path.join(hud,'guide.png.meta'),fs.readFileSync(path.join(hud,'faces.png.meta'),'utf8').replace(/guid: \w+/,'guid: '+guid('guide.png')));
  for(const c of clips){
    const jpg=await page.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();const k=document.createElement('canvas');k.width=i.width;k.height=i.height;k.getContext('2d').drawImage(i,0,0);return k.toDataURL('image/jpeg',.86).split(',')[1]},data('lessons/'+c+'.webp','image/webp'));
    const still=path.join(stills,c+'.bytes'),film=path.join(films,c+'.mp4');
    fs.writeFileSync(still,Buffer.from(jpg,'base64'));meta(still,text);
    fs.copyFileSync(path.join(web,'lessons',c+'.mp4'),film);meta(film,plain);
  }
  await browser.close();
  fs.writeFileSync(path.join(hud,'guide.json'),JSON.stringify({across,down,icons,...guide},null,1)+'\n');meta(path.join(hud,'guide.json'),text);
  console.log(all.length+' topics, '+icons.length+' icons, '+clips.length+' replays');
})().catch(e=>{console.error(e);process.exit(1)});
