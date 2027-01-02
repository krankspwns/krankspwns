// node Web/verify-effects.cjs <directory containing crown-clash and bridge web outputs>
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { webkit } = require('playwright')
const root = path.resolve(__dirname, '../../..')
const stage = process.argv[2]
async function check(browser, game, file) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  try {
    const source = fs.readFileSync(path.join(root, file), 'utf8')
    const packaged = fs.readFileSync(path.join(stage, game, 'Build/table-audio.js'), 'utf8')
    assert(packaged.includes(source))
    await page.route('**/*', route => route.abort())
    await page.addScriptTag({content: packaged})
    await page.addScriptTag({content: 'window.LibraryManager={library:{}};window.mergeInto=Object.assign;window.UTF8ToString=x=>x;\n' +
      fs.readFileSync(path.join(__dirname, '../Runtime/Plugins/WebGL/TableEffects.jslib'), 'utf8')})
    await page.mouse.click(10, 10)
    if(game==='crown-clash') await page.waitForFunction(()=>window.SND.state()==='running', null, {timeout:4000})
    const report = await page.evaluate(async game=>{
      const {PartyEffect,PartyAudible}=LibraryManager.library
      const keys = game==='bridge'?['tap','deal','play']:['tap','place','lift','flip','charge:shark:2:600','cast:shark:2','voice:shark:2','aftermath:shark:2']
      const accepted = keys.map(k=>PartyEffect(k))
      const fallback = PartyEffect('unknown')
      let levels = {}
      if (window.SND) {
        await new Promise(resolve=>setTimeout(resolve,120))
        PartyAudible(0)
        if (SND.mode!==0) throw Error('mute failed')
        PartyAudible(1)
        for(const key of keys.slice(0,4)) levels[key]=await SND.render(key, .5)
      } else if (GameAudio.prefs().music) throw Error('unexpected music')
      return {accepted, fallback, levels}
    },game)
    assert(report.accepted.every(Boolean))
    assert.equal(report.fallback,0)
    for (const level of Object.values(report.levels)) assert(level.rms>0)
    assert.deepEqual(errors,[])
    console.log(game, JSON.stringify(report))
  } finally {await page.close()}
}
;(async()=>{
  const browser = await webkit.launch()
  try {
    await check(browser,'crown-clash','src/audio.js')
    await check(browser,'bridge','public/game-audio.js')
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
