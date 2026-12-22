// 受入基準とテストの対応表を作る(Issue #40、DS-930 2.2.4)。
// 受入基準の ID(REQ-000-0)ごとに、テストケース一覧で対応するテストケースと、テストの名前・本文にその ID 又は
// テストケースの ID を含むテストのファイルを示す。自動テストのない受入基準は、テストケースの確認方法を示す。
// 使い方:node scripts/trace-acceptance.mjs(Markdown の表を標準出力に出す。対応のない受入基準があれば終了コード1)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (path) => readFileSync(path, "utf8");
const criteria = [...read("docs/requirements/acceptance-criteria.md").matchAll(/^\| (REQ-\d+-\d+) \|/gm)].map((m) => m[1]);
// 表の列は「ID | 受入基準 | 観点 | 入力 | 期待結果 | 確認方法」。確認方法の列のない表(単体テストの章)もある
const cases = read("docs/design/test-cases.md")
  .split("\n")
  .filter((line) => /^\| TC-\d{3} \|/.test(line))
  .map((line) => {
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    return { id: cells[0], requirements: cells[1], method: cells.length >= 6 ? cells[5] : "単体" };
  });

const testFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? testFiles(join(dir, e.name)) : /\.(ts|tsx|sh)$/.test(e.name) ? [join(dir, e.name)] : [],
  );
const sources = [...testFiles("tests"), "scripts/smoke-container.sh"].map((path) => ({ path, text: read(path) }));
const mentions = (id) => sources.filter((s) => new RegExp(`${id}(?!\\d)`).test(s.text)).map((s) => s.path);

let missing = 0;
console.log("| 受入基準 | テストケース | テストのファイル |");
console.log("|---|---|---|");
for (const criterion of criteria) {
  const related = cases.filter((c) => new RegExp(`${criterion}(?!\\d)`).test(c.requirements));
  const files = [...new Set([...mentions(criterion), ...related.flatMap((c) => mentions(c.id))])].sort();
  const others = related.filter((c) => mentions(c.id).length === 0).map((c) => `${c.id}:${c.method}`);
  if (files.length === 0 && others.length === 0) missing += 1;
  const shown = [...files.map((f) => f.replace(/^tests\//, "")), ...others].join("<br>") || "(なし)";
  console.log(`| ${criterion} | ${related.map((c) => c.id).join("、") || "―"} | ${shown} |`);
}
console.log(`\n受入基準 ${criteria.length}件、対応のないもの ${missing}件`);
process.exitCode = missing === 0 ? 0 : 1;
