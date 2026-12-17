/**
 * プロジェクト詳細画面 (doc-10, TASK-55) as pure functions — the part that is about the project
 * itself. The forms for 文書・マイルストーン・新規タスク already have their rules in `manage.ts`, so
 * what is here is the screen's frame (区画切替 and the two 帯) and the 概要区画 (台帳エントリ).
 *
 * ## Referent table (doc-10 term → identifier here)
 *
 * Fixed before naming, following `ledger.ts` and `manage.ts`.
 *
 * | doc-10 | here | is |
 * |---|---|---|
 * | §1 区画切替 | [`DetailSection`] + [`DETAIL_SECTIONS`] | a display change within one screen, never a screen transition — which is why no input is dropped by it |
 * | §1 区画ナビの件数 | [`sectionCount`] | how many the 区画's 一覧列 holds, in brackets beside the label — `null` where there is nothing to count, which is not zero |
 * | §3 区画ナビ | [`SECTION_NAV_WIDTH_REM`] | the 12rem column down the left that houses the 区画切替 — the place, where §1 is the choice |
 * | §1 一覧列 | [`LIST_COLUMN_WIDTH_REM`] | the 16rem column that keeps the selection — 文書一覧 (§5), マイルストーン一覧 (§6) and 決定事項一覧 (§10) are its three instances; the pane right of it takes the remaining width, so only the list's width is a constant |
 * | §5 表示パス | [`displayPath`] | the read layer's `source_path` made project-relative for the pane's heading — display only, never the value `-p` takes |
 * | §3 台帳読取専用帯 | `band.ts`'s [`ledgerReadOnlyBand()`] | that the ledger file has degraded to read-only, and what still works |
 * | §3 CLI 縮退帯 | `band.ts`'s [`cliDegradedBand`] | that no supported CLI was found, and what still works |
 * | §4.1 送る属性を保存の直前に列挙する | [`SubmittedAttribute`] + [`submittedAttributes`] | 送信属性一覧: the attributes a save puts on `ledger_update`, as name, current value and value to send |
 * | §4.1 変更が無いときは保存を無効化する | [`OverviewSave`] + [`overviewSave`] | 保存 in its two states — 保留判定 is the tag, and the 保留理由 rides beside it rather than being it |
 * | §4.1 slug は編集手段を提供しない | [`slugImmutableNote()`] | what changing it would take, and what that would break |
 * | §4.1 remote 現在値 | [`gitRemoteLine`] | the project root's Git remote as it reads now — one line, in decision-6's families. Never the ledger's recorded 有無属性 |
 * | §4.1 記録と検出の食い違い | [`gitRemoteDisagreement`] | 状態文: the recorded 有無属性 and the current read disagree — `null` while they agree |
 * | §4.1 再検出 | [`RedetectControl`] + [`redetectControl`] | 再検出する in its three states — ready, its own operation running, or withheld with the obstacle stated |
 * | §4.1 ルートを変えたときは Backlog ルートも併せて送る | [`rootMoveNote`] | the note under the field saying which value will travel |
 * | §4.1 移動が成立すると編集セッションは閉じる | [`movesRoot`] | whether this update is a move — the trigger for closing |
 * | §8 台帳読取専用では概要区画の入力と登録解除を無効化する | [`overviewReadOnlyNote()`] | the sentence, near the controls, saying the inputs are stopped too |
 * | §4.2 別名が効くかの態 | [`AliasEffect`] + [`aliasEffectNote`] | how one 別名表 row takes effect — four states, see below |
 * | §4.3 確認は slug の入力一致とする | [`unregisterAvailability`] | slug 入力一致: holds the action until the typed text matches, and says what is holding it |
 * | §8 台帳読取専用と CLI 縮退は独立 | [`overviewAvailability`] and `manage.ts`'s `issueAvailability` applying separately | one standing leaves the other's 区画 working |
 *
 * ## Why the 別名表 shows four states and not three
 *
 * doc-10 §4.2 used to list three (宣言あり / draft 専用 / 宣言なし → 効果なし), but
 * `interpret/status.rs`'s `StatusDeclaration` has a fourth, `NoDeclaredSet`: a root whose
 * `config.yml` declares no statuses at all (decision-4 measured `geomyth` in that state). There
 * `map_status` does not cut the column mapping, so the alias *does* apply — folding it into the
 * third would have put「効果なし」and the 不整合 colour on an alias that works. The doc was revised to
 * name the fourth state, and this module states one per row.
 *
 * Nothing here writes anything: the outputs are request values for the ledger commands and the
 * sentences the screen shows (doc-3 §2.1).
 */

