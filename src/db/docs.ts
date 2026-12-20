// テーブル定義書・ER 図の生成(企画書5章、データモデル 1章)
// マイグレーションを正本とし、drizzle-kit が drizzle/meta/ に出力する最新のスナップショットから生成する
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DESCRIPTIONS } from "./docs-descriptions.js";

export const DB_DOCS_PATH = "docs/design/db-schema.md";

// スナップショットのうち、生成に用いる項目
export interface SnapshotColumn {
  name: string;
  type: string;
  primaryKey: boolean;
  notNull: boolean;
}
export interface SnapshotTable {
  name: string;
  columns: Record<string, SnapshotColumn>;
  indexes: Record<string, { name: string; columns: string[]; isUnique: boolean }>;
  foreignKeys: Record<
    string,
    { name: string; tableFrom: string; tableTo: string; columnsFrom: string[]; columnsTo: string[]; onDelete?: string; onUpdate?: string }
  >;
  checkConstraints: Record<string, { name: string; value: string }>;
  compositePrimaryKeys?: Record<string, { name: string; columns: string[] }>;
  uniqueConstraints?: Record<string, { name: string; columns: string[] }>;
}
export interface Snapshot {
  tables: Record<string, SnapshotTable>;
}
// 表ごとの名称(日本語)と列の意味。オブジェクトの順序を掲載順とする
export type Descriptions = Record<string, { label: string; columns: Record<string, string> }>;

// 説明の抜け・余分を検出する。スキーマを変更して説明を更新し忘れた場合に、生成を止める
function assertDescribed(snapshot: Snapshot, descriptions: Descriptions): void {
  for (const [tableName, table] of Object.entries(snapshot.tables)) {
    const described = descriptions[tableName];
    if (!described) throw new Error(`説明がありません:${tableName}`);
    for (const columnName of Object.keys(table.columns)) {
      if (!(columnName in described.columns)) throw new Error(`説明がありません:${tableName}.${columnName}`);
    }
    for (const columnName of Object.keys(described.columns)) {
      if (!(columnName in table.columns)) throw new Error(`スキーマにない説明があります:${tableName}.${columnName}`);
    }
  }
  for (const tableName of Object.keys(descriptions)) {
    if (!(tableName in snapshot.tables)) throw new Error(`スキーマにない説明があります:${tableName}`);
  }
}

// 表のセルを崩す | と改行、HTML として解釈されうる < を置き換える
const cell = (text: string) => text.replaceAll("|", "\\|").replaceAll("\n", " ").replaceAll("<", "&lt;");

// CHECK 制約の式から、表名の修飾と識別子の引用符を除く(文字列の値は単引用符のため残る)
const readableCheck = (table: string, value: string) => value.replaceAll(`"${table}".`, "").replace(/"(\w+)"/g, "$1");

const foreignKeyOf = (table: SnapshotTable, column: string) =>
  Object.values(table.foreignKeys).find((fk) => fk.columnsFrom.length === 1 && fk.columnsFrom[0] === column);

const isPrimaryKey = (table: SnapshotTable, column: string) =>
  table.columns[column]?.primaryKey === true ||
  Object.values(table.compositePrimaryKeys ?? {}).some((pk) => pk.columns.includes(column));

const isForeignKeyColumn = (table: SnapshotTable, column: string) =>
  Object.values(table.foreignKeys).some((fk) => fk.columnsFrom.includes(column));

const onDeleteText = (onDelete?: string) => (onDelete && onDelete !== "no action" ? `(ON DELETE ${onDelete.toUpperCase()})` : "");

const isUniqueColumn = (table: SnapshotTable, column: string) =>
  Object.values(table.indexes).some((index) => index.isUnique && index.columns.length === 1 && index.columns[0] === column);

function renderErDiagram(snapshot: Snapshot, order: string[]): string {
  const lines = ["```mermaid", "erDiagram"];
  for (const tableName of order) {
    const table = snapshot.tables[tableName]!;
    lines.push(`  ${tableName} {`);
    for (const column of Object.values(table.columns)) {
      const keys = [
        isPrimaryKey(table, column.name) && "PK",
        isForeignKeyColumn(table, column.name) && "FK",
        isUniqueColumn(table, column.name) && "UK",
      ];
      const keyText = keys.filter(Boolean).join(", ");
      lines.push(`    ${column.type} ${column.name}${keyText ? ` ${keyText}` : ""}`);
    }
    lines.push("  }");
  }
  for (const tableName of order) {
    const table = snapshot.tables[tableName]!;
    for (const fk of Object.values(table.foreignKeys)) {
      const required = fk.columnsFrom.every((column) => table.columns[column]?.notNull);
      lines.push(`  ${fk.tableTo} ${required ? "||" : "|o"}--o{ ${fk.tableFrom} : "${fk.columnsFrom.join(", ")}"`);
    }
  }
  lines.push("```");
  return lines.join("\n");
}

