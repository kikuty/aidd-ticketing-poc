# GitHub・Codex の設定(DS-930 準拠)

| 項目 | 内容 |
|---|---|
| 版 | 第1.1版 |
| 作成日 | 2026年12月19日 |
| 最終更新日 | 2026年12月20日 |
| 改訂履歴 | 第1.0版:初版。第1.1版:企画書第1.2版(ログイン、DB、コンテナの追加)に合わせて更新 |
| 参照基準 | デジタル庁「AI駆動開発実践ガイドブック」(DS-930)版1.0 |
| 参照した公式情報 | GitHub Docs、OpenAI Codex ドキュメント(2026年12月19日時点) |

## はじめに

デジタル庁「AI駆動開発実践ガイドブック」(DS-930)は、AI コーディングエージェントを安全に使うための要求事項と設定の考え方を示している。しかし、実際のリポジトリで「何を、どの値で、どの順に」設定すればよいかは、利用者が具体化する必要がある。

本書と「Claude Code の設定」は、架空のチケット発券システムの PoC(Proof of Concept:概念実証)を題材に、AI 駆動開発を支える3つの技術、Claude Code(AI による実装)、GitHub(成果物の正本の管理と CI/CD)、Codex(AI による独立したレビュー)の設定を、そのまま使える具体例として示す。

- **DS-930 に準拠**:DS-930 の設定例・テンプレートは文言をすべて含め、変更点と理由を明記した。
- **具体例に基づく**:TypeScript・Hono による Web アプリケーション(サーバ側で HTML を生成し、DB に SQLite を用いる)を題材とし、設定値を本 PoC の実値で示した。
- **実機で確認済み**:公開リポジトリに実際に適用し、動作を確かめた項目には【実機】を付した。

本書は GitHub と Codex の設定を扱う。Claude Code の設定は「Claude Code の設定」に示す。

## 目次

1. 役割分担
2. GitHub の設定方針 — DS-930 の要求と設定の対応
3. Codex の設定方針 — レビュー観点(DS-930 の9項目)を含む
4. GitHub の設定手順 — 画面操作とワークフローの実例を順序どおりに
5. Codex の設定手順 — 接続から自動レビューまで
6. DS-930 2.4 チェックリストとの対応
7. 本 PoC での適用状況
8. 参考資料

## 記載の方針

記載の方針は次のとおりとし、「Claude Code の設定」と共通とする。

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
| GitHub | 成果物の正本、プルリクエスト、ブランチ保護、CI/CD、セキュリティスキャン | 1.5.1、2.3.6 |
| Codex | プルリクエストの独立レビュー(AI を用いたスキャン)。実装を担う Claude Code とは別のツールで検証する | 2.3.6 ④、2.3.7 |

## 2. GitHub の設定方針(DS-930 との対応)

本章は、DS-930 の要求事項に対して GitHub で何を設定するかを示す。具体的な操作は 4章に示す。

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
| 初回コミット | README のみを既定ブランチに作成し、直後にブランチ保護を設定する | 空のリポジトリには保護対象のブランチがないため(本 PoC で追加) |

### 2.2 ブランチ保護

DS-930 2.3.6 ①(転記)

> main/master ブランチへの直接プッシュを禁止し、プルリクエスト(GitLab ではマージリクエスト)でのレビューと自動チェックの合格を経た場合のみ更新できるように設定する(「1.5.1. 成果物管理の原則」(リポジトリ運用の原則)の設定例)。

既定ブランチ(main)に GitHub のルールセットで次のルールを設定し、管理者にも適用する(バイパスを許可しない)。操作は本書 4.2、4.8 による。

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
| コードカバレッジ計測 | Istanbul・pytest-cov・JaCoCo | 必須 | Vitest のカバレッジ(Istanbul または V8)(必須チェック。当面は計測のみとし、しきい値は実装工程で定める) |
| コンテナイメージスキャン | Trivy・Grype | 推奨(コンテナ利用時) | Trivy(Docker イメージのビルド後、GitHub Container Registry への登録前に実行する。CD の構築時に追加する) |
| IaC セキュリティスキャン | Checkov・tfsec | 推奨(IaC 利用時) | 対象外(IaC を利用しないため) |

