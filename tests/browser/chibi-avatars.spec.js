const { test, expect } = require('@playwright/test');

test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  },
});

test('shop loads only the selected model and returns to the same shop', async ({ page }) => {
  const assets = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/\.glb$|\/vendor\/three-/.test(path)) assets.push(path);
  });
  await page.goto('/hot-joker.html');
  await page.fill('#tk-name', 'Host');
  await page.getByRole('button', { name: 'Create a Room' }).tap();
  await page.locator('.pf-header-shop').tap();
  const fox = page.getByRole('button', { name: 'Preview Fox in 3D' });
  await expect(fox.locator('image')).toHaveAttribute('href', '/avatars/chibi/fox.webp');
  expect(assets).toEqual([]);
  await fox.tap();
  const dialog = page.locator('dialog.pf-model');
  await expect(dialog.locator('canvas')).toBeVisible();
  expect(assets.filter((path) => path.endsWith('.glb'))).toEqual(['/models/avatars/fox.glb']);
  await page.setViewportSize({ width: 844, height: 390 });
  const jump = dialog.getByRole('button', { name: 'Jump' });
  await expect(jump).toBeInViewport();
  await jump.tap();
  await expect(jump).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('button', { name: 'Idle' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(fox).toBeVisible();
});

test('Crown Clash long press keeps the portrait available if the model fails', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sct-av', 'fox'));
  await page.route('**/models/avatars/fox.glb', (route) => route.abort());
  await page.goto('/reckoning.html');
  const avatar = page.locator('.namerow .av');
  await expect(avatar).toHaveAttribute('data-k', 'fox');
  await avatar.hover();
  await page.mouse.down();
  await expect(page.locator('.avbig')).toBeVisible();
  await page.mouse.up();
  await page.locator('.av-view').tap();
  const dialog = page.locator('dialog.pf-model');
  await expect(dialog).toContainText('3D preview unavailable');
  await expect(dialog.locator('.pf-av image')).toHaveAttribute('href', '/avatars/chibi/fox.webp');
  await dialog.getByRole('button', { name: 'Close preview' }).tap();
  await expect(dialog).toHaveCount(0);
  await expect(avatar).toBeVisible();
});
