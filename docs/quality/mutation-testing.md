# ミューテーションテストの結果

| 項目 | 内容 |
|---|---|
| 版 | 第1.0版 |
| 対応する Issue | #25(実装10) |
| 根拠 | DS-930 1.6.3、テストケース一覧 11章 |

## 1. 目的と方法

テストケースを実装に先立って示すと、テストと実装が辻褄を合わせただけになるおそれがある(DS-930 1.6.3)。これを実装とは独立した方法で確かめるため、ミューテーションテストを行う。プログラムに小さな誤り(変異)を機械的に加え、単体テスト(npm run test)がそれを検出できるかを調べる。

- 道具:Stryker(@stryker-mutator/core、@stryker-mutator/vitest-runner 10.2.0)。設定は stryker.config.json
- 対象:ドメインの関数(src/domain/purchase.ts、format.ts)、購入の確定(src/services/sales.ts)、認証・セッション(src/auth/login.ts、password.ts、session.ts)
- 実行:npm run test:mutation(手元で実行する。3分程度かかるため、CI の必須チェックには入れない)
- 結果の確認:実行後に reports/mutation/index.html(変異ごとの結果)と reports/mutation/mutation.json が作られる。いずれもリポジトリには含めない
- 目安:ミューテーションスコア(検出した変異の割合)80%以上

## 2. 結果

| 時点 | スコア | 検出 | 生き残り | 未実行 | 実行時エラー |
|---|---|---|---|---|---|
| 初回 | 93.65% | 369 | 24 | 1 | 9 |
| テストの追加後 | 97.21% | 383 | 11 | 0 | 9 |

実行時エラーの9件は、src/domain/format.ts の Intl の書式の指定を空文字列にする変異である。モジュールの読込みの時点で例外となり、テストが失敗するため、検出されたものとみなす。

## 3. テストを追加した変異(14件)

| 対象 | 変異 | 追加したテスト |
|---|---|---|
| src/auth/login.ts 18行 | 最大の文字数(64文字)の判定の削除・境界の変更(6件) | tests/unit/auth/login.test.ts:64文字は可、65文字は同じ値で登録されていても M01 |
| src/auth/password.ts 27行 | 反復回数の形式の正規表現の先頭・末尾の指定の削除(2件) | tests/unit/auth/password.test.ts:反復回数の前後に文字がある保存値は失敗する |
| src/auth/session.ts 14行 | Cookie の形式の正規表現の先頭の指定の削除 | tests/unit/auth/session.test.ts:正しい値の前に文字を加えた Cookie は読み込まない |
| src/auth/session.ts 106行 | 完了の記録の確認で、行がない場合の扱いの削除 | tests/unit/auth/session.test.ts:削除されたセッションには完了の記録がない |
| src/domain/purchase.ts 16行 | 選択の ID を1桁に限る変更(2件) | tests/unit/domain/purchase.test.ts:"12-34" は有効 |
| src/services/sales.ts 197行 | 条件付きの残席の更新が0件の場合の例外の削除 | tests/unit/services/commit.test.ts:例外とし、トランザクション全体を取り消す |
| src/services/sales.ts 215行 | トランザクションの開始時に書き込みのロックを取る指定(BEGIN IMMEDIATE)の削除 | tests/unit/services/commit.test.ts:他の接続は書き込みのトランザクションを始められない |

## 4. 生き残った変異と理由(11件)

| 対象 | 変異 | 理由 |
|---|---|---|
| src/auth/login.ts 22行 | 存在しないユーザーID の照合に用いるハッシュ値の元の文字列の変更 | 等価。元の文字列によらず、照合は失敗する(空のパスワードは手前で M02 とする) |
| src/auth/password.ts 33行 | 反復回数の上限(1,000万回)の判定を「以上」に変更 | 境界のテストには1,000万回のハッシュ計算(数秒)が必要なため追加しない。上限を超える値の失敗は既存のテストで確かめている |
| src/auth/session.ts 43行 | Cookie がない場合に照合する文字列の変更 | 等価。空文字列も変異後の文字列も Cookie の形式に合わず、セッションとして読み込まない |
| src/domain/format.ts 3行 | 金額の書式の小数の桁数(0桁)の指定の削除 | 等価。金額は整数だけを扱う(単価・合計金額は DB の整数の列) |
| src/services/sales.ts 56行 | 購入枚数の累計の取得で、行がない場合の扱いの削除 | 等価。集計の問合せ(sum)は常に1行を返す |
| src/services/sales.ts 75行 | 入力の誤りの一覧の作成で、正しい入力に対する空の配列を別の値に変更 | 等価。追加される値は M03・M04 のいずれでもなく、メッセージの判定(M04 を含むか)に影響しない |
| src/services/sales.ts 114行、132行、154行 | 購入トークンの形式の確認の削除(3件) | 等価。形式の誤った値でも、パラメータ化した問合せで一致する行がなく、結果は同じとなる。形式の確認は、入力をシステムの境界で検証するために残す |
| src/services/sales.ts 161行 | 完了の記録の確認で、セッションの行がない場合の扱いの削除 | 到達しない。購入の確定は、認証の確認を通ったセッションでのみ呼ばれる |
| src/services/sales.ts 197行 | 残席の更新の失敗の例外のメッセージを空にする変更 | 等価。メッセージは画面にもログにも出さない(REQ-105、REQ-110) |
