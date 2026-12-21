const { defineConfig } = require('@playwright/test');
// Random Last Train carriage events would make scripted journeys unpredictable.
process.env.LAST_TRAIN_EVENTS = 'off';
process.env.LAST_TRAIN_AUTO_SHUFFLE = 'off';
module.exports = defineConfig({
  testDir: './tests/browser',
  timeout: 120000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    browserName: 'chromium',
    channel: process.env.CHROMIUM_CHANNEL || undefined,
    // CI runners have no GPU. Current Chrome only falls back to its software WebGL (SwiftShader) when told to,
    // and the 3D battle avatars need WebGL; without it they quietly show the flat portraits instead.
    launchOptions: {
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
    },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: { command: 'node tools/serve.js', url: 'http://127.0.0.1:3000', reuseExistingServer: false },
});
