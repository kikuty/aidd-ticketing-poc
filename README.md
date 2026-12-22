# aidd-ticketing-poc

[![CI](https://github.com/kikuty/aidd-ticketing-poc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kikuty/aidd-ticketing-poc/actions/workflows/ci.yml) [![Last commit](https://img.shields.io/github/last-commit/kikuty/aidd-ticketing-poc)](https://github.com/kikuty/aidd-ticketing-poc/commits/main) [![Based on DS-930](https://img.shields.io/badge/based%20on-DS--930-0b3d91)](https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79) [![Code: MIT](https://img.shields.io/badge/code-MIT-blue)](LICENSE) [![Docs: CC BY 4.0](https://img.shields.io/badge/docs-CC%20BY%204.0-lightgrey)](docs/LICENSE.md)

**本リポジトリは、デジタル庁「AI駆動開発実践ガイドブック」(DS-930)を「読む」から「動かす」へ進める試みである。**
Claude Code(実装)・GitHub(正本の保存・CI/CD)・Codex(独立レビュー)の3つの技術で、DS-930 の考え方を設定値まで具体化し、その環境の上で、DS-930 を踏まえた [PoC](docs/planning/planning.md) の開発を、企画から v1.0.0 のリリースまで実際に行った。

## 開発概要

<p align="center"><img src="docs/images/results.png" width="100%" alt="開発概要。4日間で企画からリリースまで。AI(Claude Code)が作り、別の AI(Codex)が検証し、人が判断した。マージしたプルリクエスト44件、機能要求27件、自動テスト243件、修正した不具合6件。TypeScript のコードはアプリケーション1,844行、テスト3,655行。ミューテーションスコア97.21%。"></p>

<p align="center"><img src="docs/images/ai-highlights.png" width="100%" alt="AI にできたこと。1. 企画の決定から約4時間で、要件定義書・設計書・テスト項目119件まで作った(人による確認の時間を含む)。2. 書類もコードもテストも AI が作り、コミット149件のうち148件に関与した。3. 残り1席に2人が同時に注文しても1席だけが売れる仕組みを、3案を比べて提案し、テストで確かめた。4. テストが全件成功したあとに、実装とは別のセッションの AI と Codex の点検で、不具合を6件見つけた。"></p>

<p align="center"><img src="docs/images/screens.png" width="100%" alt="主な画面と遷移。ログイン画面から販売画面、確認画面、完了画面へ進む。確認画面と完了画面からは販売画面へ戻れる。購入履歴画面とログアウトは、ログイン後のどの画面からも使える。"></p>

詳しい記録:[同時注文への対策](docs/design/adr/0004-concurrency-and-idempotency.md)・[品質確認](docs/quality/release-check.md)・[ミューテーションテスト](docs/quality/mutation-testing.md)

<details>
<summary>数値の数え方</summary>

v1.0.0 のリリース作業の完了時点(2026年12月22日、#60 まで)の値である。

- **開発期間**:2026年12月19日〜22日の暦日。作業時間ではない。
- **プルリクエスト**:マージしたもの。ほかに、マージせずに閉じたものが2件ある。
- **行数**:src/ と tests/ の全行(空行・コメントを含む)。文書、設定ファイル、自動生成ファイルは含まない。
- **機能要求**:[要件定義書](docs/requirements/requirements.md)の REQ-001〜REQ-027。ほかに非機能要求が11件ある。画面数にエラー画面は含まない。
- **自動テスト**:単体・API 212件、E2E 28件、アクセシビリティの機械チェック3件の合計。
- **ミューテーションスコア**:コードに機械的に加えた誤りを、テストが検出した割合。対象は購入、認証等の主要な処理で、#52 の時点の値である。
- **修正した不具合**:完成後の品質確認で見つけ、修正したもの(重複を除く)。実装とは別のセッションの Claude Code による仕様との照合で3件、Codex によるバグ探索で16件の指摘があり、一部は重なっている。例に挙げた、他のサイトからログアウトさせられる弱点は、仕様との照合で見つけた。Codex の16件のうち残りの10件は、既知の制約として設計書に記載するか、記録だけとした。実装の途中で直したものは数えていない。
- **約4時間**:2026年12月20日の、企画書の改訂(#9)のマージから、テストケース一覧(#14)のマージまでの経過時間(日本時間)。この間に要件定義書(#12)と設計書(#13)もマージした。テスト項目は、テストケース一覧の第1.0版の件数である。
- **コミット**:マージコミットを除く。Claude Code の関与は、コミットの共著者(Co-Authored-By)の記載で数えた。

</details>

## DS-930 と、このリポジトリ

DS-930 は、政府情報システムの開発に AI コーディングエージェントを取り入れるための実践的なガイドブックである。扱う情報の区分、権限とサンドボックス、CI/CD、レビューまでを一貫した考え方で整理し、Claude Code の設定例や AGENTS.md のテンプレートまで示している。AI に開発を任せる際に「何を守るべきか」を、原則から設定例まで一つの文書で示している点に、大きな価値がある。

一方で、実際のリポジトリで「どのツールに何を任せ、何を、どの値で、どの順に設定するか」は、利用者が具体化する必要がある。

本リポジトリは、その具体化を一つの完結した例として示す。

- **役割を分けた3つの技術**:Claude Code が実装し、GitHub が成果物の正本の保存と CI/CD を担い、Codex が実装とは別の AI として独立したレビューを行う。
- **指示ではなく、仕組みで守る**:AI への指示(AGENTS.md)に加え、権限ルール・サンドボックス・フック・ルールセット・必須チェックにより、禁止操作を技術的に制限する。
- **DS-930 に忠実に**:DS-930 の設定例・テンプレートは文言をすべて含めて用い、本 PoC に合わせた変更点と理由を明記した。
- **実際に動かして確認**:このリポジトリ自体に設定を適用し、動作を確かめた項目を【実機】として区別した。

## 構成

```mermaid
%%{init: {"theme": "base", "themeVariables": {"fontSize": "15px", "lineColor": "#64748b", "primaryTextColor": "#0f172a", "edgeLabelBackground": "#ffffff"}, "flowchart": {"curve": "basis", "wrappingWidth": 240}}}%%
flowchart TB
    Dev(["🧑‍💻 開発者"])

    subgraph CC["Claude Code ─ 実装"]
        direction LR
        Ins["📄 指示<br/>AGENTS.md・CLAUDE.md"]
        Skill["🧩 スキル<br/>工程別の手順"]
        Perm["🔒 権限ルール・サンドボックス<br/>操作を許可・確認・拒否"]
        Hook["🪝 フック<br/>危険なコマンドを実行前に遮断"]
        Ship["📤 push・<br/>プルリクエストの作成"]
        Ins ~~~ Skill ~~~ Perm ~~~ Hook ~~~ Ship
    end

    subgraph GH["GitHub ─ 正本の保存・CI/CD"]
        direction LR
        PR["🔀 プルリクエスト"]
        Chk["✅ マージ前のチェック<br/>lint・型検査・テスト・E2E<br/>依存関係・CodeQL"]
        Main[("🌿 main")]
        PR --> Chk -- "🛡️ ルールセット<br/>人がマージ" --> Main
    end

    CX["OpenAI Codex ─ 独立レビュー<br/>Code Review Rules に基づく"]

    Dev -- "指示・承認" --> CC
    CC --> GH
    GH <-. "レビュー・指摘" .-> CX

    classDef ai fill:#eef2ff,stroke:#6366f1,stroke-width:1.5px,color:#1e1b4b,rx:10,ry:10
    classDef gh fill:#ecfdf5,stroke:#10b981,stroke-width:1.5px,color:#064e3b,rx:10,ry:10
    classDef rv fill:#fff7ed,stroke:#f97316,stroke-width:1.5px,color:#7c2d12,rx:10,ry:10
    classDef person fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
    class Ins,Skill,Perm,Hook,Ship ai
    class PR,Chk,Main gh
    class CX rv
    class Dev person
    style CC fill:#f5f7ff,stroke:#a5b4fc,stroke-width:1px,color:#3730a3
    style GH fill:#f0fdf8,stroke:#6ee7b7,stroke-width:1px,color:#065f46
```

AI が担うのは、作業ブランチへの push とプルリクエストの作成までである。main への反映は、必須チェックの合格と人の判断を経た場合に限る。

| 仕組み | 役割 | 設定ガイド |
|---|---|---|
| 指示(AGENTS.md・CLAUDE.md) | 規約、コマンド、禁止事項、作業を止める条件を AI に伝える。ただし強制力はない | [Claude Code の設定](docs/settings/claude-code-settings.md) 4章 |
| スキル | 要件定義、設計等の工程ごとの手順を定め、人が呼び出して使う | [Claude Code の設定](docs/settings/claude-code-settings.md) 5章 |
| 権限ルール・サンドボックス | AI が行う操作を、許可・都度確認・拒否に分ける(例:認証情報の読取りと force push は拒否、git push は都度確認)。サンドボックスは、コマンドが読める場所と通信先を OS の機能で制限する | [Claude Code の設定](docs/settings/claude-code-settings.md) 2〜3章 |
| フック | コマンドの実行直前に自動で動くスクリプト。本番環境への接続を含むコマンドを検出して止める | [Claude Code の設定](docs/settings/claude-code-settings.md) 3.3 |
| ルールセット・必須チェック | main への直接 push を禁止し、CI と CodeQL の合格、レビューコメントの解決をマージの条件にする | [GitHub・Codex の設定](docs/settings/github-codex-settings.md) 2章、4章 |
| 独立レビュー(Codex) | 実装とは別の AI が、AGENTS.md の Code Review Rules に基づいてプルリクエストをレビューする | [GitHub・Codex の設定](docs/settings/github-codex-settings.md) 3章、5章 |

## 本 PoC について

本 PoC の目的は、システムの開発そのものではなく、DS-930 に沿った AI 駆動開発のプロセスと CI/CD を実際に適用し、機能するかを確かめることにある。詳細は[企画書](docs/planning/planning.md)に示す。

| 項目 | 内容 |
|---|---|
| 題材 | 架空のチケット発券システム。ログインした利用者が公演・券種・枚数(1〜4枚)を選び、確認画面を経て購入を確定する Web アプリケーション。ログイン・販売・確認・完了・購入履歴の5画面からなり、券種ごとの残席と1利用者あたりの購入上限を管理する |
| 開発の種別 | 新規開発(既存のシステム・コード・データなし)。DS-930 のうち既存のコードの改修を前提とする記載は、[企画書](docs/planning/planning.md) 2.1 のとおり読み替える。実装計画の承認、テスト駆動開発、不具合の修正の手順は DS-930 のとおり行う |
| 進め方 | PoC であっても、DS-930 の7工程(企画、要件定義、設計、実装、テスト、品質確認、リリース)を省略せずに進める。各工程の成果物はプルリクエストで提出し、Codex の独立レビューと人の確認を経て受け入れる |
| 技術スタック | TypeScript、Hono、SQLite、Drizzle ORM、Vitest、Playwright、GitHub Actions、CodeQL、Docker(GitHub Container Registry) |
| 主な検証観点 | ブランチ保護による直接 push の禁止、必須チェックによるマージ条件、実装と異なるベンダーの AI によるレビュー、権限設定による禁止事項の強制、要求から実装・テストまでの追跡 |

> **注記**:題材のシステムは、プロセスと設定の検証を分かりやすく示すことを優先し、最低限の機能に絞っている。キャンセル・払戻し、決済、利用者の新規登録、管理画面等は扱わない(企画書9章)。

## 進捗

DS-930 の工程に沿って進め、2026年12月22日に v1.0.0 のリリースまで完了した。

| 工程 | 状況 | 主な成果物 |
|---|---|---|
| 企画 | ✅ 完了 | [企画書](docs/planning/planning.md) |
| 開発環境の構築 | ✅ 完了 | 設定ファイル一式、[設定ガイド](#設定ガイド) |
| 要件定義 | ✅ 完了 | [要件定義書](docs/requirements/requirements.md)、[受入基準](docs/requirements/acceptance-criteria.md) |
| 設計 | ✅ 完了 | [アーキテクチャ設計書](docs/design/architecture.md)、[データモデル](docs/design/data-model.md)、[ADR](docs/design/adr/)、[テストケース一覧](docs/design/test-cases.md) |
| Issue 分解 | ✅ 完了 | Issue #16〜#25(実装1〜10)、#40〜#42 |
| 実装・テスト | ✅ 完了 | アプリケーション、テスト、[テスト結果の記録](docs/quality/test-report.md)、[ミューテーションテストの結果](docs/quality/mutation-testing.md) |
| 品質確認 | ✅ 完了 | [品質確認とリリースの判定の記録](docs/quality/release-check.md) |
| リリース | ✅ 完了(v1.0.0) | [リリースノート](docs/release/release-notes-v1.0.0.md)、[変更履歴](CHANGELOG.md)、[AI の利用の要約](docs/release/ai-usage-summary.md)、コンテナイメージ `ghcr.io/kikuty/aidd-ticketing-poc:v1.0.0` |

## 設定ガイド

3つの技術を何のために、どの値で、どの順に設定したかを解説する。

| ガイド | 内容 |
|---|---|
| [Claude Code の設定](docs/settings/claude-code-settings.md) | 組織の管理設定、プロジェクト設定(.claude/settings.json)、フック、AGENTS.md・CLAUDE.md、利用ログ |
| [GitHub・Codex の設定](docs/settings/github-codex-settings.md) | DS-930 の要求と設定の対応、ルールセット・セキュリティ機能・Actions・CodeQL の設定手順、Codex のコードレビューの設定 |

## 主な設定ファイル

| ファイル | 役割 |
|---|---|
| [AGENTS.md](AGENTS.md) | AI への共通の指示(Claude Code・Codex)とレビュー観点 |
| [CLAUDE.md](CLAUDE.md) | Claude Code 固有の指示(AGENTS.md を読み込む) |
| [.claude/settings.json](.claude/settings.json) | Claude Code の権限ルール、サンドボックス、フックの登録 |
| [.github/workflows/](.github/workflows/) | CI(lint・テスト・E2E)、依存関係レビュー、SBOM の生成 |

## English summary

This repository is an attempt to move the Digital Agency of Japan's *Guidebook for Practical Implementation of AI Driven Development* (DS-930, available in Japanese only) from "reading" to "running."
It turns the guidebook's principles into concrete, working settings for three tools, each with a distinct role: **Claude Code** (implementation), **GitHub** (source of truth and CI/CD), and **OpenAI Codex** (independent review). On top of this environment, a minimal ticketing system was developed as a proof of concept, from planning through the v1.0.0 release.

- **Guardrails, not just instructions**: in addition to AGENTS.md, permission rules, a sandbox, hooks, rulesets, and required checks enforce what the AI must not do.
- **Faithful to DS-930**: the guidebook's sample settings and templates are included verbatim, with every change and its rationale documented.
- **Verified in practice**: the settings are applied to this repository itself, and items confirmed to work are marked 【実機】.

The setup guides are written in Japanese: [Claude Code](docs/settings/claude-code-settings.md) and [GitHub & Codex](docs/settings/github-codex-settings.md).

## ライセンス

- 設定ファイル、ワークフロー、コード:[MIT License](LICENSE)
- docs/ 配下の文書:[CC BY 4.0](docs/LICENSE.md)
- 脆弱性の報告:[セキュリティポリシー](SECURITY.md)

## 出典

本リポジトリは、DS-930 を参考に個人が作成した検証用のリポジトリである。文書の一部は、「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79) を加工して作成した(公共データ利用規約(第1.0版)に基づく)。
