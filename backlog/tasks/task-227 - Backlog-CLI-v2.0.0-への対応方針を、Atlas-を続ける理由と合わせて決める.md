---
id: TASK-227
title: Backlog CLI v2.0.0 への対応方針を、Atlas を続ける理由と合わせて決める
status: In Review
assignee: []
created_date: '2026-12-19T22:46:05Z'
updated_date: '2026-12-23T23:17:36Z'
labels:
  - kind:research
milestone: m-6
dependencies: []
priority: high
ordinal: 215700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Backlog.md は 2026-12-19 に v2.0.0 を公開した。最低バージョン要件は v1.54.0 で上限が無い（decision-7、decision-52）ので、Atlas は v2.0.0 の CLI も対応版として扱い、更新をそのまま委ねる。

v2.0.0 には Atlas に直接かかわる変化が 3 つある。

- 1.x 自動移行: v2.0.0 の CLI は、プロジェクトに対するコマンドを実行する前に、確認なしでそのプロジェクトのファイルを書き換える。発火条件は、そのプロジェクトの AGENTS.md に v2.0.0 以上の Backlog 管理ブロックが無いこと。書き換えるのは、タスクの `project:` から `labels` への移動、`archive/tasks/` の完了タスクの `completed/` への移動、文書の `tags:` から `labels:` への移動、`config.yml`、そして AGENTS.md への管理ブロックの追記（無ければ作成）である。Atlas の最初の保存操作がこの移行の引き金になり、登録したすべてのプロジェクトで、管理ファイルの外にある AGENTS.md が書き換わる。このリポジトリでは CLAUDE.md が AGENTS.md へのシンボリックリンクなので、英語のブロックが AGENTS.md にだけ入り、AGENTS.ja.md と食い違う。
- 操作の失敗: Atlas が発行する形の操作 34 個のうち 7 個が、v2.0.0 では終了コード 1 で拒まれる。担当者のいるタスクの担当者の変更と消去（`--take-over <revision>` が要る、空の `--assignee` は不可）、未チェックの受け入れ条件を残したままの最終ステータス（`--force` が要る）、`doc update`（サブコマンドの削除）、`doc create --type`（オプションの削除）である。
- マルチプロジェクト対応（ワークスペース）: あるプロジェクトの `config.yml` の `projects:` に、ほかのプロジェクトのフォルダを相対パスで並べ、全プロジェクトのタスクをまとめて見る機能が公式に入った。ワークスペースルートになったプロジェクトでは、`--project` を付けない `task edit` が拒まれる。

読み取り側では、移行後の文書のタグが失敗表示なしに空になる（Atlas は `tags:` だけを読む）。それ以外の v2.0.0 が書いたファイルは、不整合を増やさずに読めた。

本タスクは、v2.0.0 にどう対応するかを決める。ワークスペースが README の冒頭に書いた「複数プロジェクトを 1 画面で扱う」価値と重なるので、追随するか、1.x に限るか、Atlas の範囲を絞るかは、Atlas を続ける理由と合わせて所有者が決める。追随と決めた場合の実装は、決定のあと別タスクに分ける。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 v2.0.0 に追随するか、1.x に限るか、Atlas の範囲を絞るかを所有者が決め、その理由とともに新しい decision に書かれている
- [x] #2 方針が実装されるまでの間、v2.0.0 以上の CLI を検出したときの扱い（更新を委ねるか、読み取り専用にするか）が decision-7 の改訂として決まっている
- [x] #3 v1.57.4 から v2.0.0 までの版差記録が doc-5 §3 にある
- [x] #4 v2.0.0 公開後の CI の e2e (ubuntu-24.04) の結果を確かめ、記録してある
- [x] #5 決めた方針の実装が、必要なら別タスクとして起票されている
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実測（2026-12-20、macOS）

v2.0.0 を使い捨てのディレクトリへ導入し、v1.57.4 と並べて測った。v2.0.0 のソースは v2.0.0 タグを GitHub API で読んだ（`src/core/upgrade-v1.ts`、`src/agent-instructions.ts`、`src/cli.ts`、`src/file-system/workspace.ts`）。

### 1.x 自動移行

