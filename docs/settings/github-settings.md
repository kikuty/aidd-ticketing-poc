# GitHub の設定(DS-930 準拠)

| 項目 | 内容 |
|---|---|
| 版 | 第1.5版 |
| 作成日 | 2026年12月19日 |
| 最終更新日 | 2026年12月25日 |
| 改訂履歴 | 第1.0版:初版。第1.1版:企画書第1.2版(ログイン、DB、コンテナの追加)に合わせて更新。第1.2版:ci.yml の実装工程の開始前用のスキップ条件の削除を反映。第1.3版:CD(cd.yml)、コンテナイメージスキャン、イメージの SBOM、artifact attestation、Dependabot の docker の追加を反映。第1.4版:「GitHub・Codex の設定」を「GitHub の設定」と「Codex の設定」に分割。3.6 の留意事項から、package.json がない間(実装工程の開始前)の記載を削除。第1.5版:README に合わせて表現を統一。5章の適用状況と、カバレッジのしきい値、CodeQL の解析対象、CBOM・CODEOWNERS の記載を実態に合わせて更新 |
| 参照基準 | デジタル庁「AI駆動開発実践ガイドブック」(DS-930)版1.0 |
| 参照した公式情報 | GitHub Docs(2026年12月19日時点) |

## はじめに

デジタル庁が公開した「AI駆動開発実践ガイドブック」(DS-930)は、政府情報システムの開発に AI コーディングエージェントを取り入れるための実践的なガイドブックである。一方で、どのツールに何を任せ、どのように設定するかは、利用者が具体化する必要がある。

本書、「Claude Code の設定」及び「Codex の設定」は、架空のチケット発券システムの PoC(Proof of Concept:概念実証)を題材に、その具体化の一例として、Claude Code(実装)・GitHub(CI/CD)・Codex(レビュー)の設定例を示す。設定の背景と、動作確認の内容もあわせて示す。

- **DS-930 に忠実に**:DS-930 の設定例・テンプレートは文言をすべて含め、変更点には理由を明記した。
- **具体例に基づく**:TypeScript・Hono による Web アプリケーション(サーバ側で HTML を生成し、DB に SQLite を用いる)を題材とし、設定値を本 PoC の実値で示した。
- **確認状況を明示**:公開リポジトリに実際に適用し、動作を確かめた項目には【実機】を付した。

本書は GitHub の設定を扱う。その他の設定は、[Claude Code の設定](claude-code-settings.md)及び[Codex の設定](codex-settings.md)に示す。

## 目次

1. 役割分担
2. GitHub の設定方針 — DS-930 の要求と設定の対応
3. GitHub の設定手順 — 画面操作とワークフローの実例を順序どおりに
4. DS-930 2.4 チェックリストとの対応
5. 本 PoC での適用状況
6. 参考資料

## 記載の方針

記載の方針は次のとおりとし、「Claude Code の設定」及び「Codex の設定」と共通とする。

- DS-930 に例・テンプレート・表がある事項は、その文言をすべて含めたうえで、本 PoC での実現方法を示す。
- 本 PoC に関係しない部分は削除しない。コード中はコメントアウトし、コメントを書けない形式(JSON)では「削除(コメントアウト相当)」、表中では「対象外」として、理由を記録する。
- 追加した事項は、本 PoC 固有のものを「本 PoC で追加」、本 PoC に限らず組織に推奨するもの(管理設定等)を「本書で追加」と明記する。
- 確認状況を【実機】(本 PoC で動作を確認)、【実機:配置】(本 PoC のリポジトリに配置済みだが、動作は未確認)、【机上】(公式ドキュメントとの照合のみ)で示す。
- 読者には、Git の基本操作と GitHub のプルリクエストの流れを理解していることを想定する。主な用語は次節に示す。

## 用語

