// Run against an isolated arcade with local room handlers. Screens never leave the test process.
const { webkit, devices } = require('playwright')
const assert = require('node:assert/strict')

async function check(browser, base, game) {
  const ctx = await browser.newContext({
    ...devices['iPhone 13'], viewport: {width: 844, height: 390}, deviceScaleFactor: 3
  })
  try {
    await ctx.route('**/*', r => {
      const url = new URL(r.request().url())
      return url.origin === base || ['blob:', 'data:'].includes(url.protocol) ? r.continue() : r.abort()
    })
    const page = await ctx.newPage()
    const errors = new Set()
    page.on('pageerror', e => errors.add(e.name))
    page.on('console', msg => {
      if (/Exception|INVALID_OPERATION|Shader error|failed to load/i.test(msg.text())) errors.add(msg.text().split('\n')[0])
    })
    page.on('response', r => { if (r.status() >= 400) errors.add('HTTP ' + r.status()) })
    await page.goto(base)
    await page.locator('a[href="/' + game + '/"]').tap()
    await page.waitForURL(base + '/' + game + '/')
    await page.locator('#unity-canvas').waitFor()
    await page.locator('#unity-loading-bar').waitFor({state:'hidden',timeout:60000})
    await page.waitForTimeout(3000)
    const crown = game === 'crown-clash', bridge = game === 'bridge'
    await page.touchscreen.tap(...(bridge ? [710,346] : [crown ? 292 : 188, 32]))
    await page.waitForTimeout(2700)
    if (bridge) {
      await page.waitForTimeout(1600)
      await page.touchscreen.tap(610,110)
      await page.waitForTimeout(800)
    } else if (!crown) {
      await page.touchscreen.tap(712, 345)
      await page.waitForTimeout(4800)
    }
    const screenshot = await page.screenshot({scale:'css'})
    const fraction = await page.evaluate(async ({png, crown, bridge}) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + png
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 844
      canvas.height = 390
      const c = canvas.getContext('2d')
      c.drawImage(img, 0, 0)
      // White hand cards, the selected bid level or the morning Continue button.
      const pixels = c.getImageData(...(crown ? [510,245,247,135] : bridge ? [601,98,22,25] : [380,337,84,22])).data
      let n = 0
      for (let i=0; i<pixels.length; i+=4) {
        if (crown ? Math.min(pixels[i],pixels[i+1],pixels[i+2]) > 205 :
          pixels[i]>195 && pixels[i+1]>140 && pixels[i+2]<(bridge ? 170 : 130)) n++
      }
      return 4*n/pixels.length
    }, {png:screenshot.toString('base64'), crown, bridge})
    assert.deepEqual([...errors], [])
    assert(fraction > .25, game + ' missing practice screen, pixel fraction ' + fraction)
    console.log(game, 'passed', fraction.toFixed(2))
  } finally { await ctx.close() }
}
async function main() {
  const url = new URL(process.env.PLAYTEST_ORIGIN)
  assert(['127.0.0.1','localhost'].includes(url.hostname) ||
    (url.hostname.endsWith('.ts.net') && url.protocol==='https:' && url.port==='9443'))
  const browser = await webkit.launch()
  try {
    for (const game of ['bridge','crown-clash','last-train']) await check(browser, url.origin, game)
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1 })
