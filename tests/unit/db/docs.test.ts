import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DB_DOCS_PATH, generateDbDocs, latestSnapshot, renderDbDocs, type Descriptions, type Snapshot } from "../../../src/db/docs.js";

// テスト用の小さなスナップショット(drizzle-kit が drizzle/meta/ に出力する形式の一部)
const column = (name: string, type: string, notNull: boolean, primaryKey = false) => ({
  name,
  type,
  primaryKey,
  notNull,
  autoincrement: false,
});

const snapshot: Snapshot = {
  tables: {
    notes: {
      name: "notes",
      columns: {
        id: column("id", "integer", true, true),
        show_id: column("show_id", "integer", false),
        body: column("body", "text", false),
      },
      indexes: {},
      foreignKeys: {
        notes_show_id_shows_id_fk: {
          name: "notes_show_id_shows_id_fk",
          tableFrom: "notes",
          tableTo: "shows",
          columnsFrom: ["show_id"],
          columnsTo: ["id"],
          onDelete: "cascade",
          onUpdate: "no action",
        },
      },
      checkConstraints: {},
    },
    shows: {
      name: "shows",
      columns: {
        id: column("id", "integer", true, true),
        name: column("name", "text", true),
      },
      indexes: {
        shows_name_unique: { name: "shows_name_unique", columns: ["name"], isUnique: true },
      },
      foreignKeys: {},
      checkConstraints: {},
    },
    ticket_types: {
      name: "ticket_types",
      columns: {
        id: column("id", "integer", true, true),
        show_id: column("show_id", "integer", true),
        price: column("price", "integer", true),
      },
      indexes: {
        ticket_types_show_idx: { name: "ticket_types_show_idx", columns: ["show_id", "price"], isUnique: false },
      },
      foreignKeys: {
        ticket_types_show_id_shows_id_fk: {
          name: "ticket_types_show_id_shows_id_fk",
          tableFrom: "ticket_types",
          tableTo: "shows",
          columnsFrom: ["show_id"],
          columnsTo: ["id"],
          onDelete: "no action",
          onUpdate: "no action",
        },
      },
      checkConstraints: {
        ticket_types_price_check: {
          name: "ticket_types_price_check",
          value: `typeof("ticket_types"."price") = 'integer' AND "ticket_types"."price" >= 0`,
        },
      },
    },
  },
};

// 表の順序は、スナップショット(表名の順)ではなく、説明に定めた順とする
const descriptions: Descriptions = {
  shows: { label: "公演", columns: { id: "公演 ID", name: "公演名" } },
  ticket_types: { label: "券種", columns: { id: "券種 ID", show_id: "公演 ID", price: "料金(円)" } },
  notes: { label: "メモ", columns: { id: "メモ ID", show_id: "公演 ID", body: "本文。A|B の形式" } },
};

const source = { file: "drizzle/meta/0003_snapshot.json", tag: "0003_test" };

