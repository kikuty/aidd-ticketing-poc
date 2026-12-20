# Claude Code の設定(DS-930 準拠)

| 項目 | 内容 |
|---|---|
| 版 | 第1.1版 |
| 作成日 | 2026年12月19日 |
| 最終更新日 | 2026年12月20日 |
| 改訂履歴 | 第1.0版:初版。第1.1版:企画書第1.2版(ログイン、DB、コンテナの追加)に合わせて更新 |
| 参照基準 | デジタル庁「AI駆動開発実践ガイドブック」(DS-930)版1.0 |
| 参照した公式情報 | Anthropic「Claude Code Docs」2026年12月19日時点の記載 |

## はじめに

デジタル庁「AI駆動開発実践ガイドブック」(DS-930)は、AI コーディングエージェントを安全に使うための要求事項と設定の考え方を示している。しかし、実際のリポジトリで「何を、どの値で、どの順に」設定すればよいかは、利用者が具体化する必要がある。

本書と「GitHub・Codex の設定」は、架空のチケット発券システムの PoC(Proof of Concept:概念実証)を題材に、AI 駆動開発を支える3つの技術、Claude Code(AI による実装)、GitHub(成果物の正本の管理と CI/CD)、Codex(AI による独立したレビュー)の設定を、そのまま使える具体例として示す。

- **DS-930 に準拠**:DS-930 の設定例・テンプレートは文言をすべて含め、変更点と理由を明記した。
- **具体例に基づく**:TypeScript・Hono による Web アプリケーション(サーバ側で HTML を生成し、DB に SQLite を用いる)を題材とし、設定値を本 PoC の実値で示した。
- **実機で確認済み**:公開リポジトリに実際に適用し、動作を確かめた項目には【実機】を付した。

本書は Claude Code の設定を扱う。GitHub と Codex の設定は「GitHub・Codex の設定」に示す。

## 目次

1. 設定の全体像 — 管理設定、プロジェクト設定、指示ファイル、フック等の役割分担
2. 組織の管理設定 — 利用者が緩められない最低基準(managed-settings.json)
3. プロジェクト設定 — .claude/settings.json とフックの実例
4. 指示ファイル — AGENTS.md・CLAUDE.md の実例
5. スキル
6. 利用ログとトレーサビリティ
7. 本 PoC での適用状況
8. 参考資料

## 記載の方針

記載の方針は次のとおりとし、「GitHub・Codex の設定」と共通とする。

- DS-930 に例・テンプレート・表がある事項は、その文言をすべて含めたうえで、本 PoC での実現方法を示す。
- 本 PoC に関係しない部分は削除しない。コード中はコメントアウトし、コメントを書けない形式(JSON)では「削除(コメントアウト相当)」、表中では「対象外」として、理由を記録する。
- 追加した事項は、本 PoC 固有のものを「本 PoC で追加」、本 PoC に限らず組織に推奨するもの(管理設定等)を「本書で追加」と明記する。
- 確認状況を【実機】(本 PoC で動作を確認)、【実機:配置】(本 PoC のリポジトリに配置済みだが、動作は未確認)、【机上】(公式ドキュメントとの照合のみ)で示す。
- 読者には、Git の基本操作と GitHub のプルリクエストの流れを理解していることを想定する。主な用語は次節に示す。

## 用語

| 用語 | 意味 |
|---|---|
| AI コーディングエージェント | 指示を受けて、コードの読み書きやコマンドの実行を自律的に行う AI ツール。本書では Claude Code と Codex を指す |
| 正本 | 成果物の唯一の正式な版。本 PoC では GitHub のリポジトリの main ブランチ |
| 権限ルール | Claude Code がツール(ファイルの読取り、シェルコマンドの実行等)を使う前に評価する規則。deny(拒否)、ask(都度確認)、allow(確認なしで許可)の3種類がある |
| 権限モード | 権限ルールに該当しない操作の既定の扱い。default(都度確認)、plan(ファイルを変更せず調査と計画のみ)、auto(分類器のモデルが各操作を審査し、危険と判定したものを止める)、bypassPermissions(確認をほぼ省略)等がある |
| サンドボックス | OS の機能により、シェルコマンドが読み書きできる場所と通信先を制限する仕組み。コマンドの書き方によらず効く |
| フック | ツールの実行前等の決まった時点で自動的に実行されるスクリプト。終了コードで操作を止められる |
| MCP | Model Context Protocol。AI ツールに外部のツールやデータを接続するための規格 |
| OpenTelemetry | ログ・メトリクス等を収集するための標準仕様。Claude Code は利用状況をこの形式で送信できる |
| CI/CD | 継続的インテグレーション/継続的デリバリー。変更のたびにテスト等を自動で実行し、合格したものだけを反映する仕組み |
| SAST | 静的アプリケーションセキュリティテスト。ソースコードを実行せずに脆弱性のパターンを検出する |

