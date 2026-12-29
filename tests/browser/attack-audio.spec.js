const { test, expect } = require('@playwright/test');

test('each attack charges and casts once per volley before impact, even without downloaded samples', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { if (msg.text().startsWith('showdown')) errors.push(msg.text()); });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/reckoning.html');
  const results = await page.evaluate(async () => {
    clearTimeout(timer); rtClose(); session = null; render = () => {};
    ui.calm = false; ui.table = false; SND.setMode(1);
    const entries = ['AS', '2D', '2C'].map((card, i) => ({
      id: 'p' + i, name: 'Player ' + i, cards: [card], val: i ? 2 : 14,
    }));
    st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, rowResults: [],
      players: entries.map(e => ({ ...e, ready: true, avatar: 'fox', board: [{ c: e.cards[0], up: true }] })) };
    // Advance the real branches through their keyframes without waiting for 18 full rounds.
    battleTimeline = () => ({
      wait: async () => {}, skipped: () => false,
      tween: async (ms, draw) => {
        // Bracket the main meteor's launch, after the smaller rocks have fallen.
        if (ATK_STYLES[0] === 'meteors' && ms === 2050) {
          draw(0); draw(1299 / ms); calls.push('before launch');
          draw(1301 / ms); calls.push('after launch'); draw(1);
        } else {
          for (const k of [0, .4, .75, 1]) draw(k);
        }
      },
    });
    let calls;
    SND.loadSamples = () => {};
    SND.samples = {};
    SND.play = name => calls.push(name);
    SND.cast = style => calls.push('cast:' + style);
    SND.windUp = (style, tier, ms) => calls.push({ style, tier, ms });
    const results = [];
    for (const style of [...ATK_STYLES]) {
      ATK_STYLES.fill(style);
      calls = [];
      const grid = el('div', { class: 'tiles' }, ...entries.map(e =>
        el('article', { class: 'tile', 'data-pid': e.id },
          el('div', { class: 'tcards' }, cardEl(e.cards[0])), el('span', { class: 'tstat pend' }))));
      app.replaceChildren(el('section', { class: 'stage' }, grid));
      await runShowdown({ row: 0, penalty: 2, losers: ['p1', 'p2'], entries });
      results.push({ style, calls });
    }
    return results;
  });
  expect(errors).toEqual([]);
  expect(results).toHaveLength(18);
  for (const { style, calls } of results) {
    const cues = calls.filter(n => typeof n === 'object');
    expect(cues, style).toEqual([{ style, tier: 1, ms: expect.any(Number) }]);
    expect(cues[0].ms, style).toBeGreaterThan(350);
    expect(calls, style).toContain('charge');
    expect(calls.indexOf('charge'), style).toBeLessThan(calls.indexOf(cues[0]));
    const cast = 'cast:' + style;
    expect(calls.filter(c => String(c).startsWith('cast:')), style).toEqual([cast]);
    expect(calls.indexOf(cast), style).toBeGreaterThan(calls.indexOf(cues[0]));
    if (style === 'meteors') {
      // The mock skips waits, so the second target may animate while the
      // lead camera is still panning. Only the lead target starts a charge.
      const start = calls.indexOf(cues[0]);
      const before = calls.indexOf('before launch', start);
      expect(before).toBeGreaterThan(start);
      expect(calls.indexOf(cast)).toBeGreaterThan(before);
      expect(calls.indexOf(cast)).toBeLessThan(calls.indexOf('after launch', start));
    }
    expect(calls.slice(calls.indexOf(cast) + 1), style).toEqual(
      expect.arrayContaining([expect.stringMatching(/^(impact|boom|thunder)$/)]));
  }
});

