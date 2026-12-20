import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // server.ts は起動の処理だけであり、E2E テストで確認する
      exclude: ["src/server.ts"],
      // DS-930 1.6.5 表12 の設定例。重要なモジュールの 90% は、該当するモジュールの追加時に設定する
      thresholds: { branches: 80 },
    },
  },
});
