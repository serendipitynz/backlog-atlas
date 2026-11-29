---
id: TASK-219
title: 'マイルストーン作成でも、行頭が ## の行を含む説明を拒む'
status: In Review
assignee: []
created_date: '2026-11-29 01:08'
updated_date: '2026-11-29 02:01'
labels:
  - 'kind:bug'
milestone: m-5
dependencies: []
priority: medium
ordinal: 210700
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
マイルストーン説明の更新 (`buildMilestoneDescribe`) は行頭が `##` の行を含む説明を入力検査で拒むが、作成フォームが `milestone add -d` へ説明を渡す `buildMilestoneAdd` にはその検査が無い。読み取り層の `description_span` は次の `##` で説明の本文範囲を切るので、作成時に同じ文字列を打つと `##` の行から先がファイルには書かれ、画面には出ない (doc-10 §6 が更新側について述べている結果と同じ)。

**実測 (2026-11-29、Backlog CLI v1.54.0)。** `milestone add "m-probe" -d $'Intro line.\n\n## Notes\n- after heading'` はエラーを出さず、`## Description` の下に `## Notes` 以降まで全文を書いた。同じルートを `read_project` で読むと、そのマイルストーンの `description` は `Some("Intro line.")` で、`## Notes` と `- after heading` は落ちた。

TASK-211 の作業中に見つかった。予約マーカーとは関係の無い、以前からある不具合なので、TASK-211 の PR から外して起票した。作成側に `milestoneDescriptionHeadingReason` を使う同じ検査を足し、doc-10 §6 の該当行が作成にも掛かることを書く。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 buildMilestoneAdd が、行頭 (先頭空白を除く) が ## の行を含む説明を milestoneDescriptionHeadingReason の理由で拒む
- [x] #2 # の行と行の途中の ## は拒まない (更新側と同じ範囲)
- [x] #3 manage.test.ts に、検査を外すと落ちるテストがある
- [x] #4 doc-10 §6 の ## の項が作成にも掛かることを、backlog doc update で 1 行改訂する
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
## 変更

- `buildMilestoneAdd` が、名称の検査の次に、行頭 (先頭空白を除く) が `##` の行を含む説明を `milestoneDescriptionHeadingReason()` の理由で拒む。理由の文言は「保存しても画面に出なくなります」で、作成にもそのまま当たるので文言表は変えていない。
- 判定式は `buildMilestoneDescribe` が持っていたものを `hasHeadingLine` に括り出し、作成と更新の 2 か所が同じ関数を読む。2 か所で書き分けると、読み取り層の閉じる規則 (`description_span`) とどちらか片方だけがずれ得る。
- doc-10 §6 の `##` の項に、作成モーダルの説明 (`-d`) にも同じ検査を掛けることを 1 文足した (`backlog doc update`。差分は該当行と `updated_date` だけ)。

## 検証

- `manage.test.ts` の `buildMilestoneAdd` に 2 件足した。`## Notes`・途中の `## Notes`・字下げした `## indented` を拒むことと、`#` の行と行の途中の `##` は通すこと。**検査を外すと前者が落ち、戻すと通る**ことを確かめた。
- `pnpm test` (54 files / 1401 tests)・`pnpm run check` (0 errors)・`pnpm run lint` は緑。

## TASK-211 との関係

TASK-211 (PR #174) も `buildMilestoneAdd` の同じ位置に予約マーカーの検査を足しているので、後からマージする側で衝突する。どちらの検査も独立で、順序は更新側 (`##` が先、マーカーが後) に合わせれば足りる。
<!-- SECTION:NOTES:END -->