describe("テーブル定義書・ER 図の生成(企画書5章、データモデル 1章)", () => {
  it("生成元のスナップショットを示し、表を説明に定めた順に、列ごとに型・NULL・キー・意味を示す", () => {
    const docs = renderDbDocs(snapshot, descriptions, source);

    expect(docs).toContain("生成元:drizzle/meta/0003_snapshot.json(マイグレーション 0003_test)");
    const headings = [...docs.matchAll(/^### .+$/gm)].map((m) => m[0]);
    expect(headings).toEqual(["### 2.1 shows(公演)", "### 2.2 ticket_types(券種)", "### 2.3 notes(メモ)"]);
    expect(docs).toContain("| id | INTEGER | NOT NULL | PK | 公演 ID |");
    expect(docs).toContain("| name | TEXT | NOT NULL | UK | 公演名 |");
  });

  it("外部キーの参照先を示し、ON DELETE が指定されていれば併せて示す", () => {
    const docs = renderDbDocs(snapshot, descriptions, source);

    expect(docs).toContain("| show_id | INTEGER | NOT NULL | FK → shows.id | 公演 ID |");
    expect(docs).toContain("| show_id | INTEGER | NULL 可 | FK → shows.id(ON DELETE CASCADE) | 公演 ID |");
  });

  it("制約・索引を列挙し、CHECK 制約の式からは表名と引用符を除く", () => {
    const docs = renderDbDocs(snapshot, descriptions, source);

    expect(docs).toContain("| shows_name_unique | UNIQUE | (name) |");
    expect(docs).toContain("| ticket_types_show_idx | INDEX | (show_id, price) |");
    expect(docs).toContain("| ticket_types_price_check | CHECK | typeof(price) = 'integer' AND price >= 0 |");
  });

  it("表のセルに含まれる | をエスケープする", () => {
    const docs = renderDbDocs(snapshot, descriptions, source);

    expect(docs).toContain("| body | TEXT | NULL 可 |  | 本文。A\\|B の形式 |");
  });

  it("ER 図は列とキーを示し、NOT NULL の外部キーは必須の関係、NULL 可は任意の関係とする", () => {
    const docs = renderDbDocs(snapshot, descriptions, source);

    expect(docs).toContain("```mermaid\nerDiagram\n");
    expect(docs).toContain("  ticket_types {\n    integer id PK\n    integer show_id FK\n    integer price\n  }\n");
    expect(docs).toContain("    text name UK\n");
    expect(docs).toContain('  shows ||--o{ ticket_types : "show_id"\n');
    expect(docs).toContain('  shows |o--o{ notes : "show_id"\n');
  });

  // コードレビューでの指摘による追加:複数の列からなる主キー・一意制約・外部キーも漏らさず示す
  it("複合主キー・表単位の一意制約・複数列の外部キーを、キーと制約・索引に示す", () => {
    const seats: Snapshot = {
      tables: {
        seats: {
          name: "seats",
          columns: { show_id: column("show_id", "integer", true), seat_no: column("seat_no", "integer", true) },
          indexes: {},
          foreignKeys: {
            seats_fk: {
              name: "seats_fk",
              tableFrom: "seats",
              tableTo: "plans",
              columnsFrom: ["show_id", "seat_no"],
              columnsTo: ["show_id", "seat_no"],
              onDelete: "no action",
            },
          },
          checkConstraints: {},
          compositePrimaryKeys: { seats_pk: { name: "seats_pk", columns: ["show_id", "seat_no"] } },
          uniqueConstraints: { seats_unique: { name: "seats_unique", columns: ["seat_no", "show_id"] } },
        },
      },
    };
    const docs = renderDbDocs(seats, { seats: { label: "座席", columns: { show_id: "公演 ID", seat_no: "座席番号" } } }, source);

    expect(docs).toContain("| show_id | INTEGER | NOT NULL | PK | 公演 ID |");
    expect(docs).toContain("    integer seat_no PK, FK\n");
    expect(docs).toContain("| seats_pk | PRIMARY KEY | (show_id, seat_no) |");
    expect(docs).toContain("| seats_unique | UNIQUE | (seat_no, show_id) |");
    expect(docs).toContain("| seats_fk | FOREIGN KEY | (show_id, seat_no) → plans(show_id, seat_no) |");
  });

  it("説明のない表・列、又はスナップショットにない表・列の説明があれば、例外を出す", () => {
    const { notes, ...withoutNotes } = descriptions;
    const missingColumn: Descriptions = { ...descriptions, notes: { ...notes!, columns: { id: "メモ ID", show_id: "公演 ID" } } };
    const extraColumn: Descriptions = { ...descriptions, shows: { label: "公演", columns: { id: "公演 ID", name: "公演名", extra: "余分" } } };

    expect(() => renderDbDocs(snapshot, withoutNotes, source)).toThrow(/notes/);
    expect(() => renderDbDocs(snapshot, missingColumn, source)).toThrow(/notes\.body/);
    expect(() => renderDbDocs(snapshot, extraColumn, source)).toThrow(/shows\.extra/);
  });
});

describe("最新のマイグレーションのスナップショット", () => {
  let dir = "";

  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it("ジャーナルの最後の項目のスナップショットを選ぶ", () => {
    dir = mkdtempSync(join(tmpdir(), "db-docs-"));
    mkdirSync(join(dir, "meta"));
    const entries = [
      { idx: 0, version: "6", when: 1, tag: "0000_init", breakpoints: true },
      { idx: 1, version: "6", when: 2, tag: "0001_next", breakpoints: true },
    ];
    writeFileSync(join(dir, "meta", "_journal.json"), JSON.stringify({ version: "7", dialect: "sqlite", entries }));

    expect(latestSnapshot(dir)).toEqual({ file: join(dir, "meta", "0001_snapshot.json"), tag: "0001_next" });
  });
});

describe("コミットされたテーブル定義書", () => {
  it("最新のスナップショットから生成した内容と一致する(スキーマの変更後に生成し忘れていないこと)", () => {
    const committed = existsSync(DB_DOCS_PATH) ? readFileSync(DB_DOCS_PATH, "utf8") : "";

    expect(committed).toBe(generateDbDocs("drizzle"));
  });
});
