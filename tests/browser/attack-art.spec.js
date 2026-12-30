const { test, expect } = require('@playwright/test');

for (const style of ['katana', 'ice']) {
  test(`${style} in landscape draws the weapon and resolves the hand cleanly`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/reckoning.html');
    const result = await page.evaluate(async style => {
      clearTimeout(timer); rtClose(); session = null; render = () => {};
      ui.calm = false; ui.table = true; SND.setMode(0);
      document.body.classList.remove('calm', 'autocalm');
      const entries = ['AS', 'KS', '2D', '2H'].map((card, i) => ({
        id: 'p' + i, name: ['Jamie', 'Alex', 'Jess', 'Gabe'][i], cards: [card], val: [14, 13, 2, 2][i],
      }));
      const res = { row: 0, entries, penalty: 2, losers: ['p2', 'p3'] };
      st = {
        code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 0, rowResults: [res],
        players: entries.map(e => ({ ...e, ready: true, avatar: 'fox', board: [{ c: e.cards[0], up: true }] })),
      };
      ATK_STYLES.fill(style); stageRow = 0; app.dataset.screen = 'stage';
      res.losers.forEach(id => atkHeld.add(id));
      app.replaceChildren(stagePanel(st.players));

      // Count successful draws. The canvas loop isolates failed painters from the rest of the battle.
      const draws = {};
      for (const key of ['katana', 'swing', 'cut', 'ice', 'glacier', 'shatter']) {
        const draw = BattleArt[key];
        draws[key] = 0;
        BattleArt[key] = (...args) => {
          const value = draw(...args);
          draws[key]++;
          return value;
        };
      }
      let split = false;
      const obs = new MutationObserver(() => {
        if (!split && document.querySelectorAll('.tcards[aria-hidden="true"]').length === 2) {
          split = true;
          // Skip halfway through the slice, while a second hand is still queued.
          document.querySelector('.atkskip').click();
        }
      });
      obs.observe(app, { childList: true, subtree: true });
      await runShowdown(res);
      obs.disconnect();
      return { draws, split, held: atkHeld.size };
    }, style);
    if (style === 'katana') {
      expect(result.draws.katana).toBeGreaterThan(1);
      expect(result.draws.swing).toBeGreaterThan(0);
      expect(result.draws.cut).toBeGreaterThan(0);
      expect(result.split).toBe(true);
    } else {
      expect(result.draws.ice).toBeGreaterThan(1);
      expect(result.draws.glacier).toBeGreaterThan(1);
      expect(result.draws.shatter).toBe(2);
    }
    expect(result.held).toBe(0);
    await expect(page.locator('.tile.lose')).toHaveCount(2);
    await expect(page.locator('.tile.lose .tcards:visible')).toHaveCount(2);
    await expect(page.locator('.atkfx, .tcards[aria-hidden="true"]')).toHaveCount(0);
  });
}

test('damage layers decode without painting on impact and cut cards separate without spinning', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/reckoning.html');
  const check = await page.evaluate(async () => {
    clearTimeout(timer); rtClose(); session = null;
    ui.calm = false; document.body.classList.remove('calm', 'autocalm');
    const results = [];
    for (const style of ATK_STYLES) {
      prepareDamage(style);
      const tex = ENDTEX[damageKind(style)];
      if (tex) await Promise.all(tex.images.map(image => image.decode()));
      const box = tornCard('3C', true, null, 0, style);
      app.replaceChildren(el('section', { class: 'stage' }, el('div', { class: 'tcards' }, box)));
      await Promise.resolve();
      if (tex?.mask && !box.querySelector('.endc')?.style.maskImage) throw Error('Missing mask for ' + style);
      if (style === 'fist') {
        box.classList.add('hitin');
        if (getComputedStyle(box).animationName !== 'hammer-dent') throw Error('Hammer should buckle on contact');
        if (getComputedStyle(box.querySelector('.tfg')).animationName !== 'hammer-heat') throw Error('Missing hot imprint');
        const settled = tornCard('3C', false, null, 0, style);
        box.replaceWith(settled);
        if (settled.getAnimations({ subtree: true }).length) throw Error('Hammer replayed on redraw');
      }
      const piece = box.querySelector('.ksp, .sp');
      if (piece) results.push([style, ...piece.getAnimations().map(a => a.animationName)]);
    }
    return results;
  });
  expect(check).toEqual([['ninja', 'card-split'], ['katana', 'card-split']]);
});

