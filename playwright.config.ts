import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4174'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: url, trace: 'on-first-retry' },
  projects: [
    { name: 'ordinateur', use: devices['Desktop Chrome'] },
    { name: 'téléphone', use: devices['Pixel 7'] },
  ],
  webServer: { command: 'npm run preview', url, reuseExistingServer: false },
})
