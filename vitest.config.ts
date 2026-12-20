import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // server.ts は起動の処理だけであり、E2E テストで確認する。コマンド(*-cli.ts)は呼び出しの処理だけである
      exclude: ["src/server.ts", "src/db/init-cli.ts", "src/db/docs-cli.ts"],
      // DS-930 1.6.5 表12 の設定例。重要なモジュール(ドメイン、認証、購入の確定)は 90% とし、追加時に設定する
      thresholds: {
        branches: 80,
        "src/domain/**": { branches: 90 },
        "src/auth/**": { branches: 90 },
      },
    },
  },
});