## 1. 設定の全体像

DS-930 は、AI エージェント設定ファイル(AGENTS.md 等)による指示だけでは AI が必ず従う保証はないとし、禁止操作は権限設定、サンドボックス、フックで技術的に制限することを求めている(DS-930 2.1.1、2.3.1)。Claude Code では、これを次の層で実現する。

| 層 | 置き場所 | 役割 | 上書き |
|---|---|---|---|
| 組織の管理設定 | claude.ai 管理コンソール(Team/Enterprise)、または /etc/claude-code/managed-settings.json | 利用者が緩められない最低基準 | 不可 |
| プロジェクト設定 | リポジトリの .claude/settings.json | リポジトリ固有の許可・確認・拒否 | 管理設定の範囲内 |
| 指示ファイル | AGENTS.md(正本)、CLAUDE.md | 規約、コマンド、禁止事項、停止条件 | 強制力なし |
| スキル | .claude/skills/<名前>/SKILL.md | 工程別の手順 | 強制力なし |
| フック | 設定ファイルの hooks | 機械的に判定できる禁止操作の遮断 | 管理設定で固定可 |
| 利用ログ | OpenTelemetry の環境変数。本 PoC はプルリクエストの本文(6章) | 監査証跡(DS-930 1.4.3) | 管理設定で固定可 |

「上書き」の列は、下の層の設定で緩められるかを示す。設定ファイルの優先順位は、高い順に、組織の管理設定、コマンドラインでの指定(--settings)、個人のプロジェクト設定(.claude/settings.local.json)、プロジェクト設定(.claude/settings.json)、利用者の設定(~/.claude/settings.json)である。同じキーは優先順位の高い値が使われ、権限ルールのような配列は各層の内容が結合される【机上】。

設定値の決め方は DS-930 2.3.2 の考え方に従う。

- 取り消せない操作は拒否(deny)する。
- 取り消せるが影響の大きい操作は都度確認(ask)とする。
- 手元で完結する読み取り系・検証系の操作は許可(allow)する。

権限ルールの書き方は、3.1 の設定例の後に示す各キーの説明で述べる。

## 2. 組織の管理設定

### 2.1 配布方法

| 利用形態 | 配布方法 |
|---|---|
| Team/Enterprise プラン | claude.ai 管理コンソールのサーバー管理設定 |
| 端末で実行 | Linux・WSL は /etc/claude-code/managed-settings.json、macOS は /Library/Application Support/ClaudeCode/managed-settings.json、Windows は C:\Program Files\ClaudeCode\managed-settings.json(MDM(モバイルデバイス管理:組織が端末の設定を一括で配布・管理する仕組み)等で配布し、利用者に書込み権限を与えない) |
| クラウドセッション(Claude Code on the web) | サーバー管理設定のみ有効。端末のファイルは読まれない |

本章の設定は【机上】である。なお、DS-930 2.3.2 のとおり、Claude Code のサンドボックスは macOS・Linux・WSL2 で利用でき、ネイティブの Windows では利用できない。

### 2.2 設定例

DS-930 2.3.2 ②「組織が配布する管理用の設定(managed-settings.json)の例」を基本とする。DS-930 は、この例を「組織の設定を最低限の基準とし、プロジェクトが必要な設定を追加する」考え方(同 ④ の(イ))によるものとしている。本書もこの考え方を採る。

DS-930 の例(転記)は次のとおり。

```json
{
    "permissions": {
         "disableBypassPermissionsMode": "disable",
         "deny": ["Read(~/.aws/**)", "Read(~/.ssh/**)"]
    },
    "sandbox": {
         "enabled": true,
         "failIfUnavailable": true,
         "allowUnsandboxedCommands": false
    }
}
```

