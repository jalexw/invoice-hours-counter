import { defineConfig, devices } from "@playwright/test";

const PORT = 3461;

/**
 * Browser smoke tests for the web app. Run against a production build:
 *
 *   bun run web:build && bun run test:e2e
 *
 * Files are named `*.e2e.ts` (not `*.spec.ts`) so `bun test` doesn't pick
 * them up.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          // Optional: use an already-installed Chromium instead of the one
          // `playwright install` downloads.
          executablePath:
            process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
        },
      },
    },
  ],
  webServer: {
    command: "bun run web:start",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
