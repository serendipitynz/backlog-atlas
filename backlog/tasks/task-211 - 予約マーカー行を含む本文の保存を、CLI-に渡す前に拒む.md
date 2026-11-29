---
id: TASK-211
title: 予約マーカー行を含む本文の保存を、CLI に渡す前に拒む
status: In Review
assignee: []
created_date: '2026-10-11 19:31'
updated_date: '2026-11-29 00:59'
labels:
  - 'kind:bug'
milestone: m-5
dependencies: []
priority: high
ordinal: 202700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
本文の欄に渡す文字列のうち、行全体が管理ファイルの節境界コメント（SECTION:DESCRIPTION/PLAN/NOTES/FINAL_SUMMARY の BEGIN・END、AC・DOD・COMMENTS の BEGIN・END）と一致する行を、ここでは予約マーカー行と呼ぶ。2026-10-12 に TASK-202 が、description・plan・notes の 3 欄それぞれに 7 種の予約マーカー行を入れて task edit を発行した（21 通り）。v1.50.1 は 21 通りとも書いた。v1.53.0 が拒んだ（終了コード 1）のは、その欄自身の節の境界行を含む 3 通りだけで、残りの 18 通りは書いた。書かれたファイルを Atlas の読み取り層に通すと、どれも想定外スキーマで縮退した。つまり利用者は、どの版の CLI でも、画面から保存するだけで自分のタスクを Atlas が正しく読めない形にできる。Atlas 側に防ぎは無い。予約マーカー行を含む入力を、発行前に拒んで理由を述べる（doc-11 §5 のカンマ関門と同じ形）。CLI の判定は「行全体が一致する」で、先頭に空白を 1 つ入れると通る。CLI の拒否文もそれを勧めている。

ただし CLI の拒否文が勧める「行頭に空白を 1 つ入れる」回避は、Atlas では回避にならない（PR#164 のレビューの指摘で、2026-10-12 に実測で確かめた）。v1.53.0 は行頭に空白のある境界行を通して書き、自分の task view でも本文の文字として読む。一方 Atlas の読み取り層は、read/parse.rs の marker が前後の空白を落としてから境界を認識するので、そのタスクを想定外スキーマで縮退させる。行末に空白を足した境界行は v1.53.0 が拒んだ。v1.50.1 は書き込んだうえで、自分の読み取りでも本文をそこで切った。したがって関門が拒む範囲は、CLI の拒否規則ではなく読み取り層が境界と認識する形で決める。読み取り層の認識を CLI に揃える（空白つきの行を本文として読む）道もある。どちらにするかは、CLI の各版の認識規則を測ったうえで着手時に決める。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 本文の欄（description・plan・notes と作成フォームの description）で、予約マーカー行を含む入力は保存が無効になり、理由が表示される
- [x] #2 21 通りの組合せ（3 欄 × 7 種）を含む単体試験があり、修正を外すと落ちることが確かめてある
- [x] #3 doc-5 §3.1 と doc-11 §5 に、この拒否と理由が書かれている
- [x] #4 前後に空白を足した境界行の扱いが決まっている。関門がその形も拒むか、読み取り層の認識が CLI と一致しているかのどちらかで、どちらを選んだかと、各版の CLI の認識規則の実測が記録されている
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. 着手時判定（オーナー決定 2026-11-29）: 前後空白つきの境界行は、読み取り層の認識を CLI（最低対応バージョン v1.54.0 以降）に揃えて扱う。境界と読むのは、行末の空白（ECMAScript の空白集合）を落とした行が正規形 `<!-- X -->` と完全に一致するときだけ。行頭に空白のある行・`<!--` の内側の空白が違う行は本文として読む。
2. 対象範囲（オーナー決定 2026-11-29）: タスクの description・plan・notes（置換・追記）・作成フォームの description に加え、マイルストーン説明（作成フォームと説明の更新）にも同じ関門を掛ける。読み取り層は両方を parse_body に通すため。
3. read/parse.rs の marker を上の規則へ改め、description_span も同じ関数を通す。判定の見本を JSON 1 つに置き、Rust と TypeScript の両方の試験がそれを読む（2 実装の一致を見本で保つ）。
4. src/lib/reserved-marker.ts に関門を置き、edit.ts の buildSave と manage.ts の buildTaskCreate・buildMilestoneAdd・buildMilestoneDescribe から呼ぶ。理由文は文言表に置き、行頭に空白を入れれば本文として書けることを述べる。
5. 試験: 3 欄 × 7 種 × BEGIN/END、追記・作成・マイルストーンの経路、オプション分類の走査（本文を運ぶオプションが関門を持つこと）。修正を外して落ちることを確かめる。
6. doc-4 §4・doc-5 §3.1/§3.6・doc-11 §5・doc-10 §6・decision-48 §6 に、判定・実測・拒否と理由を書く。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
着手時判定は 2 件ともオーナーが 2026-11-29 に決めた。前後空白つきの境界行は、読み取り層の認識を CLI に揃える側で扱う。関門はマイルストーン説明にも掛ける。判断と実測は decision-48 の「§6 の決着」に置いた。

