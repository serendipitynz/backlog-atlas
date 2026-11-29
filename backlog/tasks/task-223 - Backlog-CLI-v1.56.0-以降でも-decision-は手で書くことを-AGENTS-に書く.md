---
id: TASK-223
title: Backlog CLI v1.56.0 以降でも decision は手で書くことを AGENTS に書く
status: In Review
assignee: []
created_date: '2026-11-29 04:41'
updated_date: '2026-11-29 04:42'
labels:
  - 'kind:chore'
milestone: m-5
dependencies: []
priority: medium
ordinal: 212700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
AGENTS.md と AGENTS.ja.md の「更新」節は、decision の本文を CLI から書けないことを、decision を手で書く根拠にしている（v1.54.0 で実測）。v1.56.0 から `decision create`・`decision edit` は `--context`・`--decision`・`--alternatives`・`--consequences` を受け取り、本文を書けるようになった（decision-52 §4、TASK-221 の実測）。

2026-11-29 にオーナーが、v1.56.0 以降で手段ができても decision は手で書くと決めた。本タスクは、AGENTS の 2 ファイルの該当の規則を、その決定を根拠とする形へ書き直す。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 AGENTS.md と AGENTS.ja.md の両方で、decision を手で書く根拠が 2026-11-29 のオーナーの決定になっている
- [x] #2 v1.56.0 以降の CLI が decision の本文を書けることと、その手段で書いたときに何が変わるかが、決定を新しい手段から導き直させない形で書いてある
- [x] #3 pnpm test・pnpm run check・pnpm run lint が通る
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 書いたもの

AGENTS.md と AGENTS.ja.md の「更新」節を、同じ形で 3 か所書き直した。

- 冒頭の項: ファイルを編集して書く 2 つの値のうち、decision の本文を「サブコマンドが無い値」から「所有者が手で書くと決めている値」に改めた。マイルストーンの説明は「サブコマンドが無い値」のまま。
- decision の項の見出し文: 「CLI に書く手段が無いので列挙の外」から「列挙の外であり、本文はファイルを編集して書く」に改めた。v1.54.0 で書けないという実測の記述は、実測基準版の事実として残した。
- 同じ項の末尾: v1.56.0 から節オプションで本文を書けること、2026-11-29 の所有者の決定、規則がもうその理由に拠らないので option の出現で開き直らないこと、使うと各節が SECTION の境界コメントで囲まれ Atlas の decision の表示に文字のまま出ること（v1.57.4 で実測、TASK-221）を足した。

## 検査

pnpm test（1474 件）、pnpm run check、pnpm run lint が通った。コードは変えていないので cargo は回していない。
<!-- SECTION:NOTES:END -->