### 2.5 マージ前のセキュリティチェック

DS-930 2.3.6 ④は、プルリクエストのたびに次の2種類のチェックを自動で行うことが望ましいとしている(要旨)。

1. ルールに基づく静的解析(SAST):既知の脆弱性のパターン、シークレットの埋め込み等を検出する。
2. AI を用いたスキャン:ルールでは検出しにくいリスクを検出する。

チェックの結果は承認者も確認できるようにし、検出事項は原則として修正してからマージする。修正しない場合は、リスクと対応方針を記載し、承認を経たうえで Issue に記録する。AI を用いたスキャンの結果は誤検出や見落としを含み得るため、採否は人が判断する。

| チェック | 本 PoC |
|---|---|
| ルールに基づく SAST | CodeQL(プルリクエストごと、結果は Security タブとプルリクエストに表示) |
| AI を用いたスキャン | Codex のレビュー(本書 3章)。必須チェックとしない |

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
| CICD-SEC-9 | アーティファクト整合性検証不足 | コード署名・SBOM 生成 | SBOM 生成(本書 2.7)。GitHub Container Registry に登録する Docker イメージには、GitHub の artifact attestation(ビルドの来歴の証明)を付与する(CD の構築時に追加する) |
| CICD-SEC-10 | ログ・可視性の不足 | 監査ログ保持(AI 利用ログ要件と連動) | プルリクエストと Actions のログを保持する。AI 利用ログはプルリクエストの本文で代替する(企画書10章 No.4) |

### 2.7 SBOM・CBOM

| DS-930 | 要旨 | 本 PoC |
|---|---|---|
| 2.3.6 ⑥ SBOM | プルリクエストのたびに SBOM を自動生成する(CycloneDX・SPDX 等)。公表後の脆弱性情報と継続的に照合し、担当者に通知する | プルリクエストごとに SBOM を生成してアーティファクトとして保存する。継続的な照合は Dependabot alerts で行う。Docker イメージに含まれる OS・ミドルウェアの SBOM(DS-930 1.6.6 ②)は、CD の構築時にイメージを対象として生成する |
| 2.3.6 ⑦ CBOM | 暗号の利用状況の一覧(CycloneDX 1.6 以降)を作成し、組織の暗号の基準と照合する | パスワードのハッシュ化、セッション・CSRF 対策で暗号を利用するため対象とする。CBOM の自動生成ツールは発展途上である(DS-930 2.3.6 ⑦)ため、当面は利用する暗号(アルゴリズム、鍵長、ライブラリ)の一覧を設計工程で作成し、CodeQL による危殆化した暗号の検出と組み合わせる |

### 2.8 その他のリポジトリ設定(本 PoC で追加)

| 設定 | 値 | 理由 |
|---|---|---|
| Dependabot security updates | 有効 | 依存関係の脆弱性の修正を自動で提案させる |
| Private vulnerability reporting | 有効 | 公開リポジトリで脆弱性の報告を受け付ける |
| プルリクエストテンプレート | .github/pull_request_template.md に AI 利用ログの項目を設ける | DS-930 1.4.3 の記録項目をプルリクエスト単位で記録する |
| CODEOWNERS | 認証・認可のコードを対象に設定する(対象のパスは設計工程で確定する) | 認証・アクセス権限は、DS-930 2.1.1 の4が挙げる重要なロジックに当たるため。ただし、作成者は自分のプルリクエストを承認できないため、本 PoC では Require review from Code Owners を有効にせず、レビュー対象の明示にとどめる |
| Automatically delete head branches | 有効 | マージ済みブランチを残さない |

## 3. Codex の設定方針(DS-930 との対応)

本章は、DS-930 の要求事項に対して Codex で何を設定するかを示す。具体的な操作は 5章に示す。

### 3.1 有効化

| 設定 | 値 |
|---|---|
| リポジトリの接続 | Codex にリポジトリを接続し、Code review を有効にする【実機】 |
| 起動方法 | 自動レビューを有効にする(本書 5.3)。プルリクエストに「@codex review」とコメントする手動での起動は補完とする【実機】 |
| 必須チェック | 必須チェックとしない。AI を用いたスキャンの結果は誤検出や見落としを含み得るため、採否は人が判断する(DS-930 2.3.6 ④) |
| データの取扱い | 学習への利用の有無、保持期間を契約プランごとに確認する(DS-930 1.8)【机上】 |

