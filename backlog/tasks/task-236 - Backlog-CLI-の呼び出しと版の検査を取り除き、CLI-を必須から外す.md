---
id: TASK-236
title: Backlog CLI の呼び出しと版の検査を取り除き、CLI を必須から外す
status: To Do
assignee: []
created_date: '2026-12-23T23:16:03Z'
updated_date: '2026-12-23T23:22:54Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-229
  - TASK-232
  - TASK-233
  - TASK-234
  - TASK-235
priority: medium
ordinal: 224700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §1・§8 の最後の段。更新操作がすべて Atlas 自身の書き込みになった後に、CLI の起動・版の検査・終了期限・`backlog` の実行ファイルの指定（decision-16・decision-29）を取り除く。委譲上限と最低バージョン要件も無くなる。2.x 形式のプロジェクトを読み取り専用にしていた判定（TASK-230）も外し、読み取り専用にするのは未確認形式のプロジェクトだけにする。

設定画面の「Backlog.md との互換性」区画は、互換確認版の表示へ替える（decision-53 §7）。README 和英から導入手順を落とし、`onStatusChange` と `auto_commit` を Atlas が行わないことを書く。decision-7・decision-16・decision-18・decision-26・decision-27 と、AGENTS 和英の「動作確認済み版の書き方」のうち役目を終える部分を改める。e2e は CLI の無い環境でも通るようにする。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 CLI を入れていない環境で、登録から更新まで行える
- [ ] #2 設定画面の区画が互換確認版を示す
- [ ] #3 CLI の起動・版の検査・実行ファイルの指定が、コードと設定画面に残っていない
- [ ] #4 README 和英・AGENTS 和英・関連する decision が、CLI を必須としない記述になっている
- [ ] #5 CI の e2e (ubuntu-24.04) が通る
- [ ] #6 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
- [ ] #7 2.x 形式のプロジェクトを Atlas から更新でき、未確認形式のプロジェクトは読み取り専用のままである
<!-- AC:END -->
