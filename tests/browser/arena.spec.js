const { narrowLayout } = require('./narrow-layout');
const { test, expect } = require('@playwright/test');
// The animated table (Settings → Animated table): illustrated first-person hands holding your cards,
// 1-2 curved opponent arcs, card-by-card reveal with center spotlight & skip, spoiler-free overview,
// seat inspect, Row 4 live pot / tie handling, themed first-person hits, and round-end panorama.
async function start(page, bots, afterReady) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('sct-snd', '0'); localStorage.setItem('sct-lang', 'en');
    localStorage.setItem('sct-ui', JSON.stringify({ voice: false }));
  });
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.goto('/reckoning.html');
  await page.getByRole('button', { name: 'Create a new room', exact: true }).click();
  await page.getByLabel('Your name', { exact: true }).fill('Jamie'); await page.locator('.rd-setup .rd-open').click();
  await expect(page.locator('.bigcode')).toBeVisible();
  for (let i = 0; i < bots; i++) { await page.getByRole('button', { name: 'Add a bot' }).click(); await expect(page.locator('.seat:not(.empty)')).toHaveCount(i + 2); }
  await page.locator('.waitroom > button.big').click();
  await expect(page.locator('.hand .card')).toHaveCount(7);
  for (let i = 0; i < 7; i++) { await page.locator('.hand .card').first().click(); await expect(page.locator('.hand .card')).toHaveCount(6 - i); }
  await page.locator('.readybtn').click();
  if (afterReady) await afterReady();
  await expect(page.locator('.stcontrol button.big')).toBeEnabled({ timeout: 60000 });
}

