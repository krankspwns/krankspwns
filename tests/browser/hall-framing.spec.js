const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const table = fs.readFileSync(path.join(__dirname, '../../src/table.js'), 'utf8');
const framing = table.slice(table.indexOf('// Frame the next-round controls'), table.indexOf('function render() {'));
async function setup(page, height = 844, hallHeight = 340) {
  await page.setViewportSize({ width: 390, height });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({time:new Date('2025-01-01T00:00:00Z')});
  await page.clock.pauseAt(new Date('2025-01-01T00:00:10Z'));
  await page.setContent(`<style>body{margin:0}.before,.after{height:1400px}.final{padding:16px}.nextbar{height:90px;margin-bottom:16px}.hallwrap{height:${hallHeight}px}</style><div class="before"></div><div class="final"><div class="nextbar">Another Round?</div><div class="hallwrap">Hall of Fame</div></div><div class="after"></div>`);
  await page.addScriptTag({ content: 'var st={code:"TEST",round:1};' + framing });
}
async function bounds(page) {
  return page.evaluate(() => ({
    y: scrollY, top: document.querySelector('.nextbar').getBoundingClientRect().top,
    bottom: document.querySelector('.hallwrap').getBoundingClientRect().bottom, height: innerHeight,
  }));
}
for (const from of ['above', 'below']) {
  test(`frames Another Round and standings when arriving from ${from}`, async ({ page }) => {
    await setup(page);
    await page.evaluate(from => { scrollTo(0, from === 'above' ? 0 : 2600); syncHallFraming(); }, from);
    const start = (await bounds(page)).y;
    await page.clock.runFor(750);
    const middle = (await bounds(page)).y;
    expect(middle).not.toBe(start);
    await page.clock.runFor(1200);
    const final = await bounds(page);
    expect(final.top).toBeGreaterThanOrEqual(15);
    expect(final.bottom).toBeLessThanOrEqual(final.height - 15);
    // Readiness refreshes do not take the player back after they browse elsewhere.
    await page.evaluate(() => { scrollTo(0, 0); syncHallFraming(); });
    await page.clock.runFor(2000);
    expect((await bounds(page)).y).toBe(0);
  });
}
test('waits until the celebration closes, then frames the final screen', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => { const overlay=document.createElement('div'); overlay.className='winfx'; document.body.append(overlay); syncHallFraming(); });
  await page.clock.runFor(2000);
  expect((await bounds(page)).y).toBe(0);
  await page.evaluate(() => document.querySelector('.winfx').remove());
  await page.clock.runFor(1500);
  expect((await bounds(page)).top).toBeGreaterThanOrEqual(15);
  expect((await bounds(page)).bottom).toBeLessThanOrEqual(829);
});
test('short screens retain the controls and beginning of the rankings', async ({ page }) => {
  await setup(page, 390, 900);
  await page.evaluate(() => { scrollTo(0, 2600); syncHallFraming(); });
  await page.clock.runFor(2000);
  const final = await bounds(page);
  expect(final.top).toBeCloseTo(16, 0);
  expect(await page.locator('.hallwrap').evaluate(n => n.getBoundingClientRect().top)).toBeLessThan(200);
});
test('does not move a view that already contains both sections', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => { scrollTo(0, 1300); syncHallFraming(); });
  await page.clock.runFor(2000);
  expect((await bounds(page)).y).toBe(1300);
});
test('cancels the pending pan when a new round starts', async ({ page }) => {
  await setup(page);
  await page.evaluate(() => { syncHallFraming(); st.round=2; document.querySelector('.final').remove(); syncHallFraming(); });
  await page.clock.runFor(2000);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('landscape keeps the podium and ready bar visible while the rankings scroll', async ({ page }) => {
  await page.setViewportSize({ width: 852, height: 393 });
  await page.route('https://**', r => r.abort());
  await page.goto('/reckoning.html');
  await page.addStyleTag({ content: ':root { --cc-left:59px; --cc-right:59px; --cc-bottom:21px; }' });
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null;
    const players = Array.from({ length: 12 }, (_, i) => ({
      id: 'p' + i, name: 'Long player name ' + i, avatar: 'fox', wins: 3, ready: true,
      board: Array.from({ length: 7 }, () => ({ c: '3D', up: true })),
    }));
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', players,
      settings: {}, currentRow: 4, rowResults: [], winners: ['p0'], placeWp: { p0: 25 },
      latePen: Object.fromEntries(players.map((p, i) => [p.id, i])) };
    stageRow = 4;
    renderLobby = () => app.append(el('div', { style: 'height:440px' }), finalPanel(players));
    render();
  });
  const list = page.locator('.final .hall');
  const podium = page.locator('.final .podium');
  await expect(list.locator('.hrow')).toHaveCount(9);
  await expect(page.locator('.nextbar')).toBeInViewport({ ratio: 1 });
  await expect(podium).toBeInViewport({ ratio: 1 });
  // measure both in the same frame: the screen can still be easing into place, and two separate reads then disagree
  const [left, right] = await page.evaluate(() => ['.final .podium', '.final .hall'].map(q => {
    const r = document.querySelector(q).getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  }));
  expect(left.x).toBeGreaterThanOrEqual(59);
  expect(left.x + left.width).toBeLessThan(right.x);
  expect(right.x + right.width).toBeLessThanOrEqual(852 - 59);
  expect(Math.abs(left.y - right.y)).toBeLessThan(2);
  await list.evaluate(n => { n.scrollTop = n.scrollHeight; });
  await expect(list.locator('.hrow').last()).toBeInViewport();
  await page.evaluate(() => { st.players[8].nextReady = true; render(); });
  await expect(list.locator('.hrow').last()).toBeInViewport();
  await expect(podium).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => {
    const hall = document.querySelector('.final .hallwrap');
    return hall.querySelector('.hall').getBoundingClientRect().top -
      hall.querySelector('.podium').getBoundingClientRect().top;
  })).toBeGreaterThan(200);
  expect(await list.evaluate(n => n.clientHeight === n.scrollHeight)).toBe(true);
});

test('a tied two-player round keeps the tie note and next-round controls in landscape', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.route('https://**', r => r.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null;
    const players = ['Host','Guest'].map((name,i) => ({
      id: 'p'+i, name, avatar: 'fox', wins: 0, ready: true,
      board: Array.from({length:7},()=>({c:'3D',up:true})),
    }));
    st = {code:'TEST',round:1,phase:'dealt',meId:'p0',players,
      settings:{},currentRow:4,rowResults:[],winners:[],placeWp:{}};
    stageRow = 4;
    renderLobby = () => app.append(el('div',{style:'height:440px'}),finalPanel(players));
    render();
  });
  await expect(page.locator('.final .nextbar')).toBeInViewport({ratio:1});
  await expect(page.locator('.final .hallnote')).toBeInViewport({ratio:1,timeout:3000});
});
