// 仮の実装:関数の署名だけを持ち、誤った値を返す
export const DB_DOCS_PATH = "docs/design/db-schema.md";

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
}
export interface Snapshot {
  tables: Record<string, SnapshotTable>;
}
export type Descriptions = Record<string, { label: string; columns: Record<string, string> }>;

export function renderDbDocs(_snapshot: Snapshot, _descriptions: Descriptions, _source: { file: string; tag: string }): string {
  return "";
}

export function latestSnapshot(migrationsDir: string): { file: string; tag: string } {
  return { file: `${migrationsDir}/meta/0000_snapshot.json`, tag: "0000_init" };
}

export function generateDbDocs(_migrationsDir: string): string {
  return "(仮)";
}
