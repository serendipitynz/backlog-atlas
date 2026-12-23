---
id: TASK-235
title: マイルストーンの作成・改称・削除・アーカイブを Atlas 自身の書き込みへ移す
status: To Do
assignee: []
created_date: '2026-12-23T23:15:52Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-232
priority: medium
ordinal: 223700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §1 のうち、`milestone add`・`rename`・`remove`・`archive` に写像している操作を移す。説明の更新は、もう Atlas が書いている（decision-21）。

改称と削除は、参照しているタスクも書き換える（doc-9 §4.2 の参照追随書き換え）。複数のファイルを書く途中で失敗したときに、どこまで書いたかをどう伝えるかを着手時に決める。CLI は 1 回の起動で行っていたが、Atlas では 1 ファイルずつの置換になる。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 4 つの操作が CLI を起動せずに行える
- [ ] #2 参照しているタスクの書き換えが、doc-9 §4.2 の集合と一致する
- [ ] #3 途中で失敗したとき、書けたファイルと書けなかったファイルが画面で分かる
- [ ] #4 互換確認版の 2 つの CLI（v1.57.4・v2.0.5）が、書いた管理ファイルを誤りとせずに読み、書いた値を返すことを確かめてある
- [ ] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
