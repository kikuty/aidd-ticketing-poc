# aidd-ticketing-poc

**本リポジトリは、デジタル庁「AI駆動開発実践ガイドブック」(DS-930)を「読む」から「動かす」へ進める試みである。**
Claude Code(実装)・GitHub(正本の保存・CI/CD)・Codex(独立レビュー)の3つの技術で、DS-930 の考え方を設定値まで具体化し、その環境の上で、DS-930 を踏まえた PoC の開発を実際に進めている。

<img alt="Claude Code" src="https://img.shields.io/badge/Claude_Code-%E5%AE%9F%E8%A3%85-D97757?style=for-the-badge&logo=claude&logoColor=white"> <img alt="GitHub" src="https://img.shields.io/badge/GitHub-%E6%AD%A3%E6%9C%AC%E3%81%AE%E4%BF%9D%E5%AD%98%E3%83%BBCI/CD-181717?style=for-the-badge&logo=github&logoColor=white"> <img alt="OpenAI Codex" src="https://img.shields.io/badge/OpenAI_Codex-%E7%8B%AC%E7%AB%8B%E3%83%AC%E3%83%93%E3%83%A5%E3%83%BC-412991?style=for-the-badge">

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
        Skill["🧩 スキル<br/>工程別の手順(作成予定)"]
        Perm["🔒 権限ルール・サンドボックス<br/>操作を許可・確認・拒否"]
        Hook["🪝 フック<br/>危険なコマンドを実行前に遮断"]
        Ins ~~~ Skill ~~~ Perm ~~~ Hook
    end

    subgraph GH["GitHub ─ 正本の保存・CI/CD"]
        direction LR
        PR["🔀 プルリクエスト"]
        Chk["✅ 必須チェック<br/>lint・型検査・テスト・E2E<br/>依存関係・CodeQL"]
        Main[("🌿 main")]
        PR --> Chk -- "🛡️ ルールセット<br/>人がマージ" --> Main
    end

    CX["OpenAI Codex ─ 独立レビュー<br/>Code Review Rules に基づく"]

    Dev -- "指示・承認" --> CC
    CC -- "作業ブランチの push・<br/>プルリクエストの作成" --> GH
    GH <-. "自動レビュー・指摘" .-> CX

    classDef ai fill:#eef2ff,stroke:#6366f1,stroke-width:1.5px,color:#1e1b4b,rx:10,ry:10
    classDef gh fill:#ecfdf5,stroke:#10b981,stroke-width:1.5px,color:#064e3b,rx:10,ry:10
    classDef rv fill:#fff7ed,stroke:#f97316,stroke-width:1.5px,color:#7c2d12,rx:10,ry:10
    classDef person fill:#f8fafc,stroke:#334155,stroke-width:1.5px,color:#0f172a
    class Ins,Skill,Perm,Hook ai
    class PR,Chk,Main gh
    class CX rv
    class Dev person
    style CC fill:#f5f7ff,stroke:#a5b4fc,stroke-width:1px,color:#3730a3
    style GH fill:#f0fdf8,stroke:#6ee7b7,stroke-width:1px,color:#065f46
```

AI が担うのは、作業ブランチへの push とプルリクエストの作成までである。main への反映は、必須チェックの合格と人の判断を経た場合に限る。

| 仕組み | 役割 |
|---|---|
| 指示(AGENTS.md・CLAUDE.md) | 規約、コマンド、禁止事項、作業を止める条件を AI に伝える。ただし強制力はない |
| スキル | 要件定義、設計等の工程ごとの手順を定め、人が呼び出して使う(作成予定) |
| 権限ルール・サンドボックス | AI が行う操作を、許可・都度確認・拒否に分ける(例:認証情報の読取りと force push は拒否、git push は都度確認)。サンドボックスは、コマンドが読める場所と通信先を OS の機能で制限する |
| フック | コマンドの実行直前に自動で動くスクリプト。本番環境への接続を含むコマンドを検出して止める |
| ルールセット・必須チェック | main への直接 push を禁止し、CI の合格と会話の解決をマージの条件にする |

## 本 PoC について

本 PoC の目的は、システムの開発そのものではなく、DS-930 に沿った AI 駆動開発のプロセスと CI/CD を実際に適用し、機能するかを確かめることにある。詳細は[企画書](docs/planning/planning.md)に示す。

| 項目 | 内容 |
|---|---|
| 題材 | 架空のチケット発券システム。公演・券種・枚数(1〜4枚)を選び、確認画面を経て購入を確定する SPA(Single Page Application:1つの HTML ページ上で、画面の切替えをブラウザ内の JavaScript で行う Web アプリケーション)。販売・確認・完了の3画面からなる |
| 進め方 | PoC であっても上流工程を省略せず、企画、要件定義、設計、Issue 分解、実装の順に進める。各工程の成果物はプルリクエストで提出し、Codex の独立レビューと人の確認を経て受け入れる |
| 技術スタック | TypeScript、React、Vite、Vitest、Playwright、GitHub Actions、CodeQL |
| 主な検証観点 | ブランチ保護による直接 push の禁止、必須チェックによるマージ条件、実装と異なるベンダーの AI によるレビュー、権限設定による禁止事項の強制、要求から実装・テストまでの追跡 |

> **注記**:題材のシステムは、プロセスと設定の検証を分かりやすく示すことを優先し、最低限の機能に絞っている。在庫管理、決済、認証、データの永続化等は扱わない。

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

## 出典

本リポジトリは、DS-930 を参考に個人が作成した検証用のリポジトリであり、記載内容はデジタル庁の見解を示すものではない。文書の一部は、「AI駆動開発実践ガイドブック(DS-930)」(デジタル庁)(https://www.digital.go.jp/press/f6c7d91a-85ac-48ce-b5d8-c6dbb2495c79)を加工して作成した(公共データ利用規約(第1.0版)に基づく)。Claude、GitHub、OpenAI Codex の名称・ロゴは、各社の商標である。