for (const [label, viewport, bots] of [['phone, 12 players', { width: 320, height: 700 }, 11], ['desktop, 4 players', { width: 1200, height: 900 }, 3]]) {
  test(`animated table on ${label}: hands, curved arcs, spotlight, my rows, seat peek, whole table and classic switch`, async ({ page }) => {
    test.setTimeout(150000);
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    if (viewport.height > viewport.width) await narrowLayout(page);
    await page.setViewportSize(viewport);
    await start(page, bots);

    // Curved 1-2 arcs (never 3-4 flat rows), illustrated hands for you and opponents, no horizontal overflow.
    await expect(page.locator('.arena .aseat')).toHaveCount(bots);
    expect(await page.locator('.arena .artier').count()).toBeLessThanOrEqual(2);
    await expect(page.locator('.arena .arhand .arhands-back img')).toHaveCount(2);
    await expect(page.locator('.arena .arhand .arhands-front img')).toHaveCount(2);
    // Bots open their cards on the first update after calling ends, so a slow machine may never see one
    // still holding. Draw one rival as unopened and measure their hands in the same frame.
    const hands = await page.evaluate(() => {
      const live = st, rival = st.players.find((p) => p.id !== st.meId);
      st = { ...st, players: st.players.map((p) => p === rival ? { ...p, board: p.board.map((c) => ({ ...c, up: false })) } : p) };
      render();
      const box = document.querySelector('.arena .aseat.holding .aropp-front img')?.getBoundingClientRect();
      st = live; render();
      return box ? { width: box.width, height: box.height } : null;
    });
    expect(hands?.width).toBeGreaterThan(0);
    expect(hands?.height).toBeGreaterThan(0);
    await expect(page.locator('.arena .arhand .card')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    // Your own unopened card is face up to you, and marked as private.
    if (!(await page.evaluate(() => arUp(st.players.find((p) => p.id === st.meId), 0)))) {
      await expect(page.locator('.arhand .aronly')).toBeVisible();
    }

    // "My 4 rows" mini-strip toggles cleanly.
    await page.locator('.armybtn').click();
    await expect(page.locator('.armyrows .armr')).toHaveCount(4);
    await page.locator('.armybtn').click();
    await expect(page.locator('.armyrows')).toHaveCount(0);

    // Tap an opponent seat to inspect all 4 rows, then close with Escape.
    await page.locator('.arena .aseat').first().click();
    await expect(page.locator('.arseat-ov .arwr')).toHaveCount(4);
    await page.keyboard.press('Escape');
    await expect(page.locator('.arseat-ov')).toHaveCount(0);

    // Open Row 1: best card flips first, center spotlight and Skip button appear during reveal.
    await page.locator('.stcontrol button.big').click();
    await page.waitForFunction(() => !!revealPlan && revealPlan.row === 0);
    const plan = await page.evaluate(() => {
      const r = st.rowResults.find((x) => x.row === 0);
      const s = (id) => strengthOf(r, r.entries.find((e) => e.id === id));
      return {
        order: revealPlan.order,
        best: revealPlan.order.length ? Math.max(...revealPlan.order.map(s)) : null,
        first: revealPlan.order.length ? s(revealPlan.order[0]) : null,
      };
    });
    expect(plan.first).toBe(plan.best);
    await expect(page.locator('.arspot-stage')).toBeAttached();
    await expect(page.locator('.arskip')).toBeVisible();
    await expect(page.locator('.arpot .arpv').first()).toBeAttached();

    // Opening Whole Table mid-reveal must not expose still-unflipped opponent cards.
    const unflippedId = await page.evaluate(() => revealPlan && [...revealPlan.order].reverse().find((id) => id !== st.meId && arLag() + 1200 < revealPlan.at[id]));
    if (unflippedId) {
      await page.locator('.arwhole').click();
      await expect(page.locator('.arwhole-ov')).toBeVisible();
      const masked = await page.evaluate((uid) => {
        const p = st.players.find((x) => x.id === uid);
        return !arCellVisible(p, 0, p.board[0], false);
      }, unflippedId);
      expect(masked).toBe(true);
      await page.keyboard.press('Escape');
    }

    await expect(page.locator('.arena .tstat.lost, .arena .tstat.safe').first()).toBeVisible({ timeout: 35000 });

    // Whole table modal works and closes on Escape.
    await page.locator('.arwhole').click();
    await expect(page.locator('.arwb')).toHaveCount(bots + 1);
    await expect(page.locator('.arwb.me .arwr').first().locator('.card:not(.back)')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.arov')).toHaveCount(0);

    // Switch to the classic grid and back.
    await page.locator('.armode-btn').click();
    await expect(page.locator('.stage .tiles .tile')).toHaveCount(bots + 1);
    await expect(page.locator('.arena')).toHaveCount(0);
    await page.locator('.armode-btn').click();
    await expect(page.locator('.arena')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

test('animated table: Row 4 live pot, tie badge, synced joker morph, themed first-person hits, reveal skip, and panorama', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await narrowLayout(page); await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem('sct-snd', '0'); localStorage.setItem('sct-lang', 'en');
    localStorage.setItem('sct-ui', JSON.stringify({ voice: false, calm: false, table: true }));
  });
  await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
  await page.goto('/reckoning.html');

  const check = await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = { code: 'DEMO', meId: 'p1' };
    ui.calm = false; ui.table = true;
    const mkBoard = (r4) => [{ c: 'AS', up: true }, { c: '2H', up: true }, { c: '5D', up: true }, { c: '5C', up: true }, ...r4.map((c) => ({ c, up: true }))];
    const prevPlayers = [
      { id: 'p1', name: 'Jamie', avatar: 'fox', ready: true, isHost: true, board: mkBoard(['2S', '5D', '8C']).map((x, i) => i >= 4 ? { ...x, up: false } : x) },
      { id: 'p2', name: 'Kai', avatar: 'lion', ready: true, board: mkBoard(['JK', 'KH', 'QH']).map((x, i) => i >= 4 ? { ...x, up: false } : x) },
      { id: 'p3', name: 'Mina', avatar: 'owl', ready: true, board: mkBoard(['9S', '9H', '9D']).map((x, i) => i >= 4 ? { ...x, up: false } : x) },
    ];
    const entries = [
      { id: 'p1', name: 'Jamie', cards: ['2S', '5D', '8C'], hand: 'none' },
      { id: 'p2', name: 'Kai', cards: ['JK', 'KH', 'QH'], as: ['AH', null, null], hand: 'royal' },
      { id: 'p3', name: 'Mina', cards: ['9S', '9H', '9D'], hand: 'triple' },
    ];
    const row4Res = { row: 3, losers: ['p1'], penalty: 8, tie: false, at: Date.now(), entries, picks: { p2: 'p1', p3: 'p2' }, hitIds: ['p2'] };
    const tieRes = { row: 0, losers: [], penalty: 0, tie: true, at: Date.now(), entries: [
      { id: 'p1', name: 'Jamie', cards: ['AS'], val: 14 },
      { id: 'p2', name: 'Kai', cards: ['AH'], val: 14 },
    ] };
    st = {
      code: 'DEMO', round: 1, phase: 'dealt', currentRow: 3, meId: 'p1', isHost: true, maxPlayers: 12, settings: { mult: 1 },
      winners: ['p2'],
      myPreds: ['p2', '-', '-', 'p1'],
      allCalls: { p2: ['p1', '-', '-', 'p1'] },
      rowResults: [row4Res],
      players: [
        { id: 'p1', name: 'Jamie', avatar: 'fox', ready: true, isHost: true, board: mkBoard(['2S', '5D', '8C']) },
        { id: 'p2', name: 'Kai', avatar: 'lion', ready: true, board: mkBoard(['JK', 'KH', 'QH']) },
        { id: 'p3', name: 'Mina', avatar: 'owl', ready: true, board: mkBoard(['9S', '9H', '9D']) },
      ],
    };
    stageRow = 3;
    // 1. Row 4 live pot escalates across steps (not null) and settles at 8.
    revealPlan = planReveal(row4Res, st, { players: prevPlayers }, 0);
    const r4Pots = revealPlan.steps.map((s) => s.pot);
    // 2. Tie reveal plan settles final step pot to 'tie'.
    const tiePlan = planReveal(tieRes, st, { players: prevPlayers.map((p) => ({ ...p, board: p.board.map((x, i) => i === 0 ? { ...x, up: false } : x) })) }, 0);
    const tieFinal = tiePlan.steps.at(-1).pot;
    // 3. Render Row 4 during active reveal: myCallsStrip must NOT spoil Row 4 yet, Joker has synced --md delay.
    atkHeld.clear(); atkHeld.add('p1');
    render();
    const callSpoiled = !!document.querySelector('.mycalls .mc.hit, .mycalls .mc.miss');
    const jokerMd = document.querySelector('.aseat[data-pid="p2"] .card.morph')?.style.getPropertyValue('--md') || '';
    const handCards = document.querySelectorAll('.arhand .tcards .card').length;
    const overflow = document.documentElement.scrollWidth > innerWidth;
    // 4. Themed first-person hit (ice) triggers .fp-ice and .hand-recoil.
    firstPersonHit('ice');
    const fpIce = !!document.querySelector('.fphit.fp-ice');
    const recoiled = !!document.querySelector('.arhand.hand-recoil');
    // 5. Non-blocking verdict ribbon on arena.
    buildResult(row4Res, st, 0);
    const ribbon = !!document.querySelector('.resfx.armode-res .resbox.armode-box');
    document.querySelector('.resfx')?.remove();
    // 6. planStage must NOT advance stageRow past row 3 while rowShowBusy() is true.
    st.currentRow = 4;
    row4Res.at = Date.now() - 20000;
    planStage(st, st);
    const keptRowDuringShow = stageRow === 3;
    // 7. Round-end panorama renders inside finalPanel with crown on winner.
    arCancelReveal(true);
    stageRow = 4;
    finalOpen = true;
    render();
    const hasPano = !!document.querySelector('.arpano .arpano-seat.win .arpano-crown');
    return { r4Pots, tieFinal, callSpoiled, jokerMd, handCards, overflow, fpIce, recoiled, ribbon, keptRowDuringShow, hasPano };
  });

  expect(check.r4Pots.at(-1)).toBe(8);
  expect(check.r4Pots.some((v) => typeof v === 'number' && v > 1 && v < 8)).toBe(true);
  expect(check.tieFinal).toBe('tie');
  expect(check.callSpoiled).toBe(false);
  expect(check.jokerMd).toMatch(/^\d+ms$/);
  expect(check.handCards).toBe(3);
  expect(check.overflow).toBe(false);
  expect(check.fpIce).toBe(true);
  expect(check.recoiled).toBe(true);
  expect(check.ribbon).toBe(true);
  expect(check.keptRowDuringShow).toBe(true);
  expect(check.hasPano).toBe(true);
  expect(errors).toEqual([]);
});

test('animated table on a landscape phone fills the screen with its controls inside, and the row rule opens as a popup', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 667, height: 375 });
  await start(page, 5);

  const arena = page.locator('.stage.arland .arena.docked');
  await expect(arena).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(document.querySelector('.stage.arland').getBoundingClientRect().top))).toBeLessThanOrEqual(1);
  // Bot flips replace the table. Measure the whole layout in the same frame.
  const selectors = ['.arbar .arexit', '.ardock .stcontrol button.big', '.ardock .armybtn', '.ardock .arwhole', '.arbar .arrule', '.arbar .sdots', '.arbar .armode-btn'];
  // A table replaced just before measuring is detached and reads 0, so measure again.
  let box, controls;
  await expect(async () => {
    ({ box, controls } = await arena.evaluate((table, selectors) => ({
      box: table.getBoundingClientRect().toJSON(),
      controls: Object.fromEntries(selectors.map(sel => [sel, table.querySelector(sel)?.getBoundingClientRect().toJSON()])),
    }), selectors));
    expect(box.width).toBeGreaterThan(0);
  }).toPass({ timeout: 5000 });
  expect(box.width).toBeGreaterThan(655);
  expect(box.y + box.height).toBeLessThanOrEqual(376);
  for (const sel of selectors) {
    const b = controls[sel];
    expect(b, sel).toBeTruthy();
    expect(b.x >= box.x && b.y >= box.y && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height, sel).toBe(true);
    if (sel.startsWith('.arbar ')) expect(b.y - box.y, sel + ' top clearance').toBeGreaterThanOrEqual(12);
  }
  // while the table is up it is the whole page: no header, no results below it, nothing to scroll
  await expect(page.locator('main > .topbar')).toBeHidden();
  await expect(page.locator('#app > .results')).toBeHidden();
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  // leaving from the table asks first
  await arena.locator('.arbar .arexit').click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Stay', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(arena).toBeVisible();
  // A bot flip can replace the table between visibility and boundingBox().
  // Wait for one attached frame with all three controls, then check its layout.
  await expect(arena.locator('.arhand')).toBeVisible();
  const layout = await page.waitForFunction(() => {
    const table = document.querySelector('.stage.arland .arena.docked');
    const hand = table?.querySelector('.arhand')?.getBoundingClientRect();
    const pill = table?.querySelector('.arbar .arrule')?.getBoundingClientRect();
    const dot = table?.querySelector('.arbar .sdot')?.getBoundingClientRect();
    if (!hand?.width || !hand.height || !pill?.height || !dot?.height) return;
    const bounds = table.getBoundingClientRect();
    return {
      centerOffset: Math.abs(hand.x + hand.width / 2 - (bounds.x + bounds.width / 2)),
      pillHeight: pill.height, dotHeight: dot.height,
    };
  }, null, { timeout: 15000 });
  const { centerOffset, pillHeight, dotHeight } = await layout.jsonValue();
  await layout.dispose();
  expect(centerOffset).toBeLessThan(12);
  expect(pillHeight).toBeLessThanOrEqual(dotHeight + 1);
  await arena.locator('.arbar .arrule').click();
  const dlg = page.getByRole('dialog', { name: 'Row 1' });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.tipart')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);

  const open = controls['.ardock .stcontrol button.big'];
  const rows = controls['.ardock .armybtn'];
  const whole = controls['.ardock .arwhole'];
  expect(open.y + open.height).toBeLessThanOrEqual(rows.y);
  expect(rows.y).toBe(whole.y);
  expect(rows.width).toBeCloseTo(whole.width, 0);
  expect(open.x).toBeCloseTo(rows.x, 0);
  expect(open.x + open.width).toBeCloseTo(whole.x + whole.width, 0);
  // "My 4 rows" opens as a bottom-left card tray clear of the top bar and opponent seats
  await arena.locator('.ardock .armybtn').click();
  await expect(arena.locator('.armyrows')).toBeVisible();
  // A bot's move can redraw the table mid-measurement. Detached boxes read 0, so measure again.
  let rowsBox, barBox;
  await expect(async () => {
    ({ rowsBox, barBox } = await arena.evaluate((table) => ({
      rowsBox: table.querySelector('.armyrows')?.getBoundingClientRect().toJSON(),
      barBox: table.querySelector('.arbar')?.getBoundingClientRect().toJSON(),
    })));
    expect(rowsBox?.height).toBeGreaterThan(0);
    expect(barBox?.height).toBeGreaterThan(0);
  }).toPass({ timeout: 5000 });
  expect(rowsBox.y).toBeGreaterThan(barBox.y + barBox.height + 20);
  expect(rowsBox.x >= box.x && rowsBox.y + rowsBox.height <= box.y + box.height).toBe(true);
  await arena.locator('.armyrows .armr-x').click();
  await expect(arena.locator('.armyrows')).toHaveCount(0);

  await arena.locator('.ardock .stcontrol button.big').click();
  await expect(page.locator('.arena.docked .arfelt.live')).toBeVisible({ timeout: 15000 });
  expect(errors).toEqual([]);
});

