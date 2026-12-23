---
id: TASK-228
title: v2.0.0 以上の Backlog CLI を検出したら読み取り専用にし、導入コマンドを 1.x に固定する
status: To Do
assignee: []
created_date: '2026-12-23T23:13:43Z'
labels:
  - kind:feature
milestone: m-6
dependencies: []
priority: high
ordinal: 216700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-53 §8 と decision-7 の改訂を実装する。委譲上限（その版以上の Backlog CLI へは Atlas が更新を委ねない境の版、v2.0.0）を置く。

いまの Atlas は v2.0.0 以上の CLI も対応版として扱うので、最初の保存が確認なしの移行を起こし、一部の操作は失敗する（doc-5 §3.9）。検出したら、最低バージョン要件に満たない CLI と同じく読み取り専用にする。理由の文は「版が古い」ときとは別に要る。

README 和英の導入コマンドと、CI の e2e の導入行を `npm install -g backlog.md@1` にする。e2e は v2 の `init` が `--agent-instructions` を受け取らないために 2026-12-20 から落ちており、この固定で直る。AGENTS 和英の「動作確認済み版の書き方」にある README の項も合わせて改める。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 v2.0.0 以上の CLI を検出すると読み取り専用で起動し、その理由と必要な版の範囲が画面の文で読める
- [ ] #2 v1.54.0 以上 v2.0.0 未満の CLI では今までどおり更新できる
- [ ] #3 README 和英と CI の e2e が 1.x を導入し、AGENTS 和英と decision-27 §7 がそれと一致している
- [ ] #4 CI の e2e (ubuntu-24.04) が通る
- [ ] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->