- このリポジトリの `backlog/` と AGENTS.md・AGENTS.ja.md の複製（CLAUDE.md は AGENTS.md へのシンボリックリンク）で、v2.0.0 の `task list` を 1 回実行した。標準エラーに `Upgraded Backlog 1.x data in …: 2 records.` と `Updated Backlog instructions: AGENTS.md` が出た。AGENTS.md の末尾に `<!-- BACKLOG.MD GUIDELINES START -->` で始まる英語の 10 行が足され、doc-1・doc-2 の `tags:` が `labels:` に変わって frontmatter の先頭へ移った。文書の `type:` は残った。AGENTS.ja.md は変わらなかった。
- v1.57.4 で作った検証用プロジェクトでは、`archive/tasks/` の Done のタスクが `completed/` へ移り、`project: Storefront` が `labels: [Storefront]` になり、AGENTS.md が無かったので新しく作られた。
- `backlog --version` は移行を起こさない（変更 0 件）。版の確認は安全で、最初の保存操作で移行が起きる。
- 発火条件は `planV1InstructionUpgrade` が AGENTS.md の管理ブロックの版を見ることであり、移すデータの有無ではない。

### Atlas が発行する形の操作列

`update.rs` の `plan_operation` が組み立てる形の 34 呼び出しを、標準入力を閉じ標準出力をパイプにして、v1.57.4 と v2.0.0 のそれぞれで同じ検証用プロジェクトの複製へ順に流した。v1.57.4 では 34 件すべて終了コード 0 だった。v2.0.0 で終了コード 1 になったのは次の 7 件で、どれもファイルは変わらなかった。

- `task edit TASK-1 --assignee bob`（担当者 alice のタスク）: `TASK-1 is assigned to alice. Replace the assignment with bob? Repeat this command with --take-over <revision> to confirm.`
- `task edit TASK-1 --assignee carol,dave`: 同上
- `task edit TASK-1 --assignee ""`: `Cannot use an empty value with --assignee. Use --clear-assignees to remove all assignees.`
- `task edit TASK-1 --status Done`（未チェックの受け入れ条件 1 件）: `Unchecked acceptance criteria: 2. Check them with --check-ac 2 or use --force to finish anyway.`
- `doc create Doc2 --type guide --path sub`: `unknown option '--type'`
- `doc update doc-1 --title T --content c --type specification --tags q`: `unknown command 'update'`
- `doc update doc-1 --tags ""`: 同上

成功した 27 件は、タスクの作成、title・本文・status・priority・milestone・plan・notes の編集、担当者のいないタスクへの担当者の設定、ラベルの追加と削除、依存と参照の設定と消去、受け入れ条件の追加・チェック・チェック外し・削除・総入れ替え、アーカイブと復元、draft の昇格とアーカイブ、降格、マイルストーンの追加・改名・削除・アーカイブである。

v2.0.0 で代わりになる形も試した。`doc edit doc-1 --title T --content c --label q`、`doc edit doc-1 --clear-labels`、`task edit TASK-1 --status Done --force` は成功した。`--clear-assignees` も担当者がいれば take-over を求められ、エラー文に出た revision を `--take-over` に渡すと成功した。revision はタスクの状態で変わる値で、エラー文から読むほかに得る手段は見ていない。

v2.0.0 の `task demote` は、昇格で空いた DRAFT-1 を使わずに DRAFT-3 を振った（v1.57.4 は DRAFT-1）。

### 読み取り層

scale.rs に一時的なテストを足して `ProjectState::open` のスナップショットを書き出し、確認後に戻した。

- v1.57.4 と v2.0.0 の操作列の結果は、不整合が同じだった（アーカイブしたマイルストーンへの参照 2 件で、どちらの版でも出る）。v2.0.0 が足した `workflow_history`（入れ子の `checked: {ac: [1]}` を含む）と `field_updated_at` は縮退を起こさなかった。`completed/` のタスクは完了、v2.0.0 の `init` で作ったプロジェクトも縮退なしに読めた。
- 移行後の文書は `tags` が空になる。このリポジトリの複製の doc-1 も空だった。

### ワークスペース

- `workspace add ../sib` は兄弟のリポジトリを登録でき、ルートの `config.yml` に `projects: ["../sib"]` と書いた。
- ワークスペースルートで `task edit TASK-5 --status "In Progress"` は `Choose a project with --project <project> (or --project . for this workspace root).` と終了コード 1 で拒まれ、`--project .` を付けると成功した。
- `task list` は `[.] TASK-1` と `[sib] TASK-1` のように、プロジェクトの印を付けて同じ ID を並べる。
- ブラウザの全タスク一覧（`SuperprojectTasksView`）は、全プロジェクトのタスクを「進行中・着手可・ブロック中・完了」の段階でまとめる一覧で、プロジェクトの行とステータスの列の盤面ではない。カンバンはプロジェクトごとにある。