### 3.2 レビュー観点(AGENTS.md の Code Review Rules)

Codex は、リポジトリの AGENTS.md の「Code Review Rules」節をレビュー指示として読む。DS-930 2.3.7 の9項目の文言をすべて転記し、本 PoC に関係しない項目はコメントアウトした。この節は「Claude Code の設定」4.3 の AGENTS.md の末尾に置き、人のレビュー観点としても共通に用いる。

```markdown
## Code Review Rules
<!-- DS-930 2.3.7「AI 生成コードのレビュー必須項目」を転記 -->
以下の観点でレビューし、セキュリティについては SAST（AI を用いたスキャンを含む）の検出結果もあわせて確認する。

1. 機能正確性： 仕様どおりに動作するか、エッジケースでも正しく動作するか
2. セキュリティ： 入力検証・認証・認可・暗号化・ログ出力が適切か（OWASP Top 10 準拠）。セキュアコーディングの規約に沿っているか。SAST（AI を用いたスキャンを含む）の検出結果を確認し、対処されているか。暗号は、組織の基準（CRYPTREC 暗号リスト等）に沿ったものを用いているか
3. パフォーマンス： 不要なループ・N+1 問題（データを 1 件ずつ繰り返し取得することにより、問合せ回数が過大になる問題）・メモリリーク（使用済みのメモリが解放されず蓄積する不具合）等がないか
4. 可読性・保守性： コーディング規約への準拠、適切な命名・コメント
5. 依存関係： AI が提案したライブラリのライセンス・脆弱性状況
<!-- 本 PoC 対象外（データベース・データ移行がないため）:
6. データ構造・データ移行： データベースのスキーマ、データの移行・変換の処理を生成・変更した場合、既存のデータとの互換性、データの欠損・重複・不整合、識別子の一意性及び既存のシステムへの影響を確認したか。データの削除、型の変換、コード体系の変更等の元に戻せない変更を伴う場合は、影響範囲、移行の方法及び復旧の方法を事前に確認しているか
-->
7. ハードコーディング： 機密情報・接続情報等がソースコードに直接記載されていないか
<!-- 本 PoC 対象外（システムに LLM を組み込まないため）:
8. LLM の組込み： 開発するシステムに LLM を組み込む場合、プロンプトインジェクション、LLM の出力を検証せずに後続の処理に用いること、LLM に与える権限の過剰等への対策が適切か（OWASP Top 10 for LLM Applications 参照）
-->
9. 運用性・保守性： ログ・監視・通知により、システムの状態や障害の原因を把握できるか。AI を組み込むシステムでは、推論にかかる利用量・費用を監視し、上限を設定しているか（推論にかかる費用の管理は DS-920 等による）
```

### 3.3 留意事項

- OpenAI 公式ドキュメントは、GitHub 上の Codex のレビューは P0・P1 の指摘に限って投稿されるとしている。ただし本 PoC では P2 の指摘も投稿された【実機】。このため、重要度にかかわらず、作成者は投稿されたすべての指摘に採否と理由を返信する(本 PoC で追加)。
- 形式面の確認(書式、lint)は Codex に求めず、CI に任せる。

## 4. GitHub の設定手順(公開リポジトリ)

本章は、上から順に行う。順序の理由は次のとおり。

- ブランチ保護(4.2)は、既定ブランチができた直後に設定し、直接 push できる期間を最小にする。
- 必須チェックは、画面の候補に表示される実行済みのチェックから選ぶのが確実であるため、ブランチ保護は必須チェックを除くルール(4.2)と、ワークフローを一度実行した後の必須チェック(4.8)の2段階で設定する。Require code scanning results も、CodeQL を有効にする(4.7)前に設定すると、ツールが未設定であるためにマージが止まり、4.6 のプルリクエストをマージできなくなる。このため 4.8 で追加する。
- Actions の権限(4.5)は、ワークフローの追加(4.6)より前に絞り、最初の実行から最小権限で動かす。
- CodeQL の Default setup(GitHub が解析の設定を自動で決める方式。4.7)は、ワークフロー(GitHub Actions)も解析対象となるため、4.6 の後であれば有効にできる【実機】。TypeScript は、コードが入った時点で解析対象に加わる(推測)。

