---
id: TASK-231
title: 管理ファイルを項目単位で書き換える土台を作り、status の変更を Atlas 自身の書き込みへ移す
status: To Do
assignee: []
created_date: '2026-12-23T23:14:41Z'
updated_date: '2026-12-23T23:23:17Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-230
priority: high
ordinal: 219700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §3・§4 の土台を作り、最初の操作として status の変更だけを移す。盤面のドロップと、タスク詳細の status の編集が当たる。

土台は 3 つある。(1) frontmatter の 1 項目と本文の 1 節を、ほかのバイトを変えずに書き換える部分。(2) CLI と同じ場所と形の編集ロック。proper-lockfile の形式で、`backlog/.locks/` の下にディレクトリを作る。(3) 互換確認版の CLI で読めることと、CLI の結果との違いを確かめる検査。CI の `rust` ジョブには CLI が無いので、記録した見本との比較と、実物の CLI を使う実行経路をどう分けるかを着手時に決める。

`updated_date` は更新し、`field_updated_at` と `workflow_history` には触れない。宣言されていない status は書かない。`onStatusChange` は実行せず、Git へのコミットもしない。CLI の版によって読み取り専用にする判定は、アプリ全体で 1 つのままにする（decision-53 §8）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 status の変更が CLI を起動せずに保存され、変わる行は `status` と `updated_date` だけである
- [ ] #2 Atlas の知らない frontmatter の項目と、手で整えた書式が、保存の前後でバイト単位で同じである
- [ ] #3 CLI が編集ロックを持っている間は書かず、理由を画面で述べる。Atlas が持っている間は CLI の編集が失敗する
- [ ] #4 互換確認版の 2 つの CLI（v1.57.4・v2.0.5）が、書いた管理ファイルを誤りとせずに読み、書いた値を返すことを確かめてある
- [ ] #5 doc-5・doc-9 と、AGENTS 和英・README 和英の「管理ファイルへ書くのは CLI」の記述が、移した操作に合わせて改まっている
- [ ] #6 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