function renderTable(table: SnapshotTable, label: string, columns: Record<string, string>, number: number): string {
  const lines = [`### 2.${number} ${table.name}(${label})`, "", "| 列 | 型 | NULL | キー | 意味 |", "|---|---|---|---|---|"];
  for (const column of Object.values(table.columns)) {
    const fk = foreignKeyOf(table, column.name);
    const keys = [
      isPrimaryKey(table, column.name) ? "PK" : "",
      isUniqueColumn(table, column.name) ? "UK" : "",
      fk ? `FK → ${fk.tableTo}.${fk.columnsTo.join(", ")}${onDeleteText(fk.onDelete)}` : "",
    ];
    const row = [column.name, column.type.toUpperCase(), column.notNull ? "NOT NULL" : "NULL 可", keys.filter(Boolean).join("、"), columns[column.name]!];
    lines.push(`| ${row.map(cell).join(" | ")} |`);
  }
  // 複数の列からなる主キー・一意制約・外部キーは、列ごとのキーでは表しきれないため、ここに示す
  const constraints = [
    ...Object.values(table.compositePrimaryKeys ?? {}).map((pk) => [pk.name, "PRIMARY KEY", `(${pk.columns.join(", ")})`]),
    ...Object.values(table.uniqueConstraints ?? {}).map((unique) => [unique.name, "UNIQUE", `(${unique.columns.join(", ")})`]),
    ...Object.values(table.foreignKeys)
      .filter((fk) => fk.columnsFrom.length > 1)
      .map((fk) => [
        fk.name,
        "FOREIGN KEY",
        `(${fk.columnsFrom.join(", ")}) → ${fk.tableTo}(${fk.columnsTo.join(", ")})${onDeleteText(fk.onDelete)}`,
      ]),
    ...Object.values(table.indexes).map((index) => [index.name, index.isUnique ? "UNIQUE" : "INDEX", `(${index.columns.join(", ")})`]),
    ...Object.values(table.checkConstraints).map((check) => [check.name, "CHECK", readableCheck(table.name, check.value)]),
  ];
  lines.push("");
  if (constraints.length === 0) {
    lines.push("制約・索引:主キー・外部キーのほかはなし。");
  } else {
    lines.push("| 制約・索引 | 種類 | 内容 |", "|---|---|---|", ...constraints.map((row) => `| ${row.map(cell).join(" | ")} |`));
  }
  return lines.join("\n");
}

export function renderDbDocs(snapshot: Snapshot, descriptions: Descriptions, source: { file: string; tag: string }): string {
  assertDescribed(snapshot, descriptions);
  const order = Object.keys(descriptions);
  const tables = order.map((name, i) => {
    const { label, columns } = descriptions[name]!;
    return renderTable(snapshot.tables[name]!, label, columns, i + 1);
  });
  return [
    "# テーブル定義書・ER 図",
    "",
    "> 本書は自動生成した文書であり、手で編集しない。スキーマ定義(src/db/schema.ts)を変更し、マイグレーションを生成した後に、`npm run db:docs` で再生成する。列の意味は src/db/docs-descriptions.ts に記載する。本書が最新のマイグレーションと一致することは、単体テストで確認する。",
    "",
    `生成元:${source.file}(マイグレーション ${source.tag})`,
    "",
    "## 1. ER 図",
    "",
    renderErDiagram(snapshot, order),
    "",
    "`||--o{` は、子の表の外部キーが NOT NULL の関係(子は必ず親を1つ持つ)を表す。`|o--o{` は、外部キーが NULL 可の関係(子は親を持たなくてもよい)を表す。親から見た子の件数は、外部キーからは定まらないため、いずれも0件以上として表す。関係の名前は外部キーの列名とする。",
    "",
    "## 2. テーブル定義",
    "",
    "型・NULL・キーはマイグレーションの定義のとおりである。PK は主キー、UK は一意制約、FK は外部キーを表す。",
    "",
    tables.join("\n\n"),
    "",
  ].join("\n");
}

// ジャーナル(meta/_journal.json)の最後の項目のスナップショットを、最新とする
export function latestSnapshot(migrationsDir: string): { file: string; tag: string } {
  const journal = JSON.parse(readFileSync(join(migrationsDir, "meta", "_journal.json"), "utf8")) as {
    entries: { idx: number; tag: string }[];
  };
  const last = journal.entries.at(-1);
  if (!last) throw new Error("マイグレーションがありません");
  return { file: join(migrationsDir, "meta", `${String(last.idx).padStart(4, "0")}_snapshot.json`), tag: last.tag };
}

export function generateDbDocs(migrationsDir: string): string {
  const latest = latestSnapshot(migrationsDir);
  const snapshot = JSON.parse(readFileSync(latest.file, "utf8")) as Snapshot;
  return renderDbDocs(snapshot, DESCRIPTIONS, { file: latest.file.replaceAll("\\", "/"), tag: latest.tag });
}
