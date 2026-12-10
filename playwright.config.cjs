const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './playwright-tests/tests',
  testMatch: '**/*.spec.cjs',
  timeout: 60000,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['json', { outputFile: 'reports/results.json' }],
  ],
  use: {
    browserName: 'chromium',
    baseURL: 'http://127.0.0.1:3101',
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  globalTeardown: require.resolve('./playwright-tests/fixtures/cleanup-database.cjs'),
  webServer: {
    command: 'node playwright-tests/fixtures/fixture-server.cjs',
    url: 'http://127.0.0.1:3101/api/hello',
    timeout: 120000,
    reuseExistingServer: false,
  },
});
