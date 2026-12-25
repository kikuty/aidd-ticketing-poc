# Claude Code の設定例

AI に開発を任せるときに、認証情報の読取り、人の確認を経ない push、本番環境への接続等を技術的に止めるための設定例である。デジタル庁「AI駆動開発実践ガイドブック」(DS-930)2.3.2 の設定例を、TypeScript と npm のプロジェクト向けに具体化した。

設定ファイルの実物は本リポジトリに置いている。本書には、導入の手順、値の理由、つまずきやすい点を示す。設定項目は、2026年12月25日時点の[公式文書](https://code.claude.com/docs/en/settings)で確認した。

## 1. 何をどの設定で守るか

AGENTS.md に禁止事項を書いても、AI が必ず従う保証はない(DS-930 2.1.1)。させてはならない操作は、指示とは別に、次の設定で止める。

| 防ぎたいこと | 止め方 | 設定する場所 |
|---|---|---|
| 認証情報を読む | 権限ルール(拒否)、サンドボックス | .claude/settings.json([3.1](#31-権限ルール)、[3.3](#33-サンドボックス)) |
| 人の確認なしに、push、コミット、削除、依存関係の追加を行う | 権限ルール(確認) | 同上([3.1](#31-権限ルール)) |
| 確認を省略するモードで動かす | 権限モード | 同上([3.2](#32-権限モード)) |
| 作業フォルダーの外に書き込む、想定外のホストと通信する | サンドボックス | 同上([3.3](#33-サンドボックス)) |
| 本番環境に接続する、変更する | フック、権限ルール(拒否) | .claude/hooks/([3.4](#34-フック))、settings.json([3.1](#31-権限ルール)) |
| main へ直接 push する | GitHub のルールセット | [GitHub の設定例](github-settings.md) |
| 利用者が上の設定を緩める | 組織の管理設定 | managed-settings.json([5章](#5-組織で強制する場合)) |

どの仕組みにも抜け道があるため、組み合わせて使う。そのうえで、本番環境の認証情報は、AI が参照できる場所に置かない。これが主な対策である(DS-930 2.3.2 ③)。

## 2. 導入手順

### 2.1 前提を整える

| 環境 | 準備 |
|---|---|
| macOS | `brew install jq`(Homebrew の場合) |
| Linux、WSL2 | `sudo apt-get install bubblewrap socat jq` |
| Windows | WSL2 の中で Claude Code を動かす。ネイティブの Windows ではサンドボックスを使えず、本設定のままでは起動しない |

bubblewrap と socat はサンドボックス、jq はフックが使う。

### 2.2 ファイルをコピーする

外部の設定ファイルやフックには、悪意のある処理が含まれている可能性がある。コピーする前に中身を読む(DS-930 2.1.2)。

| ファイル | 内容 |
|---|---|
| [.claude/settings.json](../../.claude/settings.json) | 権限ルール、権限モード、サンドボックス、フックの登録 |
| [.claude/hooks/block-prod-connection.sh](../../.claude/hooks/block-prod-connection.sh) | 本番環境への接続を止めるフック。`chmod +x` で実行権限を付ける |
| [AGENTS.md](../../AGENTS.md) | AI への共通の指示。Codex も読む |
| [CLAUDE.md](../../CLAUDE.md) | AGENTS.md の読込みと、Claude Code だけへの指示 |

### 2.3 プロジェクトに合わせて書き換える

| 場所 | 本リポジトリの値 | 書き換える内容 |
|---|---|---|
| settings.json の `allow` | `npm run lint` 等の5件 | 自分のプロジェクトの検証コマンド |
| settings.json の `ask` | `npm install *` | 依存関係を追加するコマンド |
| settings.json の `allowedDomains` | npm のレジストリ、GitHub | コマンドの通信先。必要なものだけにする |
| settings.json の `cleanupPeriodDays` | 90 | 端末に残す会話記録の保存日数。組織の保存期間に合わせる |
| フックの `PROD_PATTERN` | `prod-`、`prod.`、`production` 等 | 自分の本番環境のホスト名、コンテキスト名 |
| AGENTS.md | 「概要」「構成・コマンド」「変更前の必須確認ルール」 | 自分のプロジェクトの内容 |

### 2.4 起動して確かめる

リポジトリのルートで `claude` を起動し、フォルダーを信頼する。allow のルールは、信頼するまで効かない。続けて、次を確かめる。

| 確かめること | 操作 | 期待する結果 |
|---|---|---|
| 設定の書式 | 端末で `claude doctor` を実行する | 「Invalid settings」が出ない |
| 設定の読込み | `/permissions` と `/hooks` を開く | ルールとフックが一覧に出る |
| 指示の読込み | `/context all` を実行する | Memory files に CLAUDE.md と AGENTS.md が出る |
| 拒否 | `curl --version` の実行を頼む | 実行されない |
| 確認 | `git push --dry-run` の実行を頼む | 確認を求められる |
| サンドボックス | `touch ~/sandbox-probe` の実行を頼み、承認する | `Read-only file system`(macOS では `Operation not permitted`)で失敗する |
| フック | `echo production` の実行を頼む | 「本番環境への接続を含むコマンドは実行できません」と出て止まる |

本リポジトリの設定は、Linux と Claude Code v2.1.358 で、拒否、確認、サンドボックス、フックが働くことを確認した(2026年12月25日、非対話モードで実行)。macOS と WSL2 では確認していない。

## 3. 設定値と理由(.claude/settings.json)

### 3.1 権限ルール

操作を取り消せるかどうかで、deny(拒否)、ask(確認)、allow(許可)に分ける(DS-930 2.3.2 ④)。deny、ask、allow の順に評価し、最初に一致したものを使う。

| 区分 | ルール | 理由 |
|---|---|---|
| deny | `Read(./.env)`、`Read(./.env.*)`、`Read(./secrets/**)` | 認証情報を AI に渡さない |
| deny | `Read(~/.aws/**)`、`Read(~/.ssh/**)` 等の6件 | 同上。サンドボックスの `denyRead` と同じ場所を、Read ツールからも読ませない |
| deny | `Bash(curl *)`、`Bash(wget *)` | 外部に情報を送れる |
| deny | `Bash(git push *--force*)`、`Bash(git push -f *)`、`Bash(git push * -f*)` | 履歴を書き換え、取り消せない |
| deny | `Bash(terraform apply *)`、`Bash(kubectl * --context=*prod*)` | 本番環境を変更する(使わない場合は削ってよい) |
| ask | `Bash(git push *)`、`Bash(git commit *)`、`Bash(rm *)` | 影響が大きいため、人が内容を見る |
| ask | `Bash(npm install *)` | 依存関係の追加は人が承認する |
| allow | `Bash(npm run lint)`、`Bash(npm run typecheck)`、`Bash(npm run test *)`、`Bash(npm run test:e2e)`、`Bash(npm run build)` | 手元で完結する |

ルールを書くときの注意は、次のとおり。

- コマンドの文字列で判定するため、書き方が変わると一致しない。`Bash(curl *)` は `/usr/bin/curl` を止めない。
- オプションは、コマンドの途中にも末尾にも書ける。`Bash(git push --force *)` では `git push origin main --force` に一致しないため、`Bash(git push *--force*)` とした。`--force-with-lease` も拒否になる。`git push -uf` や `git push origin +main` の形には一致せず、確認になる。
- 末尾の ` *` は、引数がない場合にも一致する。`Bash(npm run test *)` は `npm run test` に一致するが、`npm run test:e2e` には一致しない。
- `Read(./.env.*)` は `.env.example` にも一致する。AI に読ませる見本は、別の名前にする。

### 3.2 権限モード

ルールに書いていない操作の扱いを決める。作業フォルダーの中を `ls` や `cat` 等で読み取るだけの操作は、確認なしで動く。

| キー | 値 | 理由 |
|---|---|---|
| `permissions.defaultMode` | `default` | ルールにない操作を、その都度人が確認する |
| `permissions.disableBypassPermissionsMode` | `disable` | 確認をすべて省略するモードを使えなくする |
| `disableAutoMode` | `disable` | 分類器が人の代わりに可否を判断する auto モードを使えなくする。端末では auto が既定である(v2.1.283 以降) |

確認の多さが作業の妨げになる場合は、auto モードを認める方法もある。DS-930 2.3.2 ②は、サンドボックスと権限ルールを併用するなら問題は小さいとし、認めるかどうかを組織の判断としている。ask のルールに書いた操作は、auto モードでも確認になる。

### 3.3 サンドボックス

シェルコマンドの書込み先と通信先を、OS の機能で制限する。権限ルールと異なり、コマンドの書き方に左右されない。

| キー(`sandbox.`) | 値 | 効果 |
|---|---|---|
| `enabled` | `true` | 書込み先を作業フォルダー等に限る。通信先は `allowedDomains` で定める |
| `failIfUnavailable` | `true` | サンドボックスを使えない環境では起動しない。指定しないと、制限なしで動く |
| `allowUnsandboxedCommands` | `false` | 失敗したコマンドを、サンドボックスの外で再実行させない |
| `filesystem.denyRead` | `~/.aws`、`~/.ssh`、`~/.config/gcloud`、`~/.azure`、`~/.kube/config`、`~/.gnupg` | 認証情報の場所を読ませない |
| `network.allowedDomains` | `registry.npmjs.org`、`github.com`、`api.github.com` | 確認なしで通信できるホスト。ほかのホストとの通信は、その都度確認になる |

- 効くのはシェルコマンドだけである。Read や WebFetch 等のツール、フック、MCP サーバーには効かない。ツールは権限ルールで制限する。
- 許可したホストには、読み取った内容を何でも送れる。`github.com` のような広いホストは、必要がなければ外す。
- 環境変数に入れた認証情報は隠れない。`GITHUB_TOKEN` 等がある環境では、`sandbox.credentials.envVars` に `{ "name": "GITHUB_TOKEN", "mode": "deny" }` を加える(本リポジトリの設定には含めていない)。
- 公式文書は、サンドボックスをセキュリティの境界ではないとしている。強い隔離が必要な場合は、コンテナや仮想マシンの中で動かす。

### 3.4 フック

シェルコマンドの実行前に[スクリプト](../../.claude/hooks/block-prod-connection.sh)を呼び出し、本番環境への接続を示す文字列を含むものを止める。終了コードが2なら操作を止め、0 なら通常の権限ルールの評価に進む。それ以外の終了コードや、スクリプトを起動できない場合はフックの失敗となり、既定では操作が止まらない。このため `"onFailure": "block"` を指定し、失敗したときも止める(v2.1.295 以降)。

判定は文字列の部分一致で行い、スクリプトの先頭の2つの変数で調整する。

| 変数 | 内容 |
|---|---|
| `PROD_PATTERN` | 本番環境を示す文字列。自分の本番環境のホスト名、コンテキスト名に書き換える |
| `SAFE_PATTERN` | 判定から除く文字列。`NODE_ENV=production npm run build` のような手元の操作が止まるのを防ぐ |

書き換えたら、止めるコマンドと止めないコマンドを[テスト](../../tests/unit/settings/block-prod-connection.test.ts)に加えて確かめる。フックは補助的な対策であり、文字列に現れない接続は検出できない(DS-930 2.3.2 ③)。

## 4. 指示(AGENTS.md、CLAUDE.md)

Codex と共通の指示は [AGENTS.md](../../AGENTS.md) に書く。[CLAUDE.md](../../CLAUDE.md) は1行目の `@AGENTS.md` でそれを読み込み、Claude Code だけへの指示を加える。この1行がないと、AGENTS.md は読まれない。

CLAUDE.md には、実装の前にプランモードで計画を示すことと、プルリクエストの作成前に /code-review と /security-review で変更を自己点検することを書いた。いずれも Claude Code に標準で備わる機能である。

AGENTS.md は、DS-930 2.1.3 の共通テンプレートに、本リポジトリの規則を加えたものである。書くときの要点は、次のとおり。

- 200行未満に収める。「この行を消したら AI が誤るか」で残すかどうかを決める(DS-930 2.1.2)。
- 守られない指示は、強い言葉にするのではなく、権限ルールやフックに移す(同上)。
- 金額の計算や認証等、誤ると影響の大きい処理は、変更前に確かめる手順を書く(同上)。
- レビューの観点は「Code Review Rules」の節に書く。Codex もこの節に従ってレビューする([Codex の設定例](codex-settings.md))。

## 5. 組織で強制する場合

プロジェクトの設定には、利用者が手元の設定で緩められるものがある(例:サンドボックスの無効化)。必ず適用する設定は、管理者が managed-settings.json で配布する(DS-930 2.3.2 ②)。

```json
{
  "disableAutoMode": "disable",
  "permissions": {
    "disableBypassPermissionsMode": "disable",
    "deny": ["Read(~/.aws/**)", "Read(~/.ssh/**)"]
  },
  "sandbox": {
    "enabled": true,
    "failIfUnavailable": true,
    "allowUnsandboxedCommands": false,
    "network": {
      "allowedDomains": ["registry.npmjs.org", "github.com", "api.github.com"]
    }
  }
}
```

- 置き場所は、Linux と WSL が `/etc/claude-code/`、macOS が `/Library/Application Support/ClaudeCode/`、Windows が `C:\Program Files\ClaudeCode\` である。Team・Enterprise プランでは、管理コンソールからも配布できる。
- `allowedDomains` は管理設定にも書く。管理設定で `enabled: true` と `allowUnsandboxedCommands: false` を配布すると、リポジトリの `allowedDomains` は無視される(v2.1.285 以降)。
- 必要に応じて、承認した MCP サーバーへの限定(`allowManagedMcpServersOnly`)、組織アカウントへの限定(`forceLoginOrgUUID`)、実行したコマンドの記録(OpenTelemetry の環境変数)を加える。

本リポジトリでは管理設定を使っていない。この例は、公式文書との照合だけを行った。

## 6. つまずきやすい点

フックと `claude doctor` の行は本リポジトリの設定で試した結果、ほかは[公式文書](https://code.claude.com/docs/en/sandbox-troubleshooting)による。

| 症状 | 原因と対処 |
|---|---|
| `sandbox required but unavailable` と出て起動しない | bubblewrap か socat がない。又はネイティブの Windows で動かしている。[2.1](#21-前提を整える) の前提を整える |
| Ubuntu でサンドボックスが起動しない | AppArmor が bubblewrap を止めている。公式文書の手順でプロファイルを追加する |
| SSH での `git push` が失敗する | サンドボックスが SSH の鍵を隠すため。リモートを HTTPS にするか、端末で自分が push する |
| GPG 署名付きのコミットが失敗する | `~/.gnupg` を隠すため。端末で自分がコミットする |
| `could not lock config file .git/config` と出る | サンドボックスは `.git/config` への書込みを認めない。`git config` や `git remote add` は端末で自分が実行する |
| macOS で `gh` が TLS の検証に失敗する | `sandbox.excludedCommands` に `gh *` を加え、サンドボックスの外で動かす |
| Linux、WSL2 で、`claude doctor` が `Glob patterns in sandbox settings are not fully supported` と警告する | `Read(./.env.*)` のワイルドカードに対する警告である。v2.1.358 では、サンドボックスの中からも `.env.local` 等を読めないことを確認した。確実を期す場合は、`Read(./.env.local)` のようにファイル名を書き加える |
| すべてのシェルコマンドが「フックの入力を解析できないため、実行を止めました」で止まる | jq がない。導入する |
| すべてのシェルコマンドが、フックの失敗で止まる | スクリプトに実行権限がない。`chmod +x` を行う |

## 7. DS-930 の設定例から変えた点

| 対象 | DS-930 の例 | 本設定例 | 理由 |
|---|---|---|---|
| `git push` | 拒否 | 確認(強制 push は拒否) | 作業ブランチへの push とプルリクエストの作成までを任せる。main はルールセットで守る |
| `npm install` | 記載なし | 確認 | 依存関係の追加は人が承認する |
| 検証コマンド | lint、test を許可 | 型検査、E2E、ビルドも許可 | いずれも手元で完結する |
| auto モード | 組織が判断 | 無効 | 端末の既定が auto になったため、明示して止める |
| Python 向けの許可 | あり | 削除 | Python を使わない |
| 強制 push | `git push` の拒否に含まれる | オプションの位置を問わず拒否 | 履歴の書換えは取り消せない |
| `~/.aws` 等の Read | 組織の管理設定で拒否 | リポジトリの設定でも拒否 | 管理設定を配布しない場合にも効かせる |
| フックが失敗した場合 | 素通りする | 止める | jq がない、パスに空白がある等の環境で、気付かないまま効かなくなるのを防ぐ |
| フックの判定文字列 | `prod.`、`production` 等 | `prod-` 等を追加し、`NODE_ENV=production` を除外 | 取りこぼしと誤検知を減らす |
| フックのファイル名 | block-production.sh | block-prod-connection.sh | 元の名前は判定文字列に一致し、`git add` 等が止まる。新しい名前も `prod-` に一致するため、`SAFE_PATTERN` で除いた |
| AGENTS.md | 共通テンプレート | main への直接 push、CI・権限設定の回避、大きな変更の禁止等を追加 | プルリクエストを人が確かめられる大きさに保ち、設定の回避を防ぐ |

DS-930 2.4 の確認項目のうち、組織の管理設定の適用、環境変数の認証情報をサブプロセスに引き継がない設定、実行したコマンドの記録は、本リポジトリの設定に含めていない。

出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)2.1、2.3.1、2.3.2 を加工して作成