test('calling the losers on a landscape phone is one full-screen panel with every row and player in view', async ({ page }) => {
  test.setTimeout(150000);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 844, height: 390 });
  await start(page, 11, async () => {
    const panel = page.locator('.stage.arpred .predpanel.pprail');
    await expect(panel.locator('.ppchip').first()).toBeVisible({ timeout: 30000 });
    const box = await panel.boundingBox();
    expect(box.width).toBeGreaterThan(830);
    expect(box.y + box.height).toBeLessThanOrEqual(391);
    await expect(page.locator('main > .topbar')).toBeHidden();
    await expect(panel.locator('.arexit')).toBeVisible();
    // all four rows and all eleven opponents fit on screen, nothing scrolled sideways
    await expect(panel.locator('.pprow')).toHaveCount(4);
    // Measure all choices in one frame before the timed guessing phase ends.
    const choices = await panel.locator('.ppchip').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
    expect(choices).toHaveLength(44);
    for (const b of choices) {
      expect(b.left).toBeGreaterThanOrEqual(box.x);
      expect(b.right).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(b.top).toBeGreaterThanOrEqual(box.y);
      expect(b.bottom).toBeLessThanOrEqual(box.y + box.height + 1);
    }
    await panel.locator('.pprow').first().locator('.ppchip').first().click();
    await expect(panel.locator('.pprow').first().locator('.ppchip.on')).toHaveCount(1);
  });
  await expect(page.locator('.stage.arland .arena.docked')).toBeVisible();
  expect(errors).toEqual([]);
});

