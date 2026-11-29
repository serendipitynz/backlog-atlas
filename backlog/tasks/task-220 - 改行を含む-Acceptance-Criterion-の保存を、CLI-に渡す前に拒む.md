---
id: TASK-220
title: 改行を含む Acceptance Criterion の保存を、CLI に渡す前に拒む
status: In Review
assignee: []
created_date: '2026-11-29 01:12'
updated_date: '2026-11-29 01:16'
labels:
  - 'kind:bug'
milestone: m-5
dependencies: []
priority: high
ordinal: 210700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Acceptance Criteria の入力欄のうち、編集セッションの全体差し替えの欄は複数行の Editor なので、1 項目に改行を含められる。2026-11-29 に実測した。v1.54.0 と v1.55.3 は、--ac の値の前後の空白を落としたうえで、内側の改行をそのまま AC の区切りの中に書く。書かれたファイルを読み取り層（read/parse.rs の collect_ac_items）に通すと、改行より後ろの行が #N の項目の形を持たないので、中身によらず unreadable acceptance-criterion line の想定外スキーマで縮退する。v1.57.4 は、値に CR か LF が 1 つでもあれば、前後の位置でも Acceptance criteria must be a single line で拒む（終了コード 1。task create と task edit の両方）。つまり v1.56.x までの CLI では、利用者は画面から保存するだけで自分のタスクを Atlas が読めない形にできる。

CR か LF を含む項目を、発行前に拒んで理由を述べる（doc-11 §5 のカンマの関門・予約マーカー行の関門と同じ形）。関門は edit.ts の buildSave と manage.ts の buildTaskCreate の両方に掛ける。作成フォームの AC と編集セッションの項目単位の追加は 1 行の input で、ブラウザが値から改行を落とすので、画面から改行が届くのは全体差し替えの欄だけである。それでも操作写像の側で守るのは、入力部品の種類が変わっても関門が残るようにするためである。

TASK-211（PR #174）が allowed_options の全オプションを分類したときに見つけた別件で、reserved-marker.test.ts の --ac の注記が（別件）と書いて残している。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 編集セッションの Acceptance Criteria（全体差し替えと項目単位の追加）と作成フォームで、CR か LF を含む項目があると保存（作成）が無効になり、どの項目かを示す理由が表示される
- [x] #2 関門を外すと落ちる単体試験がある
- [x] #3 doc-5 §3.1 と doc-11 §5 に、この拒否と理由、各版の CLI の実測が書かれている
- [x] #4 reserved-marker.test.ts の --ac の分類の注記が、この関門を指している
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-29 実装。src/lib/ac-line-break.ts に関門を置き、edit.ts の buildSave（全体差し替えと項目単位の追加）と manage.ts の buildTaskCreate（両端を落とした後の値）から呼ぶ。拒む文字は CR と LF。v1.57.4 の判定は raw 値への /[\r\n]/ で（バイナリの文字列で確認）、両端の改行も拒む。v1.54.0・v1.55.3 は両端を落として内側の LF と CR をそのまま書く。U+2028 は v1.57.4 も書き、読み取り層も分けない。試験は src/lib/ac-line-break.test.ts で、関門を外すと 10 件中 6 件が落ちる（通る 4 件は改行の無い値と作成時の両端の改行）。AC #1 の画面表示は単体試験の saveAvailability までで、実画面は見ていない。PR #174（TASK-211）の上に積んでいる。
<!-- SECTION:NOTES:END -->