test('all live charge, cast, and aftermath sounds render at audible levels without clipping', async ({ page }) => {
  await page.goto('/reckoning.html');
  const levels = await page.evaluate(async () => {
    const result = {};
    for (const style of ['seal', ...ATK_STYLES]) {
      result[style] = {
        charge: await SND.render('charge', 1, style, 1, 800),
        cast: style === 'seal' ? null : await SND.render('cast', 0.6, style, 1),
        aftermath: style === 'seal' ? null : await SND.render('aftermath', 1.2, style, 1),
      };
    }
    return result;
  });
  for (const [style, level] of Object.entries(levels)) {
    expect(level.charge.rms, `${style} charge`).toBeGreaterThan(.03);
    expect(level.charge.peak, `${style} charge`).toBeLessThan(1);
    if (level.cast) {
      expect(level.cast.rms, `${style} cast`).toBeGreaterThan(.02);
      expect(level.cast.peak, `${style} cast`).toBeLessThan(1);
    }
    if (level.aftermath) {
      expect(level.aftermath.rms, `${style} aftermath`).toBeGreaterThan(.008);
      expect(level.aftermath.peak, `${style} aftermath`).toBeLessThan(1);
    }
  }
});

test('muting prevents a charge and skipping cancels it without playing the remaining hits', async ({ page }) => {
  await page.goto('/reckoning.html');
  await page.keyboard.press('Shift');
  await page.evaluate(() => SND.setMode(1));
  await page.waitForFunction(() => SND.state() === 'running');
  const events = await page.evaluate(() => {
    const events = [];
    SND.setMode(0);
    if (SND.windUp('ice', 2, 980)) events.push('muted charge');
    SND.setMode(1);
    const windUp = SND.windUp;
    SND.windUp = (...args) => {
      const cancel = windUp(...args);
      if (cancel) events.push('started');
      return () => { cancel(); events.push('cancelled'); };
    };
    SND.sample = name => events.push(name);
    SND.play = name => events.push(name);
    SND.cast = name => events.push('cast:' + name);
    SND.aftermath = name => events.push('aftermath:' + name);
    const sound = atkSound('ice', 2);
    const fx = el('div');
    battleTimeline(fx, {}, sound.stop);
    sound.windUp(980);
    fx.querySelector('.atkskip').click();
    sound.windUp(980);
    sound.cast();
    sound.play('impact');
    sound.aftermath();
    sound.play('crackle');
    return events;
  });
  expect(events).toEqual(['started', 'cancelled']);
});

test('creatures, the storm and the black hole answer with their own balanced call', async ({ page }) => {
  await page.goto('/reckoning.html');
  const levels = await page.evaluate(async () => {
    const out = {};
    for (const style of ['dragon', 'wolf', 'kitsune', 'eagle', 'shark', 'kraken', 'ninja', 'thunder', 'blackhole'])
      for (const tier of [1, 3]) out[style + tier] = await SND.render('voice', 1.6, style, tier);
    return out;
  });
  for (const [name, level] of Object.entries(levels)) {
    expect(level.rms, name).toBeGreaterThan(.03);
    expect(level.rms, name).toBeLessThan(.2);   // no creature drowns out the others
    expect(level.peak, name).toBeLessThan(1);
  }
  const events = await page.evaluate(() => {
    const events = [], voice = SND.voice;
    SND.voice = (style, tier) => { events.push('voice:' + style + tier); return ['wolf', 'thunder'].includes(style); };
    SND.sample = name => events.push(name);
    SND.play = name => events.push(name);
    SND.cast = () => {};
    atkSound('wolf', 2).play('roar');       // its own call instead of the shared roar
    atkSound('thunder', 1).play('thunder'); // the crack and the roll together
    atkSound('fist', 1).play('roar');       // a hammer has no voice
    const stopped = atkSound('wolf', 1); stopped.stop(); stopped.play('roar'); stopped.cast();
    SND.setMode(0);
    events.push('muted ' + voice.call(SND, 'wolf', 1));
    return events;
  });
  expect(events).toEqual(['voice:wolf2', 'voice:thunder1', 'thunder', 'voice:fist1', 'roar', 'muted false']);
});