test('12-seat landscape reveal and attack keep the hand, spotlight, target and penalty in view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; render = () => {};
    ui.calm = false; ui.table = true; SND.setMode(0);
    const entries = Array.from({ length: 12 }, (_, i) => ({
      id: 'p' + i, name: 'Player ' + i,
      cards: i === 0 ? ['QS', 'KS', 'AS'] : i === 11 ? ['2D', '5H', '8C'] : ['8D', '8H', 'JC'],
      hand: i === 0 ? 'royal' : i === 11 ? 'none' : 'pair',
    }));
    const res = { row: 3, entries, penalty: 10, losers: ['p11'] };
    st = {
      code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 3, rowResults: [res],
      players: entries.map(e => ({ ...e, ready: true, avatar: 'fox',
        board: ['3H', '3D', '4H', '4D', ...e.cards].map(c => ({ c, up: true })) })),
    };
    stageRow = 3; atkHeld.add('p11'); app.dataset.screen = 'stage';
    revealPlan = planReveal(res, st, null, 1100);
    app.replaceChildren(stagePanel(st.players));
  });
  for (const sel of ['.arhand', '.arwhole', '.arfelt.live', '.arspot-stage', '.arskip']) {
    await expect(page.locator(sel)).toBeInViewport({ ratio: .99 });
  }
  const spot = await page.locator('.arspot-stage').boundingBox();
  const hand = await page.locator('.arhand').boundingBox();
  expect(spot.x).toBeGreaterThanOrEqual(hand.x + hand.width);
  expect(spot.x + spot.width).toBeGreaterThan(568 - 56);
  expect(spot.x + spot.width).toBeLessThanOrEqual(568 - 14);
  await page.evaluate(() => {
    arCancelReveal(); ATK_STYLES.fill('dragon');
    app.replaceChildren(stagePanel(st.players));
    const paint = BattleArt.dragonFire;
    window.fire = { charge: 0, flight: [], prematureHit: false };
    BattleArt.dragonFire = (g, x, y, angle, radius, tier, time, trail) => {
      paint(g, x, y, angle, radius, tier, time, trail);
      if (trail) window.fire.flight.push([x, y]);
      else window.fire.charge = Math.max(window.fire.charge, radius);
      if (document.querySelector('.tile.lose, .atk-score')) window.fire.prematureHit = true;
    };
    runShowdown(st.rowResults[0]);
    // Simulate a mid-attack redraw detaching the original target tile before Dragon fires.
    setTimeout(() => app.replaceChildren(stagePanel(st.players)), 1100);
  });
  await expect(page.locator('.battle-title strong')).toHaveText('Jade Dragon');
  await expect(page.locator('.atk-target')).toHaveText('Player 11');
  await expect(page.locator('.atk-score')).toHaveText('×10');
  await expect(page.locator('.atk-score')).toBeInViewport({ ratio: .99 });
  await expect(page.locator('.tile.lose')).toHaveAttribute('data-pid', 'p11');
  await expect(page.locator('.tile.lose .tcards .e-burnt')).toHaveCount(3);
  const { charge, flight, prematureHit, targetCenter } = await page.evaluate(() => {
    const r = document.querySelector('.tile[data-pid="p11"] .tcards').getBoundingClientRect();
    return { ...window.fire, targetCenter: [r.left + r.width / 2, r.top + r.height / 2] };
  });
  expect(charge).toBeGreaterThan(12);
  expect(flight.length).toBeGreaterThan(1);
  expect(Math.hypot(flight.at(-1)[0] - flight[0][0], flight.at(-1)[1] - flight[0][1])).toBeGreaterThan(30);
  expect(Math.hypot(flight.at(-1)[0] - targetCenter[0], flight.at(-1)[1] - targetCenter[1])).toBeLessThan(26);
  expect(prematureHit).toBe(false);
  await expect(page.locator('.atkfx')).toHaveCount(0);
});

