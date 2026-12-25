#!/bin/bash
# 本番環境への接続を含むコマンドを止める。DS-930 2.3.2 ③の例を基に、次の点を変えた。
# ・判定文字列を変数にし、prod-db のような書き方も止める
# ・入力を解析できない場合と、判定文字列に誤りがある場合は、通さずに止める
set -o pipefail

# 本番環境を示す文字列（拡張正規表現、大文字と小文字を区別しない）。自分のホスト名・コンテキスト名に書き換える
PROD_PATTERN='prod[-.:]|production|--context[= ]?prod'
# 判定から除く文字列（拡張正規表現）。手元でのビルドの指定と、このファイルの名前
SAFE_PATTERN='NODE_ENV=production|block-prod-connection'

if ! COMMAND=$(jq -r '.tool_input.command // ""' 2>/dev/null | sed -E "s#$SAFE_PATTERN##g"); then
 echo "フックの入力を解析できないため、実行を止めました" >&2
 exit 2
fi
grep -Eqi -e "$PROD_PATTERN" <<< "$COMMAND"
case $? in
 0) echo "本番環境への接続を含むコマンドは実行できません" >&2; exit 2 ;;
 1) exit 0 ;;
 *) echo "フックの判定文字列に誤りがあるため、実行を止めました" >&2; exit 2 ;;
esac
