const { defineConfig, devices } = require('@playwright/test')
// Chromium fetches sw.js outside the page's TLS exception. Trust only the CI key.
const {execSync} = require('node:child_process')
const spki = execSync('openssl x509 -in /tmp/cert.pem -pubkey -noout | openssl pkey -pubin -outform DER | openssl dgst -sha256 -binary | openssl base64 -A').toString().trim()
const baseURL = 'https://127.0.0.1:8443'
module.exports = defineConfig({
  testDir: './tests',
  reporter: [['list'], ['html', { open: 'never' }]],
  workers: 2,
  timeout: 45000,
  use: { actionTimeout: 12000, baseURL, ignoreHTTPSErrors: true, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: { command: 'python3 tests/server.py', url: baseURL, ignoreHTTPSErrors: true },
  projects: [
    {name: 'chromium', use: {browserName: 'chromium', launchOptions: {
      args: ['--ignore-certificate-errors-spki-list='+spki]
    }}},
    ...['firefox','webkit'].map(browserName => ({name: browserName, use: {browserName}})),
    {name: 'iPhone 13', use: {...devices['iPhone 13'], browserName: 'webkit'}}
  ]
})
