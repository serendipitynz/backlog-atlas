---
id: TASK-228
title: v2.0.0 以上の Backlog CLI を検出したら読み取り専用にし、導入コマンドを 1.x に固定する
status: In Review
assignee: []
created_date: '2026-12-23T23:13:43Z'
updated_date: '2026-12-24T00:09:49Z'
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
- [x] #1 v2.0.0 以上の CLI を検出すると読み取り専用で起動し、その理由と必要な版の範囲が画面の文で読める
- [x] #2 v1.54.0 以上 v2.0.0 未満の CLI では今までどおり更新できる
- [x] #3 README 和英と CI の e2e が 1.x を導入し、AGENTS 和英と decision-27 §7 がそれと一致している
- [x] #4 CI の e2e (ubuntu-24.04) が通る
- [x] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 委譲上限は `update.rs` の `DELEGATION_LIMIT`（v2.0.0）が持つ。判定は `probe` の 1 か所で、範囲外なら更新に要る `CliCapability` が作られないので、どの更新操作も CLI へ届かない。
- 新しすぎる CLI は、古い CLI と別の状態（`tooNew`）にした。利用者の取る手が逆（入れる版を下げる）になるためである。
- 古い CLI の文にも上限を載せた。「1.54.0 以上」とだけ述べると、読んだ利用者が最新版を入れて 2.x になり、今度は上限で止まる。
- 2.0.0 のプレリリース版も範囲外にした。版の読み取りが `-beta.1` を落として 2.0.0 として比べる。
- 確かめたこと: 上限の判定を外すと、境界の試験が 2.0.0 で落ちる。lint・型検査・unit 1405 件・component 163 件・Rust 494 件・`cargo fmt --check`・`cargo clippy` が通った。
- 確かめていないこと: v2 の CLI を入れた実機の画面は見ていない。画面の文は試験で確かめた。AC #4 は PR の CI の結果で判定する。

- AC #4: PR #186 のコミット 3903669 で、CI の e2e (ubuntu-24.04) が通った（run 51469016898）。
- レビューの指摘で decision-40 §9 と doc-11 §8 も改めた。どちらも、版を固定しないこと・版を名乗る文が 1 つであることを述べたまま残っていた。
<!-- SECTION:NOTES:END -->