| 用語 | 意味 |
|---|---|
| 正本 | 成果物の唯一の正式な版。本 PoC では GitHub のリポジトリの main ブランチ |
| プルリクエスト | 作業ブランチの変更を main に取り込む前に、差分のレビューと自動チェックを行うための GitHub の仕組み |
| ルールセット | ブランチに対する保護の規則(直接 push の禁止、マージの条件等)をまとめて設定する GitHub の機能。従来のブランチ保護ルールの後継 |
| CI/CD | 継続的インテグレーション/継続的デリバリー。変更のたびにテスト等を自動で実行し、合格したものだけを反映する仕組み |
| GitHub Actions、ワークフロー | GitHub 上で CI/CD を実行する機能と、その手順を記した YAML ファイル(.github/workflows/ に置く) |
| 必須チェック | マージの条件として合格を求める CI のチェック(status check) |
| SAST | 静的アプリケーションセキュリティテスト。ソースコードを実行せずに脆弱性のパターンを検出する。本 PoC では CodeQL を用いる |
| シークレットスキャン | パスワードや API キー等の認証情報がコミットに含まれていないかを検出する機能 |
| SBOM | Software Bill of Materials。ソフトウェアを構成する部品(依存ライブラリ等)とその版の一覧 |
| Dependabot | 依存関係の既知の脆弱性を通知し、更新のプルリクエストを自動で作成する GitHub の機能 |

## 1. 役割分担

| ツール | 役割 | DS-930 |
|---|---|---|
| GitHub | CI/CD(プルリクエスト、必須チェック、ルールセット、セキュリティスキャン)、成果物の正本の管理 | 1.5.1、2.3.6 |

## 2. GitHub の設定方針(DS-930 との対応)

本章は、DS-930 の要求事項に対して GitHub で何を設定するかを示す。具体的な操作は 3章に示す。

