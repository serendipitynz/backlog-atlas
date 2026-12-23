---
id: TASK-234
title: 文書の作成と更新を Atlas 自身の書き込みへ移す
status: To Do
assignee: []
created_date: '2026-12-23T23:15:36Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-231
priority: medium
ordinal: 222700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §1 のうち、`doc create` と `doc update` に写像している操作を移す。

分類は、1.x 形式のプロジェクトでは `tags`、2.x 形式では `labels` に書く。2.x の CLI は文書の `type` を書かないので、2.x 形式で type の欄をどう扱うかを着手時に決める。文書の id の決め方は、タスクと同じ考え方にする。title と path の変更は、ファイルの移動を含む。文書の編集ロックは、タスクと名前の作り方が違う（上流の `withContentRecordLock`）。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 文書の作成と、title・本文・type・path・分類の更新が CLI を起動せずに行える
- [ ] #2 分類が、1.x 形式では `tags`、2.x 形式では `labels` に書かれる
- [ ] #3 互換確認版の 2 つの CLI（v1.57.4・v2.0.5）が、書いた管理ファイルを誤りとせずに読み、書いた値を返すことを確かめてある
- [ ] #4 doc-5 §3 の表と doc-10 が、移した後の範囲を述べている
- [ ] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
