import { defineConfig, devices } from '@playwright/test'

// Sous Windows, chercher « localhost » prend parfois plusieurs secondes.
const url = 'http://127.0.0.1:4174'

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
  webServer: [
    { command: 'npm run preview', url, reuseExistingServer: false },
    {
      command: 'dotnet run --project api/MasterPiano.Api',
      url: 'http://127.0.0.1:5288/api/health',
      reuseExistingServer: false,
      timeout: 120_000,
      env: { Limits__CodesPerAddress: '10000', Limits__AttemptsPerAddress: '10000', Limits__CodesPerDay: '10000' },
    },
  ],
})
