const { defineConfig } = require('@playwright/test');

const port = 8788;

module.exports = defineConfig({
  testDir: '.',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // Chromium by default; BROWSER=firefox or BROWSER=webkit runs the same tests there.
  use: { baseURL: `http://localhost:${port}`, browserName: process.env.BROWSER || 'chromium' },
  // Cloudflare's local Pages emulator applies _headers, _redirects and 404.html.
  webServer: {
    command: `npx wrangler pages dev .. --port ${port} --compatibility-date 2026-01-01`,
    url: `http://localhost:${port}`,
    env: { WRANGLER_SEND_METRICS: 'false' },
    reuseExistingServer: false,
    timeout: 60000,
  },
});