画面の名称は 2026年12月19日時点の GitHub の画面による(サイドバーの「Code, planning, and automation」「Security and quality」の区分)。【実機】と付したもの以外は【机上】である。

### 4.1 リポジトリの作成

| 項目 | 設定 |
|---|---|
| Owner | 組織(本書 2.1) |
| Visibility | Public |
| オブジェクト形式 | SHA-1(既定値。SHA-256 を選ばない)【実機】 |
| Add a README file | 有効(初回コミットを README のみとする) |

README のみの初回コミットは既定ブランチに直接作成される。DS-930 2.3.6 ①は直接プッシュを禁止しているが、空のリポジトリには保護対象のブランチがないため、これを唯一の例外とし、直ちに 4.2 を行う。

### 4.2 ルールセット(第1段階)(Settings > Rulesets > Rulesets > New ruleset > New branch ruleset)

| 項目 | 設定 |
|---|---|
| Ruleset name | protect-main |
| Enforcement status | Active |
| Bypass list | 空(管理者も含め例外を設けない) |
| Target branches | Include default branch |
| Rules | 本書 2.2 の表のとおり(Require status checks to pass と Require code scanning results を除く) |

この段階では Require status checks to pass と Require code scanning results を設定しない(いずれも 4.8 で追加する)。

### 4.3 リポジトリの一般設定(Settings > General)

| 項目 | 設定 | 対応 |
|---|---|---|
| Features: Wikis、Projects、Discussions | 使わないものは無効 | 本書 2.6 CICD-SEC-7 |
| Pull Requests: Allow squash merging | 有効(他のマージ方式は任意) | 本 PoC で追加。1プルリクエスト1コミットとし、追跡を容易にする |
| Automatically delete head branches | 有効 | 本書 2.8 |

### 4.4 セキュリティ機能(Settings > Advanced Security)

| 項目 | 設定 | 対応 |
|---|---|---|
| Private vulnerability reporting | 有効【実機】 | 本書 2.8 |
| Dependency graph | 有効(公開リポジトリは既定で有効) | 本書 2.7 |
| Dependabot alerts | 有効 | 本書 2.4、2.7 |
| Dependabot security updates | 有効【実機】 | 本書 2.8 |
| Secret Protection: Secret scanning、Push protection | 有効【実機】 | 本書 2.4 |

CodeQL は 4.7 で有効にする。

### 4.5 Actions の設定(Settings > Actions > General)

| 項目 | 設定 | 対応 |
|---|---|---|
| Actions permissions | 所有者のアクションと、選択した外部のアクションのみを許可する | 本書 2.6 CICD-SEC-8 |
| Require actions to be pinned to a full-length commit SHA | 有効(推測:提供状況は設定時に確認する) | 本書 2.6 CICD-SEC-8 |
| Fork pull request workflows from outside collaborators | Require approval for all external contributors | 本書 2.6 CICD-SEC-4 |
| Workflow permissions | Read repository contents and packages permissions | 本書 2.6 CICD-SEC-5 |
| Allow GitHub Actions to create and approve pull requests | 無効 | 本書 2.6 CICD-SEC-5 |

### 4.6 設定ファイル一式の追加(プルリクエスト)

次のファイルを1つのプルリクエストで追加する。4.2 によりプルリクエストが必須となっているため、作業ブランチから作成する【実機】。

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
      # package.json が追加されるまで(実装工程の開始前)は以降の手順をスキップする
      - id: pkg
        run: echo "exists=$([ -f package.json ] && echo true || echo false)" >> "$GITHUB_OUTPUT"
      - if: steps.pkg.outputs.exists == 'true'
        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: "26"
          cache: npm
      - if: steps.pkg.outputs.exists == 'true'
        run: npm ci
      - if: steps.pkg.outputs.exists == 'true'
        run: npm run lint
      - if: steps.pkg.outputs.exists == 'true'
        run: npm run typecheck
      - if: steps.pkg.outputs.exists == 'true'
        run: npm run test -- --coverage
      - if: steps.pkg.outputs.exists == 'true'
        run: npm run build
  e2e:
    needs: lint-test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - id: pkg
        run: echo "exists=$([ -f package.json ] && echo true || echo false)" >> "$GITHUB_OUTPUT"
      - if: steps.pkg.outputs.exists == 'true'
        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: "26"
          cache: npm
      - if: steps.pkg.outputs.exists == 'true'
        run: npm ci
      - if: steps.pkg.outputs.exists == 'true'
        run: npx playwright install --with-deps chromium
      - if: steps.pkg.outputs.exists == 'true'
        run: npm run test:e2e
