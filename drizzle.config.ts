// Drizzle Kit の設定。スキーマ定義(src/db/schema.ts)からマイグレーション(drizzle/)を生成する
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
