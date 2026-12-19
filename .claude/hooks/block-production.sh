#!/bin/bash
# 本番環境への接続を含むコマンドを止める（ホスト名・コンテキスト名は組織に合わせる）
COMMAND=$(jq -r '.tool_input.command // ""')
if echo "$COMMAND" | grep -Eqi 'prod\.|production|--context[= ]?prod'; then
 echo "本番環境への接続を含むコマンドは実行できません" >&2
 exit 2
fi
exit 0
