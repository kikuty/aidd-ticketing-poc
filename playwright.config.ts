import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${port}`,
    launchOptions: {
      // Chromium をあらかじめ導入した環境では、その実行ファイルを指定できる(未指定の場合は Playwright の既定)
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm start",
    url: `http://localhost:${port}`,
    // SESSION_SECRET はリポジトリに値を置かず、実行のたびに乱数で生成する(REQ-106)
    env: { PORT: String(port), SESSION_SECRET: randomBytes(32).toString("hex") },
    reuseExistingServer: !process.env.CI,
  },
});
