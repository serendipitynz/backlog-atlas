/**
 * タスク表 (doc-10 §11): which columns it draws, how its rows are ordered, and where one task sits in
 * that order for 前後移動 (doc-8 §2.2). Pure functions over `TaskView`s and the two アプリ設定 values;
 * nothing here draws or writes.
 */

import type { StorageState, TaskTableColumn, TaskView } from "./wire";
import {
  ASC,
  DESC,
  byOptional,
  compareNumberAware,
  compareText,
  priorityRank,
  type Comparator,
  type LaneNeighbours,
  type NeighboursAbsence,
} from "./swimlane";
import { msg } from "./messages";
import { dateSortKey } from "./period";

/** Every column 表示列 can name, in the order the table draws them. The ⚠️ column precedes them all. */
export const TASK_TABLE_COLUMNS: readonly TaskTableColumn[] = [
  "id",
  "title",
  "status",
  "priority",
  "type",
  "labels",
  "assignee",
  "milestone",
  "updated",
  "storage",
] as const;

/** The two columns that are drawn whatever 表示列 says (doc-10 §11). */
export const FIXED_TASK_TABLE_COLUMNS: readonly TaskTableColumn[] = ["id", "title"] as const;

/** The columns the 表示する列 control lists — every column the user can take away. */
export const OPTIONAL_TASK_TABLE_COLUMNS: readonly TaskTableColumn[] = TASK_TABLE_COLUMNS.filter(
  (column) => !FIXED_TASK_TABLE_COLUMNS.includes(column),
);

/** 表示列 and 表の並べ替え together, as the screen holds them. */
export interface TaskTableState {
  columns: TaskTableColumn[];
  sort: TaskTableColumn;
  descending: boolean;
}

/** 既定の表示列 with ID's 昇順 — what the table starts with before アプリ設定 answers (doc-10 §11). */
export const DEFAULT_TASK_TABLE: TaskTableState = {
  columns: ["id", "title", "status", "priority", "milestone", "storage"],
  sort: "id",
  descending: false,
};

/**
 * Read the stored values the way decision-13 の タスク表の表示列と並べ替えの追加 §3 says: the fixed
 * columns are drawn even when the file left them out, the set is put in the table's order once each,
 * and a sort on a column that is not drawn reads as the 既定 — the same rule `withColumn` applies
 * when the user hides the column the rows are ordered by.
 */
export function restoredTaskTable(stored: {
  task_table_columns: readonly TaskTableColumn[];
  task_table_sort: TaskTableColumn;
  task_table_descending: boolean;
}): TaskTableState {
  const columns = TASK_TABLE_COLUMNS.filter(
    (column) =>
      FIXED_TASK_TABLE_COLUMNS.includes(column) || stored.task_table_columns.includes(column),
  );
  if (!columns.includes(stored.task_table_sort)) {
    return { columns, sort: DEFAULT_TASK_TABLE.sort, descending: DEFAULT_TASK_TABLE.descending };
  }
  return { columns, sort: stored.task_table_sort, descending: stored.task_table_descending };
}

/**
 * Show or hide one column. A fixed column is left as it is — the control does not list it, so a call
 * naming one is not a request this function should honour. Hiding the column the rows are ordered by
 * returns 表の並べ替え to the 既定, because an order decided by a column that is not on screen cannot
 * be read off the table (doc-10 §11).
 */
export function withColumn(
  state: TaskTableState,
  column: TaskTableColumn,
  shown: boolean,
): TaskTableState {
  if (FIXED_TASK_TABLE_COLUMNS.includes(column)) {
    return state;
  }
  const columns = TASK_TABLE_COLUMNS.filter((candidate) =>
    candidate === column ? shown : state.columns.includes(candidate),
  );
  if (!shown && state.sort === column) {
    return { columns, sort: DEFAULT_TASK_TABLE.sort, descending: DEFAULT_TASK_TABLE.descending };
  }
  return { ...state, columns };
}

/** A press on a column heading: the same column turns the direction round, another one starts at 昇順. */
export function sortedBy(state: TaskTableState, column: TaskTableColumn): TaskTableState {
  if (state.sort === column) {
    return { ...state, descending: !state.descending };
  }
  return { ...state, sort: column, descending: false };
}