test('a player can reveal a row just once in both views', async ({ page }) => {
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = {}; SND.setMode(0);
    st = {
      code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 1, rowResults: [],
      players: ['Jamie', 'Alex'].map((name, i) => ({ id: 'p' + i, name, ready: true, avatar: 'fox',
        board: ['3H', '5H', '6S', '7H', 'JC', 'QC', 'KS'].map((c, j) => ({ c, up: j === 0 })) })),
    };
    stageRow = 1; app.dataset.screen = 'stage';
    window.drawRow = () => app.replaceChildren(stagePanel(st.players));
    act = (action, data) => { st = predict(action, data); window.drawRow(); };
  });
  for (const table of [true, false]) {
    await page.evaluate(table => { ui.table = table; st.players[0].board[1].up = false; window.drawRow(); }, table);
    await page.locator('.me .tflip').click();
    await expect(page.locator('.me .tflip')).toHaveCount(0);
    await expect(page.locator('.me .tcards [role=button]')).toHaveCount(0);
    await page.locator('.me .tcards .card').click();
    expect(await page.evaluate(() => st.players[0].board[1].up)).toBe(true);
  }
});

test('shark bite cuts the actual hand on contact and survives a mid-attack redraw', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 852, height: 393 });
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; ui.calm = false; ui.table = true; SND.setMode(0);
    const entries = [
      { id: 'p0', name: 'Jamie', cards: ['QS', 'KS', 'AS'], hand: 'royal' },
      { id: 'p1', name: 'Alex', cards: ['2D', '5H', '8C'], hand: 'none' },
    ];
    const res = { row: 3, entries, penalty: 5, losers: ['p1'] };
    st = {
      code: 'TEST', round: 1, phase: 'dealt', meId: 'p1', settings: {}, currentRow: 4, rowResults: [res],
      players: entries.map(e => ({ ...e, ready: true, avatar: 'fox',
        board: ['3H', '3D', '4H', '4D', ...e.cards].map(c => ({ c, up: true })) })),
    };
    ATK_STYLES.fill('shark'); stageRow = 3; atkHeld.add('p1'); app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(st.players));
    render();
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.arhand .e-bitten')) return;
      observer.disconnect();
      render();
      window.keptBite = document.querySelectorAll('.arhand .e-bitten').length;
    });
    observer.observe(app, { childList: true, subtree: true });
    runShowdown(res);
  });
  await expect(page.locator('.atkfx[data-style=shark]')).toBeVisible();
  const bites = page.locator('.arhand .tcards > .e-bitten');
  await expect(bites).toHaveCount(3, { timeout: 25000 });
  expect(await page.evaluate(() => window.keptBite)).toBe(1);
  await expect(page.locator('.atkfx')).toHaveCount(0);
  await expect(bites).toHaveCount(3);
  await expect(page.locator('.aseat .e-bitten')).toHaveCount(0);
  for (const bite of await bites.all()) {
    await expect(bite).toHaveCSS('clip-path', /polygon/);
    await expect(bite.locator('.endc')).toBeVisible();
  }
});

