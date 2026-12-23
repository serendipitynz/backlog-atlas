---
id: TASK-233
title: タスクの作成・アーカイブ・復元と、draft の昇格・差し戻し・アーカイブを Atlas 自身の書き込みへ移す
status: To Do
assignee: []
created_date: '2026-12-23T23:15:11Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-232
priority: medium
ordinal: 221700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §1 のうち、id を決める操作（作成・昇格・差し戻し）と、保存区分を移す操作（アーカイブ・復元・draft のアーカイブ）を移す。

採番ロックは、v1.57.4 と v2.0.5 で場所が違うので両方を取る（decision-53 §4）。id は、手元のファイル、ほかの作業ツリー、手元にあるブランチとリモート追跡ブランチから集める。`git fetch` は行わない。`check_active_branches` と `filesystem_only` の設定に従う。

差し戻しで空いた TASK の id は、CLI では次の作成が使いうるので、CLI はその id を指す依存と参照をほかのタスクから取り除く。同じことを行うか、その id を使わないことにするかを着手時に決める。完了したタスクのアーカイブ先は、1.x 形式では `archive/tasks/`、2.x 形式では `completed/` である。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 6 つの操作が CLI を起動せずに行える
- [ ] #2 CLI の作成と同時に行っても、同じ id が 2 件できない。両方の互換確認版で確かめてある
- [ ] #3 別のブランチと別の作業ツリーにだけあるタスクの id を、新しいタスクに使わない
- [ ] #4 完了したタスクのアーカイブ先が、プロジェクトの形式に合っている
- [ ] #5 互換確認版の 2 つの CLI（v1.57.4・v2.0.5）が、書いた管理ファイルを誤りとせずに読み、書いた値を返すことを確かめてある
- [ ] #6 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
