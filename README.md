# aidd-ticketing-poc

[![CI](https://github.com/kikuty/aidd-ticketing-poc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kikuty/aidd-ticketing-poc/actions/workflows/ci.yml) [![Last commit](https://img.shields.io/github/last-commit/kikuty/aidd-ticketing-poc)](https://github.com/kikuty/aidd-ticketing-poc/commits/main) [![Based on DS-930](https://img.shields.io/badge/based%20on-DS--930-0b3d91)](https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79) [![Code: MIT](https://img.shields.io/badge/code-MIT-blue)](LICENSE) [![Docs: CC BY 4.0](https://img.shields.io/badge/docs-CC%20BY%204.0-lightgrey)](docs/LICENSE.md)

**デジタル庁「AI駆動開発実践ガイドブック」(DS-930)に沿って AI 駆動開発を行うための、具体的な設定例を公開するリポジトリである。架空のチケット発券システムを企画からリリースまで開発した [PoC](docs/planning/planning.md) の[結果](docs/poc-result.md)も、うまくいかなかった点を含めて公開している。**

- 📘 **[Claude Code の設定例](docs/settings/claude-code-settings.md)**(実装):権限ルール、サンドボックス、フック、AGENTS.md
- 📘 **[GitHub の設定例](docs/settings/github-settings.md)**(CI/CD):ルールセット、必須チェック、Actions、CodeQL
- 📘 **[Codex の設定例](docs/settings/codex-settings.md)**(レビュー):レビュー観点、コードレビューの設定手順

## 1. DS-930 と、このリポジトリの関係

DS-930 は、政府情報システムの開発に AI コーディングエージェントを取り入れるための実践的なガイドブックである。扱う情報の区分、権限とサンドボックス、CI/CD、レビューまでを一貫した考え方で整理し、Claude Code の設定例や AGENTS.md のテンプレートまで示している。AI に開発を任せる際に「何を守るべきか」を、原則から設定例まで一つの文書で示している点に、大きな価値がある。

一方で、どのツールに何を任せ、どのように設定するかは、利用者が具体化する必要がある。

本リポジトリは、その具体化の一例を示す。

- **市中で広く使われている3つの技術の具体例**:Claude Code が実装し、GitHub が CI/CD を担い、Codex が実装とは別の AI としてレビューを行う。
- **AI 利用の安全性を守る8つの仕組み**:指示・スキルで AI の作業の進め方を定め、権限ルール・サンドボックス・フックで禁止操作を制限し、必須チェック・ルールセット・レビューで main に反映する前の変更を確認する。
- **DS-930 に忠実に**:DS-930 の設定例・テンプレートを踏まえつつ、変更点には理由を明記した。

## 2. 開発環境の全体構成

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontSize": "15px", "lineColor": "#64748b", "primaryTextColor": "#0f172a", "edgeLabelBackground": "#ffffff"}, "flowchart": {"curve": "basis", "wrappingWidth": 240}}}%%
flowchart TB
    Dev(["🧑‍💻 開発者"])

    subgraph CC["Claude Code ─ 実装"]
        direction LR
        Ins["① 📄 指示<br/>AGENTS.md・CLAUDE.md"]
        Skill["② 🧩 スキル<br/>変更の自己点検"]
        Perm["③ 🔒 権限ルール<br/>操作を許可・確認・拒否"]
        Box["④ 📦 サンドボックス<br/>読み書きの場所や通信先を制限"]
        Hook["⑤ 🪝 フック<br/>本番環境への接続を遮断"]
        Ins ~~~ Skill ~~~ Perm ~~~ Box ~~~ Hook
    end

    subgraph GH["GitHub ─ CI/CD"]
        direction LR
        PR["🔀 プルリクエスト"]
        Chk["⑥ ✅ 必須チェック<br/>lint・型検査・テスト・E2E<br/>依存関係・CodeQL"]
        Rule["⑦ 🛡️ ルールセット<br/>main への直接 push を禁止"]
        Main[("🌿 main")]
        PR --> Chk --> Rule -- "人がマージ" --> Main
    end

    subgraph CX["OpenAI Codex ─ レビュー"]
        Rev["⑧ 🔍 レビュー<br/>Code Review Rules に基づく"]
    end

    Dev -- "指示・承認" --> CC
    CC -- "push・<br/>プルリクエストの作成" --> GH
    GH <-. "レビュー・指摘" .-> CX

    classDef ai fill:#eef2ff,stroke:#6366f1,stroke-width:1.5px,color:#1e1b4b,rx:10,ry:10
    classDef gh fill:#ecfdf5,stroke:#10b981,stroke-width:1.5px,color:#064e3b,rx:10,ry:10
    classDef rv fill:#fff7ed,stroke:#f97316,stroke-width:1.5px,color:#7c2d12,rx:10,ry:10
    classDef person fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
    class Ins,Skill,Perm,Box,Hook ai
    class PR,Chk,Rule,Main gh
    class Rev rv
    class Dev person
    style CC fill:#f5f7ff,stroke:#a5b4fc,stroke-width:1px,color:#3730a3
    style GH fill:#f0fdf8,stroke:#6ee7b7,stroke-width:1px,color:#065f46
    style CX fill:#fffaf5,stroke:#fdba74,stroke-width:1px,color:#9a3412
```

| 仕組み | 役割 | 具体的な設定例 |
|---|---|---|
| ① 指示 | AGENTS.md・CLAUDE.md で、規約、コマンド、禁止事項、作業を止める条件を AI に伝える。ただし強制力はない | [Claude Code の設定](docs/settings/claude-code-settings.md) 4章 |
| ② スキル | Claude Code に標準で備わる /code-review・/security-review で、変更を自己点検する。CLAUDE.md の指示に基づき、プルリクエストの作成前に Claude Code が自ら呼び出す | [Claude Code の設定](docs/settings/claude-code-settings.md) 4章 |
| ③ 権限ルール | AI が行う操作を、許可・都度確認・拒否に分ける(例:認証情報の読取りと force push は拒否、git push は都度確認) | [Claude Code の設定](docs/settings/claude-code-settings.md) 3.1 |
| ④ サンドボックス | コマンドが読み書きできる場所や通信先等を、OS の機能で制限する | [Claude Code の設定](docs/settings/claude-code-settings.md) 3.3 |
| ⑤ フック | コマンドの実行直前に自動で動くスクリプト。本番環境への接続を含むコマンドを検出して止める | [Claude Code の設定](docs/settings/claude-code-settings.md) 3.4 |
| ⑥ 必須チェック | プルリクエストごとに lint、型検査、テスト、E2E、依存関係の検査、CodeQL を自動で実行し、合格をマージの条件にする | [GitHub の設定](docs/settings/github-settings.md) 2.6 |
| ⑦ ルールセット | main への直接 push と force push を禁止し、必須チェックの合格とレビューコメントの解決を経た変更だけをマージできるようにする | [GitHub の設定](docs/settings/github-settings.md) 2.2 |
| ⑧ レビュー | 実装とは別の AI(Codex)が、AGENTS.md の Code Review Rules に基づいてプルリクエストをレビューする | [Codex の設定](docs/settings/codex-settings.md) 2〜3章 |

## 3. 具体的な設定例

DS-930 の考え方を踏まえ、Claude Code・GitHub・Codex のそれぞれの設定例を示す。設定の背景と、動作確認内容も示し、AI 駆動開発を実際に始める際にそのまま利用できる内容とした。

| 文書 | 内容 |
|---|---|
| [Claude Code の設定](docs/settings/claude-code-settings.md) | 導入手順、動作確認、設定値と理由(権限ルール・サンドボックス・フック)、AGENTS.md・CLAUDE.md、組織で強制する場合の設定、つまずきやすい点 |
| [GitHub の設定](docs/settings/github-settings.md) | ルールセット・セキュリティ機能・Actions・CodeQL の設定手順、動作確認、つまずきやすい点、非公開リポジトリで使う場合 |
| [Codex の設定](docs/settings/codex-settings.md) | コードレビューの設定手順、レビュー観点(AGENTS.md の Code Review Rules)、つまずきやすい点 |

### 主な設定ファイル

| ファイル | 役割 |
|---|---|
| [AGENTS.md](AGENTS.md) | AI への共通の指示(Claude Code・Codex)とレビュー観点 |
| [CLAUDE.md](CLAUDE.md) | Claude Code 固有の指示(AGENTS.md を読み込む) |
| [.claude/settings.json](.claude/settings.json) | Claude Code の権限ルール、サンドボックス、フックの登録 |
| [.github/workflows/](.github/workflows/) | CI(lint・型検査・テスト・E2E)、CD(コンテナイメージの作成・登録)、依存関係レビュー、SBOM の生成 |

## 4. 開発した PoC の概要

本 PoC の目的は、システムの開発そのものではなく、DS-930 に沿った AI 駆動開発のプロセスと CI/CD を実際に適用し、機能するかを確かめることにある。計画は[企画書](docs/planning/planning.md)に、結果は[PoC の結果](docs/poc-result.md)に示す。

<p align="center"><img src="docs/images/screens.png" width="100%" alt="主な画面と遷移。ログイン画面から販売画面、確認画面、完了画面へ進む。確認画面と完了画面からは販売画面へ戻れる。販売画面と購入履歴画面は相互に移動できる。"></p>

| 項目 | 内容 |
|---|---|
| 題材 | 架空のチケット発券システム。ログインした利用者が公演・券種・枚数(1〜4枚)を選び、確認画面を経て購入を確定する Web アプリケーション。ログイン・販売・確認・完了・購入履歴の5画面からなり、券種ごとの残席と1利用者あたりの購入上限を管理する |
| 開発の種別 | 新規開発(既存のシステム・コード・データなし)。DS-930 のうち既存のコードの改修を前提とする記載は、[企画書](docs/planning/planning.md) 2.1 のとおり読み替えた。実装計画の承認、テスト駆動開発、不具合の修正の手順は DS-930 のとおり行った |
| 進め方 | PoC であっても、DS-930 の7工程(5節)を省略せずに進めた。各工程の成果物はプルリクエストで提出し、Codex のレビューと人の確認を経て受け入れた |
| 技術スタック | TypeScript、Hono、SQLite、Drizzle ORM、Vitest、Playwright、GitHub Actions、CodeQL、Docker(GitHub Container Registry) |
| 主な検証観点 | ルールセットによる直接 push の禁止、必須チェックによるマージ条件、実装と異なるベンダーの AI によるレビュー、権限ルールによる禁止操作の制限、要求から実装・テストまでの追跡 |
| 結果 | 検証観点11件のうち、7件は確認でき、4件は一部の確認にとどまった([PoC の結果](docs/poc-result.md)) |

## 5. 工程と主な成果物

| 工程 | 主な成果物 |
|---|---|
| 企画 | [企画書](docs/planning/planning.md) |
| 要件定義 | [要件定義書](docs/requirements/requirements.md)、[受入基準](docs/requirements/acceptance-criteria.md) |
| 設計 | [アーキテクチャ設計書](docs/design/architecture.md)、[データモデル](docs/design/data-model.md)、[ADR](docs/design/adr/)、[テストケース一覧](docs/design/test-cases.md) |
| 実装 | [ソースコード](src/)、[テーブル定義書](docs/design/db-schema.md)、[Dockerfile](Dockerfile) |
| テスト | [テストコード](tests/)、[テスト結果の記録](docs/quality/test-report.md)、[ミューテーションテストの結果](docs/quality/mutation-testing.md) |
| 品質確認 | [品質確認とリリースの判定の記録](docs/quality/release-check.md) |
| リリース | [リリースノート](docs/release/release-notes-v1.0.0.md)、[変更履歴](CHANGELOG.md)、[AI の利用の要約](docs/release/ai-usage-summary.md) |

<p align="center"><img src="docs/images/results.png" width="100%" alt="開発の実績。マージしたプルリクエスト44件、機能要求27件、自動テスト243件、修正した不具合6件。TypeScript のコードはアプリケーション1,844行、テスト3,655行。ミューテーションスコア97.21%。v1.0.0 のリリース時点の値。"></p>

<details>
<summary>数値の数え方</summary>

v1.0.0 のリリース作業の完了時点([プルリクエスト #60](https://github.com/kikuty/aidd-ticketing-poc/pull/60) まで)の値である。

- **機能要求**:[要件定義書](docs/requirements/requirements.md)の REQ-001〜REQ-027。画面数にエラー画面は含まない。
- **自動テスト**:単体・API 212件、E2E 28件、アクセシビリティの機械チェック3件の合計。
- **修正した不具合**:完成後の[品質確認](docs/quality/release-check.md)で見つけて修正したもの。実装の途中で直したものは含まない。
- **コードの行数**:src/ と tests/ の全行(空行・コメントを含む)。
- **ミューテーションスコア**:コードに機械的に加えた誤りを、テストが検出した割合。対象は主要な処理で、[プルリクエスト #52](https://github.com/kikuty/aidd-ticketing-poc/pull/52) の時点の値である([結果](docs/quality/mutation-testing.md))。

</details>

## English summary

This repository publishes concrete example settings for AI-driven development that follows the *Guidebook for Practical Implementation of AI Driven Development* (DS-930, available in Japanese only) by the Digital Agency of Japan.
The examples cover **Claude Code** (implementation), **GitHub** (CI/CD), and **OpenAI Codex** (review). As a proof of concept, a small ticketing system was developed from planning through the v1.0.0 release. The [results](docs/poc-result.md), including what did not go well, are published in Japanese.

- **A concrete example with three widely used technologies**: Claude Code implements, GitHub runs CI/CD, and Codex reviews as a separate AI.
- **Eight mechanisms for using AI safely**: instructions and skills define how the AI works; permission rules, a sandbox, and hooks restrict prohibited operations; required checks, a ruleset, and reviews verify changes before they reach main.
- **Faithful to DS-930**: the settings build on the guidebook's sample settings and templates, and the reason for each change is documented.

The example settings are documented in Japanese: [Claude Code example settings](docs/settings/claude-code-settings.md), [GitHub example settings](docs/settings/github-settings.md), and [Codex example settings](docs/settings/codex-settings.md).

## ライセンス

- 設定ファイル、ワークフロー、コード:[MIT License](LICENSE)
- docs/ 配下の文書:[CC BY 4.0](docs/LICENSE.md)
- 脆弱性の報告:[セキュリティポリシー](SECURITY.md)

## 出典

本リポジトリは、DS-930 を参考に個人が作成した検証用のリポジトリである。文書の一部は、「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79) を加工して作成した(公共データ利用規約(第1.0版)に基づく)。
