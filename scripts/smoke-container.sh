#!/usr/bin/env bash
# コンテナイメージの起動確認(テストケース一覧 TC-148、REQ-111-1)。CD のワークフローと開発者の端末の両方で実行する。
# 使い方: scripts/smoke-container.sh <イメージ名>
# イメージを起動し、GET /login が 200 でログイン画面を返すこと、非 root の利用者で実行していることを確かめる。
# セッションの署名鍵は実行のたびに乱数で作り、どこにも保存しない(REQ-106)
set -euo pipefail

image="${1:?イメージ名を指定してください}"
name="smoke-$$"
port="${SMOKE_PORT:-3300}"

cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT

fail() {
  echo "FAIL: $1" >&2
  docker logs "$name" >&2 2>&1 || true
  exit 1
}

secret="$(openssl rand -hex 32)"
docker run -d --name "$name" -p "127.0.0.1:${port}:3000" -e SESSION_SECRET="$secret" "$image" >/dev/null

# 起動を最大30秒待つ
status=""
for _ in $(seq 1 30); do
  status="$(curl -s -o /tmp/smoke-login.html -w '%{http_code}' "http://127.0.0.1:${port}/login" || true)"
  [ "$status" = "200" ] && break
  sleep 1
done

[ "$status" = "200" ] || fail "GET /login の応答が 200 ではありません(実際: ${status:-応答なし})"
grep -q '<h1>ログイン</h1>' /tmp/smoke-login.html || fail "ログイン画面の見出しがありません"

uid="$(docker exec "$name" id -u)"
[ "$uid" != "0" ] || fail "コンテナが root の利用者で実行されています"

echo "OK: GET /login は 200 でログイン画面を返し、利用者 ID ${uid} で実行しています"
