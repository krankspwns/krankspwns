const { test, expect } = require('@playwright/test');

// Keep Google's account chooser and all identities outside the test environment.
const googleStub = `
  window.attempts = [];
  window.google = {accounts:{id:{
    initialize(options) { window.attempts.push(options); },
    renderButton(container, options) {
      const button = document.createElement('button');
      button.onclick = options.click_listener;
      button.textContent = 'Continue with Google';
      container.append(button);
    }
  }}};
`;

async function setup(page, { blockFirst = false, rejectFirst = false } = {}) {
  let loads = 0, nonces = 0;
  const logins = [];
  await page.route('https://accounts.google.com/gsi/client', route =>
    ++loads === 1 && blockFirst ? route.abort() : route.fulfill({contentType:'application/javascript', body:googleStub}));
  await page.route('**/api/platform', async route => {
    const body = route.request().postDataJSON();
    if (!body) return route.fulfill({json:{config:{enabled:true,google:'example',consentVersion:3},account:null}});
    if (body.action === 'nonce') return route.fulfill({json:{nonce:'test-'+ ++nonces}});
    if (body.action === 'login') {
      logins.push(body);
      if (rejectFirst && logins.length === 1) return route.fulfill({status:401,json:{error:'Sign-in expired.'}});
      return route.fulfill({json:{account:{nick:'Player',provider:'google',pts:10,eq:{av:'cat'}}}});
    }
    return route.abort();
  });
  await page.goto('/?games=1');
  await page.waitForFunction(() => window.Platform?.accountReady());
  await page.getByRole('button',{name:'Profile',exact:true}).click();
  await page.getByRole('button',{name:'Sign In with Google or Apple'}).click();
  return logins;
}

async function consent(page) {
  await page.check('#pf-c1');
  await page.check('#pf-c2');
}

test('Chrome chooser with no response can switch to popup and reject stale callbacks', async ({page}) => {
  await page.addInitScript(() => { window.IdentityCredential ||= class {}; });
  const logins = await setup(page);
  const google = page.getByText('Continue with Google', {exact:true});
  await expect(google).toBeVisible();
  await page.evaluate(() => attempts[0].callback({credential:'no-consent'}));
  await consent(page);
  await google.click();
  await expect(page.getByText(/Choose your Google account/)).toBeVisible();
  await page.getByRole('button',{name:/Try popup mode/}).click();
  await expect(page.locator('.pf-login-retry')).toContainText('browser chooser');
  expect(await page.evaluate(() => attempts.map(a => a.use_fedcm_for_button))).toEqual([true,false]);
  await page.evaluate(() => {
    attempts[0].callback({credential:'stale'});
    attempts[1].callback({credential:'current'});
    attempts[1].callback({credential:'duplicate'});
  });
  await expect(page.locator('body')).toHaveClass(/pf-signed-in/);
  expect(logins).toHaveLength(1);
  expect(logins[0]).toMatchObject({idToken:'current',nonce:'test-2',consent:{accepted:true,age:true,version:3}});
});

test('blocked Google library can load on retry without refreshing the game', async ({page}) => {
  await setup(page, {blockFirst:true});
  await expect(page.locator('.pf-err')).toContainText('couldn’t load');
  await page.getByRole('button',{name:'Retry sign-in'}).click();
  await expect(page.getByText('Continue with Google', {exact:true})).toBeVisible();
  await expect(page.locator('.pf-providers')).toHaveAttribute('aria-disabled','true');
  await consent(page);
  await expect(page.locator('.pf-providers')).toHaveAttribute('aria-disabled','false');
});

test('failed verification clears spinner and renews the sign-in code', async ({page}) => {
  const logins = await setup(page, {rejectFirst:true});
  await consent(page);
  await page.getByText('Continue with Google', {exact:true}).click();
  await page.evaluate(() => attempts[0].callback({credential:'expired'}));
  await expect(page.locator('.pf-busy')).toHaveCount(0);
  await expect(page.locator('.pf-err')).toHaveText('Sign-in expired.');
  await page.waitForFunction(() => attempts.length === 2);
  await page.evaluate(() => attempts[1].callback({credential:'new'}));
  await expect(page.locator('body')).toHaveClass(/pf-signed-in/);
  expect(logins.map(l => l.nonce)).toEqual(['test-1','test-2']);
});

