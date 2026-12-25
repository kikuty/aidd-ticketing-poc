# GitHub の設定例

AI が書いた変更を、自動の検査と人の判断を経ずに main へ反映させないための設定例である。デジタル庁「AI駆動開発実践ガイドブック」(DS-930)2.3.6 を基に、公開リポジトリで実際に設定した値を示す。

画面の名称は2026年12月時点のものである。ワークフロー等の実物は、本リポジトリの [.github/](../../.github/) に置いている。

## 1. 何をどの設定で守るか

| 防ぎたいこと | 止め方 | 設定 | DS-930 2.3.6 |
|---|---|---|---|
| main への直接 push、強制 push、削除 | ルールセット | [2.2](#22-main-を保護する) | ①、CICD-SEC-1 |
| テストや静的解析に失敗した変更のマージ | 必須チェック | [2.6](#26-codeql-と必須チェックを加える) | ①、③ |
| 脆弱なコードの混入 | CodeQL | [2.6](#26-codeql-と必須チェックを加える) | ③、④ |
| 認証情報の混入 | Secret scanning、Push protection | [2.3](#23-セキュリティ機能を有効にする) | ③、CICD-SEC-6 |
| 脆弱な依存関係、使えないライセンスの追加 | dependency review、Dependabot、`npm ci` | [2.3](#23-セキュリティ機能を有効にする)、[2.5](#25-設定ファイルを追加する) | ③、CICD-SEC-3 |
| 外部からのプルリクエストによるワークフローの悪用 | 実行の承認、`pull_request_target` を使わない | [2.4](#24-actions-の権限を絞る)、[2.5](#25-設定ファイルを追加する) | CICD-SEC-4 |
| ワークフローの過大な権限 | 既定を読取りのみにし、必要なジョブにだけ追加 | [2.4](#24-actions-の権限を絞る)、[2.5](#25-設定ファイルを追加する) | CICD-SEC-5 |
| 外部アクションのすり替え | コミット SHA で固定 | [2.4](#24-actions-の権限を絞る)、[2.5](#25-設定ファイルを追加する) | CICD-SEC-8 |
| 中身や出所の分からない成果物の配布 | SBOM、イメージのスキャン、来歴の証明 | [2.5](#25-設定ファイルを追加する) | ③、⑥、CICD-SEC-9 |

CICD-SEC は、OWASP CI/CD Security Top 10 の番号である(DS-930 2.3.6 ⑤ 表33)。残りの2、7、10には、協力者を最小限にする、使わない機能(Wiki 等)を無効にする、プルリクエストと Actions のログを残す、で対応する。

## 2. 設定手順

上から順に行う。必須チェックと CodeQL の条件は、最後(2.6)に加える。先に加えると、結果を出すワークフローがまだないため、最初のプルリクエストをマージできなくなる。

### 2.1 リポジトリを作る

| 項目 | 値 | 理由 |
|---|---|---|
| Owner | 組織 | 個人アカウントのリポジトリを成果物の保存・共有に使わない(DS-930 1.5.1) |
| Add a README file | 有効 | 空のリポジトリには、保護する対象のブランチがない |
| オブジェクト形式 | SHA-1(既定) | SHA-256 では Codex のレビューが失敗した |

### 2.2 main を保護する

Settings > Rulesets > Rulesets > New ruleset > New branch ruleset で作る。

| 項目 | 値 | 補足 |
|---|---|---|
| Enforcement status | Active | |
| Bypass list | 空 | 管理者も例外にしない |
| Target branches | Include default branch | |
| Restrict deletions、Block force pushes | 有効 | |
| Require a pull request before merging | 有効 | main への直接 push を拒否する |
| Required approvals | 1以上 | 作成者は自分のプルリクエストを承認できない |
| Dismiss stale pull request approvals when new commits are pushed | 有効 | 承認の後に加えた変更を、承認なしでマージさせない |
| Require approval of the most recent reviewable push | 有効 | 最後に push した人以外の承認を求める |
| Require conversation resolution before merging | 有効 | 指摘を未対応のまま残さない |

承認者を確保できない検証用のリポジトリでは、Required approvals を0、Require approval of the most recent reviewable push を無効にする。本リポジトリもこの設定とし、Codex のレビューと必須チェックで補った([企画書](../planning/planning.md)10章)。

### 2.3 セキュリティ機能を有効にする

Settings > Advanced Security で、次を有効にする。

- Dependabot alerts、Dependabot security updates
- Secret scanning、Push protection
- Private vulnerability reporting(公開リポジトリの場合)

### 2.4 Actions の権限を絞る

Settings > Actions > General で設定する。ワークフローを追加する前に行い、最初の実行から最小の権限で動かす。

| 項目 | 値 |
|---|---|
| Actions permissions | Allow OWNER, and select non-OWNER, actions and reusable workflows を選び、GitHub 製のアクションと `anchore/sbom-action@*` を許可する(本リポジトリのワークフローが使うもの) |
| Require actions to be pinned to a full-length commit SHA | 有効 |
| Approval for running fork pull request workflows from contributors | Require approval for all external contributors |
| Workflow permissions | Read repository contents and packages permissions |
| Allow GitHub Actions to create and approve pull requests | 無効 |

### 2.5 設定ファイルを追加する

次のファイルを、作業ブランチからプルリクエストで追加する。

| ファイル | 役割 | 書き換える箇所 |
|---|---|---|
| [ci.yml](../../.github/workflows/ci.yml) | lint、型検査、テストとカバレッジ、ビルド、E2E | 実行するコマンド、Node.js の版 |
| [dependency-review.yml](../../.github/workflows/dependency-review.yml) | 中程度以上の脆弱性があるか、許可しないライセンスの依存関係を加えるプルリクエストを失敗させる | 組織のライセンスの方針。`deny-licenses` は非推奨のため、新しく作る場合は `allow-licenses` を使う |
| [sbom.yml](../../.github/workflows/sbom.yml) | プルリクエストごとに SBOM を作り、保存する | なし |
| [cd.yml](../../.github/workflows/cd.yml) | コンテナのビルド、起動確認、Trivy によるスキャン、SBOM の作成。タグ(v*)の時だけ、レジストリへの登録と来歴の証明を行う | イメージ名、起動確認の[スクリプト](../../scripts/smoke-container.sh)、Trivy の版 |
| [dependabot.yml](../../.github/dependabot.yml) | npm、Actions、Docker のベースイメージの更新を毎週確認する | 使う package-ecosystem |
| [pull_request_template.md](../../.github/pull_request_template.md) | AI の利用範囲、テストの結果、指摘への対応を記録する | 組織が定める AI 利用ログの項目(DS-930 1.4.3) |

ワークフローを自分で書く場合も、次の4点は守る。

- 先頭に `permissions: contents: read` を置き、書込みが必要なジョブにだけ権限を足す。
- 外部のアクションは `uses: actions/checkout@<40桁の SHA> # v7.0.1` の形で固定する。版をコメントに残すと、Dependabot が両方を更新する。
- 依存関係は `npm ci` で導入する。`npm install` と異なり、ロックファイルを書き換えない。
- `pull_request_target` を使わない。フォークからのプルリクエストでも、シークレットを参照できる状態で動いてしまう。

### 2.6 CodeQL と必須チェックを加える

2.5 のプルリクエストをマージした後に行う。

1. Settings > Advanced Security の CodeQL analysis で、Set up > Default を選ぶ。
2. 2.2 のルールセットに、次を加える。

| 項目 | 値 |
|---|---|
| Require status checks to pass | 有効。`lint-test`、`e2e`、`dependency-review` を選ぶ(ワークフローのジョブ名。一度実行すると候補に出る) |
| Require branches to be up to date before merging | 有効 |
| Require code scanning results | 有効。CodeQL を選び、Alerts は Errors、Security alerts は High or higher とする |

- CodeQL は、解析する言語ごとにチェックの名前が変わる。必須チェックではなく、Require code scanning results で指定する。
- コンテナのスキャンもマージの条件にする場合は、cd.yml のジョブ `container` を必須チェックに加える(本リポジトリでは加えていない)。
- Codex のレビューは必須チェックにしない([Codex の設定例](codex-settings.md))。

## 3. 動作確認

| 確かめること | 操作 | 期待する結果 |
|---|---|---|
| 直接 push の拒否 | main に空のコミットを作って push する | ルールセットにより拒否される |
| 必須チェック | テストを1つ失敗させたプルリクエストを作る | マージできない |
| CodeQL | プルリクエストのチェックの一覧を見る | CodeQL の結果が出る |
| SBOM | sbom ワークフローの実行結果を開く | 成果物に `sbom.spdx.json` がある |
| CD | 試験用のタグ(例:v0.0.1)を push する(確認後にタグとイメージを消す) | イメージがレジストリに登録される |

本リポジトリでは、必須チェックと CodeQL を経たマージ、SBOM の生成、CD によるイメージの登録を確認した。直接 push の拒否は、設定値を確認しただけで、実際に push して試してはいない。

## 4. つまずきやすい点

フォークの行は[公式文書](https://docs.github.com/en/code-security/concepts/code-scanning/setup-types)、ほかは本リポジトリで実際に起きたことによる。

| 症状 | 原因と対処 |
|---|---|
| プルリクエストで CodeQL が起動せず、結果待ちのままマージできない | 本リポジトリでは8件で起きた。いずれも、コミットを追加して push すると起動した。原因は特定できていない |
| フォークからのプルリクエストをマージできない | CodeQL の Default setup は、フォークからのプルリクエストを解析しない。外部からの変更を受け入れる場合は、Advanced setup(codeql.yml)に切り替える |
| タグの push の時だけ、SBOM の作成が権限不足で失敗する | anchore/sbom-action が、SBOM を GitHub Release に添付しようとするため。`upload-release-assets: false` を指定する |
| レジストリへの最初の登録が `denied` になる | 本リポジトリでは、失敗したジョブを再実行すると登録できた。パッケージの作成直後の一時的な拒否とみられる(推測) |
| CD の誤りにリリースまで気付かない | 登録のジョブはタグの時だけ動く。本リポジトリでは最初のリリースのタグで失敗し、タグを作り直した。試験用のタグで先に確かめる |
| Trivy の版が古いままになる | `docker run` で指定したイメージは Dependabot の対象外である。リリースの前に手で更新する |

## 5. 非公開リポジトリで使う場合

公開リポジトリでは、本書の機能はすべて無料で使える。非公開では、次の契約が必要になる。

| 機能 | 必要な契約 |
|---|---|
| ルールセット | GitHub Pro、Team、Enterprise Cloud のいずれか |
| CodeQL、dependency review | GitHub Code Security(Team、Enterprise Cloud で購入) |
| Secret scanning、Push protection | GitHub Secret Protection(Team、Enterprise Cloud で購入) |
| 来歴の証明(artifact attestation) | GitHub Enterprise Cloud |
| Dependabot、依存関係グラフ | 不要 |
| GitHub Actions | 無料枠を超える実行時間は有料 |

## 6. DS-930 どおりにしていない点

| DS-930 | 本リポジトリ | 理由 |
|---|---|---|
| 1.5.1 組織のリポジトリで管理し、他者のレビューを経て反映する | 所有者は組織ではなく、承認数は0 | 検証用のため。実際の開発では、2.1 と2.2 の値にする |
| 1.5.1 ③ リポジトリの Web 公開は原則として行わない | 公開 | 架空のシステムで機密情報を含まないため |
| 2.3.6 ③ シークレットスキャンの例は gitleaks 等 | GitHub の Secret scanning | Push protection により、push の時点で止められるため |
| 2.3.6 ⑦ CBOM の作成 | 作成していない | 自動で作るツールが発展途上のため。使う暗号は[設計書](../design/architecture.md)6章に示し、危殆化した暗号は CodeQL で検出する |

出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)1.4.3、1.5.1、2.3.6 を加工して作成
