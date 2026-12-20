// テーブル定義書・ER 図の生成コマンド(npm run db:docs)。リポジトリの最上位のディレクトリで実行する
import { writeFileSync } from "node:fs";
import { DB_DOCS_PATH, generateDbDocs } from "./docs.js";

writeFileSync(DB_DOCS_PATH, generateDbDocs("drizzle"));
console.log(`テーブル定義書・ER 図を生成しました:${DB_DOCS_PATH}`);
