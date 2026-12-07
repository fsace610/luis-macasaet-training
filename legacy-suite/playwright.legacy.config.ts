import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Inherited suite for Day 6. Run: npx playwright test -c legacy-suite/playwright.legacy.config.ts
const root = path.join(__dirname, '..');
process.loadEnvFile(path.join(root, fs.existsSync(path.join(root, '.env')) ? '.env' : 'env.example'));

export default defineConfig({
  testDir: './tests',
  reporter: [['list'], ['html', { outputFolder: '../playwright-report-legacy', open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:4200',
    testIdAttribute: 'data-test',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testDir: '../tests', testMatch: /auth\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
  ],
});
