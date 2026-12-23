---
id: TASK-229
title: 設定画面に「Backlog.md との互換性」区画を置く
status: To Do
assignee: []
created_date: '2026-12-23T23:14:06Z'
labels:
  - kind:feature
milestone: m-6
dependencies:
  - TASK-228
priority: high
ordinal: 217700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §7 と decision-27 §2 の改訂を実装する。Atlas がどの版の Backlog.md と互換かを、利用者がいつでも見られるようにする（2026-12-24、所有者の求め）。

CLI の呼び出しが残っている間は、Atlas が更新を委ねる CLI の範囲（最低バージョン要件以上、委譲上限未満）と、見つかった CLI の版を出す。CLI の呼び出しを取り除いた後に、互換確認版の表示へ替えるのは TASK-236 である。

値は Rust の定数から渡し、フロントエンドには書かない。`CliReadiness` の `ready` にも載せない。CLI が見つからないときも範囲は出る。説明は 1 文に留める。doc-11 か doc-3 のうち、設定画面の区画を定めている側に区画を書き足す。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 設定画面の区画で、対応する CLI の範囲と、見つかった CLI の版が読める
- [ ] #2 CLI が見つからないときも、版が範囲の外のときも、範囲が表示される
- [ ] #3 版の値はフロントエンドのソースに無く、`screen-text.test.ts` の検査が通る
- [ ] #4 日本語と英語の両方の文言がある
- [ ] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
