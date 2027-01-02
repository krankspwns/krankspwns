// Render two actual game captures at native size. Keep both viewport sizes identical.
const fs = require('node:fs')
const {chromium} = require('playwright')
const [left, right, output, title, a='Before', b='After'] = process.argv.slice(2)
async function pair() {
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try {
    const page=await browser.newPage()
    const captures=[left,right].map(file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64'))
    const jpg=await page.evaluate(async ({captures,title,a,b})=>{
      const images=await Promise.all(captures.map(async src=>{
        const img=new Image(); img.src=src; await img.decode(); return img
      }))
      const {width,height}=images[0]
      if(images[1].width!==width||images[1].height!==height) throw Error('Capture sizes differ')
      const canvas=document.createElement('canvas')
      canvas.width=width*2+36; canvas.height=height+70
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#09111f'; ctx.fillRect(0,0,canvas.width,canvas.height)
      images.forEach((img,i)=>{
        const x=12+i*(width+12)
        ctx.fillStyle=i?'#80e5c2':'#bbcae1'; ctx.font='bold 20px system-ui'; ctx.fillText(i?b:a,x+4,36)
        ctx.textAlign='right';ctx.font='17px system-ui';ctx.fillStyle='#a8bbd6';ctx.fillText(title,x+width-4,36);ctx.textAlign='left'
        ctx.drawImage(img,x,58)
      })
      return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    },{captures,title,a,b})
    fs.writeFileSync(output,Buffer.from(jpg,'base64'))
  } finally {await browser.close()}
}
pair().catch(e=>{console.error(e);process.exitCode=1})