const STORAGE_RANK: Record<StorageState, number> = {
  active: 0,
  draft: 1,
  completed: 2,
  archive: 3,
};

/** A list as one comparable value, or `null` when it is empty — an empty list is a missing value. */
function joined(values: readonly string[]): string | null {
  return values.length === 0 ? null : values.join("\u0000");
}

/**
 * Read each row's key once per sort rather than once per comparison: re-deriving a key per comparison
 * pays for it n·log n times, and for the 更新日 — a date respelled before it can be compared — that
 * made its sort an order of magnitude slower than any other column's under `pnpm run scale`.
 */
function cached<T>(read: (view: TaskView) => T): (view: TaskView) => T {
  const keys = new Map<TaskView, T>();
  return (view) => {
    if (!keys.has(view)) {
      keys.set(view, read(view));
    }
    return keys.get(view) as T;
  };
}

/**
 * What one column compares, 昇順. Every key a task may lack is `null` to `byOptional`, so the absent
 * value stays last in both directions (doc-10 §11). priority never reads as `null`, for doc-7 §5.4's
 * reason: 段なし is the lowest of four steps, not a missing key, so it follows the direction.
 */
function columnComparator(column: TaskTableColumn, direction: number): Comparator {
  switch (column) {
    case "id":
      return byOptional(cached((view) => view.task.id), compareNumberAware, direction);
    case "title":
      return byOptional(cached((view) => view.task.title), compareNumberAware, direction);
    case "status":
      return byOptional(cached((view) => view.task.status), compareNumberAware, direction);
    case "priority":
      return byOptional(
        cached((view) => priorityRank(view.task.priority)),
        (x, y) => x - y,
        direction,
      );
    case "type":
      return byOptional(
        cached((view) => joined(view.interpretation.types.map((type) => type.value))),
        compareNumberAware,
        direction,
      );
    case "labels":
      return byOptional(cached((view) => joined(view.task.labels)), compareNumberAware, direction);
    case "assignee":
      return byOptional(cached((view) => joined(view.task.assignee)), compareNumberAware, direction);
    case "milestone":
      return byOptional(cached((view) => view.task.milestone), compareNumberAware, direction);
    case "updated":
      return byOptional(
        cached((view) => (view.task.updatedDate === null ? null : dateSortKey(view.task.updatedDate))),
        compareText,
        direction,
      );
    case "storage":
      return byOptional(
        cached((view) =>
          view.task.storageState === null ? null : STORAGE_RANK[view.task.storageState],
        ),
        (x, y) => x - y,
        direction,
      );
  }
}

/**
 * The rows in 表の並べ替え's order. Equal rows fall back to ID's 昇順, and rows equal on that too keep
 * the read order — `Array.prototype.sort` is stable, the same last step doc-7 §5.4 relies on.
 */
export function taskTableRows(tasks: readonly TaskView[], state: TaskTableState): TaskView[] {
  const chosen = columnComparator(state.sort, state.descending ? DESC : ASC);
  const byId = columnComparator("id", ASC);
  return [...tasks].sort((a, b) => chosen(a, b) || byId(a, b));
}

/**
 * 前後移動 within the タスク表 (doc-8 §2.2): the rows as ordered, with the table as the group. `null`
 * when the task is not one of the rows — the panel then states that it has no position here.
 */
export function tableNeighbours(
  rows: readonly TaskView[],
  sourcePath: string,
): LaneNeighbours | null {
  const at = rows.findIndex((view) => view.task.sourcePath === sourcePath);
  if (at === -1) {
    return null;
  }
  return {
    group: { kind: "table" },
    position: at + 1,
    total: rows.length,
    previous: rows[at - 1] ?? null,
    next: rows[at + 1] ?? null,
  };
}

export function tableAbsence(): NeighboursAbsence {
  return { reason: msg().taskTable.absentReason, position: msg().taskTable.absentPosition };
}

/** The column's heading as the table and the 表示する列 control print it. */
export function taskTableColumnLabel(column: TaskTableColumn): string {
  return msg().taskTable.column[column];
}