for (const style of ['shark', 'fist']) {
  test(`${style} attacks face the correct side of both hands`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.route('https://**', route => route.abort());
    await page.goto('/reckoning.html');
    const { swings, hands } = await page.evaluate(async style => {
      clearTimeout(timer); rtClose(); session = null;
      ui.calm = false; ui.table = true; SND.setMode(0);
      const entries = ['AS', '2H', '2D'].map((card, i) => ({
        id: 'p' + i, name: 'Player ' + i, cards: [card], val: i ? 2 : 14,
      }));
      const res = { row: 0, entries, penalty: 2, losers: ['p1', 'p2'] };
      st = { code: 'TEST', round: 1, phase: 'dealt', meId: 'p0', settings: {}, currentRow: 0, rowResults: [res],
        players: entries.map(e => ({ ...e, ready: true, avatar: 'fox', board: [{ c: e.cards[0], up: true }] })) };
      ATK_STYLES.fill(style); stageRow = 0; app.dataset.screen = 'stage';
      res.losers.forEach(id => atkHeld.add(id));
      render = () => app.replaceChildren(stagePanel(st.players));
      render();
      const hands = res.losers.map(id => {
        const selector = '[data-pid="' + id + '"] .tcards';
        const r = document.querySelector(selector).getBoundingClientRect();
        return { selector, x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }).sort((a, b) => a.x - b.x);
      const swings = [];
      const draw = AttackCast.hammer;
      AttackCast.hammer = (g, x, y, scale, rot, ...args) => {
        draw(g, x, y, scale, rot, ...args);
        swings.push({ x, y, scale, rot, yaw:args[2] });
      };
      await runShowdown(res);
      // Inspect the reconstructed game state after the temporary attack layer is gone.
      render();
      for (const hand of hands) {
        const mark = document.querySelector(hand.selector + ' .e-bitten');
        if (mark) hand.clip = getComputedStyle(mark).clipPath;
      }
      return { swings, hands };
    }, style);
    expect(hands[0].x).toBeLessThan(422);
    expect(hands[1].x).toBeGreaterThan(422);
    if (style === 'shark') {
      expect(hands[0].clip).toContain('51% 46%'); // Right edge cut into the left seat.
      expect(hands[1].clip).toContain('49% 46%');
    } else {
      expect(swings.some(f => Math.abs(f.yaw)>15)).toBe(true);
      expect(swings.some(f => f.yaw===0)).toBe(true);
      hands.forEach(({ x, y }, i) => {
        const dir = i ? 1 : -1;
        const turns = swings.filter(f => Math.sign(f.rot) === dir);
        expect(turns.some(f => Math.abs(f.rot) < 160)).toBe(true);
        expect(turns.some(f => Math.abs(f.rot) > 450 && Math.abs(f.rot) < 480)).toBe(true);
        // The middle of the striking face is 110 units from the gem.
        const distance = turns.map(f => {
          const a = f.rot * Math.PI / 180;
          return Math.hypot(f.x - dir * 110 * f.scale * Math.cos(a) - x,
            f.y - dir * 110 * f.scale * Math.sin(a) - y);
        });
        expect(Math.min(...distance)).toBeLessThan(12);
      });
    }
  });
}

test('Crown Clash decodes all three arsenal tiers and draws each moving part',async({page})=>{
  await page.goto('/reckoning.html');
  await page.evaluate(()=>{
    for(const style of ['cannon','ufo','swords']){
      for(let tier=1;tier<=3;tier++)AttackCast.warm(style,tier);
    }
  });
  await page.waitForFunction(()=>['cannon','ufo','swords'].every(style=>
    [1,2,3].every(tier=>AttackCast.loaded(style,tier))));
  const valid=await page.evaluate(()=>{
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.canvas.width=320;ctx.canvas.height=240;
    for(let tier=1;tier<=3;tier++){
      for(const style of ['cannon','ufo','swords']){
        const sheet=AttackCast.loaded(style,tier);
        if(sheet.width!==(style==='cannon'?1200:3000)||sheet.height!==(style==='cannon'?312:624))return false;
        const frames=new Set();
        for(let i=0;i<10;i++){
          ctx.clearRect(0,0,320,240);
          if(style==='cannon')AttackCast.artillery(ctx,sheet,160,120,.2,i*2,i*.2,.85,350,tier);
          if(style==='ufo')AttackCast.saucer(ctx,sheet,160,120,1,0,i*43,.8,tier);
          if(style==='swords')AttackCast.sword(ctx,160,120,200,12,0,tier,200,sheet,i/9);
          frames.add(ctx.canvas.toDataURL());
        }
        if(frames.size!==10)return false;
      }
    }
    return true;
  });
  expect(valid).toBe(true);
});