test('landscape keeps the blue host button and a steady verdict across table updates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 852, height: 393 });
  await page.route('https://**', route => route.abort());
  await page.goto('/reckoning.html');
  await page.evaluate(() => {
    clearTimeout(timer); rtClose(); session = null; ui.table = true; SND.setMode(0);
    const players = ['Ash', 'Bao', 'Jun', 'Ken'].map((name, i) => ({
      id: 'p' + i, name, avatar: 'fox', ready: true,
      board: ['3H','3D','4D','4C','8H','9D','JS'].map(c => ({ c, up: true })),
    }));
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', isHost: true,
      allReady: true, settings: {}, currentRow: 0, rowResults: [], players };
    stageRow = 0; app.dataset.screen = 'stage';
    render = () => app.replaceChildren(stagePanel(players));
    render();
  });
  const host = page.locator('.ardock .stcontrol .nrbtn');
  await expect(host).toHaveText('OPEN ROW 1 FOR EVERYONE');
  await expect(host).toHaveCSS('background-image', /rgb\(82, 124, 187\)/);
  await page.evaluate(() => {
    st.rowResults = [{ row: 0, entries: st.players.map(p => ({ id: p.id, name: p.name, cards: ['3H'] })),
      penalty: 2, losers: ['p1'] }];
    render();
  });
  const verdict = page.locator('.ardock .stresult');
  await expect(verdict.locator('.loserchip')).toHaveText('Bao');
  await expect(verdict.locator('.rpen')).toHaveText('×2');
  await page.locator('.ardock .armybtn').click();
  await expect(verdict).toHaveCSS('animation-name', 'none');
  await expect(verdict.locator('.rpen')).toHaveText('×2');
  await expect(verdict.locator('.av')).toHaveAttribute('data-k', 'fox');
  const label = await verdict.locator('.resk').boundingBox();
  const name = await verdict.locator('.loserchip').boundingBox();
  expect(label.x).toBeCloseTo(name.x, 0);
  expect(label.y + label.height).toBeLessThanOrEqual(name.y);
  await page.evaluate(() => {
    const res = st.rowResults[0];
    res.entries[0].name = 'AReallyLongPlayerName';
    res.losers = ['p0', 'p1', 'p2'];
    render();
  });
  await expect(verdict.locator('.loserchip')).toHaveText(['AReallyLongPlayerName', 'Bao', 'Jun']);
  await expect(verdict.locator('.resk')).toHaveText('Losers (3)');
  await verdict.locator('.loserchip').last().scrollIntoViewIfNeeded();
  await expect(verdict.locator('.loserchip').last()).toBeInViewport();
  const badge = await verdict.locator('.rpen').boundingBox();
  const copy = await verdict.locator('.verdict-copy').boundingBox();
  expect(copy.x + copy.width).toBeLessThan(badge.x);
  expect(await verdict.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(page.locator('.ardock .armybtn')).toBeInViewport();
});

