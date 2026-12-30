const { test, expect } = require('@playwright/test');

test.use({viewport:{width:852,height:393},hasTouch:true});

test('Android cutouts switch sides and overlapping WebView and browser insets count once', async ({browser,baseURL}) => {
  const page = await browser.newPage({baseURL,viewport:{width:852,height:393},userAgent:'Android GameRoomMobile/3'});
  try {
    const cdp = await page.context().newCDPSession(page);
    for (const path of ['/','/reckoning.html','/last-train.html']) {
      await page.goto(path);
      const shell = page.locator('main');
      for (const [left,right] of [[48,0],[0,48],[0,0]]) {
        await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left,right,top:0,bottom:16}});
        await page.evaluate(([l,r])=>{
          document.documentElement.style.cssText = `--app-left:${l}px;--app-right:${r}px;--app-top:24px;--app-bottom:20px`;
        },[left/2,right/2]);
        const pads = await shell.evaluate(el=>{
          const style=getComputedStyle(el);
          return ['Left','Right','Top','Bottom'].map(side=>parseFloat(style['padding'+side]));
        });
        expect(pads[0],path).toBeGreaterThanOrEqual(left);
        expect(pads[1],path).toBeGreaterThanOrEqual(right);
        expect(pads[2],path).toBeGreaterThanOrEqual(24);
        expect(pads[3],path).toBeGreaterThanOrEqual(20);
        // The game list keeps its own 2.5% margin wherever no cutout is wider.
        const margin=path==='/'?852*.025:0;
        expect(pads[0],path).toBeLessThanOrEqual(Math.max(left+16,margin));
        expect(pads[1],path).toBeLessThanOrEqual(Math.max(right+16,margin)+(path==='/last-train.html'?50:0));
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(852);
      }
    }
  } finally { await page.close(); }
});

test('iPhone retains corner clearance and drops angle hints when real edges differ', async ({browser,baseURL})=>{
  const page=await browser.newPage({baseURL,userAgent:'iPhone GameRoomMobile/3',viewport:{width:852,height:393}});
  try {
    await page.goto('/reckoning.html');
    const root=page.locator('html');
    const rotate = angle=>page.evaluate(value=>{
      Object.defineProperty(screen.orientation,'angle',{configurable:true,value});
      screen.orientation.dispatchEvent(new Event('change'));
    },angle);
    await rotate(90);
    await expect(root).not.toHaveAttribute('data-cutout',/./);
    await page.evaluate(()=>document.documentElement.style.cssText='--app-left:59px;--app-right:59px');
    await expect(root).toHaveAttribute('data-cutout','left');
    const dockEdge=()=>page.locator('#pf-dock').evaluate(n=>parseFloat(getComputedStyle(n).right));
    expect(await dockEdge()).toBe(24);
    expect(await page.locator('main').evaluate(n=>parseFloat(getComputedStyle(n).paddingRight))).toBeGreaterThanOrEqual(59);
    await rotate(-90);
    expect(await dockEdge()).toBe(67);
    await rotate(90);
    await page.evaluate(()=>document.documentElement.style.setProperty('--app-left','0px'));
    await expect(root).not.toHaveAttribute('data-cutout',/./);
    expect(await dockEdge()).toBe(67);
  } finally { await page.close(); }
});
