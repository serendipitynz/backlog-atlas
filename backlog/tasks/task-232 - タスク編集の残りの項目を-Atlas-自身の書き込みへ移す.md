---
id: TASK-232
title: タスク編集の残りの項目を Atlas 自身の書き込みへ移す
status: To Do
assignee: []
created_date: '2026-12-23T23:14:51Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-231
priority: medium
ordinal: 220700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §1 のうち、`task edit` に写像している残りの項目を移す。title・description・priority・milestone・assignee・plan・notes・labels・dependencies・references・受け入れ条件である。

title の変更は、ファイルを同じフォルダの中で新しい名前へ移すことを含む（decision-52 §1、v1.56.0 以降の CLI の挙動）。名前の作り方は CLI に合わせる。CLI が行っていた検査のうち、存在しない依存先と循環する依存、改行を含む受け入れ条件、予約マーカー行をどう扱うかを doc-5 に書く。

CLI の制限で提供していなかった操作のうち、書き込みを自分で持つことで消えるもの（カンマを含むラベル、1 回の保存でのラベルの並べ替えなど、doc-5 §3.1）は、互換確認版が読める範囲で提供するかどうかを着手時に決める。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 `task edit` に写像していた項目がすべて CLI を起動せずに保存される
- [ ] #2 1 回の保存で複数の項目を変えても、ファイルの置換は 1 回である
- [ ] #3 title の変更でファイル名が変わり、タスク詳細が同じタスクを開いたままになる
- [ ] #4 互換確認版の 2 つの CLI（v1.57.4・v2.0.5）が、書いた管理ファイルを誤りとせずに読み、書いた値を返すことを確かめてある
- [ ] #5 doc-5 §3 の表と §3.1 が、移した後の範囲を述べている
- [ ] #6 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
