const { defineConfig } = require('@playwright/test');
// Many specs call the game rules in their own process. Private games stay covered by tests/game-access.js.
require('./tests/all-games-fixture');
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
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: { command: "node --require ./tests/vault-http-fixture.js tools/serve.js", url: 'http://127.0.0.1:3000', reuseExistingServer: false },
});
