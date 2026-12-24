# テスト結果の記録

| 項目 | 内容 |
|---|---|
| 版 | 第1.2版 |
| 対応する Issue | #40(テスト11) |
| 根拠 | DS-930 1.7.1 表18、1.7.2 表19、2.4 B ④ |
| 関連文書 | [受入基準](../requirements/acceptance-criteria.md)、[テストケース一覧](../design/test-cases.md)、[ミューテーションテストの結果](mutation-testing.md) |

## 1. 本書の位置付け

テスト工程の成果物(DS-930 1.7.2 表19:テストコード、テストケース一覧、カバレッジレポート)のうち、テストの結果をまとめる。受入基準のすべてが確かめられていることを、受入基準とテストの対応表で示す。自動化しないテスト(手動のテスト、第三者による模擬操作)の手順と結果を記録する。

## 2. 自動テストの結果

| 種類 | 件数 | 結果 | 実行 |
|---|---|---|---|
| 単体・API(Vitest) | 202 | 全件成功 | CI の lint-test ジョブ、手元 |
| E2E(Playwright、Chromium) | 28 | 全件成功 | CI の e2e ジョブ |
| アクセシビリティの機械チェック(axe-core、WCAG 2.1 A・AA) | 3(全6画面) | 違反0件 | CI の e2e ジョブ(#57 で追加。E2E の件数には含めない) |
| コンテナの起動確認(TC-148) | 1 | 成功 | CD の container ジョブ |
| ミューテーションテスト | 403 変異 | スコア 97.21% | 手元([ミューテーションテストの結果](mutation-testing.md)) |

件数・結果は、Issue #25 のプルリクエスト(#52)のマージの時点のものである(アクセシビリティの機械チェックを除く)。

## 3. カバレッジ

npm run test -- --coverage(@vitest/coverage-v8)による。しきい値は vitest.config.ts に設定し、下回る場合は CI が失敗する。

| 対象 | 分岐の網羅率 | しきい値 | 行の網羅率 |
|---|---|---|---|
| 全体 | 96.96%(256/264) | 80% | 98.59% |
| src/domain(ドメインの関数) | 100%(27/27) | 90% | 100% |
| src/auth(認証・セッション) | 100%(48/48) | 90% | 100% |
| src/services/sales.ts(購入の確定) | 94.28%(33/35) | 80% | 100% |

網羅されていない分岐(8件)は、src/app.tsx(HEAD リクエストの扱い等、2件)、src/db/docs.ts(DB の文書の生成、2件)、src/http/log.ts(例外でない値が投げられた場合等、2件)、src/services/sales.ts(行がない場合の扱い等、2件。ミューテーションテストで等価な変異と判断した箇所を含む)である。src/db/schema.ts の行の網羅率(60%)は、外部キーの参照先を返す関数(`.references(() => ...)`)の行であり、テストの実行中に呼ばれないことによる。

## 4. 受入基準とテストの対応表

`node scripts/trace-acceptance.mjs` で作成した(2026年12月25日に再作成し、品質確認(#55)で追加したテストを反映)。受入基準の ID ごとに、テストケース一覧で対応するテストケースと、その ID 又はテストケースの ID を名前・本文に含むテストのファイル(tests/ からの相対パス)を示す。自動テストのないテストケースは、確認方法を示す。

| 受入基準 | テストケース | テストのファイル |
|---|---|---|
| REQ-001-1 | TC-040、TC-041 | e2e/auth.spec.ts<br>unit/routes/login.test.ts |
| REQ-001-2 | TC-042 | unit/routes/login.test.ts |
| REQ-002-1 | TC-043、TC-044 | e2e/auth.spec.ts<br>unit/routes/login.test.ts |
| REQ-002-2 | TC-045 | unit/routes/login.test.ts |
| REQ-002-3 | TC-046 | unit/routes/login.test.ts |
| REQ-003-1 | TC-049、TC-050 | unit/routes/auth-guard.test.ts<br>unit/routes/security.test.ts |
| REQ-003-2 | TC-051 | unit/routes/auth-guard.test.ts<br>unit/routes/security.test.ts |
| REQ-004-1 | TC-052 | unit/routes/auth-guard.test.ts |
| REQ-005-1 | TC-054、TC-138 | e2e/auth.spec.ts<br>e2e/purchase.spec.ts |
| REQ-005-2 | TC-055、TC-056 | e2e/session.spec.ts<br>unit/routes/auth-guard.test.ts |
| REQ-025-1 | TC-057、TC-058 | e2e/session.spec.ts<br>unit/routes/quality-fixes.test.ts<br>unit/routes/security.test.ts |
| REQ-006-1 | TC-059、TC-060 | unit/auth/session.test.ts<br>unit/routes/auth-guard.test.ts<br>TC-060:手動 |
| REQ-006-2 | TC-061 | unit/auth/session.test.ts<br>unit/routes/auth-guard.test.ts |
| REQ-007-1 | TC-070 | e2e/sales.spec.ts<br>unit/routes/sales.test.ts<br>unit/services/sales.test.ts |
| REQ-008-1 | TC-071 | e2e/sales.spec.ts<br>unit/routes/sales.test.ts |
| REQ-008-2 | TC-015、TC-072 | unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-009-1 | TC-007、TC-073、TC-074 | e2e/sales.spec.ts<br>unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-010-1 | TC-014、TC-075 | e2e/sales.spec.ts<br>unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-010-2 | TC-076 | e2e/sales.spec.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-010-3 | TC-016、TC-077、TC-078 | unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-010-4 | TC-079 | unit/routes/purchase-confirm.test.ts |
| REQ-010-5 | TC-080 | unit/routes/purchase-confirm.test.ts |
| REQ-010-6 | TC-081 | unit/routes/purchase-confirm.test.ts |
| REQ-026-1 | TC-085、TC-086 | unit/routes/purchase-confirm.test.ts |
| REQ-026-2 | TC-087 | unit/routes/purchase-commit.test.ts |
| REQ-027-1 | TC-136、TC-137 | e2e/history.spec.ts<br>e2e/session.spec.ts<br>unit/routes/layout.test.ts |
| REQ-022-1 | TC-008、TC-009、TC-010、TC-082 | unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts |
| REQ-022-2 | TC-011、TC-012、TC-013、TC-083、TC-084 | unit/domain/purchase.test.ts<br>unit/routes/purchase-confirm.test.ts<br>unit/routes/sales.test.ts |
| REQ-011-1 | TC-006、TC-100、TC-101 | e2e/purchase.spec.ts<br>unit/domain/purchase.test.ts<br>unit/routes/confirm-page.test.ts |
| REQ-011-2 | TC-102 | e2e/purchase.spec.ts<br>unit/domain/purchase.test.ts |
| REQ-012-1 | TC-103、TC-104 | e2e/commit.spec.ts<br>e2e/purchase.spec.ts<br>unit/routes/confirm-page.test.ts |
| REQ-013-1 | TC-106、TC-107 | e2e/commit.spec.ts<br>unit/routes/purchase-commit.test.ts<br>unit/routes/quality-fixes.test.ts |
| REQ-013-2 | TC-108 | e2e/commit.spec.ts<br>unit/routes/purchase-commit.test.ts |
| REQ-013-3 | TC-109 | unit/routes/history.test.ts<br>unit/routes/purchase-commit.test.ts |
| REQ-014-1 | TC-110、TC-111 | unit/routes/purchase-recheck.test.ts<br>unit/routes/quality-fixes.test.ts |
| REQ-014-2 | TC-112 | e2e/recheck.spec.ts<br>unit/routes/purchase-recheck.test.ts |
| REQ-015-1 | TC-113、TC-114 | unit/routes/purchase-recheck.test.ts |
| REQ-015-2 | TC-115 | unit/routes/purchase-recheck.test.ts |
| REQ-016-1 | TC-116 | e2e/commit.spec.ts |
| REQ-016-2 | TC-117、TC-118 | e2e/commit.spec.ts |
| REQ-016-3 | TC-119 | unit/routes/purchase-commit.test.ts |
| REQ-017-1 | TC-120 | unit/routes/purchase-commit.test.ts |
| REQ-018-1 | TC-121 | e2e/commit.spec.ts<br>unit/routes/purchase-commit.test.ts |
| REQ-019-1 | TC-130、TC-131 | e2e/history.spec.ts<br>unit/routes/history.test.ts |
| REQ-019-2 | TC-132、TC-133 | e2e/history.spec.ts<br>unit/routes/history.test.ts |
| REQ-020-1 | TC-037、TC-134 | unit/routes/history.test.ts<br>unit/services/history.test.ts |
| REQ-020-2 | TC-135 | unit/routes/history.test.ts |
| REQ-021-1 | TC-001、TC-002、TC-003 | unit/domain/format.test.ts |
| REQ-023-1 | TC-033、TC-034 | unit/db/init.test.ts |
| REQ-023-2 | TC-035 | unit/db/init.test.ts |
| REQ-024-1 | TC-030、TC-031 | unit/db/init.test.ts |
| REQ-101-1 | TC-018、TC-019、TC-032 | unit/auth/password.test.ts<br>unit/db/init.test.ts |
| REQ-102-1 | TC-062 | unit/routes/login.test.ts |
| REQ-102-2 | TC-063 | unit/auth/session.test.ts<br>unit/routes/auth-guard.test.ts |
| REQ-103-1 | TC-066、TC-067 | unit/routes/auth-guard.test.ts<br>unit/routes/login.test.ts<br>unit/routes/security.test.ts |
| REQ-104-1 | TC-021、TC-140 | unit/routes/hardening.test.ts<br>unit/routes/sales.test.ts |
| REQ-104-2 | TC-048 | unit/routes/login.test.ts |
| REQ-105-1 | TC-142 | unit/routes/logging.test.ts |
| REQ-106-1 | TC-143、TC-144 | unit/config.test.ts<br>TC-144:CI |
| REQ-107-1 | TC-089 | e2e/sales.spec.ts<br>unit/routes/sales.test.ts |
| REQ-107-2 | TC-145 | TC-145:手動 |
| REQ-107-3 | TC-071、TC-090 | e2e/sales.spec.ts<br>unit/routes/sales.test.ts |
| REQ-108-1 | TC-146 | TC-146:CI |
| REQ-110-1 | TC-147 | unit/http/log.test.ts<br>unit/routes/logging.test.ts |
| REQ-111-1 | TC-148 | scripts/smoke-container.sh |

受入基準 65件、対応のないもの 0件

自動テストのないテストケースは次の4件である。

| テストケース | 確認方法 | 結果 |
|---|---|---|
| TC-060 | 手動 | 5章のとおり成功 |
| TC-144 | CI | Secret scanning と Push protection が有効であり、検出はない(#50 で確認) |
| TC-145 | 手動 | 5章のとおり成功 |
| TC-146 | CI | CI の e2e ジョブ(Chromium)が成功している(#49 で確認) |

## 5. 手動のテスト

### 5.1 準備

手動のテストと模擬操作は、リポジトリ所有者の Windows の PC で、アプリケーションを手元で起動して行う。コマンドはすべて PowerShell に入力する。

**(1) 必要なソフトウェアを入れる(初回だけ)**

| ソフトウェア | 入手先 | 確認のコマンド |
|---|---|---|
| Node.js 26 | https://nodejs.org/ から Windows Installer(.msi)の v26 を入手して実行する | `node -v`(v26 で始まる値が表示される) |
| Git for Windows | https://git-scm.com/ から入手して実行する(設定は既定のままでよい) | `git --version` |
| ブラウザ | Microsoft Edge(Windows に標準で入っている。Google Chrome でもよい) | ― |

**(2) PowerShell を開き、ソースコードを取得する(初回だけ)**

スタートメニューで「PowerShell」と入力し、「Windows PowerShell」を開いて、次を1行ずつ入力する。

```powershell
cd $HOME
git clone https://github.com/kikuty/aidd-ticketing-poc.git
cd aidd-ticketing-poc
npm ci --ignore-scripts
```

`npm ci` は依存関係を node_modules フォルダに入れる(数分かかる)。`--ignore-scripts` は、依存関係のインストール時のスクリプトを実行しない指定である。これがないと、Windows では better-sqlite3 のコンパイル(Python と C++ のコンパイラが必要)が始まり、失敗する。better-sqlite3 は Windows 用のビルド済みのファイルを同梱しているため、コンパイルは不要である(Dockerfile と同じ扱い)。2回目以降は、`cd $HOME\aidd-ticketing-poc` でフォルダへ移り、`git pull` で最新にしてから `npm ci --ignore-scripts` を実行する。

**(3) セッションの署名鍵を設定し、DB を初期化して起動する(毎回)**

同じ PowerShell の窓で、次を1行ずつ入力する。

```powershell
$env:SESSION_SECRET = node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
npm run db:init
npm start
```

- 1行目は、乱数から署名鍵を作り、この窓の中だけで有効な環境変数に設定する。値は画面に表示されず、記録する必要もない。窓を閉じると消えるため、新しい窓では再び入力する。
- 2行目は、ビルドの後、DB(data\app.db)を初期データの状態に戻す。「DB を初期データの状態に戻しました」と表示されれば成功である。
- 3行目でアプリケーションが起動し、`"message":"server started"` を含む行が表示される。テストの間、この窓は閉じない。
- 起動時に Windows のファイアウォールの確認が表示された場合は、「キャンセル」でよい(同じ PC のブラウザからの接続には影響しない)。
- 「EADDRINUSE」と表示された場合は、ポート 3000 が使われている。`$env:PORT = "3001"` を入力してから `npm start` をやり直し、以下の URL の 3000 を 3001 に読み替える。

**(4) ブラウザで開く**

Edge のアドレス欄に http://localhost:3000/login を入力する。ログイン画面が表示されれば準備は完了である。Cookie に Secure 属性を付けるため、localhost 以外のアドレス(PC の IP アドレス等)で開くとログインできない。

**(5) 終了とやり直し**

- アプリケーションを止めるには、起動した PowerShell の窓で Ctrl+C を押す。
- テストの間に購入したデータを消すには、止めた後に `npm run db:init` を実行し、再び `npm start` で起動する。各テスト(5.2 の各行、6章の模擬操作)の前に、この手順で初期データに戻す。

### 5.2 手順と結果

| テストケース | 手順 | 期待結果 | 結果 | 備考 |
|---|---|---|---|---|
| TC-145 | マウスを使わず、Tab・Shift+Tab・Enter・Space・矢印キーだけで、user1 でログインし、公演A の A席を2枚選んで購入を確定し、購入履歴を表示し、ログアウトする | すべて完了できる。操作中の項目がどこかを画面上で判別できる | 成功 | 販売画面の券種の選択肢(ラジオボタン)は全体で1つのグループであり、Tab ではグループに1回だけ止まり、グループ内は矢印キーで移る。HTML のラジオボタンの一般的な動作であり、要件(REQ-107-2)は満たすが、キーボードの操作に慣れていない利用者は気付きにくいおそれがある。画面は変更しない |
| TC-060 | user1 でログインして販売画面を表示し、5分以上操作せずに待ってから、再読込み(F5)する | ログイン画面へ移る | 成功 | |
| TC-069(補足) | ログイン画面を開いて5分以上待ってから、user1 でログインする | M08 が表示され、もう一度入力するとログインできる | 成功 | 自動テスト(unit/routes/security.test.ts)もある |

実施日:2026年12月22日　実施者:リポジトリ所有者

## 6. 第三者による模擬操作

### 6.1 目的と方法

開発担当者以外の第三者が、説明なしで主要な操作を最後まで完了できることを確かめる(DS-930 2.4 B ④、要件定義書 6章)。完了できない場合は、リリース(#42)を止めて対処する。

- 実施者に伝えるのは、次の課題文とログインの情報(user1 / demo-pass-1)だけとし、画面の操作は説明しない。
- 課題文:「公演A の A席を2枚購入してください。購入できたら、購入履歴で購入した内容を確かめ、最後にログアウトしてください。」
- 観察者は、操作に口を出さず、迷った箇所・誤った操作・発言を記録する。

### 6.2 実施者と観察者

- 実施者:開発に関わっていない第三者とする。個人情報を記録しないため、氏名は記録せず、開発への関与がないことと、システム開発の経験の有無だけを記録する。
- 観察者:リポジトリ所有者。5.1 の手順で DB を初期データに戻してからアプリケーションを起動し、ログイン画面を開いた状態で PC を実施者に渡す。

### 6.3 結果

| 項目 | 内容 |
|---|---|
| 実施日 | 2026年12月22日 |
| 実施者 | 開発に関わっていない第三者 |
| 課題を完了できたか | 完了できた |
| 迷った箇所・誤った操作 | 観察者の所見では、問題なく操作できた(個別の記録はない) |
| エラーの文言は理解できたか | 個別の記録はない |
| 対処が必要な事項 | なし。リリース(#42)を止める事項はない |
