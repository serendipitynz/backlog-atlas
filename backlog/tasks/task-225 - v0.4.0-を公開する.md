---
id: TASK-225
title: v0.4.0 を公開する
status: Done
assignee: []
created_date: '2026-11-30T11:13:00Z'
updated_date: '2026-11-30T22:51:12Z'
labels:
  - release
  - kind:chore
milestone: m-5
dependencies: []
priority: high
ordinal: 214700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
m-5 の途中で v0.4.0 のタグを打ち、リリースを公開する。**手順の正本は doc-13「タグから利用者が受け取る資産までの配布層 設計」である。** このタスクはそれを繰り返さず、**この版に固有のもの**だけを持つ。

**m-5 を終えずに出すのはオーナーの判断である (2026-12-01)。** 着手時点で m-5 は 21 件中 8 件が Done、13 件が To Do で、HIGH の To Do は無い。v0.3.0 (TASK-217) と同じく、残りの 13 件は v0.4.0 公開後のマイルストーン m-6 へ移し、m-5 の説明を実際に出した範囲に合わせる。

**依存は v0.3.0 から動いていない。** `src-tauri/Cargo.lock`・`src-tauri/Cargo.toml`・`pnpm-lock.yaml`・`THIRD-PARTY-NOTICES.md`・`scripts/spdx/` に v0.3.0 からの差分は無いので、doc-13 §4.3・§4.5 の実測値は測り直さない。通知の再生成は版の引き上げで動く lockfile の digest のためだけに行う。

**この版は Backlog CLI v1.56.0 以降の利用者にとって意味がある。** v0.3.0 は、v1.56.0 以降の CLI でタイトルを変えて保存したタスクをタスク詳細が見失う (decision-52、TASK-221 で直した)。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 README.md と README.ja.md を出荷するビルドと突き合わせてある (doc-13 §2。動作環境と Linux の下限・対応アーキテクチャ・Backlog CLI の最低バージョン要件・更新の届き方・できることの一覧)
- [x] #2 m-5 の To Do を v0.4.0 公開後のマイルストーン m-6 へ移し、m-5 の説明を実際に出した範囲に合わせてある
- [x] #3 タグと package.json・src-tauri/tauri.conf.json・src-tauri/Cargo.toml・src-tauri/Cargo.lock の 4 ファイルの版が一致している
- [x] #4 リリースワークフローの 5 ジョブ (macOS・Linux x86_64・Linux arm64・Windows・下書き作成) がすべて success で終わっている
- [x] #5 ドラフトの資産が 3 プラットフォームぶん揃い、.app.tar.gz が載っていない
- [x] #6 ドラフトのリリースノートを読んだうえで、手で公開した
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 範囲の判断 (2026-12-01)

**オーナーがいまの main で出すことを選んだ。** 着手時点で m-5 は 21 件中 8 件が Done、13 件が To Do で、HIGH の To Do は無かった。v0.3.0 以降のマージ済み PR は 10 件 (PR #173〜#181。#173 は v0.3.0 のタグより後のビルド手順の修正)。

## マイルストーン (AC #2)

- **m-6『v0.4.0 公開後の改善フェーズ』を `backlog milestone add` で作り、m-5 の To Do 13 件 (TASK-173・179・180・189・197・198・199・200・205・209・210・224・226) を `-m m-6` で移した。**
- **TASK-226 は TASK-222 の重複を直したものである。** 台帳に id が TASK-222 のタスクが 2 件あり (Done の「docs 配下のフォルダに置いた文書を読み取り層が読まない」と To Do の「プロジェクト詳細画面に全タスクを表で並べる…」)、CLI は id 指定の編集を ambiguous として拒んだ。オーナーの承認を得て `backlog doctor --fix` を当て、後から起票された To Do の方を TASK-226 へ振り直した。変わったのは frontmatter の `id` とファイル名だけである。木の中で TASK-222 を名指すのは doc-4 の 1 か所だけで、それは Done 側を指すので触っていない。
- **m-5 の説明は Description の範囲だけを直接書いた** (AGENTS の milestone description の例外)。実際に出した範囲と途中で出した経緯に合わせた。

## README の突き合わせ (AC #1)

**README 和英が v0.3.0 から動いていたのは apt の一覧への `xdg-utils` の追加 (TASK-218) だけで、和英で揃っていた。** 古びていたのは次の 2 つで、どちらも和英を並べて直した。

- **できることの一覧**: TASK-203 の保存したフィルタ要件の 1 行を足した。語は画面の文言 (「保存したフィルタ要件」/ "Saved filters") に揃えた。TASK-204 のフェード、TASK-211・219・220 の発行前の拒否、TASK-222 の docs 配下のフォルダの読取は、一覧の既存の行の範囲の中の振る舞いなので足していない。
- **更新 節**: v0.3.0 → v0.4.0。Atlas のリリースの版なので decision-27 §7 は掛からない。
- **古びていなかったもの**: 動作環境と Linux の下限 (Ubuntu 24.04 以降)・対応アーキテクチャ (release.yml の matrix は TASK-218 の `xdg-utils` 以外動いていない)・Backlog CLI の最低バージョン要件 (README は版を名乗らない。MIN_VERSION は v1.54.0 のまま)。**「最新版でよい」は v0.4.0 で初めて真になる** — v0.3.0 は v1.56.0 以降でタイトルを変えて保存したタスクを見失う (decision-52、TASK-221)。

## 依存と通知

- **依存は v0.3.0 から動いていない** (`Cargo.lock` の差分は自分の版の 1 行だけ、`pnpm-lock.yaml` は差分無し) ので、doc-13 §4.3・§4.5 は測り直していない。
- 通知を doc-13 §4.1 の手順で再生成し、動いたのは Cargo.lock の digest 1 行だけだった。生成器の出力は `120 npm packages, 402 cargo crates` で、§4.5 の 402 と一致する。

## 検証

`pnpm test` (59 files / 1528 tests)・`pnpm run check` (0 errors)・`pnpm run lint` は緑。`src-tauri/` で `cargo fmt --check`・`cargo clippy --all-targets -- -D warnings`・`cargo test` (494 passed / 8 ignored) も緑。手元の rustc は 1.99.1。

## タグ以降に残るもの

AC #3〜#6 はタグを打ってからである。

## タグとドラフト (2026-12-01)

- PR #182 のマージコミット 311508b に軽量タグ v0.4.0 を付けて push した (v0.2.0・v0.3.0 と同じ形)。タグと 4 ファイルの版はすべて 0.4.0 で一致。
- リリースワークフロー (run 46528618268) は 5 ジョブとも success: build (macos-latest, universal)・build (ubuntu-24.04)・build (ubuntu-24.04-arm)・build (windows-latest)・create-release。
- ドラフト「Backlog Atlas v0.4.0」の資産は 10 個: universal.dmg、x64_en-US.msi、x64-setup.exe、amd64/arm64 の .deb、x86_64/aarch64 の .rpm、amd64/aarch64 の .AppImage、THIRD-PARTY-LICENSES.txt。.app.tar.gz は載っていない。

- 2026-12-01 (UTC 2026-11-30T22:50:50Z) にオーナーがドラフトのリリースノートを読んで手で公開した。
<!-- SECTION:NOTES:END -->