```

ci.yml の各項目の意味は、次のとおりである。

- on:実行の契機。プルリクエストの作成・更新時と、main への push 時に実行する。
- permissions:ワークフローに渡す GITHUB_TOKEN(自動で発行されるトークン)の権限。contents: read で読取りのみとする。
- jobs:lint-test と e2e の2つのジョブからなる。needs: lint-test により、e2e は lint-test の成功後に実行する。ジョブ名(lint-test、e2e)は、本書 4.8 で必須チェックとして指定する名前になる。
- uses:外部のアクションを呼び出す。@ の後をコミット SHA で固定する。
- id: pkg の手順:package.json の有無を出力し、以降の手順の if で参照する。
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

- ci.yml は、package.json がない間(実装工程の開始前)は各手順をスキップする。スキップしたジョブも成功として扱われるため、それまでの必須チェックの合格は検査を伴わない。
- CodeQL は本書 4.7 の Default setup で動かすため、ワークフローファイルは置かない。解析条件を細かく変える場合は Advanced setup(codeql.yml)に切り替える。
- dependency-review.yml は、中程度(moderate)以上の脆弱性がある依存関係を追加するプルリクエストを失敗させる。拒否するライセンス(deny-licenses。本例ではコピーレフト型の GPL-3.0、AGPL-3.0 系)は本 PoC での例であり、組織の OSS 利用方針に合わせる。なお、deny-licenses は v5.0.1 の時点で非推奨(次のメジャー版で削除の可能性あり)とされているため、組織の方針が許可するライセンスの一覧で定まる場合は allow-licenses に切り替える【机上】。
- SBOM は、DS-930 2.3.6 ⑥のとおりプルリクエストごとに生成し、アーティファクトとして保存する。公表後の脆弱性との継続的な照合は、Dependabot alerts が依存関係グラフを対象に行う。
- いずれのワークフローも GITHUB_TOKEN の権限を contents: read に限り、シークレットを使わない。CD のワークフロー(Docker イメージのビルドと GitHub Container Registry への登録)は後の工程で追加し、そのジョブにのみ packages: write を付与する。公開環境へのデプロイ(オプション)でシークレットが必要な場合は、Environments に保存する。
- プルリクエストテンプレートの「AI の利用」は、AI 利用ログの代替とする(企画書10章 No.4)。指示(プロンプト)の原文は記載しない。
- Dependabot の npm の更新は、package.json がない間は失敗する(推測)。

マージ前に、lint-test、e2e、dependency-review、sbom の各チェックが成功し、Codex のレビューが投稿されたことを確認した【実機】。

### 4.7 CodeQL の有効化(Settings > Advanced Security)

| 項目 | 設定 | 対応 |
|---|---|---|
| Code scanning: CodeQL analysis | Set up > Default。実行契機はプルリクエストと main への push | 本書 2.4、2.5 |

4.6 のワークフローが main に入った後に有効にする。対象言語は自動で検出され、当初は GitHub Actions(ワークフロー)が解析される。有効化後、main 上で CodeQL の解析(Analyze (actions))が成功したことを確認した【実機】。

### 4.8 ルールセット(第2段階):必須チェックの追加

4.2 のルールセットを編集し、次を追加する。

| 項目 | 設定 |
|---|---|
| Require status checks to pass | 有効 |
| Require branches to be up to date before merging | 有効 |
| 必須とするチェック | lint-test、e2e、dependency-review【実機】 |
| Require code scanning results | 有効。Add tool で CodeQL を追加し、しきい値は Alerts を Errors、Security alerts を High or higher とする(重大度の高い警告が残る場合にマージを止める)【実機】 |

CodeQL は、必須チェック(Require status checks to pass)ではなく Require code scanning results で指定する。CodeQL のチェック名は解析する言語ごとに作られ(例:Analyze (actions))、言語が増えると変わるためである。Codex のレビューは必須チェックに含めない(本書 3.1)。

## 5. Codex の設定手順

本章は、上から順に行う。GitHub の設定(4章)との間で順序の制約があるのは、5.2 が対象リポジトリの作成(本書 4.1)を前提とすることのみである。

画面の名称は 2026年12月19日時点の OpenAI 公式ドキュメント(Codex code review in GitHub)による。【実機】と付したもの以外は【机上】である。

### 5.1 契約とデータの取扱い(DS-930 1.3、1.8)

| 項目 | 設定 |
|---|---|
| 契約 | 組織で利用する場合は、入力が学習に使われない法人向けプラン(ChatGPT Business/Enterprise 等)を用いる。OpenAI は、法人向けの提供では入力を学習に用いないとしている |
| 個人向けプランの場合 | 入力が学習に使われ得るため、データコントロール(またはプライバシーポータル)で学習への利用を停止する。個人向けプランを組織の正式な利用に用いることは、DS-930 1.3(組織が契約・管理するアカウント)に適合しない |
| 確認事項 | データの保持期間、処理・保存場所を契約プランごとに確認し、記録する |
| 利用量 | Codex のレビューは、契約プランの Codex の利用枠を消費する【机上】。自動レビューの対象とトリガー(本書 5.3)は、利用量も踏まえて決める |

### 5.2 GitHub との接続

本書 4.1 でリポジトリを作成した後に行う。

| 手順 | 設定 | 対応 |
|---|---|---|
| 1 | Codex の画面から GitHub アカウントを接続する【実機】 | — |
| 2 | GitHub App のインストール時、Repository access で Only select repositories を選び、対象リポジトリだけを指定する | 最小権限(DS-930 1.6、2.3.3) |
| 3 | 対象リポジトリが SHA-1 形式であることを確認する(本書 4.1)【実機】 | 本 PoC で追加 |

### 5.3 コードレビューの有効化(chatgpt.com/settings/code-review)

本書 4.6 のプルリクエストより前に有効にしておくと、そのプルリクエスト自体を Codex にレビューさせられる(必須の順序ではない)。対象リポジトリの設定画面(共同作業者間で共有されるリポジトリ設定)で、次のとおり設定する。各項目は「個人の設定に従う」も選べるが、個人設定の変更に左右されないよう、リポジトリ側で明示する。

| 画面の項目(日本語表示) | 設定 | 対応 |
|---|---|---|
| コードをレビュー:自動レビュー | オン【実機】 | プルリクエストのたびに AI を用いたスキャンを自動で行う(DS-930 2.3.6 ④、2.4 A ③) |
| レビュー対象 | すべての作成者のプルリクエスト(Dependabot のプルリクエストを含む) | 同上 |
| トリガー | プルリクエストの作成時と、push による更新時 | 修正の push ごとに再レビューする |
| 網羅的なレビュー | オフ | 指摘の範囲と利用量の増加を避ける(推測)。必要に応じて見直す |
| レビューの指示:AGENTS.md | リポジトリの AGENTS.md(本書 5.5) | DS-930 2.1.3、2.3.7 |
| レビューの指示:SECURITY.md | 作成しない(セキュリティレビューは任意のため。本書 5.4) | — |
| 手動での起動 | プルリクエストに「@codex review」とコメントする【実機】 | 自動レビューの補完 |

### 5.4 セキュリティレビュー(任意)

| 画面の項目 | 設定 |
|---|---|
| Review security vulnerabilities:Auto security review | 有効(研究プレビューのため任意) |
| Review | 対象とするプルリクエストの作成者を選ぶ |
| Trigger | Whenever code review runs |

手動では「@codex security review」とコメントする。結果はプルリクエストに表示され、詳細は Codex のタスクの Security Report タブで確認する。研究プレビューの機能であるため、結果は参考とし、ルールに基づく SAST(CodeQL)の代替としない。

### 5.5 レビュー指示(AGENTS.md)

AGENTS.md は本書 4.6 のプルリクエストで追加する。Code Review Rules の内容は本書 3.2 による。

| 項目 | 設定 |
|---|---|
| 置き場所 | リポジトリのルートの AGENTS.md。特定のディレクトリにだけ適用する規則は、そのディレクトリの AGENTS.md に書く(変更されたファイルに近いものも適用される) |
| 見出し | 「## Code Review Rules」(本書 3.2) |
| 書き方 | OpenAI は、確認する内容、例外、理由を簡潔に書き、形式面の確認は CI に任せることを推奨している。本書 3.2 は DS-930 2.3.7 の文言を転記したため番号付きの箇条書きとしているが、公式ドキュメントの例は「###」見出しで観点をまとめる形である |
| 一回限りの観点指定 | 「@codex review for <観点>」のようにコメントで指定する |

### 5.6 運用

- Codex のレビューは必須チェックにしない(本書 3.1)。
- 作成者は、すべての指摘に採否と理由を返信する。採用しない指摘のうち重大なものは、承認者がその判断を確認する(本 PoC で追加)。
- レビューが投稿されない場合は、リポジトリの接続、対象リポジトリでのコードレビューの有効化、コメントの綴り(@codex review)、自動レビューの契機の設定を確認する。

## 6. DS-930 2.4 チェックリストとの対応

DS-930 2.4「A. プロジェクト開始前チェックリスト」の「③ リポジトリ・CI/CD」の各項目と、本書の節の対応を示す。

| DS-930 2.4 のチェック項目(要旨) | 本書の対応節 |
|---|---|
| 組織管理リポジトリを作成し、適切なアクセス権限を設定した | 本書 2.1、4.1 |
| ブランチ保護ルール(PR 必須・自動チェック必須)を設定した | 本書 2.2、4.2、4.8 |
| CI/CD パイプラインに SAST・シークレットスキャン・依存関係スキャン・カバレッジ計測を組み込んだ | 本書 2.3、2.4、4.6、4.7 |
| プルリクエストのたびに SAST と AI を用いたスキャンが自動で行われ、結果を承認者も確認できる | 本書 2.5、3章、5.3 |
| SBOM を自動で生成し、脆弱性情報と継続的に照合して通知される | 本書 2.7、4.6 |
| (暗号を利用するシステムの場合)CBOM を作成した | 本書 2.7 |
| サンドボックス、権限ルール、サブプロセスへの資格情報の引継ぎ、コマンドの記録、AI エージェント設定ファイル | 「Claude Code の設定」2〜4章、6章 |
| プロジェクト計画書の AI 活用方針をセキュリティ担当に共有し、確認を受けた | 対象外(設定ではなく手続であるため) |

## 7. 本 PoC での適用状況

2026年12月20日時点。

| 項目 | 状況 |
|---|---|
| リポジトリ(SHA-1、公開) | 適用済み【実機】。検証用のため、所有者は組織としていない(本書 2.1 の推奨とは異なる。企画書10章 No.2、No.3) |
| ルールセット(第1段階) | 適用済み【実機】。承認数0(本書 2.2) |
| 一般設定、セキュリティ機能、Actions の設定 | 適用済み【実機】 |
| 設定ファイル一式 | 適用済み(プルリクエスト #2)【実機】 |
| CodeQL | 適用済み(Default setup、解析対象は GitHub Actions)【実機】 |
| ルールセット(第2段階) | 必須チェック3件と Require code scanning results(CodeQL)を適用済み【実機】 |
| Codex のレビュー | 自動レビューを有効化【実機】。自動起動の動作は次のプルリクエストで確認する |
| CD、コンテナイメージスキャン、イメージの SBOM・artifact attestation、CBOM、CODEOWNERS | 未適用。設計工程以降で追加する |

## 8. 参考資料

- 出典:「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)1.5.1、1.6.6、2.1.1、2.3.6、2.3.7、2.4 を加工して作成。公共データ利用規約(第1.0版)に基づき利用した
- GitHub Docs: Rulesets、Code scanning(CodeQL)、Secret scanning、Dependabot、Dependency review、Security hardening for GitHub Actions
- OpenAI: Codex code review in GitHub