test('a stalled server cannot leave the sign-in spinner open indefinitely', async ({page}) => {
  await setup(page);
  await consent(page);
  await page.getByText('Continue with Google',{exact:true}).click();
  await page.evaluate(() => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = ms => timeout(ms === 20000 ? 100 : ms);
  });
  await page.route('**/api/platform', route => {
    if (route.request().postDataJSON()?.action === 'login') return;
    return route.fallback();
  });
  await page.evaluate(() => attempts[0].callback({credential:'stalled'}));
  await expect(page.locator('.pf-err')).toContainText('timed out');
  await expect(page.locator('.pf-busy')).toHaveCount(0);
  await page.waitForFunction(() => attempts.length === 2);
});

for (const mode of ['automatic return', 'unmarked iPhone', 'native signal', 'window link', 'manual fallback']) test('Expo Go sign-in with ' + mode, async ({browser,baseURL}) => {
  const automatic = mode !== 'manual fallback';
  const app = await browser.newContext({baseURL,viewport:{width:390,height:844},
    userAgent:mode === 'automatic return' ? 'GameRoomMobile/2' : mode === 'native signal' ? 'Example' : 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'});
  const phone = await browser.newContext({baseURL,viewport:{width:390,height:844}});
  try {
    const game = await app.newPage();
    const external = await phone.newPage();
    const config = {enabled:true,google:'test',consentVersion:3};
    const requests = [];
    for (const page of [game, external]) {
      await page.route('**/api/platform', route => {
        const body = route.request().postDataJSON();
        if (!body) return route.fulfill({json:{config,account:null}});
        requests.push([page === game ? 'app' : 'browser',body]);
        if (body.action === 'beginAppGoogle') return route.fulfill({json:{ready:true}});
        if (body.action === 'appGoogleButton') return route.fulfill({json:body.idToken ?
          {url:'krankspwns://auth/complete#state='+body.challenge+'&code=only-a-test-code'} : {nonce:'phone',clientId:'test'}});
        if (body.action === 'nonce') return route.fulfill({json:{nonce:'phone'}});
        if (body.action === 'appLogin') return route.fulfill({json:{code:'only-a-test-code'}});
        if (body.action === 'redeemAppCode') return route.fulfill({json:{account:{nick:'Test',pts:10,eq:{av:'cat'}}}});
        return route.abort();
      });
    }
    await external.route('https://accounts.google.com/gsi/client', route =>
      route.fulfill({contentType:'application/javascript',body:googleStub}));
    if (automatic) await game.addInitScript(mode => {
      const bridge = {postMessage: data => window.messageToApp = data};
      if (mode === 'window link') {
        window.gameRoomAuth = 3;
      } else if (mode === 'native signal') {
        window.gameRoomAuth = true;
        window.webkit = {messageHandlers:{ReactNativeWebView:bridge}};
      } else window.ReactNativeWebView = bridge;
    }, mode);
    await game.goto('/?games=1');
    await game.waitForFunction(() => window.Platform?.accountReady());
    await game.getByRole('button',{name:'Profile',exact:true}).click();
    await game.getByRole('button',{name:'Sign In with Google or Apple'}).click();
    let state;
    const native = require('../../mobile/navigation');
    if (automatic) {
      await expect(game.getByText('Join the Game Room')).toBeVisible();
      expect(requests).toHaveLength(0);
      await consent(game);
      await game.getByText('Continue with Google',{exact:true}).click();
      const fallback = game.getByText('Use a code instead', {exact:true});
      let request;
      if (mode === 'window link') {
        const link = game.getByRole('link',{name:'Open sign-in sheet'});
        await expect(link).toHaveAttribute('target','_blank');
        await expect(fallback).toBeHidden();
        const first = native.signInLink(new URL(await link.getAttribute('href'),native.home).href);
        await game.evaluate(state => window.dispatchEvent(new CustomEvent('game-room-auth',{detail:{state}})),first.state);
        await expect(fallback).toBeVisible();
        await game.getByRole('button',{name:'Try again'}).click();
        await expect(link).toBeVisible();
        const url = new URL(await link.getAttribute('href'),native.home);
        request = native.signInLink(url.href);
        await expect(game.getByText('Try again')).toBeHidden();
      } else {
        await game.waitForFunction(() => window.messageToApp);
        request = native.signInRequest(native.home, await game.evaluate(() => window.messageToApp));
      }
      await expect(fallback).toBeHidden();
      if (mode === 'automatic return') {
        const dialog = game.getByRole('dialog',{name:'Sign in'});
        for (const viewport of [{width:390,height:844},{width:844,height:390}]) {
          await game.setViewportSize(viewport);
          await expect(dialog.getByRole('status')).toHaveCSS('text-align','center');
          for (const part of [dialog, dialog.locator('.pf-spin'), dialog.getByRole('heading')]) {
            const box = await part.boundingBox();
            expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(1);
          }
          const box = await dialog.boundingBox();
          expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(1);
        }
      }
      state = request.state;
      await external.addInitScript(() => {
        navigation.addEventListener("navigate", event => {
          if (event.destination.url.startsWith("krankspwns:")) {
            window.returnUrl = event.destination.url;
            event.preventDefault();
          }
        });
      });
      await external.route('**/?games=1&appLogin=auto&challenge=*', route =>
        route.fulfill({status:302,headers:{Location:'/google-button.html#'+state}}));
      await external.goto(request.url.slice(native.home.length-1));
      await expect(external.locator('.arcade, .pf-consent')).toHaveCount(0);
    } else {
      await expect(game.getByText('Update the mobile app')).toBeVisible();
      await expect(game.getByLabel('Sign-in code',{exact:true})).toHaveCount(0);
      await game.getByRole('button',{name:'Use a code instead'}).click();
      const link = game.getByRole('link',{name:/Open sign-in in browser/});
      await expect(link).toHaveAttribute('target','_blank');
      await external.goto(await link.getAttribute('href'));
    }
    await expect(game.locator('script[src*="accounts.google.com"]')).toHaveCount(0);
    if (!automatic) await consent(external);
    await external.getByText('Continue with Google',{exact:true}).click();
    await external.evaluate(() => attempts[0].callback({credential:'simulated'}));
    if (automatic) {
      const url = await external.getByRole('link',{name:'Return to the game'}).getAttribute('href');
      expect(await external.evaluate(() => window.returnUrl)).toBe(url);
      const code = native.signInResult({type:'success',url}, state);
      expect(code).toBe('only-a-test-code');
      await expect(external.getByText('Copy code')).toHaveCount(0);
      await game.evaluate(detail => {
        const send = value => window.dispatchEvent(new CustomEvent('game-room-auth',{detail:value}));
        send({...detail,state:'unrelated',code:'wrong'});
        send(detail);
        send(detail);
      }, {state,code});
    } else {
      const code = external.getByLabel('Your sign-in code',{exact:true});
      await expect(code).toHaveValue('only-a-test-code');
      await game.getByLabel('Sign-in code',{exact:true}).fill(await code.inputValue());
      await game.getByRole('button',{name:'Finish sign-in'}).click();
    }
    await expect(game.locator('body')).toHaveClass(/pf-signed-in/);
    if (mode === 'window link') expect(requests.shift()[1].action).toBe('beginAppGoogle');
    expect(requests.map(([site,body]) => [site,body.action])).toEqual(automatic ?
      [['app','beginAppGoogle'],['browser','appGoogleButton'],['browser','appGoogleButton'],['app','redeemAppCode']] : [
      ['browser','nonce'],['browser','appLogin'],['app','redeemAppCode']]);
    expect(requests.at(-1)[1].code).toBe('only-a-test-code');
    if (automatic) {
      const verifier = requests.at(-1)[1].verifier;
      expect(require('node:crypto').createHash('sha256').update(verifier).digest('hex')).toBe(state);
      expect(requests[1][1].challenge).toBe(state);
      expect(external.url()).not.toContain(verifier);
    }
    expect(external.url()).not.toContain('only-a-test-code');
  } finally {
    await app.close();
    await phone.close();
  }
});

test('incomplete automatic sign-in link never switches to manual login', async ({page}) => {
  await page.route('**/api/platform', route => route.fulfill({json:{config:{enabled:true,google:'test'}}}));
  await page.goto('/?games=1&appLogin=auto');
  await expect(page.getByText('Sign-in interrupted')).toBeVisible();
  await expect(page.locator('script[src*="accounts.google.com"]')).toHaveCount(0);
});
