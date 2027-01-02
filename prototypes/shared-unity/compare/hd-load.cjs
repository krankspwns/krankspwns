// PLAYTEST_ORIGIN=https://...:9443 node hd-load.cjs <output folder> [DPR]
// Run one browser player at a time. Do not capture frames during the measured interval.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const origin=new URL(process.env.PLAYTEST_ORIGIN)
assert(['localhost','127.0.0.1'].includes(origin.hostname) ||
  (origin.protocol==='https:' && origin.hostname.endsWith('.ts.net') && origin.port==='9443'))
const dir=process.argv[2], dpr=Number(process.argv[3]||1)
async function main(){
  fs.mkdirSync(dir,{recursive:true})
  const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']})
  try {
    const ctx=await b.newContext({viewport:{width:844,height:390},deviceScaleFactor:dpr,hasTouch:true,isMobile:true,serviceWorkers:'block',
      userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/'+b.version()+' Mobile Safari/537.36'})
    await ctx.route('**/*',r=>{
      const url=new URL(r.request().url())
      return url.origin===origin.origin||['blob:','data:'].includes(url.protocol)?r.continue():r.abort()
    })
    const p=await ctx.newPage(),log=[],errors=[]
    p.on('console',m=>{const line=m.text().match(/HD (?:stage downloads|ready) [\d.]+ ms/);if(line)log.push(line[0])})
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+new URL(r.url()).pathname)})
    p.on('pageerror',e=>errors.push(e.name))
    await p.addInitScript(()=>{
      let last=0
      window.intervals=[]
      window.startupTasks=[]
      if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
        new PerformanceObserver(list=>{
          for(const task of list.getEntries())startupTasks.push([task.startTime,task.duration])
        }).observe({type:'longtask',buffered:true})
      }
      function frame(t){if(last)intervals.push([t,t-last]);last=t;requestAnimationFrame(frame)}
      requestAnimationFrame(frame)
      performance.setResourceTimingBufferSize(3000)
    })
    await p.goto(new URL('/vault-rush/',origin).href)
    await p.locator('#unity-canvas').waitFor()
    await p.locator('#unity-loading-bar').waitFor({state:'hidden',timeout:60000})
    await p.waitForTimeout(3600)
    const start=await p.evaluate(()=>performance.now())
    await p.touchscreen.tap(175,302)
    await p.waitForTimeout(12500)
    const result=await p.evaluate(start=>{
      const files=performance.getEntriesByType('resource').filter(r=>r.startTime>=start&&r.name.includes('/StreamingAssets/'))
      const deltas=intervals.filter(([t])=>t>start).map(([,ms])=>ms)
      return {count:files.length,lastTransferMs:Math.round(Math.max(start,...files.map(f=>f.responseEnd))-start),
        encodedBodyBytes:files.reduce((n,f)=>n+f.encodedBodySize,0),
        startupLongestTaskMs:Math.max(0,...startupTasks.filter(([t])=>t<start).map(([,ms])=>ms))||null,
        bytes:files.reduce((n,f)=>n+f.transferSize,0),worstMs:+Math.max(...deltas).toFixed(1),
        over50:deltas.filter(ms=>ms>50).length,frames:deltas.length,
        startupWorstMs:+Math.max(...intervals.filter(([t])=>t<=start).map(([,ms])=>ms)).toFixed(1)}
    },start)
    await p.screenshot({path:path.join(dir,'map.png')})
    const summary={browser:b.version(),dpr,...result,log,errors}
    console.log(summary)
    fs.writeFileSync(path.join(dir,'timing.json'),JSON.stringify(summary,null,2))
    assert.deepEqual(errors,[])
    assert(result.count>=48 && log.some(x=>x.startsWith('HD ready')), 'Verify that HD completed')
  } finally {await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
