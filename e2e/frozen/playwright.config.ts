// Generated from a passed walk. Never edit to make it pass. Re-freeze from a new passed walk.
import { defineConfig } from '@playwright/test';

// Frozen walks only. No retries: a replay that fails is a real failure, never a flake to retry past.
export default defineConfig({
  testDir: '.',
  // Not *.spec.ts: Vitest's and Jest's default patterns would pick a replay up as a unit test.
  testMatch: '*.replay.ts',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: { browserName: 'chromium', serviceWorkers: 'block' },
  webServer: {
    command: "npm run build && npm run start",
    cwd: "../..",
    url: "http://localhost:3100",
    env: { PORT: "3100" },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
