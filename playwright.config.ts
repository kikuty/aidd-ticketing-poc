import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  // 購入を確定するテストは、実行中のサーバと共有する DB を初期データの状態に戻すため、1つのワーカーで順に実行する
  workers: 1,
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
    // 起動の前に、E2E 専用の DB を初期データの状態に戻す(npm run db:init と同じ処理)
    command: "npm run build && node dist/db/init-cli.js && npm start",
    url: `http://localhost:${port}`,
    // SESSION_SECRET はリポジトリに値を置かず、実行のたびに乱数で生成する(REQ-106)
    env: { PORT: String(port), SESSION_SECRET: randomBytes(32).toString("hex"), DATABASE_PATH: "data/e2e.db" },
    reuseExistingServer: !process.env.CI,
  },
});
