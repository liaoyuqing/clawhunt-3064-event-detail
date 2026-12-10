const { defineConfig, devices } = require('@playwright/test');

const PORT = Number(process.env.E2E_PORT || 4310);
const baseURL = `http://127.0.0.1:${PORT}`;

module.exports = defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'docs/checks/playwright-report.json' }]],
  use: {
    baseURL,
    // 默认有头：交付机只装了完整 Chromium（缺 headless_shell）。装了 headless_shell 的环境可用 PW_HEADLESS=1 切回无头。
    headless: process.env.PW_HEADLESS === '1',
    trace: 'off',
    acceptDownloads: true,
    locale: 'zh-CN',
  },
  webServer: {
    command: 'node node_modules/next/dist/bin/next start -p ' + PORT,
    url: baseURL + '/events/evt-101',
    reuseExistingServer: false,
    timeout: 120_000,
    env: { SITE_DEMO_NOW: process.env.SITE_DEMO_NOW || '2026-12-10T10:00:00+08:00' },
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: '**/mobile.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 960 } },
    },
    {
      name: 'mobile',
      testMatch: '**/mobile.spec.ts',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});