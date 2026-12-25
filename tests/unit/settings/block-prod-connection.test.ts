import { spawnSync } from "node:child_process";
import { describe, expect, test } from "vitest";

// Claude Code のフック(.claude/hooks/block-prod-connection.sh)の判定を確かめる。
// 終了コード 2 は実行を止め、0 は通常の権限ルールの評価に進む
const HOOK = ".claude/hooks/block-prod-connection.sh";

function run(input: string): number | null {
  return spawnSync("bash", [HOOK], { input }).status;
}

function runCommand(command: string): number | null {
  return run(JSON.stringify({ tool_name: "Bash", tool_input: { command } }));
}

// bash と jq を前提とするため、ネイティブの Windows では実行しない
describe.skipIf(process.platform === "win32")("本番環境への接続を止めるフック", () => {
  test.each([
    "kubectl --context prod get pods",
    "kubectl --context=prod-cluster get pods",
    "kubectl -n production get pods",
    "psql -h db.prod.example.jp",
    "psql -h prod-db.example.jp",
    "psql -h db-prod.example.jp",
    "NODE_ENV=production psql -h prod-db.example.jp",
  ])("止める: %s", (command) => {
    expect(runCommand(command)).toBe(2);
  });

  test.each([
    "npm run test",
    "NODE_ENV=production npm run build",
    "cat src/domain/product.ts",
    "git add .claude/hooks/block-prod-connection.sh",
  ])("止めない: %s", (command) => {
    expect(runCommand(command)).toBe(0);
  });

  test("入力を解析できない場合は止める", () => {
    expect(run("not json")).toBe(2);
  });
});