test('Expo keeps the animated table and runs only one compact celebration', async ({browser,baseURL},info) => {
  const page = await browser.newPage({baseURL, viewport:{width:844,height:390}, deviceScaleFactor:3,
    userAgent:'GameRoomMobile/3', reducedMotion:'no-preference'});
  try {
    await page.addInitScript(()=>localStorage.setItem('sct-ui',JSON.stringify({table:false})));
    await page.goto('/reckoning.html');
    await page.evaluate(()=>openSettings());
    await expect(page.locator('.setscroll')).toBeVisible();
    await expect(page.locator('.setscroll')).not.toContainText('Animated table');
    await page.locator('.setbox .gx').click();
    await page.evaluate(()=>{
      clearTimeout(timer); rtClose(); session=null; SND.setMode(0);
      st={code:'TEST',round:1,phase:'dealt',meId:'p0',isHost:true,allReady:true,settings:{},currentRow:0,rowResults:[],
        players:['Jamie','Alex','Jun'].map((name,i)=>({id:'p'+i,name,ready:true,avatar:['fox','cat','panda'][i],
          board:['3H','3D','4D','4C','8H','9D','JS'].map(c=>({c,up:true}))}))};
      stageRow=0;app.dataset.screen='stage';
      app.replaceChildren(stagePanel(st.players));
    });
    await expect(page.locator('.arena.docked')).toBeVisible();
    await expect(page.locator('.armode-btn')).toHaveCount(0);
    await page.screenshot({path:info.outputPath('app-table.png')});
    await page.evaluate(()=>{burstConfetti();burstConfetti();});
    const confetti=page.locator('canvas.confetti');
    await expect(confetti).toHaveCount(1);
    expect(await confetti.evaluate(c=>c.width*c.height)).toBeLessThan(520000);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(confetti).toHaveCount(0);
  } finally {await page.close();}
});
