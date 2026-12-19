#!/bin/bash
# 本番環境への接続を含むコマンドを止める（ホスト名・コンテキスト名は組織に合わせる）
# DS-930 2.3.2 ③の例を基に、入力を解析できない場合は拒否する処理を追加した。
# ファイル名は、判定文字列に自身が一致しないものとした。
if ! COMMAND=$(jq -r '.tool_input.command // ""' 2>/dev/null); then
 echo "フックの入力を解析できないため、実行を止めました" >&2
 exit 2
fi
if echo "$COMMAND" | grep -Eqi 'prod\.|production|--context[= ]?prod'; then
 echo "本番環境への接続を含むコマンドは実行できません" >&2
 exit 2
fi
exit 0
