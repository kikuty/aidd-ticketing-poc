# aidd-ticketing-poc

**DS-930 を、動くリポジトリにする。**
デジタル庁「AI駆動開発実践ガイドブック」(DS-930)版1.0 に沿って、Claude Code・GitHub・Codex の3つの技術による AI 駆動開発の環境を、設定値まで含めて構築・検証する PoC(Proof of Concept:概念実証)です。題材は、架空のチケット発券システムです。

## このリポジトリが目指すこと

DS-930 は、AI コーディングエージェントを安全に使うための原則と、権限設定・CI/CD・レビューの考え方を体系的に示しています。一方で、実際のリポジトリで「どのツールに何を任せ、何を、どの値で、どの順に設定するか」は、利用者が具体化する必要があります。

本リポジトリは、その具体化を一つの完結した例として示します。

- **役割を分けた3つの技術**:Claude Code が実装し、GitHub が成果物の正本と CI/CD を担い、Codex が実装とは別の AI として独立したレビューを行います。
- **指示ではなく、仕組みで守る**:AI への指示(AGENTS.md)に加え、権限ルール・サンドボックス・フック・ブランチ保護・必須チェックにより、禁止操作を技術的に制限します。
- **DS-930 に忠実に**:DS-930 の設定例・テンプレートは文言をすべて含めて用い、本 PoC に合わせた変更点と理由を明記しています。
- **実際に動かして確認**:このリポジトリ自体に設定を適用し、動作を確かめた項目を【実機】として区別しています。

## 構成

```mermaid
flowchart LR
    Dev(["開発者"])

    subgraph CC["Claude Code(実装)"]
        direction TB
        Rules["指示ファイル<br/>AGENTS.md・CLAUDE.md"]
        Guard["権限ルール・サンドボックス<br/>.claude/settings.json"]
        Hook["フック<br/>本番接続の遮断"]
    end

    subgraph GH["GitHub(正本・CI/CD)"]
        direction LR
        PR["プルリクエスト"]
        CI["必須チェック<br/>lint・型検査・テスト・E2E<br/>依存関係レビュー"]
        Sec["セキュリティ<br/>CodeQL・Secret scanning<br/>Dependabot・SBOM"]
        Ruleset{{"ルールセット<br/>直接 push の禁止<br/>チェック合格の必須化"}}
        Main[("main<br/>成果物の正本")]
    end

    subgraph CX["Codex(独立レビュー)"]
        Review["Code Review Rules<br/>(AGENTS.md)に基づく<br/>レビュー"]
    end

    Dev -- "指示・承認" --> CC
    CC -- "作業ブランチを push" --> PR
    PR --> CI
    PR --> Sec
    PR <-. "自動レビュー・指摘" .-> Review
    CI --> Ruleset
    Sec --> Ruleset
    Ruleset -- "人がマージ" --> Main
```

AI は作業ブランチへの push とプルリクエストの作成までを担い、main への反映は、必須チェックの合格と人の判断を経た場合に限ります。

## 設定文書

| 文書 | 内容 |
|---|---|
| [Claude Code の設定](docs/settings/claude-code-settings.md) | 組織の管理設定、プロジェクト設定(.claude/settings.json)、フック、AGENTS.md・CLAUDE.md、利用ログ |
| [GitHub・Codex の設定](docs/settings/github-codex-settings.md) | DS-930 の要求と設定の対応、ルールセット・セキュリティ機能・Actions・CodeQL の設定手順、Codex のコードレビューの設定 |
| [企画書](docs/planning/planning.md) | PoC の目的、範囲、進め方 |

## 主な設定ファイル

| ファイル | 役割 |
|---|---|
| [AGENTS.md](AGENTS.md) | AI への共通の指示(Claude Code・Codex)とレビュー観点 |
| [CLAUDE.md](CLAUDE.md) | Claude Code 固有の指示(AGENTS.md を読み込む) |
| [.claude/settings.json](.claude/settings.json) | Claude Code の権限ルール、サンドボックス、フックの登録 |
| [.github/workflows/](.github/workflows/) | CI(lint・テスト・E2E)、依存関係レビュー、SBOM の生成 |

## 出典

本リポジトリの文書は、「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)を加工して作成した部分を含みます(公共データ利用規約(第1.0版)に基づく)。本リポジトリはデジタル庁が作成・承認したものではありません。