実測（2026-11-29、macOS。v1.50.1・v1.51.0・v1.53.0・v1.54.0・v1.55.3・v1.57.4）:
- 拒否: 3 欄 × 14 行（7 族の BEGIN・END）の 42 通り。v1.50.1 は全部書き、v1.51.0 以降の 5 版は自欄の BEGIN・END の 6 通りだけを拒んだ。
- 読み方: 手書きのタスクを task view に読ませた。v1.51.0 以降の 5 版は同じ答えを返した。行末の空白は落として区切りと読み、行頭の空白・`<!--` 内側の空白違い・小文字の節名は本文として読む。行末の空白の集合は、v1.54.0 と v1.57.4 で 17 種を 1 つずつ試した。JavaScript の trimEnd と一致する（U+FEFF は落とし、U+0085・U+200B は落とさない）。
- 改訂前の読み取り層は、作成時の description に入れた 10 変形のうち小文字化した形を除く 9 変形を、v1.50.1 と v1.54.0 のどちらで書いたファイルでも縮退させた。

実装:
- read/parse.rs の marker を、行末の ECMAScript 空白だけを落として `<!-- ` と ` -->` を厳密に剥がす形へ改めた。description_span も同じ関数を通るので、マイルストーン説明の範囲も揃う。
- src/lib/reserved-marker.ts に関門を置き、6 経路から呼ぶ: task edit の description・plan・notes（置換・追記）、task create の description、milestone add の説明、説明の直接書き込み。理由文は、何行目のどの行かと、行頭に空白を入れれば本文として保存できることを述べる。
- 判定の見本 src/lib/reserved-marker-lines.json（45 行）を、Rust の試験と TS の試験の両方が読む。
- reserved-marker.test.ts は allowed_options を「サブコマンド＋オプション」の組で分類する。組で分けるのは、draft edit（TASK-209）が同じオプション名で本文を運ぶようになったとき、名前だけの表ではすでに関門ありと数えてしまうため。

AC の根拠:
- #1: buildSave が refused を返すと saveAvailability が blocked と理由を返す（試験あり。カンマ関門と同じ表示経路）。Tauri 窓での目視はしていない。
- #2: 3 欄 × 7 族の 21 通りに、BEGIN と END をそれぞれ当てる試験がある。関門を外すと 29 件が落ちる。Rust の marker を旧規則に戻すと 2 件が落ちる。どちらも元に戻して通ることを確かめた。
- #3: doc-5 §3.1 に新しい項、doc-11 §5 に理由文の項を足した。doc-4 §4・doc-10 §6・doc-5 §3.6 も併せて改めた。
- #4: 読み取り層を CLI に揃えた。選んだ理由と各版の実測は decision-48 の「§6 の決着」にある。

範囲外で見つけたもの（未対応）:
- AC 項目の入力欄は複数行を受け付ける。v1.54.0〜v1.56.x は改行を含む `--ac` をそのまま書き、読み取り層はそれを「unreadable acceptance-criterion line」で縮退させる。区切り行の有無には依らない。v1.57.4 は「Acceptance criteria must be a single line」で拒む。
- マイルストーン作成フォームの説明には、説明の更新が持つ行頭 `##` の検査が無い。作成時に `##` 行を含めると、その行から先が画面に出ない。

検査: pnpm test（1440 件）・pnpm run check・pnpm run lint・cargo fmt --check・cargo clippy --all-targets -D warnings・cargo test（490 件）がすべて通った。

PR #174 レビュー 1 回目の [P2]（マイルストーン説明の直接書き込みが説明を trim するので、先頭行の行頭の空白が落ちて区切りになる）に対応した。実測すると CLI のタスク本文の 5 オプション（task create --description、task edit の --description・--plan・--notes・--append-notes）も本文を前後で trim して書く（v1.54.0・v1.57.4。前に空行だけを置いても同じ）。milestone add -d は空白を保つ。関門は、trim する書き手については本文の先頭の行を空白を落とした形で判定し、その行には『前に別の行を置く』回避を述べる。修正を外すと試験 7 件が落ちることを確かめた。検査: pnpm test 1447 件・cargo test 491 件ほか、すべて通過。

PR #174 レビュー 2 回目の [P2]（U+0085 は JavaScript の空白に入らないので、行ごとの判定では先頭の空白行と末尾の U+0085 をすり抜けるが、マイルストーンの直接書き込みの str::trim はどちらも落として区切りを露出させる）に対応した。空白を落とす書き手については、本文の両端を JS の trim と Rust の str::trim の集合の和で落としてから行を判定し、行番号は元の本文で数える。集合を JS の空白だけに戻すと試験 6 件が落ちる。検査: pnpm test 1453 件・cargo test 491 件ほか、すべて通過。
<!-- SECTION:NOTES:END -->
