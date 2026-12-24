---
id: TASK-229
title: 設定画面に「Backlog.md との互換性」区画を置く
status: In Review
assignee: []
created_date: '2026-12-23T23:14:06Z'
updated_date: '2026-12-24T18:32:23Z'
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
- [x] #1 設定画面の区画で、対応する CLI の範囲と、見つかった CLI の版が読める
- [x] #2 CLI が見つからないときも、版が範囲の外のときも、範囲が表示される
- [x] #3 版の値はフロントエンドのソースに無く、`screen-text.test.ts` の検査が通る
- [x] #4 日本語と英語の両方の文言がある
- [x] #5 `pnpm test`・`pnpm run check`・`pnpm run lint` と、Rust 側の `cargo test`・`cargo fmt --check`・`cargo clippy` が通る
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Rust に対応範囲を返すコマンド cli_range を足す（MIN_VERSION と DELEGATION_LIMIT から作り、CLI は起動しない）。CliReadiness には載せない
2. 設定画面の「Backlog.md との互換性」区画に、対応する範囲と見つかった CLI の版の 2 行を出す。範囲は検査の結果に左右されない
3. 設定画面を開いたときにも CLI の版を検査し直す（外部コマンド区画と同じ契機。開いたままの Atlas の外で CLI を入れ替えると、古い版が残るため）
4. 区画の定義は doc-11 §8 に書く。版を名乗れる文の規則がそこにあり、区画がその例外になるため。AGENTS 和英の同じ規則の写しも改める
5. fixture・unit・component の試験を足し、修正を外すと落ちることを確かめる
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
- 範囲は新しいコマンド `cli_range` が Rust の定数（`MIN_VERSION`・`DELEGATION_LIMIT`）から返す。CLI を起動しないので、検査の結果によらず出る。`CliReadiness` は変えていない。
- 見つかった CLI の行は、上部帯の縮退と同じ判定を読む。外部コマンド区画の `backlog` の行（起動できたかだけを答える）から作ると、範囲の内外を画面側で判定し直すことになるため採らなかった。
- 設定画面を開いたときにも CLI の版を検査し直すようにした。それまでは起動時と設定の保存後だけだったので、Atlas を開いたまま CLI を入れ替えると、古い版を示し続けた。上部帯と操作の無効化も同じ検査で直る。費用は、開くたびに `backlog --version` が 1 回増えること。
- 区画の定義は doc-11 §8 に書いた。doc-3 §2.1 が定める設定画面の区画は「ファイルの場所」で、本区画はファイルの在処ではない。版を名乗れる文の規則が doc-11 §8 にあり、本区画はその例外になる。AGENTS 和英の写しも改めた。
- 確かめたこと: unit 1408 件・component 164 件・型検査・lint・Rust 495 件・`cargo fmt --check`・`cargo clippy` が通った。開いたときの再検査、範囲の常時表示、古い答えの破棄 2 か所、再検査中に前の答えを保つことは、それぞれ外すと試験が落ちる。
- 見た目は、本物の `App.svelte` を偽の境界の上に立て、Chromium で範囲外の CLI（英語表示）を見た。確かめていないこと: 実機の WebView と、日本語表示の見た目。
<!-- SECTION:NOTES:END -->