import type { Availability } from "./availability";
import { AVAILABLE, withheld } from "./availability";
import type { EntryEdit } from "./ledger";
import type { ProjectEntry, UpdateRequest } from "./wire";
import { remoteReadFailureText } from "./failure";
import type { RemoteLine } from "./git-remote-read";
import { msg } from "./messages";

// --- 区画切替 (doc-10 §1/§3) -------------------------------------------------------------------

export type DetailSection =
  | "overview"
  | "documents"
  | "milestones"
  | "decisions"
  | "allTasks"
  | "newTask";

/**
 * The six items down the left. Ordered as doc-10 §3's table is, not by how far each writes.
 *
 * 決定事項 (doc-10 §10, TASK-118) went in fourth rather than beside 文書, which it resembles most:
 * design 07 fixes the other four and their order (doc-12 §8), so appending keeps every pair of them
 * in the order 07 gave. What decides *which* end is that 新規タスク is the one 区画 with no 一覧列 —
 * it only issues — so the three columns-and-a-pane 区画 stay adjacent.
 *
 * すべてのタスク (doc-10 §11, TASK-226) went in by the same rule, before 新規タスク: that keeps the three
 * adjacent and puts the two 区画 about tasks side by side.
 */
export const DETAIL_SECTIONS: readonly DetailSection[] = [
  "overview",
  "documents",
  "milestones",
  "decisions",
  "allTasks",
  "newTask",
] as const;

/** What the 区画ナビ calls one 区画 (doc-10 §3). */
export function sectionLabel(section: DetailSection): string {
  return msg().projectDetail.section[section];
}

/**
 * 区画ナビ の項目に添える件数 (doc-10 §1)。**`null` は「数える対象が無い」であって 0 件ではない** —
 * 概要と新規タスク は一覧を持たないので、括弧そのものを出さない側になる (doc-11 §6 が `—` を
 * 正常な不在の目印と定めているのと同じ分け方で、ここでは括弧の有無がそれに当たる)。
 *
 * **読み取りが済んでいない間も `null`** である。0 と述べると、まだ読めていないことと空であることが
 * 画面で同じ絵になる。ヘッダの側はその 2 つを文で書き分けており (読み込み中… / ルート読取不能)、
 * ナビはその文を置ける幅を持たないので、括弧を出さないほうを取る。
 *
 * `switch` が値を返すので、`DetailSection` にメンバーを足すとここが `never` への代入で落ちる —
 * 新しい区画が一覧を持つかどうかを、その場で決めさせるための形である。
 */
export function sectionCount(
  section: DetailSection,
  project: {
    tasks: unknown[];
    documents: unknown[];
    milestones: unknown[];
    decisions: unknown[];
  } | null,
): number | null {
  if (project === null) {
    return null;
  }
  switch (section) {
    case "documents":
      return project.documents.length;
    case "milestones":
      return project.milestones.length;
    case "decisions":
      return project.decisions.length;
    case "allTasks":
      // Every 保存区分, the タスク表's own range (doc-10 §11).
      return project.tasks.length;
    case "overview":
    case "newTask":
      return null;
    default: {
      const unreachable: never = section;
      return unreachable;
    }
  }
}

// --- 画面の列幅 (doc-10 §3/§5, 画面設計案 07) --------------------------------------------------
//
// Held here rather than written into the SCSS so the number a test or a doc cites and the number
// the browser lays out are the same one (the placement.ts pattern, TASK-113). **Every rem here
// sizes a content box, not a footprint** (TASK-115): this repository has no global box-sizing
// reset, so padding and the 1px rule sit outside these values.

/** 区画ナビ (doc-10 §3): the column housing the 区画切替, design 07's 12rem. */
export const SECTION_NAV_WIDTH_REM = 12;