DS-930 の本文で言及されている設定と、本書で追加を推奨する設定を加えた例は次のとおり。DS-930 の例にない項目は、2.3 の表の「出典」欄で区別する。

```json
{
  "forceLoginOrgUUID": "<組織の UUID>",
  "requiredMinimumVersion": "<最低バージョン>",
  "disableAutoMode": "disable",
  "allowManagedMcpServersOnly": true,
  "cleanupPeriodDays": <組織が定める保存日数>,
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": ["Read(~/.aws/**)", "Read(~/.ssh/**)"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false
  },
  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "grpc",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "<収集先>",
    "OTEL_LOG_TOOL_DETAILS": "1"
  }
}
```

< > で囲んだ値は、組織ごとに置き換える(このままでは JSON として不正である)。

### 2.3 設定キーと DS-930 の対応

| 設定キー | 目的 | 出典 |
|---|---|---|
| permissions.disableBypassPermissionsMode | 確認をすべて省略するモードを禁止する | DS-930 2.3.2 ②の例 |
| permissions.deny(Read) | 認証情報の場所をツールから読ませない | DS-930 2.3.2 ②の例 |
| sandbox.* | シェルコマンドをサンドボックスに閉じ込め、外での再実行を禁止し、使えない環境では起動しない | DS-930 2.3.2 ②の例 |
| allowManagedMcpServersOnly | 承認した MCP サーバーだけを使う | DS-930 2.3.2 ②の注記 |
| disableAutoMode | auto モードを認めない場合に無効にする。認めるかは組織が判断する | DS-930 2.3.2 ②の本文 |
| cleanupPeriodDays | 端末に残る会話記録の保存日数を、組織の保存期間に合わせる | DS-930 2.3.2 ①の例(管理設定への配置は本書で追加) |
| forceLoginOrgUUID | 組織管理アカウント以外での利用を防ぐ(DS-930 1.3) | 本書で追加 |
| requiredMinimumVersion | 旧バージョンの利用を防ぐ | 本書で追加 |
| env(OpenTelemetry) | 利用者、実行コマンド、承認した操作を記録する(DS-930 1.4.3、2.4 のコマンド記録) | 本書で追加 |

留意事項は次のとおり。

- Claude Code v2.1.283 以降、対話型の端末セッションの既定の権限モードは auto である【机上】。auto は、権限ルールに該当しない操作を分類器のモデルが実行前に審査し、危険と判定したものだけを止めるモードであり、人の確認を経ずに実行される操作がある。auto を認めない組織は disableAutoMode を設定する。
- DS-930 2.3.2 ④の(ア)を採る場合は、allowManagedPermissionRulesOnly、allowManagedHooksOnly、allowManagedMcpServersOnly、allowManagedDomainsOnly を設定する。この場合、プロジェクトで共有する設定とフックは適用されなくなる。
- DS-930 2.3.2 は、環境変数から認証情報を除く設定(CLAUDE_CODE_SUBPROCESS_ENV_SCRUB)を、GitHub Actions 等の自動実行を想定したものとし、端末では用いないとしている。本書もこれに従う。DS-930 2.4 のチェックリストは「サブプロセスに資格情報が引き継がれない設定」を求めているため、端末では sandbox.filesystem.denyRead と permissions.deny による読取りの拒否(本書 3.1)で代替し、自動実行で Claude Code を用いる場合にこの設定を検討する。
- OpenTelemetry の送信に関する環境変数は、プロジェクト設定に書いても有効にならないため、組織の管理設定で配布する【机上】。
- 権限ルールとサンドボックスは多層防御の一部である。主な対策は、本番環境の認証情報をエージェントから参照できないようにすることである(DS-930 2.3.2 ③の注記)。

## 3. プロジェクト設定(.claude/settings.json)

プロジェクト設定は、リポジトリに含めて全開発者に共有する設定であり、次の目的で設ける。

- リポジトリ固有のルールを定める。許可する検証コマンド(lint、テスト等)や拒否する操作は、技術スタックや環境によって異なるため、組織の管理設定では一律に決められない。
- 設定そのものを成果物として管理する。設定を Git で管理し、変更をプルリクエストでレビューする(DS-930 2.1.2)。DS-930 2.3.2 もプロジェクト共有の設定例を示している。
- 管理設定を配布できない環境でも、最低限の統制を効かせる。

