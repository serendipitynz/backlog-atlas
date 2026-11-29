---
id: TASK-222
title: docs 配下のフォルダに置いた文書を読み取り層が読まない
status: In Review
assignee: []
created_date: '2026-11-29 03:25'
updated_date: '2026-11-29 03:33'
labels:
  - 'kind:bug'
milestone: m-5
dependencies: []
priority: medium
ordinal: 212700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Atlas の文書作成は `doc create <title> -t <type> -p <path>` を発行する（doc-5 §3、doc-10 §5）。CLI はそのとき文書を `backlog/docs/<path>/doc-N - <title>.md` に書き、`doc update -p <path>` も既存の文書をそこへ動かす。読み取り層は `docs/` を平坦に走査していて（`scan.rs` はフォルダを辿らない）、この文書を読まない。文書区画に出ず、未対応ファイルとしても報告されないので、画面から黙って消える。

2026-11-29 に TASK-221 の実測で見つけた。CLI の版によらない（v1.55.3・v1.56.0・v1.57.4 で同じ）。本タスクは、読み取り層が `docs/` を CLI と同じ範囲で読むようにする。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 doc create -p や doc update -p が docs 配下のフォルダに置いた文書を、深さによらず読み取り層が文書として読み、文書区画に出る
- [x] #2 読む範囲は CLI と同じで、その範囲を実測した版とともに記録してある
- [x] #3 入れ子の文書を指す References のパスも、docs 直下の文書と同じく解決される
- [x] #4 doc-4 が docs の読む範囲を述べている
- [x] #5 追加したテストは、修正を外すと落ちる
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実測（2026-11-29、macOS、v1.54.0 と v1.57.4）

使い捨てのルートで `doc create -p sub`・`-p a/b`・`-p 'x\y'` と `doc update -p ""`・`-p c` を流し、`doc list --plain` が何を文書として読むかを確かめた。2 版で結果は同じだった。

- `doc create -p` は `docs/<path>/` に書き、`a/b` のような入れ子も作る。`x\y` は `docs/x/y/` になる。`doc update -p ""` は docs 直下へ、`-p c` は `docs/c/` へ動かす。
- `doc list` は docs の下の `.md` をどの深さでも読む。ファイル名は問わず、frontmatter の id で読む（`docs/sub/images/hand.md` が doc-99 として出た）。frontmatter の無い `.md` も空の行として出る。
- 読まないもの: 名前が `.` で始まるフォルダの中（`docs/.hidden/`）、`.` で始まるファイル（`docs/.doc.md`、`docs/sub/.doc.md`）、拡張子が `.MD` のファイル。`docs/node_modules/` の中は読む。
- `task create --doc "backlog/docs/sub/doc-2 - One-level.md"` は documentation にそのパスをそのまま書く。

## 書いたもの

- `scan.rs`: `ScanDir::descends`（docs だけ真）を足し、`WorkingTree::list` が docs の下を深さによらず辿るようにした。辿るときは名前が `.` で始まる項目を飛ばす。シンボリックリンクはこれまでどおり辿らない。ほかのディレクトリは下位のフォルダを辿らない。
- `read.rs` の `in_root_reference_id`: references のパスが `docs/` の下位のフォルダ（`<root>/docs/…` を含む）を指すとき、ルート内の参照として判定する。`tasks/sub/…`・`vendor/docs/…`・`docsx/…` は従来どおり判定しない。documentation の参照は元から basename で id を取るので変更は要らなかった。
- doc-4 §2 の手順 2 と §3 の文書の項に、docs の読む範囲を書き足した。
- 監視の管理パスの判定（`sync.rs` の `is_managed_path`）は、元から docs の下を深さによらず管理パスとして扱っていたので変えていない。

## 検査

- テストを 2 件足した（`read.rs`）。`descends` を偽にすると 2 件とも、`.` の除外を外すと走査の 1 件が、参照の判定を元に戻すと参照の 1 件が落ちる。
- v1.57.4 が書いたルートを読み取り層に通し、文書の集合が `doc list` と一致することを確かめた（frontmatter の無い `notes.md` は未対応ファイルとして報告された）。確認に使った一時的なテストは戻した。
- `pnpm test`（1474 件）、`pnpm run check`、`pnpm run lint`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings`、`cargo test` が通った。
<!-- SECTION:NOTES:END -->
