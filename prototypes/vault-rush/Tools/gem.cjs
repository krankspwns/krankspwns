// The Classic map's brilliant-cut gem (public/vault/treasure.js) as plain numbers for HdItems.cs:
// for each corner its place, its facet's shade and its distance from the facet's edges.
// Serve the site, then: BASE_URL=http://127.0.0.1:3000 node Tools/gem.cjs
const {chromium}=require('playwright');const fs=require('node:fs'),path=require('node:path');
(async()=>{
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  try{
    const page=await b.newPage();
    await page.route('**/build-gem',r=>r.fulfill({contentType:'text/html',body:'<p>'}));
    await page.goto((process.env.BASE_URL||'http://localhost:3000')+'/build-gem');
    const list=await page.evaluate(async()=>{
      const {loadTreasure}=await import('/vault/treasure.js');
      const a=(await loadTreasure()).Brilliant.attributes,out=[];
      for(let i=0;i<a.position.count;i++)out.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i),a.color.getX(i),a.edge.getX(i),a.edge.getY(i),a.edge.getZ(i));
      return out;
    });
    fs.writeFileSync(path.join(__dirname,'../Unity6/Assets/Resources/gem.bytes'),Buffer.from(new Float32Array(list).buffer));
    console.log(list.length/7+' corners',list.slice(0,14).map(v=>v.toFixed(3)).join(' '));
  }finally{await b.close()}
})();