ただし、プロジェクト設定は利用者の設定(.claude/settings.local.json 等)で緩められる項目がある。たとえば、既定の権限モードは利用者の設定で上書きできる。拒否ルールはどの層で定めても優先されるが、利用者が上書きできない形で強制する事項は、組織の管理設定(2章)で配布する。また、プロジェクト設定の allow のルールは、利用者がそのフォルダーを信頼する操作(workspace trust)を行うまで適用されない。deny と ask のルールは直ちに適用される【机上】。

### 3.1 設定例(チケット発券システム PoC:TypeScript、npm)

DS-930 2.3.2 ①「プロジェクトで共有する設定(.claude/settings.json)の例」を基本とし、本 PoC 向けに加工した。JSON はコメントを書けないため、DS-930 の例から変更・削除した項目は 3.2 の表に記録する。本リポジトリの .claude/settings.json は、この内容と同一である【実機:配置】。設定は Claude Code のセッション開始時に読み込まれるため、動作の確認は配置後に開始したセッションで行う。

```json
{
    "$schema": "https://json.schemastore.org/claude-code-settings.json",
    "permissions": {
     "defaultMode": "default",
     "disableBypassPermissionsMode": "disable",
     "deny": [
      "Read(./.env)",
      "Read(./.env.*)",
      "Read(./secrets/**)",
      "Bash(curl *)",
      "Bash(wget *)",
      "Bash(git push --force *)",
      "Bash(git push -f *)",
      "Bash(terraform apply *)",
      "Bash(kubectl * --context=*prod*)"
     ],
     "ask": [
      "Bash(git push *)",
      "Bash(git commit *)",
      "Bash(rm *)",
      "Bash(npm install *)"
     ],
     "allow": [
      "Bash(npm run lint)",
      "Bash(npm run test *)",
      "Bash(npm run test:e2e)",
      "Bash(npm run typecheck)",
      "Bash(npm run build)"
     ]
    },
    "disableAutoMode": "disable",
    "sandbox": {
     "enabled": true,
     "failIfUnavailable": true,
     "allowUnsandboxedCommands": false,
     "filesystem": {
      "denyRead": ["~/.aws", "~/.ssh", "~/.config/gcloud", "~/.azure", "~/.kube/config", "~/.gnupg"]
     },
     "network": {
      "allowedDomains": ["registry.npmjs.org", "github.com", "api.github.com"]
     }
    },
    "hooks": {
     "PreToolUse": [
      {
       "matcher": "Bash",
       "hooks": [
        { "type": "command", "command": "${CLAUDE_PROJECT_DIR}/.claude/hooks/block-prod-connection.sh" }
       ]
      }
     ]
    },
    "cleanupPeriodDays": 90
}
```

設定例の各キーの意味は、次のとおりである。

| キー | 意味 |
|---|---|
| $schema | エディタでの入力補完と検証に用いるスキーマ。動作には影響しない |
| permissions.deny、ask、allow | 権限ルール。「ツール名(対象)」の形で書く。Bash(npm run test *) の * は任意の文字列に一致する。Read(./.env) の ./ は作業ディレクトリ(通常はリポジトリのルート)を起点とする |
| permissions.defaultMode | 権限ルールに該当しない操作の扱い。default は都度確認する |
| permissions.disableBypassPermissionsMode | 確認をほぼ省略する権限モード(bypassPermissions)を使えなくする |
| disableAutoMode | auto モードを使えなくする |
| sandbox.enabled、failIfUnavailable、allowUnsandboxedCommands | サンドボックスを有効にし、サンドボックスを使えない環境では起動せず、サンドボックスの外での再実行を認めない |
| sandbox.filesystem.denyRead | シェルコマンドから読ませない場所 |
| sandbox.network.allowedDomains | シェルコマンドの通信先として許可するドメイン |
| hooks.PreToolUse | ツールの実行前に動かすフック。matcher の Bash は、シェルコマンドの実行を対象とすることを示す |
| cleanupPeriodDays | 端末に残る会話記録の保存日数 |

### 3.2 DS-930 の例からの変更点

