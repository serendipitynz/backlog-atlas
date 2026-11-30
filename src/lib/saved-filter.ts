/**
 * 保存したフィルタ要件 (decision-13 の 保存したフィルタ要件の追加, doc-7 §5.2): the conversion between a
 * live `CardFilter` and the named set アプリ設定 stores, and the list operations the popover offers.
 * Every function here is pure; the shell holds the list and `settings-controller.ts` writes it.
 *
 * ## Referent table (doc term → identifier here)
 *
 * | term | here | is |
 * |---|---|---|
 * | 保存したフィルタ要件 | `SavedFilter` (`wire.ts`) | one named set of 絞り込み条件 |
 * | 呼び出し | `recallSavedFilter` | the set → a filter that replaces the one in force |
 * | 保存 | `addSavedFilter` | the filter in force → a new set at the end of the list |
 * | 上書き | `overwriteSavedFilter` | the filter in force → the contents of one set, its name kept |
| 上書きの相手 | `savedFilterNamed` | the set whose name 保存 was given |
 * | 改名 | `renameSavedFilter` | a new name for one set, its contents kept |
 * | 削除 | `deleteSavedFilter` | one set off the list |
 * | 名前の条件 | `savedFilterNameProblem` | 1 字以上・重ならない, after trimming |
 *
 * **Sets are addressed by position, never by name.** The screen keeps names unique, but the file is
 * hand-editable (doc-3 §2.2) and a duplicate there is not refused (decision-47).
 */

import type { CardFilter } from "./filter";
import { relativeStart, type ZoneOffset } from "./period";
import type { SavedFilter } from "./wire";

/** The filter in force, written down under `name`. */
export function savedFilterFrom(name: string, filter: CardFilter): SavedFilter {
  const saved: SavedFilter = {
    name: name.trim(),
    labels: [...filter.labels],
    priorities: [...filter.priorities],
    assignees: [...filter.assignees],
    text: filter.text,
    inconsistent_only: filter.inconsistentOnly,
    storage: [...filter.storage],
    updated_from: filter.updatedFrom,
    updated_to: filter.updatedTo,
    order: [...filter.order],
    types: filter.types.map((selection) => ({ ...selection })),
  };
  // Only while a 始端 is in force: a 相対指定 with no 始端 beside it would be resolved on recall into a
  // condition the set did not have when it was saved.
  if (filter.updatedFromRelative !== null && filter.updatedFrom !== "") {
    saved.updated_from_relative = { ...filter.updatedFromRelative };
  }
  return saved;
}

/**
 * 呼び出し (doc-7 §5.2): the filter a set stands for, resolved at `now`.
 *
 * **A 始端 made by 相対指定 is resolved here, not read back** (decision-13 の同節 §2): `updated_from` holds
 * the day it resolved to when it was saved, which is a day the user never named. One that cannot be
 * resolved — a count a hand-edit put out of range — gives no 始端, for the reason doc-7 §5.2 refuses one
 * from the control: a token naming no readable day beside a condition it does not describe.
 *
 * **Values no task in the workspace carries are kept** (decision-13 の同節 §3), so nothing here reads
 * the workspace.
 */
export function recallSavedFilter(
  saved: SavedFilter,
  now: Date,
  zone?: ZoneOffset,
): CardFilter {
  const relative = saved.updated_from_relative ?? null;
  const updatedFrom =
    relative === null ? saved.updated_from : (relativeStart(relative.count, relative.unit, now, zone) ?? "");
  return {
    types: saved.types.map((selection) => ({ ...selection })),
    labels: [...saved.labels],
    priorities: [...saved.priorities],
    assignees: [...saved.assignees],
    text: saved.text,
    inconsistentOnly: saved.inconsistent_only,
    storage: [...saved.storage],
    updatedFrom,
    updatedTo: saved.updated_to,
    updatedFromRelative: relative === null || updatedFrom === "" ? null : { ...relative },
    order: [...saved.order],
  };
}

/** Why a name cannot be given to a set, or `null` when it can. */
export type SavedFilterNameProblem = "empty" | "duplicate";

/**
 * 名前の条件 (doc-7 §5.2): non-empty once trimmed, and unlike every other set's trimmed name, case
 * included. `except` is the position of the set being renamed, whose own name is no clash.
 */
export function savedFilterNameProblem(
  list: readonly SavedFilter[],
  name: string,
  except: number | null = null,
): SavedFilterNameProblem | null {
  const trimmed = name.trim();
  if (trimmed === "") {
    return "empty";
  }
  return list.some((saved, at) => at !== except && saved.name.trim() === trimmed) ? "duplicate" : null;
}

/**
 * The position of the set 保存 would overwrite under `name` (doc-7 §5.2), or -1. Matched the way
 * 名前の条件 matches. The first one wins: the screen keeps names unique, and only a hand-edit leaves two.
 */
export function savedFilterNamed(list: readonly SavedFilter[], name: string): number {
  const trimmed = name.trim();
  if (trimmed === "") {
    return -1;
  }
  return list.findIndex((saved) => saved.name.trim() === trimmed);
}

/** 保存: `filter` under `name`, appended. The caller has checked the name. */
export function addSavedFilter(
  list: readonly SavedFilter[],
  name: string,
  filter: CardFilter,
): SavedFilter[] {
  return [...list, savedFilterFrom(name, filter)];
}

/** 上書き: the set at `at` takes `filter`'s conditions and keeps its name. */
export function overwriteSavedFilter(
  list: readonly SavedFilter[],
  at: number,
  filter: CardFilter,
): SavedFilter[] {
  return list.map((saved, index) => (index === at ? savedFilterFrom(saved.name, filter) : saved));
}

/** 改名: the set at `at` takes `name` and keeps its conditions. The caller has checked the name. */
export function renameSavedFilter(
  list: readonly SavedFilter[],
  at: number,
  name: string,
): SavedFilter[] {
  return list.map((saved, index) => (index === at ? { ...saved, name: name.trim() } : saved));
}

/**
 * A deep copy of a list, safe on the shell's reactive state. `structuredClone` is not: a Svelte `$state`
 * value is a proxy, and the structured clone algorithm refuses one.
 */
export function copySavedFilters(list: readonly SavedFilter[]): SavedFilter[] {
  return list.map((saved) => {
    const copy: SavedFilter = {
      ...saved,
      labels: [...saved.labels],
      priorities: [...saved.priorities],
      assignees: [...saved.assignees],
      storage: [...saved.storage],
      order: [...saved.order],
      types: saved.types.map((selection) => ({ ...selection })),
    };
    if (saved.updated_from_relative !== undefined) {
      copy.updated_from_relative = { ...saved.updated_from_relative };
    }
    return copy;
  });
}

/** 削除: the set at `at` taken off the list. */
export function deleteSavedFilter(list: readonly SavedFilter[], at: number): SavedFilter[] {
  return list.filter((_, index) => index !== at);
}