test('Crown Clash loads the rest of the cast on demand and holds one model per showdown', async ({page}) => {
  await page.goto('/reckoning.html');
  const results = await page.evaluate(async () => {
    const styles = ATK_STYLES.filter(s => !['cannon','ufo','swords','fist'].includes(s));
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 120;
    const ctx = canvas.getContext('2d');
    ctx.translate(90,60);
    const results = [];
    for (const style of styles) {
      AttackCast.enter(style,1);
      AttackCast.warm(style,1);
      AttackCast.warm(style,3);
      for (let i=0;i<250 && !AttackCast.loaded(style,1);i++) {
        await new Promise(resolve => setTimeout(resolve,20));
      }
      if (!AttackCast.loaded(style,1)) throw Error(style+' failed to decode');
      // A slow decode cannot switch models halfway through a strike.
      if (AttackCast.frame(ctx,style,0,180)) throw Error(style+' swapped mid-strike');
      AttackCast.enter(style,3);
      const poses = new Set();
      for (let i=0;i<8;i++) {
        ctx.clearRect(-90,-60,180,120);
        if (!AttackCast.frame(ctx,style,i,180)) throw Error(style+' unavailable');
        const pixels=ctx.getImageData(0,0,180,120).data;
        if (!pixels.some((v,j)=>j%4===3 && v>128)) throw Error(style+' empty pose '+i);
        poses.add(canvas.toDataURL());
      }
      if (style==='ninja') {
        const sheet=AttackCast.loaded(style,3);
        if (sheet.width!==3072 || sheet.height!==1504) throw Error('Missing high resolution Ninja poses');
        const arm=new Set();
        for (let index=0;index<8;index++) {
          ctx.clearRect(-90,-60,180,120);
          AttackCast.frame(ctx,style,index,180,0,0,1);
          const pixels=ctx.getImageData(0,0,180,120).data;
          if (!pixels.some((v,j)=>j%4===3 && v>128)) throw Error('Empty throwing pose '+index);
          arm.add(canvas.toDataURL());
        }
        if (arm.size!==8) throw Error('Duplicate throwing poses');
      }
      if (poses.size<4) throw Error(style+' missing motion');
      results.push(style);
    }
    return results;
  });
  expect(results).toHaveLength(14);
});

test('all seven Crown creatures animate solid meshes in the table renderer', async ({ page }) => {
  await page.goto('/reckoning.html');
  const results = await page.evaluate(async () => {
    const { prepare } = await import('/models/crown/beasts.js?v=11');
    const canvas = document.createElement('canvas');
    canvas.width = 600; canvas.height = 400;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.translate(300,200);
    const results = {};
    for (const style of ['dragon','eagle','wolf','kitsune','kraken','shark','ninja']) {
      const rig = await prepare(style,3);
      let depth = 0;
      rig.root.traverse(part => {
        if (!part.geometry) return;
        part.geometry.computeBoundingBox();
        const box = part.geometry.boundingBox;
        depth = Math.max(depth, box.max.z - box.min.z);
      });
      const capture = phase => {
        g.clearRect(-300,-200,600,400);
        if (!rig.draw(g,{t:phase*210,flap:phase,stride:phase,bite:phase,cast:phase,
          rise:1,reach:phase,squeeze:phase,x:140,y:60})) throw Error(style);
        return g.getImageData(0,0,600,400).data;
      };
      const a = capture(0), b = capture(1);
      let opaque = 0, changed = 0;
      for (let i=3;i<a.length;i+=4) {
        if (a[i]>200) opaque++;
        if (Math.abs(a[i]-b[i])>100) changed++;
      }
      results[style] = depth>25 && opaque>3000 && changed>500;
    }
    return results;
  });
  expect(results).toEqual({dragon:true,eagle:true,wolf:true,kitsune:true,kraken:true,shark:true,ninja:true});
});