| 項目 | 区分 | 内容と理由 |
|---|---|---|
| allow: WebFetch(domain:docs.python.org) | 削除(コメントアウト相当) | Python を使わないため |
| sandbox.network.allowedDomains: pypi.org、files.pythonhosted.org | 削除(コメントアウト相当) | Python を使わないため |
| deny: terraform apply、kubectl(本番) | 変更なし | 本 PoC では使わないが、拒否ルールとして害がないため残す |
| ask: npm install | 追加 | 依存関係の追加を確認対象とする(DS-930 2.3.2 ④「ライブラリの追加等は確認」、2.1.3 ①「承認なく依存関係を追加する」の禁止) |
| allow: npm run test:e2e、npm run typecheck、npm run build | 追加 | 手元で完結する検証(DS-930 2.3.2 ④) |
| disableAutoMode | 追加 | 既定の権限モードが auto になったため、プロジェクトでも明示する |
| git push | 拒否から確認へ変更 | Claude Code に作業ブランチへの push とプルリクエストの作成までを担わせるため、都度確認とする。外部送信に人の承認を求める DS-930 2.3.1 の推奨される制約は、確認で満たす。main への反映はブランチ保護(「GitHub・Codex の設定」2.2、4.2)で防ぐ |
| deny: git push --force、git push -f | 追加 | git push を確認に変えたため、強制的な push を別途拒否する(DS-930 2.3.2 ④「強制的な push」は拒否) |

DS-930 2.3.2 ①の設定の考え方は次のとおりである(要旨)。

- 拒否のルールは確認・許可のルールより先に評価される。
- 認証情報の場所は、sandbox.filesystem.denyRead でシェルコマンドからの読取りを、permissions.deny の Read でツールからの読取りを拒否する。
- 取り消せない操作・外部に情報が出る操作は拒否、影響は大きいが元に戻せる操作は確認、読み取るだけの操作や手元で完結する操作は許可とする(同 ④)。
- コマンドの引数を絞り込むルールは書き方の違いで回避されやすい。通信先・読み取れる場所の制限はサンドボックスで行う(同 ④)。
- 人が確認しない自動実行(CI 上での実行等)では、確認(ask)は機能しないため、許可か拒否のどちらかにする(DS-930 2.3.1)。
- 個人用の設定は .claude/settings.local.json に置き、Git の管理対象外とする。

### 3.3 フックの例(.claude/hooks/block-prod-connection.sh)

DS-930 2.3.2 ③の例を基本とし、次の2点を変更した(いずれもプルリクエスト #2 の Codex のレビューで指摘された)。判定する文字列(ホスト名・コンテキスト名)は組織に合わせる。本 PoC には本番環境がないため、例示どおりとする。判定の動作(本番接続を含むコマンド、不正な入力、jq がない環境での拒否)は単体で確認した【実機】。

PreToolUse フックは、ツールの実行前に呼び出され、実行しようとしている操作の内容を JSON で標準入力から受け取る(シェルコマンドは tool_input.command)。終了コードの意味は次のとおりである【机上】。

- 0:フックとしては判定せず、通常の権限ルールの評価に進む(許可したことにはならない)。
- 2:操作を止める。標準エラー出力の内容が、止めた理由として Claude に伝わる。
- それ以外:フック自体のエラーとして扱われ、操作は止まらない。このため、止める場合は必ず 2 で終了する。

| 変更点 | 理由 |
|---|---|
| jq が使えない場合や入力を解析できない場合は、終了コード2で拒否する | DS-930 の例では解析に失敗すると COMMAND が空になり、許可(終了コード0)となるため |
| ファイル名を block-production.sh から block-prod-connection.sh に変更 | 元の名前は判定文字列(production)に一致し、このファイルに対する git add 等が拒否されるため |

```sh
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
```

判定は、大文字・小文字を区別しない部分一致(grep -Eqi)であり、「prod.」を含むホスト名、「production」、「--context=prod」等に一致する。部分一致のため、「reproduction」のような無関係な語を含むコマンドも止まる(誤検知)。

DS-930 は、フックを補助的な対策と位置付けている。文字列の一致では検出できない書き方やスクリプトによる回避があり得るため、主な対策は本番環境の認証情報をエージェントから参照できないようにすることである。

出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)2.3.2 ①〜④を加工して作成