/**
 * 一覧列 (doc-10 §1): the column that keeps the selection, design 07's 16rem. One constant rather
 * than one per 区画 because doc-10 §1 makes it one column type — every 区画 that holds a list wears
 * this same column, and the doc is where they are enumerated. A constant per 区画 would let them
 * drift apart while the doc still calls them one column. The pane right of it has no constant — it
 * takes what remains. **No count is written here on purpose**: TASK-118 made the instances three,
 * and a number re-counted now would go stale the next time a 区画 is added, with nothing failing.
 */
export const LIST_COLUMN_WIDTH_REM = 16;

/**
 * 表示パス (doc-10 §5): the read layer's `source_path` made project-relative for the 編集ペイン's
 * heading. Display only — the update form's path field is a *move request* and never holds this
 * (doc-10 §5). A path not under the root is shown as read rather than guessed at, and both
 * separators are tried because `source_path` comes from the Rust side's scan on whatever OS runs.
 */
export function displayPath(sourcePath: string, projectRoot: string): string {
  for (const separator of ["/", "\\"]) {
    const prefix = projectRoot.endsWith(separator) ? projectRoot : projectRoot + separator;
    if (sourcePath.startsWith(prefix)) {
      return sourcePath.slice(prefix.length);
    }
  }
  return sourcePath;
}

// --- 概要区画: 送信属性一覧 (doc-10 §4.1) ------------------------------------------------------

/** One row of the 送信属性一覧. `from` is what the ledger holds, `to` is what the save sends. */
export interface SubmittedAttribute {
  /** The ledger's attribute name (doc-3 §3): the TOML key, not a heading word the screen invented. */
  attribute: string;
  from: string;
  to: string;
}