### CI の e2e

2026-12-20 の PR#184 の CI（run 50567439217）で、e2e (ubuntu-24.04) は v2.0.0 の CLI で走った（ログの `backlog --version` が `2.0.0`）。テスト用のプロジェクトを作る段階で終了コード 1 になった。`scripts/e2e/environment.mjs` の `buildFixture` が呼ぶ `backlog init --defaults --no-git --agent-instructions none "Atlas E2E Fixture"` に、v2.0.0 は `unknown option '--agent-instructions'` を返す。v2.0.0 の `init --help` にこのオプションは無い。注記には `init` が AGENTS.md を作るか更新するとあり、作らせない手段は見当たらない。

Atlas は起動する前に止まったので、登録からアプリの再起動までの経路は走っていない。この実行から分かるのは、e2e の準備段階が v2.0.0 で壊れることだけである。frontend、rust (macos-latest)、rust (windows-latest)、os-notify (macos-latest)、os-notify (windows-latest) は通った。

### 測っていないもの

- Atlas の経路が v2.0.0 の CLI で通るかどうか。CI の e2e (ubuntu-24.04) は準備段階で止まり（上の「CI の e2e」）、経路は走っていない。経路のタイトル編集は手元の v2.0.0 では成功した。
- Windows と Linux では測っていない。

## v2.0.1〜v2.0.5 での変化（2026-12-24、ソースと移行ガイドの読み取り。実行はしていない）

npm には v2.0.2・v2.0.3・v2.0.4（2026-12-20〜21）と v2.0.5（2026-12-21）が出ている。上の 2026-12-20 の実測は v2.0.0 のもので、次の点が変わった。

- 1.x 自動移行の発火条件は、AGENTS.md の管理ブロックの版から、config.yml の `backlog_data_version` に変わった（`src/core/upgrade-v1.ts` を v2.0.0 と v2.0.5 のタグで比べた）。最初のプロジェクトコマンドが確認なしに管理ファイルと config.yml を書き換えることは変わらない。
- 管理ブロックの無い AGENTS.md にブロックを足すのは `backlog init` だけになった。既にある古いブロックは、データの移行のときに更新される（移行ガイドの記述）。登録中の 10 プロジェクトのうち 7 つの AGENTS.md に管理ブロックがある。このリポジトリには無い。
- `backlog init` に `--no-agent-instructions` が入った（移行ガイドの記述）。e2e の準備段階が使う `--agent-instructions none` の代わりになる。
- `doc update` と `--tags` の廃止、空の値での消去の拒否、担当者の変更に要る `--take-over`、未チェックの受け入れ条件を残した完了に要る `--force` は、v2.0.5 の移行ガイドにも残っている。

v2.0.5 で操作列を流し直すことはまだしていない。

## 決めたこと（2026-12-24）

- 所有者が選んだのは、Atlas が管理ファイルを自分で書き、Backlog CLI を必須から外す方針である。形式は Backlog.md と互換のまま保つ。decision-53 に書いた。v2 の CLI への追随、1.x への固定、範囲を読み取りに絞ること、独自の形式は採らなかった。
- 移し終えるまでの扱いは、v2.0.0 以上の CLI を読み取り専用にすることとし、decision-7 を改訂した。画面とコードへの反映は TASK-228 が行う。
- 作業の途中で所有者が、対応する Backlog.md の版を画面で見られるようにすることを求めた。decision-53 §7 に設定画面の区画として書き、画面文が版を名乗らないと定めた decision-27 §2 を改訂した。実装は TASK-229 である。
- 版差記録は doc-5 §3.9 に置いた。decision-2・decision-21・decision-26 には、decision-53 が前提を変えることを追記した。
- 実装は TASK-228〜TASK-236 の 9 件に分けた。

## CI の e2e（追記）

2026-12-21 の main の CI（run 50703648588）でも、落ちたのは e2e (ubuntu-24.04) だけで、ほかの 5 ジョブは通った。TASK-228 が CLI を 1.x に固定するまでは、どの PR でも落ち続ける見込みである。

## 上流のソースの読み取り（2026-12-24）

- 編集ロック・採番ロックの場所、id の集め方、手編集の扱い、アーカイブ先は、v1.57.4 と v2.0.5 の `src/file-system/operations.ts`・`src/core/backlog.ts`・`src/core/task-fields.ts` を読んで確かめた。実行して確かめたものではないので、TASK-231 と TASK-233 が実物で確かめ直す。
<!-- SECTION:NOTES:END -->