## 4. 指示ファイル(AGENTS.md、CLAUDE.md)

### 4.1 配置と読込み

| ファイル | 置き場所 | 読み込むツール | Git 管理 |
|---|---|---|---|
| AGENTS.md | リポジトリのルート。特定のディレクトリにだけ適用する指示は、そのディレクトリに置く(近いものが優先) | Codex(標準で読込み)、Claude Code(CLAUDE.md 経由) | 対象 |
| CLAUDE.md | リポジトリのルート(AGENTS.md と同じ階層)、または .claude/CLAUDE.md | Claude Code | 対象 |
| .claude/rules/*.md | リポジトリ内。YAML フロントマターの paths で対象を指定する | Claude Code | 対象 |
| CLAUDE.local.md | リポジトリのルート | Claude Code | 対象外(個人用) |

DS-930 2.1.3(表26)のとおり、CLAUDE.md がある場合、Claude Code は AGENTS.md を直接は読み込まない。このため、CLAUDE.md に「@AGENTS.md」を記載して共通の指示を参照させる。「@AGENTS.md」はファイル名ではなく、Claude Code のインポート記法であり、CLAUDE.md の位置からの相対パスで指定したファイルの内容を読み込む。

### 4.2 運用

DS-930 2.1 に従い、次のとおりとする。

- 指示の正本は AGENTS.md とし、Codex と共通にする。CLAUDE.md は先頭で @AGENTS.md を読み込み、Claude Code 固有の事項のみを書く。
- 200行未満を目安とし、記載のない場合に AI が誤るかどうかを基準に精査する。
- 変更はプルリクエストでレビューする。個人用の CLAUDE.local.md は Git の管理対象外とする。
- 新規リポジトリでは /init(リポジトリを解析して CLAUDE.md の初版を作る Claude Code のコマンド)で初版を生成し、共通する内容を AGENTS.md へ移す。

### 4.3 AGENTS.md の例(チケット発券システム PoC)

DS-930 2.1.3 ①「最低限含めるべき内容(共通テンプレート。AGENTS.md の例)」の文言をすべて含め、次のとおり加工した。

- [ ] で示された記入欄は、本 PoC の値に置き換えた。
- 本 PoC に関係しない行は削除せず、HTML コメント(<!-- -->)でコメントアウトし、理由を付す方針とした。第1.1版の時点では、DB と暗号を利用するため、テンプレートのすべての行が本 PoC に該当する。
- 本 PoC で追加した行は「本 PoC で追加」のコメントの後に置き、DS-930 の文言と区別した。
- DS-930 2.1.3 ③「重要なロジックの変更前確認ルール(記載例)」は、本 PoC に合計金額の計算があるため、文言をそのまま含めた。また、DS-930 2.1.1 の4が重要なロジックとして挙げる認証・アクセス権限について、確認ルールを追加した。
- 本リポジトリの AGENTS.md は、この内容に出典のコメントと Code Review Rules の本文(「GitHub・Codex の設定」3.2)を加えたものである【実機:配置】。Codex がこの AGENTS.md を参照してレビューしたことを確認した【実機】。

```markdown
# AGENTS.md — チケット発券システム PoC

## 概要
- このリポジトリの目的：架空のチケット発券システム（ログインした利用者が1公演・1券種・1〜4枚を選んで購入を確定する Web アプリケーション。サーバ側で HTML を生成し、DB に SQLite を用いる）を題材に、DS-930 に沿った AI 駆動開発のプロセスと CI/CD を検証する
- 扱う情報の区分：機密性１（公開情報及び架空のデータのみ）（機密性３情報は扱わない）
- 関連文書：docs/（企画書、要件定義書、設計書、ADR）

## 構成・コマンド
- 言語・実行環境：TypeScript / Node.js 26（LTS）、Hono（サーバ側での HTML 生成）、SQLite、Drizzle ORM
- 依存関係の導入：npm ci
- テスト：npm run test（Vitest）、npm run test:e2e（Playwright）（変更後に実行する）
- 静的解析・SAST：npm run lint、npm run typecheck、CodeQL（CI で実行）

## テスト・品質
- 機能の追加・変更では、先にテストを書き、失敗することを確かめてから実装する（テスト駆動開発）
- 不具合の修正では、まず不具合を再現するテストを書いてから修正する
- テストのない既存のコードを変更する場合は、先に現在の動作を確かめるテスト（回帰テスト）を追加する
- リファクタリングは、テストが通る状態で行い、動作を変える変更とは分けてコミットする
- テストの名前又はコミットに要件 ID（REQ-001 の形式）を記載し、要件とテストの対応を追えるようにする
- 変更後はテスト・静的解析を全て実行し、結果（失敗したものを含む）をプルリクエストに記載する

## セキュリティ
- 認証情報・個人情報をコード・ログ・コミット・出力に含めない
- SQL はパラメータ化する。外部からの入力はシステムの境界で検証する
- 認可の確認を省略しない。出力はエスケープする。エラーメッセージに内部情報（スタックトレース・SQL 等）を出さない
- 安全でない逆シリアライズや動的なコード実行（eval 等）を使わない
- 乱数は暗号論的に安全な関数を使う。暗号は組織の基準（CRYPTREC 暗号リスト等）に沿ったものを使う
- プルリクエストの前に SAST を実行し、検出事項を修正する
<!-- 以下、本 PoC で追加 -->
- 初期データのデモ用パスワード（docs/requirements/requirements.md の7.2）は、小規模構成での割り切りとして公開を前提とした値とし、上記の認証情報に当たらないものとして扱う。これ以外の秘密の値（セッションの署名鍵等）は環境変数から読み込み、リポジトリに含めない

## してはならないこと
- .env・認証情報を含むファイルを読む・コミットする
- 本番環境に接続する、本番のデータを使う
- 人間が期待結果を確定したテストを変更する（変更が必要と考える場合は理由を報告する）
- 承認なく依存関係を追加する
<!-- 以下、本 PoC で追加 -->
- main ブランチへの直接 push、force push、プルリクエストのマージ
- CI・権限設定・フック・ブランチ保護の無効化又は回避
- 1つのプルリクエストで10ファイル又は300行を超える変更（ロックファイル・自動生成ファイルを除く）

## 作業を止める条件
- 同じ失敗を繰り返した場合、仕様が曖昧な場合、上記に反する操作が必要になった場合は、作業を止めて人間に確認する

## プルリクエスト
- 変更の目的、AI を利用した範囲、実施したテストを説明に書く

## 変更前の必須確認ルール
<!-- DS-930 2.1.3 ③（記載例）。本 PoC の合計金額（単価×枚数）の計算が該当する -->
- **コスト計算・金額集計ロジックに触れる変更は必ず確認すること**
 1. 変更前後の計算値を代表データで比較する
 2. 変更内容と影響範囲をユーザーに提示してから実装する
- **本番環境への直接操作（DB 更新・メール送信等）は禁止**
 → staging 環境での確認後、ユーザーの明示的な承認を得てから実施する
<!-- 以下、本 PoC で追加（DS-930 2.1.1 の4が重要なロジックとして挙げる認証・アクセス権限） -->
- **認証・認可・セッション管理に触れる変更は必ず確認すること**
 1. 他のユーザーの購入履歴を参照できないこと、未ログインでログイン画面以外にアクセスできないことをテストで確認する
 2. 変更内容と影響範囲をユーザーに提示してから実装する

<!-- 以下、本 PoC で追加（Codex のレビュー指示） -->
## Code Review Rules
（「GitHub・Codex の設定」3.2 の内容）
```

補足は次のとおり。

- 「機密性１〜３」は、政府機関等の統一基準群に基づく情報の格付けである。機密性１は情報公開法上の不開示情報に該当しない情報、機密性３は秘密文書の取扱いを要する情報である(DS-930 1.3 表7)。
- Claude Code は、行全体の HTML コメントを除いて指示ファイルを読み込む。このため、コメントアウトした行は人には見えるが、Claude Code には指示として渡らない。行末に置いたコメントは除かれない【実機】。Codex での扱いは確認していない。

### 4.4 CLAUDE.md の例

DS-930 2.1.3 ②「CLAUDE.md の例(Claude Code を併用する場合)」の記入欄を、本 PoC の値に置き換えた。

```markdown
@AGENTS.md

## Claude Code 固有
- 実装の前にプランモードで調査と計画を提示し、承認を得てから実装する。
- PR の作成前に /code-review と /security-review でセルフチェックを行う。
```

プランモードは、ファイルを変更せずに調査と計画の提示だけを行う権限モードである。/code-review と /security-review は、変更の差分を対象に、それぞれ不具合とセキュリティの観点でレビューを行う Claude Code のコマンドである。

出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)2.1.1、2.1.3 ①〜③を加工して作成

## 5. スキル

工程別のプロンプト(DS-930 2.2)を .claude/skills/<名前>/SKILL.md に格納し、/<名前> で呼び出す。文書やコードを作成するスキルは、フロントマター(ファイル先頭の --- で囲んだ YAML 形式の設定)に disable-model-invocation: true を設定し、Claude が自らの判断で呼び出すことを禁止して、人が明示的に呼び出した場合にのみ動作させる。スキルは成果物としてリポジトリで管理し、変更はプルリクエストでレビューする(DS-930 1.5.1)。本 PoC では未作成である【机上】。

## 6. 利用ログとトレーサビリティ

DS-930 1.4.3 は、AI 利用ログの記録を作業の単位(タスク・プルリクエスト等)ごとに行えばよいとし、Git のコミット・プルリクエスト等で記録項目に相当する情報を確認できる場合は、その記録で代替してよいとしている。本 PoC はこれに従い、AI 利用ログをプルリクエストの本文(テンプレートの「AI の利用」。「GitHub・Codex の設定」4.6)とコミットで記録する(企画書10章 No.4)。

| DS-930 1.4.3 の記録項目 | 本 PoC の記録方法 |
|---|---|
| 利用日時、利用者 ID | プルリクエストとコミットの日時・作成者(GitHub) |
| AI ツール名及びモデル名 | テンプレートの「ツール名・モデル名」、コミットの Co-Authored-By |
| 入力プロンプトの概要 | テンプレートの「AI を利用した範囲と指示内容の概要」 |
| 入力した情報の区分、個人情報の入力の有無と措置 | テンプレートの同名の項目 |
| 出力の概要(採用/不採用の判断を含む) | テンプレートの「出力の概要と採否」「人が確認・修正した内容」 |
| プロジェクト名、プルリクエスト番号又はコミット ID | GitHub |
| 自律実行させる場合の、実行したコマンド・外部連携の呼出し、人間が承認した操作 | コマンド単位では記録しない(企画書10章 No.4)。人が確認・修正した内容をテンプレートに記載する |

- 指示(プロンプト)の原文は記載しない。なお、DS-930 1.4.3 は、間接的なプロンプトインジェクションの検証等のため、原文の保存が必要となる場合もあるとしている。
- attribution 設定(コミットの Co-Authored-By 行等、AI の関与を示す記載を自動で付ける設定)は既定のまま残し、AI が関与したコミットとプルリクエストを識別できるようにする。
- コマンド単位の記録が必要な組織では、組織の管理設定(2章)で OpenTelemetry の環境変数(OTEL_LOG_TOOL_DETAILS=1 等)を配布する【机上】。

## 7. 本 PoC での適用状況

2026年12月20日時点。

| 項目 | 状況 |
|---|---|
| 組織の管理設定 | 未適用【机上】 |
| プロジェクト設定(.claude/settings.json) | 配置済み(プルリクエスト #2)【実機:配置】。権限ルールとサンドボックスの動作は、配置後に開始したセッションで確認する |
| フック | 配置済み。判定の動作を単体で確認した【実機】 |
| AGENTS.md、CLAUDE.md | 配置済み。Codex のレビューでの参照を確認した【実機】 |
| スキル | 未作成【机上】 |
| AI 利用ログ | プルリクエストの本文とコミットで記録する(テンプレートは配置済み)【実機:配置】。OpenTelemetry は用いない |

## 8. 参考資料

- デジタル庁「AI駆動開発実践ガイドブック(DS-930)」版1.0(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)。公共データ利用規約(第1.0版)に基づき利用し、引用・加工した箇所には出典を記載した
- Anthropic「Claude Code Docs」(https://code.claude.com/docs): Settings、Managed settings、Permission modes、Sandboxing、Hooks、Memory、Skills、Monitoring、Environment variables
