const { defineConfig, devices } = require('@playwright/test')
const baseURL = 'https://127.0.0.1:8443'
module.exports = defineConfig({
  testDir: './tests',
  reporter: [['list'], ['html', { open: 'never' }]],
  workers: 2,
  use: { actionTimeout: 6000, baseURL, ignoreHTTPSErrors: true, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'python3 tests/server.py', url: baseURL, ignoreHTTPSErrors: true },
  projects: [
    ...['chromium','firefox','webkit'].map(browserName => ({name: browserName, use: {browserName}})),
    {name: 'iPhone 13', use: {...devices['iPhone 13'], browserName: 'webkit'}}
  ]
})
