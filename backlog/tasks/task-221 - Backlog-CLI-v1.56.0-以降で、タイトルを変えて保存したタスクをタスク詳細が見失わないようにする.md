---
id: TASK-221
title: Backlog CLI v1.56.0 以降で、タイトルを変えて保存したタスクをタスク詳細が見失わないようにする
status: In Review
assignee: []
created_date: '2026-11-29 01:52'
updated_date: '2026-11-29 02:18'
labels:
  - 'kind:bug'
milestone: m-5
dependencies: []
priority: high
ordinal: 211700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Backlog CLI は v1.55.3 のあと、v1.56.0（2026-11-21）と v1.57.0〜v1.57.4（2026-11-21〜22）を公開した。v1.56.0 から `task edit -t` はタスクのファイル名を新しい title に合わせて改名する。v1.55.3 までは改名しなかった。

Atlas のタスク詳細は、開いているタスクを (slug, ファイルのパス) で持つ。そのため v1.56.0 以降の CLI でタイトルを変えて保存すると、再読込の結果にそのパスのタスクが無くなり、パネルが「現在の読み取り結果にありません」に変わる。CI の `e2e (ubuntu-24.04)` は最新の CLI を入れるので、編集保存の段で落ちている（2026-11-29 に PR #174 で確認。main の最後の緑は v1.56.0 公開前の 2026-11-16）。e2e は必須チェックではない（decision-40 §5）ので、何も止めていなかった。

本タスクは decision-48・decision-51 と同じ形で v1.55.3〜v1.57.4 の差を測り、何に追随するかを decision に決め、doc-5 §3 に版差記録を足す。あわせて、タイトルを変えて保存した後もタスク詳細が同じタスクを開き続けるように直す。v1.56.0 からの複数行 `--ac` の拒否は TASK-220 が扱う。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 v1.55.3・v1.56.0・v1.57.4 について、全サブコマンドの help のオプション集合の差、Atlas が発行する形の操作列の結果、読み取り層での健全性を実測し、記録してある
- [x] #2 何に追随するかが新しい decision に書かれ、doc-5 §3 に v1.55.3 から v1.57.4 までの版差記録がある
- [x] #3 v1.56.0 以降の CLI でタイトルを変えて保存すると、タスク詳細は同じタスクを開いたまま、新しいタイトルで編集セッションを終える
- [x] #4 保存後にタスクを引き直す規則が単体テストで押さえられ、そのテストは修正を外すと落ちる
- [x] #5 CI の e2e (ubuntu-24.04) が通る
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 実測（2026-11-29、macOS）

v1.55.3・v1.56.0・v1.57.4 を使い捨てのディレクトリへ並べて導入し、decision-51 と同じ形で測った（全サブコマンドの help のオプション集合の差、Atlas が発行する形の操作列の結果、読み取り層での健全性）。今回の操作列には title の変更を 7 回（同じ title、記号と日本語、150 文字、アーカイブと active へ戻す前後を含む）入れ、ファイルの中身に加えてファイル名の一覧も比べた。結果は decision-52 の「実測」と doc-5 §3.8 に写した。

- help: 削除・改名なし。v1.56.0 で decision の節オプション 4 つ・decision edit --title・--superseded-by・decision view・browser --host が、v1.57.0 で browser export が増えた。Atlas が発行する 13 サブコマンド・36 オプションは 3 版すべてにある。
- task edit -t: v1.55.3 はファイル名を変えず、v1.56.0・v1.57.4 は同じフォルダの中で新しい title の名前へ移す。Git の作業ツリーでも同じ。doc update --title・milestone rename・draft edit -t は 3 版ともファイル名を変える。
- 改行を含む --ac: v1.55.3 は書いてそのタスクが想定外スキーマになる。v1.56.0 から `Acceptance criteria must be a single line.` と終了コード 1 で拒む（TASK-220 の記録は v1.57.4 としていたので、v1.56.0 からだと共有メモに書いた）。
- v1.56.0 と v1.57.4 は操作列の結果がファイル名まで一致した。読み取り層は 3 版の結果を縮退なしに読んだ（v1.55.3 の改行 AC の 1 件を除く）。読み取り層の確認には scale.rs に一時的なテストを足して ProjectState::open のスナップショットを書き出し、確認後に戻した。

## 本タスクとは別に見つけたもの

- v1.57.4 の decision create に節オプションを渡すと、本文に SECTION の境界コメントが入る。読み取り層はそれを本文として持つので、Atlas の decision 表示に境界コメントが文字として出る。
- 版によらない既存の欠け: doc create -p で docs の下のフォルダに置いた文書を、読み取り層は読まない（docs/ を平坦に走査している）。操作列の doc-1 は docs/sub/ と docs/other/ に置かれ、スナップショットの documents は空、unmappedFiles も空だった。

## 書いたもの

- decision-52 を新しく書いた。対応表は本文より先に TASK-221 の対応表 初版として確定した。
- doc-5: §3 の表のタスク編集（内容）行に改名と引き直しを足し、§3.8 に v1.55.3 から v1.57.4 までの版差記録を足した。
- doc-8 §6.3: title を変えた保存では、再読込の結果からタスクを引き直すと書き足した。
- workspace-controller.ts に operatedTask（パスで探し、title を書いた task edit に限り同じフォルダの同じ id がちょうど 1 件のときそれを採る）を足し、App.svelte の apply がそれで選択とバージョン不整合の記録を付け替える。TaskDetail.svelte は保存の結果を、引き直したタスクのパスに記録する。
- テスト: workspace-controller.test.ts に 6 件、App.component.test.ts に 2 件。App の 2 件は App.svelte の変更を外すと 2 件とも、TaskDetail.svelte の変更だけを外すと事後通知の 1 件が落ちる。単体の 3 つの絞り込み（フォルダ・title・1 件）は、それぞれ外すと対応する 1 件が落ちる。

## e2e（2026-11-29）

PR #177 の CI で e2e (ubuntu-24.04) が通った。backlog --version は 1.57.4 で、登録 → スイムレーン → タスク詳細 → 編集保存 → 再読込 の全段を通った（AC #3・#5）。

## レビュー 1 回目（Claude Code CLI、[P3] 3 件）

Codex は利用上限に当たって起動できなかったので、この回は Claude Code CLI に切り替えた。folderOf に区切りの無いパスの枝を足し、ApplyOutcome の view の註に、改名でパスが変わりうることを足し、App の 2 件のテストに、パネル自身が出す保存の結果（保存しました・事後通知）の検査を足した。後者は stillOpen を元のパスで比べると 2 件とも落ちる。
<!-- SECTION:NOTES:END -->