/** The 別名表 on one line. An empty table is「なし」, not "" — blank would make the diff unreadable. */
export function aliasSummary(table: Record<string, string> | undefined): string {
  const entries = Object.entries(table ?? {});
  if (entries.length === 0) {
    return msg().state.none;
  }
  return entries
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key} → ${value}`)
    .join(" / ");
}

/**
 * The attributes a save puts on `ledger_update` (doc-10 §4.1 送る属性を明示する). Built from the
 * request itself, so what is listed is what will actually travel rather than what the screen thinks
 * it changed — `toUpdateRequest` carrying both roots on a move shows up here. An empty list is
 * 変更なし.
 */
export function submittedAttributes(
  entry: ProjectEntry,
  request: UpdateRequest,
): SubmittedAttribute[] {
  const attributes: SubmittedAttribute[] = [];
  if (request.project_root !== undefined) {
    attributes.push({
      attribute: "project_root",
      from: entry.project_root,
      to: request.project_root,
    });
  }
  if (request.backlog_root !== undefined) {
    attributes.push({
      attribute: "backlog_root",
      from: entry.backlog_root,
      to: request.backlog_root,
    });
  }
  // `redetect_git_remote` is deliberately absent: since TASK-124 the re-detection is its own control
  // that issues on press (doc-10 §4.1), so it never rides on a save and has nothing to list here.
  if (request.status_aliases !== undefined) {
    attributes.push({
      attribute: "status_aliases",
      from: aliasSummary(entry.status_aliases),
      to: aliasSummary(request.status_aliases),
    });
  }
  return attributes;
}

/**
 * Whether this update moves the project (doc-3 §4.3). A move closes the project's open 編集セッション
 * (doc-10 §4.1) — not because the session would hold a stale version, but because it would name
 * files in *another root*. A 文書更新 travels as a document id, so if the new root holds the same id
 * the 実行前照合 succeeds against that root's own fresh read and the old root's body replaces it
 * whole (`--content` is a full replacement).
 *
 * `toUpdateRequest` carries both roots on a move, and a `backlog_root`-only change moves what is
 * read as well, so either field being present counts.
 */
export function movesRoot(request: UpdateRequest): boolean {
  return request.project_root !== undefined || request.backlog_root !== undefined;
}

/** Why slug has no field, and what changing it would take instead (doc-10 §4.1, doc-3 §3.1). */
export function slugImmutableNote(): string {
  return msg().projectDetail.slugImmutable;
}

/**
 * The note under the project-root field once it differs (doc-10 §4.1). The default would be
 * `<new root>/backlog`, but what travels is the value in the field, so the note names that value.
 * `null` while this is not a move.
 */
export function rootMoveNote(entry: ProjectEntry, edit: EntryEdit): string | null {
  const projectRoot = edit.projectRoot.trim();
  if (projectRoot === "" || projectRoot === entry.project_root) {
    return null;
  }
  const backlogRoot = edit.backlogRoot.trim();
  const text = msg().projectDetail;
  return text.rootMoveNote(entry.slug, backlogRoot === "" ? text.emptyValue : backlogRoot);
}

// --- 概要区画: remote 現在値と再検出 (doc-10 §4.1, decision-6) ---------------------------------

/**
 * The value line under the 概要区画's Git remote label — its remote 現在値 (doc-10 §4.1).
 *
 * `kind` is decision-6's three families, the same ones `detail.ts`'s `HistoryLine` uses: 正常な不在
 * は中立、設定で解消できるものは中間、失敗だけが族の色. The type is not shared with that module because
 * this line is about a project root rather than about one task's Git 履歴欄 — what is shared is the
 * decision, and restating the union here is what keeps the 概要区画 from importing タスク詳細's model.
 */
export interface GitRemoteLine {
  text: string;
  kind: "neutral" | "setting" | "failure";
  /**
   * Which remote the address came from, when there is one. Shown because Atlas picks `origin`, or
   * the first configured remote when there is no `origin` — a URL alone would read as *the* remote's
   * address in a repository that has several.
   */
  name: string | null;
  /** True when `text` is an address rather than a sentence, so the screen can set it in code type. */
  address: boolean;
}

/** `null` for a read that has not landed yet — 未取得 is not 不在 (decision-6). */
export function gitRemoteLine(read: RemoteLine | null): GitRemoteLine {
  if (read === null) {
    return { text: msg().state.loading, kind: "neutral", name: null, address: false };
  }
  const text = msg().projectDetail;
  switch (read.state) {
    case "configured":
      return { text: read.url, kind: "neutral", name: read.name, address: true };
    case "remoteAbsent":
      return { text: text.remoteAbsent, kind: "setting", name: null, address: false };
    case "noRepository":
      return { text: text.noRepository, kind: "setting", name: null, address: false };
    case "unreadable":
      return {
        text: text.remoteUnreadable(remoteReadFailureText(read.reason, read.detail)),
        kind: "failure",
        name: null,
        address: false,
      };
    // Atlas never asked (see `RemoteLine`). The same line, because what the reader has to know is
    // the same: the address on screen is not one that was read.
    case "unaskable":
      return {
        text: text.remoteUnreadable(read.detail),
        kind: "failure",
        name: null,
        address: false,
      };
  }
}

/**
 * 状態文 (doc-11 §8): what the ledger recorded and what Git says now disagree. `null` while they
 * agree, and while the read is `unreadable` — a failed read says nothing about whether a remote
 * exists, so treating it as 不在 would report a disagreement that has not been observed.
 *
 * The sentence states the two values and stops there. Which one to move is the 再検出する control's
 * business, and it sits beside this line already; doc-11 §8 keeps a 状態文 to what is there.
 */
export function gitRemoteDisagreement(
  entry: ProjectEntry,
  read: RemoteLine | null,
): string | null {
  if (read === null || read.state === "unreadable" || read.state === "unaskable") {
    return null;
  }
  const found = read.state === "configured";
  if (found === entry.git_remote_present) {
    return null;
  }
  const text = msg().projectDetail;
  return found ? text.remoteRecordedAbsent : text.remoteRecordedPresent;
}

/**
 * What the 再検出する control is doing, and why it cannot be pressed when it cannot (doc-10 §4.1,
 * doc-11 §5).
 *
 * `running` is separate from `withheld` although both leave the control unpressable, because the two
 * are read differently and shown differently. A withheld control has an obstacle outside itself, so
 * doc-11 §5 wants that obstacle stated near it; a running one is doing what it was just pressed for,
 * and its own label can say so. Folding them let this control state the generic「登録の更新を実行中
 * です」and grow a line under itself on every press; that line arriving and leaving, together with the
 * value going to 未取得 and back, is what made the field flash (2026-08-08 の目視).
 *
 * `running` is checked first for the same reason: the ledger write it holds is this control's own,
 * so reporting it as an obstacle would be the control blaming itself.
 */
export type RedetectControl =
  | { state: "ready"; label: string }
  | { state: "running"; label: string }
  | { state: "withheld"; label: string; reason: string };

/** 再検出する in its three states. The label is here so the running state's wording has one home. */
export function redetectControl(context: {
  readOnly: boolean;
  busy: boolean;
  running: boolean;
}): RedetectControl {
  const text = msg().projectDetail;
  if (context.running) {
    return { state: "running", label: text.redetecting };
  }
  if (context.readOnly) {
    return { state: "withheld", label: text.redetect, reason: text.redetectReadOnly };
  }
  const outside = overviewAvailability(context);
  return outside.state === "ready"
    ? { state: "ready", label: text.redetect }
    : { state: "withheld", label: text.redetect, reason: outside.reason };
}

// --- 概要区画: status 別名表の効き方 (doc-10 §4.2) ---------------------------------------------

/** The four states `aliasKeyEffect` returns — one per `interpret::status`'s `StatusDeclaration`. */
export type AliasEffect = "declared" | "draft" | "noDeclaredSet" | "undeclared";

export interface AliasEffectNote {
  label: string;
  note: string;
  /**
   * Whether an alias here changes nothing. doc-10 §4.2 gives the 不整合 colour to this one state only,
   * which is what keeps `noDeclaredSet` — where the alias works, just without a declaration behind
   * it — out of the same mark.
   */
  ineffective: boolean;
}

/**
 * `ineffective` is data and stays here; the two words are the 文言表's. doc-10 §4.2 gives the
 * 不整合 colour to `undeclared` alone, which is what keeps `noDeclaredSet` — where the alias works,
 * just without a declaration behind it — out of the same mark.
 */
const ALIAS_EFFECT_INEFFECTIVE: Record<AliasEffect, boolean> = {
  declared: false,
  draft: false,
  noDeclaredSet: false,
  undeclared: true,
};

export function aliasEffectNote(effect: AliasEffect): AliasEffectNote {
  return { ...msg().projectDetail.aliasEffect[effect], ineffective: ALIAS_EFFECT_INEFFECTIVE[effect] };
}

// --- 概要区画: 登録解除 (doc-10 §4.3) ----------------------------------------------------------

/**
 * Why every 区画 stops issuing while this screen's own ledger write is in flight (review [P1]).
 * A save may be a move, and a move changes which files this screen's ids name: the boundary detaches
 * the old session and reopens the slug against the new root, so an issue made in that window arrives
 * after the reopen and is checked against the *new* root's read. It would pass, and `--content`
 * replaces a document whole. Distinct from `issueBusyReason()`, which is about another 発行 running.
 */
export function ledgerWriteInFlightReason(): string {
  return msg().projectDetail.ledgerWriteInFlight;
}

/**
 * The sentence that says a read-only ledger stops the 概要区画's *inputs* as well (doc-10 §8). Placed
 * apart from the band at the top of the screen: doc-11 §5 allows `disabled` when a 常時表示する補助文
 * sits near the control, and the top band is not near it. The same section allows the duplication.
 *
 * It carries the *cause* as well, because the 上部帯 ③ is 縮約 to one line (doc-11 §4) and states only
 * the consequence — this is the 別の場所 that clause sends the user to for the rest.
 *
 * The inputs are stopped, and not only the save, because an unpressable save over editable fields
 * lets the user change values that can never be written — and that input then counts as 未保存入力,
 * so they are later asked whether to discard changes that were never saveable.
 */
export function overviewReadOnlyNote(): string {
  return msg().projectDetail.overviewReadOnly;
}

/** What 登録解除 removes and what it leaves (doc-3 §4.2). Body text, not a note beside the button. */
export function unregisterScopeNote(): string {
  return msg().projectDetail.unregisterScope;
}

/**
 * Whether the 概要区画's update may go out, and why not when it may not (doc-11 §5). Only 台帳読取専用
 * counts, never CLI 縮退: a ledger operation runs no Backlog CLI (doc-10 §3/§8).
 */
export function overviewAvailability(context: { readOnly: boolean; busy: boolean }): Availability {
  const text = msg().projectDetail;
  if (context.readOnly) {
    return withheld(text.overviewReadOnlyBlocked);
  }
  return context.busy ? withheld(text.overviewBusy) : AVAILABLE;
}

/**
 * Why 登録解除 is held, if it is (doc-10 §4.3, doc-11 §5). Ordered as the obstacles are: a ledger
 * that cannot be written stops it whatever else is true, an action in flight is next, and the slug
 * match is last. The comparison trims surrounding space — refusing over whitespace that came along
 * with a paste is not a confirmation of anything — but keeps case: a slug is lowercase letters,
 * digits and hyphens only (doc-3 §3.1), so a case difference is a typo.
 */
export function unregisterAvailability(
  typed: string,
  slug: string,
  context: { readOnly: boolean; busy: boolean },
): Availability {
  const text = msg().projectDetail;
  const outside = overviewAvailability(context);
  if (outside.state === "withheld") {
    return withheld(context.readOnly ? text.unregisterReadOnly : outside.reason);
  }
  return typed.trim() === slug ? AVAILABLE : withheld(text.unregisterConfirmSlug(slug));
}

// --- 概要区画: 保存の保留判定 (doc-10 §4.1, doc-11 §5) -----------------------------------------

/** 変更が無いとき (doc-10 §4.1). The 送信属性一覧 above the control states the same thing. */
export function overviewNoChangesReason(): string {
  return msg().projectDetail.overviewNoChanges;
}

/** 入力に問題があるとき (doc-10 §4.1). Each problem is already printed under the field it is about. */
export function overviewInputProblemsReason(): string {
  return msg().projectDetail.overviewInputProblems;
}

/**
 * 保存 in its two states (doc-10 §4.1「変更が無いときは『変更なし』として保存を無効化する」).
 *
 * **保留判定** (whether the control is withheld) is the `state` field, and the 保留理由 rides in
 * `withheld` beside it — the two are not one value. They were one until TASK-127: `saveBlocked` was a
 * `string | null` whose non-null half *was* the 保留判定, so when the 目視 pass over screen prose
 * (`8aa4be9`) replaced two 理由文 with `null`, both obstacles stopped withholding 保存 and the control
 * became pressable with nothing to send. `RedetectControl` above and `manage.ts`'s `IssuePlan` are
 * tagged for the same reason; the shape here is theirs.
 *
 * Holding the reason as one value with the state is what doc-11 §5 asks for in the other direction —
 * a 保留判定 computed apart from its reason is how a 理由の無い無効化 gets in. A tagged value keeps
 * both guarantees: neither half can be dropped without the other going with it.
 */
export type OverviewSave = { state: "ready" } | { state: "withheld"; reason: string };

/**
 * Why 保存 is withheld, if it is. Ordered as the obstacles are: a ledger that cannot be written first,
 * an action in flight next, and the input and what it amounts to last.
 *
 * `hasChanges` is asked for rather than the request itself, because what makes this a save worth
 * pressing is that `toUpdateRequest` returned something — the caller has already built it.
 */
export function overviewSave(context: {
  readOnly: boolean;
  busy: boolean;
  hasProblems: boolean;
  hasChanges: boolean;
}): OverviewSave {
  const outside = overviewAvailability(context);
  if (outside.state === "withheld") {
    return { state: "withheld", reason: outside.reason };
  }
  if (context.hasProblems) {
    return { state: "withheld", reason: overviewInputProblemsReason() };
  }
  return context.hasChanges
    ? { state: "ready" }
    : { state: "withheld", reason: overviewNoChangesReason() };
}

/**
 * 保留理由 as a `title`, for a control whose withholding is expressed as `{ state, reason }`.
 *
 * Taken as a widened shape rather than as one of the screen's availability types: the four faces that
 * draw a 発行 (概要区画・文書ペイン・新規タスク区画・作成モーダル) hold three different types between
 * them, and what this reads is the pair both halves of doc-11 §5 require — the判定 and its 理由.
 */
export function withheldTitle(availability: { state: string; reason?: string }): string {
  return availability.state === "blocked" ? (availability.reason ?? "") : "";
}

/**
 * The `title` of a 発行 control that has a chord (doc-7 §2.1 の併記). When the control is pressable
 * the chord is what the title has to carry — since 2026-08-10 the 併記 is discharged by the control
 * itself and the キーボード操作一覧, with no visible line beside the row (目視). When it is withheld,
 * the reason takes the title's place: naming a chord for a 発行 that cannot be issued advertises an
 * operation the form is refusing (doc-5 §5).
 */
export function issueControlTitle(
  availability: { state: string; reason?: string },
  label: string,
  chord: string,
): string {
  return availability.state === "blocked" ? (availability.reason ?? "") : `${label} (${chord})`;
}