本章の「本 PoC」の設定は、公開リポジトリを前提とする。DS-930 1.5.1 ③は、リポジトリの Web 公開を原則として行わないとしている。本 PoC は、架空のシステムで機密情報を含まないため、検証の過程を共有する目的で公開しており、DS-930 に対する割り切りとして企画書10章(No.3)に記録した。公開リポジトリでは、本章の機能はすべて追加の契約なしで利用できる。組織で非公開リポジトリとして運用する場合は、次の契約が必要となる(GitHub Docs「About GitHub's security features」、2026年12月19日時点)。

| 機能 | 非公開リポジトリで必要な契約 |
|---|---|
| ルールセット・ブランチ保護 | GitHub Pro(個人)、GitHub Team、GitHub Enterprise Cloud のいずれか |
| Code scanning(CodeQL)、dependency review | GitHub Code Security(Team/Enterprise Cloud で購入、コミッター単位) |
| Secret scanning、Push protection | GitHub Secret Protection(Team/Enterprise Cloud で購入、コミッター単位) |
| Dependabot、依存関係グラフ・SBOM の出力 | 全プランで利用可 |
| GitHub Actions | 無料枠を超える実行時間は有料 |

### 2.1 リポジトリの作成

DS-930 1.5.1 は、成果物の正本を組織管理リポジトリで一元管理し、個人アカウントのリポジトリを保存・共有に用いないとしている。

| 設定 | 値 | 理由 |
|---|---|---|
| 所有者 | 組織(Organization) | DS-930 1.5.1 |
| オブジェクト形式 | SHA-1 | SHA-256 形式では Codex のレビューが失敗した【実機】(本 PoC で追加) |
| 初回コミット | README のみを既定ブランチに作成し、直後にルールセットを設定する | 空のリポジトリには保護対象のブランチがないため(本 PoC で追加) |

### 2.2 ルールセット(ブランチ保護)

DS-930 2.3.6 ①(転記)

> main/master ブランチへの直接プッシュを禁止し、プルリクエスト(GitLab ではマージリクエスト)でのレビューと自動チェックの合格を経た場合のみ更新できるように設定する(「1.5.1. 成果物管理の原則」(リポジトリ運用の原則)の設定例)。

既定ブランチ(main)に GitHub のルールセットで次のルールを設定し、管理者にも適用する(バイパスを許可しない)。操作は本書 3.2、3.8 による。

| ルール | 意味 | 推奨値 | 本 PoC | DS-930 との対応 |
|---|---|---|---|---|
| Restrict deletions | ブランチの削除を禁止する | 有効 | 有効【実機】 | 本 PoC で追加 |
| Block force pushes | 履歴を書き換える push(force push)を禁止する | 有効 | 有効【実機】 | 直接プッシュの禁止 |
| Require a pull request before merging | 変更の取込みをプルリクエスト経由に限る | 有効 | 有効【実機】 | プルリクエストでのレビュー |
| Required approvals | マージに必要な承認の数 | 1以上 | 0【実機】 | 他者のレビューを経てから反映(DS-930 1.5.1 ②) |
| Dismiss stale pull request approvals when new commits are pushed | 承認の後に新しいコミットが push されたら、承認を取り消す | 有効 | 有効【実機】 | 本 PoC で追加 |
| Require approval of the most recent reviewable push | 最後に push した人以外による承認を求める | 有効 | 無効【実機】 | 本 PoC で追加 |
| Require conversation resolution before merging | レビューのコメントのスレッドがすべて解決済みであることを求める | 有効 | 有効【実機】 | 本 PoC で追加 |
| Require status checks to pass | 指定した CI のチェックの合格を求める | 有効(本書 2.4 の必須チェック) | 有効【実機】 | 自動チェックの合格 |
| Require code scanning results | 指定したコードスキャンの結果に、しきい値以上の警告がないことを求める | 有効(CodeQL) | 有効【実機】 | 自動チェックの合格 |

作成者は自分のプルリクエストを承認できないため、承認者を確保できない検証用のリポジトリでは、Required approvals を0とし、Require approval of the most recent reviewable push を無効とする必要がある。本 PoC はこの設定とした(企画書10章 No.1)。この場合は、Codex のレビューと必須チェックを通過したうえでマージし、他者のレビューを経ていないことをプルリクエストに記録する。

### 2.3 パイプラインの実行順序

DS-930 2.3.6 ②の例を転記し、本 PoC に関係しないツールをコメントアウトした。

```text
git push
 → lint（ruff / ESLint 等）
     # 本 PoC: ESLint、型検査（tsc --noEmit）。ruff は Python 用のため対象外
 → セキュリティ静的解析（bandit / CodeQL 等）
     # 本 PoC: CodeQL。bandit は Python 用のため対象外
 → シークレットスキャン（gitleaks）
     # 本 PoC: GitHub の Secret scanning と Push protection で代替
 → 依存関係脆弱性スキャン（Dependabot / Trivy 等）
     # 本 PoC: Dependabot alerts、dependency-review-action
 → pytest / jest（カバレッジ計測）
     # 本 PoC: Vitest（カバレッジ計測）、Playwright。pytest は Python 用のため対象外
 → デプロイ（全チェックパス時のみ）
     # 本 PoC: Docker イメージを GitHub Container Registry に登録する。公開環境（Render 等）へのデプロイはオプション
```

### 2.4 プルリクエストごとに実行するチェック

DS-930 2.3.6 ③ 表32 を転記し、本 PoC の実現方法の列を加えた。

| チェック種別 | ツール例 | 必須/推奨(例) | 本 PoC |
|---|---|---|---|
| 静的解析(Lint) | ESLint・Pylint・golangci-lint | 必須 | ESLint、tsc --noEmit(必須チェック) |
| SAST(静的アプリケーションセキュリティテスト) | CodeQL・Semgrep・Bandit | 必須 | CodeQL(Require code scanning results で必須化) |
| シークレットスキャン | gitleaks・GitHub Advanced Security | 必須 | Secret scanning、Push protection(リポジトリ設定で常時有効)【実機】 |
| 依存関係脆弱性スキャン | Dependabot・Trivy・Snyk | 必須 | Dependabot alerts、dependency-review-action(必須チェック) |
| コードカバレッジ計測 | Istanbul・pytest-cov・JaCoCo | 必須 | Vitest のカバレッジ(V8)(必須チェック。分岐の網羅率のしきい値を vitest.config.ts に設定し、下回る場合は失敗させる) |
| コンテナイメージスキャン | Trivy・Grype | 推奨(コンテナ利用時) | Trivy(CD のワークフロー cd.yml で、Docker イメージのビルド後、GitHub Container Registry への登録前に実行する。修正版のある HIGH 以上の脆弱性で失敗させる。プルリクエストでも実行する。Trivy のイメージは Dependabot の対象外のため、リリースの前に手動で更新する) |
| IaC セキュリティスキャン | Checkov・tfsec | 推奨(IaC 利用時) | 対象外(IaC を利用しないため) |

### 2.5 マージ前のセキュリティチェック

DS-930 2.3.6 ④は、プルリクエストのたびに次の2種類のチェックを自動で行うことが望ましいとしている(要旨)。

1. ルールに基づく静的解析(SAST):既知の脆弱性のパターン、シークレットの埋め込み等を検出する。
2. AI を用いたスキャン:ルールでは検出しにくいリスクを検出する。

チェックの結果は承認者も確認できるようにし、検出事項は原則として修正してからマージする。修正しない場合は、リスクと対応方針を記載し、承認を経たうえで Issue に記録する。AI を用いたスキャンの結果は誤検出や見落としを含み得るため、採否は人が判断する。

| チェック | 本 PoC |
|---|---|
| ルールに基づく SAST | CodeQL(プルリクエストごと、結果は Security タブとプルリクエストに表示) |
| AI を用いたスキャン | Codex のレビュー(「Codex の設定」2章)。必須チェックとしない |

### 2.6 OWASP CI/CD Security Top 10 への対応

DS-930 2.3.6 ⑤ 表33 を転記し、本 PoC の設定の列を加えた。

| # | リスク | 対策 | 本 PoC の設定 |
|---|---|---|---|
| CICD-SEC-1 | フロー制御の不備 | ブランチ保護ルール・必須レビュー設定 | 本書 2.2 のルールセット |
| CICD-SEC-2 | 不適切な IAM | 最小権限原則・定期的な権限棚卸し | リポジトリの協力者を最小限とする |
| CICD-SEC-3 | 依存関係チェーン悪用 | Dependabot・lock ファイル固定 | Dependabot(npm、github-actions)、package-lock.json をコミットし CI では npm ci を用いる |
| CICD-SEC-4 | パイプライン汚染 | 外部 PR での secrets アクセス制限 | pull_request_target(フォークからのプルリクエストでもシークレットにアクセスできる実行契機)を用いない。フォークからのプルリクエストのワークフロー実行に承認を要求する |
| CICD-SEC-5 | パイプラインの実行権限(PBAC)の不備 | ジョブごとに必要最小限の権限・シークレットのみを付与 | ワークフロー既定の GITHUB_TOKEN を読み取りのみとし、ジョブごとに permissions で付与する。packages: write は GitHub Container Registry に登録するジョブにのみ付与する |
| CICD-SEC-6 | 認証情報の管理の不備 | シークレット管理機能の使用、ハードコードの禁止(gitleaks 等による検出) | GitHub Secrets/Environments、Secret scanning。セッションの署名鍵等はリポジトリに含めず、環境変数で与える |
| CICD-SEC-7 | 安全でないシステム構成 | CI/CD 基盤(ランナー等)の構成の堅牢化・更新、不要な機能の無効化 | GitHub ホストランナーを用いる。不要な機能(Wiki 等)を無効にする |
| CICD-SEC-8 | サードパーティサービス管理不足 | 外部のアクション(GitHub Actions 等)はコミットハッシュ(SHA)で固定して利用(@v4 等のタグ指定は参照先が書き換えられるおそれがある) | uses をコミット SHA で指定する |
| CICD-SEC-9 | アーティファクト整合性検証不足 | コード署名・SBOM 生成 | SBOM 生成(本書 2.7)。GitHub Container Registry に登録する Docker イメージには、GitHub の artifact attestation(ビルドの来歴の証明)を付与する(cd.yml の publish ジョブ)。イメージの SBOM も cd.yml で生成する |
| CICD-SEC-10 | ログ・可視性の不足 | 監査ログ保持(AI 利用ログ要件と連動) | プルリクエストと Actions のログを保持する。AI 利用ログはプルリクエストの本文で代替する(企画書10章 No.4) |

### 2.7 SBOM・CBOM

| DS-930 | 要旨 | 本 PoC |
|---|---|---|
| 2.3.6 ⑥ SBOM | プルリクエストのたびに SBOM を自動生成する(CycloneDX・SPDX 等)。公表後の脆弱性情報と継続的に照合し、担当者に通知する | プルリクエストごとに SBOM を生成してアーティファクトとして保存する。継続的な照合は Dependabot alerts で行う。Docker イメージに含まれる OS・ミドルウェアの SBOM(DS-930 1.6.6 ②)は、cd.yml でイメージを対象として生成する |
| 2.3.6 ⑦ CBOM | 暗号の利用状況の一覧(CycloneDX 1.6 以降)を作成し、組織の暗号の基準と照合する | パスワードのハッシュ化、セッション・CSRF 対策で暗号を利用するため対象とする。CBOM の自動生成ツールは発展途上である(DS-930 2.3.6 ⑦)ため、本 PoC では CBOM を作成していない。利用する暗号の方式は、アーキテクチャ設計書6章と ADR-0003 に示し、CodeQL による危殆化した暗号の検出と組み合わせる |

### 2.8 その他のリポジトリ設定(本 PoC で追加)

| 設定 | 値 | 理由 |
|---|---|---|
| Dependabot security updates | 有効 | 依存関係の脆弱性の修正を自動で提案させる |
| Private vulnerability reporting | 有効 | 公開リポジトリで脆弱性の報告を受け付ける |
| プルリクエストテンプレート | .github/pull_request_template.md に AI 利用ログの項目を設ける | DS-930 1.4.3 の記録項目をプルリクエスト単位で記録する |
| CODEOWNERS | 認証・認可のコードを対象に設定する(本 PoC では未設定) | 認証・アクセス権限は、DS-930 2.1.2 の4が挙げる重要なロジックに当たるため。ただし、作成者は自分のプルリクエストを承認できないため、設定する場合も Require review from Code Owners は有効にせず、レビュー対象の明示にとどめる |
| Automatically delete head branches | 有効 | マージ済みブランチを残さない |

## 3. GitHub の設定手順(公開リポジトリ)

本章は、上から順に行う。順序の理由は次のとおり。

- ルールセット(3.2)は、既定ブランチができた直後に設定し、直接 push できる期間を最小にする。
- 必須チェックは、画面の候補に表示される実行済みのチェックから選ぶのが確実であるため、ルールセットは必須チェックを除くルール(3.2)と、ワークフローを一度実行した後の必須チェック(3.8)の2段階で設定する。Require code scanning results も、CodeQL を有効にする(3.7)前に設定すると、ツールが未設定であるためにマージが止まり、3.6 のプルリクエストをマージできなくなる。このため 3.8 で追加する。
- Actions の権限(3.5)は、ワークフローの追加(3.6)より前に絞り、最初の実行から最小権限で動かす。
- CodeQL の Default setup(GitHub が解析の設定を自動で決める方式。3.7)は、ワークフロー(GitHub Actions)も解析対象となるため、3.6 の後であれば有効にできる【実機】。アプリケーションのコードを追加した後は、JavaScript/TypeScript も解析対象とした【実機】。

画面の名称は 2026年12月19日時点の GitHub の画面による(サイドバーの「Code, planning, and automation」「Security and quality」の区分)。【実機】と付したもの以外は【机上】である。

### 3.1 リポジトリの作成

| 項目 | 設定 |
|---|---|
| Owner | 組織(本書 2.1) |
| Visibility | Public |
| オブジェクト形式 | SHA-1(既定値。SHA-256 を選ばない)【実機】 |
| Add a README file | 有効(初回コミットを README のみとする) |

README のみの初回コミットは既定ブランチに直接作成される。DS-930 2.3.6 ①は直接プッシュを禁止しているが、空のリポジトリには保護対象のブランチがないため、これを唯一の例外とし、直ちに 3.2 を行う。

### 3.2 ルールセット(第1段階)(Settings > Rulesets > Rulesets > New ruleset > New branch ruleset)

| 項目 | 設定 |
|---|---|
| Ruleset name | protect-main |
| Enforcement status | Active |
| Bypass list | 空(管理者も含め例外を設けない) |
| Target branches | Include default branch |
| Rules | 本書 2.2 の表のとおり(Require status checks to pass と Require code scanning results を除く) |

この段階では Require status checks to pass と Require code scanning results を設定しない(いずれも 3.8 で追加する)。

### 3.3 リポジトリの一般設定(Settings > General)

| 項目 | 設定 | 対応 |
|---|---|---|
| Features: Wikis、Projects、Discussions | 使わないものは無効 | 本書 2.6 CICD-SEC-7 |
| Pull Requests: Allow squash merging | 有効(他のマージ方式は任意) | 本 PoC で追加。1プルリクエスト1コミットとし、追跡を容易にする |
| Automatically delete head branches | 有効 | 本書 2.8 |

### 3.4 セキュリティ機能(Settings > Advanced Security)

| 項目 | 設定 | 対応 |
|---|---|---|
| Private vulnerability reporting | 有効【実機】 | 本書 2.8 |
| Dependency graph | 有効(公開リポジトリは既定で有効) | 本書 2.7 |
| Dependabot alerts | 有効 | 本書 2.4、2.7 |
| Dependabot security updates | 有効【実機】 | 本書 2.8 |
| Secret Protection: Secret scanning、Push protection | 有効【実機】 | 本書 2.4 |

CodeQL は 3.7 で有効にする。

### 3.5 Actions の設定(Settings > Actions > General)

| 項目 | 設定 | 対応 |
|---|---|---|
| Actions permissions | 所有者のアクションと、選択した外部のアクションのみを許可する | 本書 2.6 CICD-SEC-8 |
| Require actions to be pinned to a full-length commit SHA | 有効(推測:提供状況は設定時に確認する) | 本書 2.6 CICD-SEC-8 |
| Fork pull request workflows from outside collaborators | Require approval for all external contributors | 本書 2.6 CICD-SEC-4 |
| Workflow permissions | Read repository contents and packages permissions | 本書 2.6 CICD-SEC-5 |
| Allow GitHub Actions to create and approve pull requests | 無効 | 本書 2.6 CICD-SEC-5 |

### 3.6 設定ファイル一式の追加(プルリクエスト)

次のファイルを1つのプルリクエストで追加する。3.2 によりプルリクエストが必須となっているため、作業ブランチから作成する【実機】。

| ファイル | 内容 | 記載箇所 |
|---|---|---|
| .github/workflows/ci.yml | lint、型検査、テストとカバレッジ、ビルド、E2E | 本節 |
| .github/workflows/dependency-review.yml | 依存関係の脆弱性とライセンス | 本節 |
| .github/workflows/sbom.yml | プルリクエストごとの SBOM 生成 | 本節 |
| .github/dependabot.yml | 依存関係と外部アクションの更新 | 本節 |
| .github/pull_request_template.md | AI 利用ログの記録項目 | 本節 |
| AGENTS.md、CLAUDE.md | AI への指示 | 「Claude Code の設定」4.3、4.4 |
| .claude/settings.json、.claude/hooks/block-prod-connection.sh | Claude Code の権限ルール、サンドボックス、フック | 「Claude Code の設定」3.1、3.3 |

以下は本リポジトリに配置した内容である【実機】。外部のアクションはコミット SHA で固定し、行末のコメントに版を残す(DS-930 2.3.6 ⑤ CICD-SEC-8)。SHA は、各アクションのリリースのタグが指すコミットから取得した(2026年12月19日時点の最新版)。Node.js の版は、2026年12月時点の LTS である 26 とする。

.github/workflows/ci.yml

```yaml
name: CI
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  lint-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: "26"
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test -- --coverage
      - run: npm run build
  e2e:
    needs: lint-test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: "26"
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
```

ci.yml の各項目の意味は、次のとおりである。

- on:実行の契機。プルリクエストの作成・更新時と、main への push 時に実行する。
- permissions:ワークフローに渡す GITHUB_TOKEN(自動で発行されるトークン)の権限。contents: read で読取りのみとする。
- jobs:lint-test と e2e の2つのジョブからなる。needs: lint-test により、e2e は lint-test の成功後に実行する。ジョブ名(lint-test、e2e)は、本書 3.8 で必須チェックとして指定する名前になる。
- uses:外部のアクションを呼び出す。@ の後をコミット SHA で固定する。
- npm ci:package-lock.json のとおりに依存関係を導入する。npm install と異なり、ロックファイルを更新しないため、再現性がある。

.github/workflows/dependency-review.yml

```yaml
name: dependency-review
on:
  pull_request:
permissions:
  contents: read
jobs:
  dependency-review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: actions/dependency-review-action@bbc44d14a204704ccc493733616cd1e93a0321ec # v5.0.1
        with:
          fail-on-severity: moderate
          deny-licenses: GPL-3.0-only, GPL-3.0-or-later, AGPL-3.0-only, AGPL-3.0-or-later
```

.github/workflows/sbom.yml

```yaml
name: sbom
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  sbom:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: anchore/sbom-action@dfcb83b97731532d72be422cbc51ee64adb6fd56 # v0.24.4
        with:
          path: .
          format: spdx-json
          artifact-name: sbom.spdx.json
```

.github/dependabot.yml

```yaml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
  # Dockerfile のベースイメージ(ダイジェストで固定)を更新する
  - package-ecosystem: docker
    directory: /
    schedule:
      interval: weekly
```

.github/pull_request_template.md(DS-930 1.4.3 の記録項目のうち、プルリクエストで記録するもの)

```markdown
## 変更の目的
- 関連 Issue:
- 要求 ID:

## AI の利用
- ツール名・モデル名:
- AI を利用した範囲と指示内容の概要:
- 入力した情報の区分:
- 個人情報の入力の有無と措置:
- 出力の概要と採否:
- 人が確認・修正した内容:

## テスト・静的解析の結果(失敗を含む)

## Codex の指摘への対応
```

留意事項は次のとおり。

- CodeQL は本書 3.7 の Default setup で動かすため、ワークフローファイルは置かない。解析条件を細かく変える場合は Advanced setup(codeql.yml)に切り替える。
- dependency-review.yml は、中程度(moderate)以上の脆弱性がある依存関係を追加するプルリクエストを失敗させる。拒否するライセンス(deny-licenses。本例ではコピーレフト型の GPL-3.0、AGPL-3.0 系)は本 PoC での例であり、組織の OSS 利用方針に合わせる。なお、deny-licenses は v5.0.1 の時点で非推奨(次のメジャー版で削除の可能性あり)とされているため、組織の方針が許可するライセンスの一覧で定まる場合は allow-licenses に切り替える【机上】。
- SBOM は、DS-930 2.3.6 ⑥のとおりプルリクエストごとに生成し、アーティファクトとして保存する。公表後の脆弱性との継続的な照合は、Dependabot alerts が依存関係グラフを対象に行う。
- いずれのワークフローも GITHUB_TOKEN の権限を contents: read に限り、シークレットを使わない。CD のワークフロー(cd.yml)は、プルリクエストと main への push ではイメージのビルド・起動確認・脆弱性スキャン・SBOM の生成だけを行い、リリースのタグ(v*)の push の時だけ publish ジョブで GitHub Container Registry への登録と来歴の証明を行う。packages: write(と来歴の証明に要る id-token: write、attestations: write)は publish ジョブにのみ付与する。公開環境へのデプロイ(オプション)でシークレットが必要な場合は、Environments に保存する。
- プルリクエストテンプレートの「AI の利用」は、AI 利用ログの代替とする(企画書10章 No.4)。指示(プロンプト)の原文は記載しない。

マージ前に、lint-test、e2e、dependency-review、sbom の各チェックが成功し、Codex のレビューが投稿されたことを確認した【実機】。

### 3.7 CodeQL の有効化(Settings > Advanced Security)

| 項目 | 設定 | 対応 |
|---|---|---|
| Code scanning: CodeQL analysis | Set up > Default。実行契機はプルリクエストと main への push | 本書 2.4、2.5 |

3.6 のワークフローが main に入った後に有効にする。対象言語は自動で検出され、当初は GitHub Actions(ワークフロー)が解析される。有効化後、main 上で CodeQL の解析(Analyze (actions)、コードの追加後は Analyze (javascript-typescript) も)が成功したことを確認した【実機】。

### 3.8 ルールセット(第2段階):必須チェックの追加

3.2 のルールセットを編集し、次を追加する。

| 項目 | 設定 |
|---|---|
| Require status checks to pass | 有効 |
| Require branches to be up to date before merging | 有効 |
| 必須とするチェック | lint-test、e2e、dependency-review【実機】 |
| Require code scanning results | 有効。Add tool で CodeQL を追加し、しきい値は Alerts を Errors、Security alerts を High or higher とする(重大度の高い警告が残る場合にマージを止める)【実機】 |

CodeQL は、必須チェック(Require status checks to pass)ではなく Require code scanning results で指定する。CodeQL のチェック名は解析する言語ごとに作られ(例:Analyze (actions))、言語が増えると変わるためである。Codex のレビューは必須チェックに含めない(「Codex の設定」2.1)。

## 4. DS-930 2.4 チェックリストとの対応

DS-930 2.4「A. プロジェクト開始前チェックリスト」の「③ リポジトリ・CI/CD」の各項目と、本書の節の対応を示す。

| DS-930 2.4 のチェック項目(要旨) | 本書の対応節 |
|---|---|
| 組織管理リポジトリを作成し、適切なアクセス権限を設定した | 本書 2.1、3.1 |
| ブランチ保護ルール(PR 必須・自動チェック必須)を設定した | 本書 2.2、3.2、3.8 |
| CI/CD パイプラインに SAST・シークレットスキャン・依存関係スキャン・カバレッジ計測を組み込んだ | 本書 2.3、2.4、3.6、3.7 |
| プルリクエストのたびに SAST と AI を用いたスキャンが自動で行われ、結果を承認者も確認できる | 本書 2.5、「Codex の設定」2章、3.3 |
| SBOM を自動で生成し、脆弱性情報と継続的に照合して通知される | 本書 2.7、3.6 |
| (暗号を利用するシステムの場合)CBOM を作成した | 本書 2.7 |
| サンドボックス、権限ルール、サブプロセスへの資格情報の引継ぎ、コマンドの記録、AI エージェント設定ファイル | 「Claude Code の設定」2〜4章、6章 |
| プロジェクト計画書の AI 活用方針をセキュリティ担当に共有し、確認を受けた | 対象外(設定ではなく手続であるため) |

## 5. 本 PoC での適用状況

2026年12月25日時点。

| 項目 | 状況 |
|---|---|
| リポジトリ(SHA-1、公開) | 適用済み【実機】。検証用のため、所有者は組織としていない(本書 2.1 の推奨とは異なる。企画書10章 No.2、No.3) |
| ルールセット(第1段階) | 適用済み【実機】。承認数0(本書 2.2) |
| 一般設定、セキュリティ機能、Actions の設定 | 適用済み【実機】 |
| 設定ファイル一式 | 適用済み(プルリクエスト #2)【実機】 |
| CodeQL | 適用済み(Default setup、解析対象は GitHub Actions と JavaScript/TypeScript)【実機】 |
| ルールセット(第2段階) | 必須チェック3件と Require code scanning results(CodeQL)を適用済み【実機】 |
| CD、コンテナイメージスキャン、イメージの SBOM・artifact attestation | 適用済み(cd.yml)【実機】。v1.0.0 のタグで、GitHub Container Registry への登録と来歴の証明まで動作することを確認した([リリースノート](../release/release-notes-v1.0.0.md) 3章) |
| CBOM、CODEOWNERS | 未適用 |

## 6. 参考資料

- 出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)1.5.1、1.6.6、2.1.2、2.3.6、2.4 を加工して作成。公共データ利用規約(第1.0版)に基づき利用した
- GitHub Docs: Rulesets、Code scanning(CodeQL)、Secret scanning、Dependabot、Dependency review、Security hardening for GitHub Actions
