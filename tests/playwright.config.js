// @ts-check
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1, // the prototype is a free Vercel deployment; keep load gentle
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.SPORTSPHERE_URL || 'https://sportsphere-liard.vercel.app/',
    actionTimeout: 8_000,
    navigationTimeout: 30_000,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-phone', use: { ...devices['Pixel 7'] } },
    // Firefox is opt-in (FIREFOX=1): on GitHub's runners it sometimes cannot load
    // the Vercel site at all, which makes CI flaky without saying anything about SportSphere.
    ...(process.env.FIREFOX ? [{ name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } }] : []),
  ],
});
