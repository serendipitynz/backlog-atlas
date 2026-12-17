import { describe, expect, it } from "vitest";
import { taskView, type } from "./fixtures";
import { laneGroupLabel } from "./swimlane";
import {
  DEFAULT_TASK_TABLE,
  FIXED_TASK_TABLE_COLUMNS,
  OPTIONAL_TASK_TABLE_COLUMNS,
  TASK_TABLE_COLUMNS,
  restoredTaskTable,
  sortedBy,
  tableNeighbours,
  taskTableRows,
  withColumn,
  type TaskTableState,
} from "./task-table";
import type { TaskView } from "./wire";

function ids(rows: TaskView[]): (string | null)[] {
  return rows.map((view) => view.task.id);
}

function sorted(sort: TaskTableState["sort"], descending = false): TaskTableState {
  return { columns: [...TASK_TABLE_COLUMNS], sort, descending };
}

describe("表示列", () => {
  it("lists every column except ID and title as optional", () => {
    expect(OPTIONAL_TASK_TABLE_COLUMNS).toEqual(
      TASK_TABLE_COLUMNS.filter((column) => column !== "id" && column !== "title"),
    );
    expect(FIXED_TASK_TABLE_COLUMNS).toEqual(["id", "title"]);
  });

  it("draws the fixed columns even when the stored set leaves them out", () => {
    const state = restoredTaskTable({
      task_table_columns: ["storage", "status"],
      task_table_sort: "status",
      task_table_descending: true,
    });
    expect(state).toEqual({ columns: ["id", "title", "status", "storage"], sort: "status", descending: true });
  });

  it("puts a stored set in the table's order, once each", () => {
    const state = restoredTaskTable({
      task_table_columns: ["updated", "priority", "updated", "id"],
      task_table_sort: "id",
      task_table_descending: false,
    });
    expect(state.columns).toEqual(["id", "title", "priority", "updated"]);
  });

  it("reads a sort on a column that is not drawn as the 既定", () => {
    const state = restoredTaskTable({
      task_table_columns: ["status"],
      task_table_sort: "updated",
      task_table_descending: true,
    });
    expect(state.sort).toBe(DEFAULT_TASK_TABLE.sort);
    expect(state.descending).toBe(DEFAULT_TASK_TABLE.descending);
  });

  it("adds and removes a column in the table's order", () => {
    const added = withColumn(DEFAULT_TASK_TABLE, "type", true);
    expect(added.columns).toEqual(["id", "title", "status", "priority", "type", "milestone", "storage"]);
    expect(withColumn(added, "type", false).columns).toEqual(DEFAULT_TASK_TABLE.columns);
  });

  it("leaves a fixed column alone", () => {
    expect(withColumn(DEFAULT_TASK_TABLE, "title", false)).toBe(DEFAULT_TASK_TABLE);
  });

  it("returns the sort to the 既定 when the sorted column is hidden", () => {
    const byStatus = { ...DEFAULT_TASK_TABLE, sort: "status" as const, descending: true };
    expect(withColumn(byStatus, "status", false)).toEqual({
      columns: ["id", "title", "priority", "milestone", "storage"],
      sort: "id",
      descending: false,
    });
  });

  it("keeps the sort when another column is hidden", () => {
    const byStatus = { ...DEFAULT_TASK_TABLE, sort: "status" as const, descending: true };
    const next = withColumn(byStatus, "milestone", false);
    expect(next.sort).toBe("status");
    expect(next.descending).toBe(true);
  });
});

describe("表の並べ替え", () => {
  it("turns the direction round on the sorted column and starts another at 昇順", () => {
    const reversed = sortedBy(DEFAULT_TASK_TABLE, "id");
    expect(reversed).toMatchObject({ sort: "id", descending: true });
    expect(sortedBy(reversed, "status")).toMatchObject({ sort: "status", descending: false });
  });

  it("compares IDs by their digit runs", () => {
    const rows = [taskView({ id: "TASK-10" }), taskView({ id: "TASK-2" }), taskView({ id: "TASK-1" })];
    expect(ids(taskTableRows(rows, sorted("id")))).toEqual(["TASK-1", "TASK-2", "TASK-10"]);
    expect(ids(taskTableRows(rows, sorted("id", true)))).toEqual(["TASK-10", "TASK-2", "TASK-1"]);
  });

  it("keeps a row with no value last in both directions", () => {
    const rows = [
      taskView({ id: "TASK-1", milestone: null }),
      taskView({ id: "TASK-2", milestone: "m-2" }),
      taskView({ id: "TASK-3", milestone: "m-10" }),
    ];
    expect(ids(taskTableRows(rows, sorted("milestone")))).toEqual(["TASK-2", "TASK-3", "TASK-1"]);
    expect(ids(taskTableRows(rows, sorted("milestone", true)))).toEqual(["TASK-3", "TASK-2", "TASK-1"]);
  });

  it("treats an empty list as no value", () => {
    const rows = [
      taskView({ id: "TASK-1", labels: [] }),
      taskView({ id: "TASK-2", labels: ["ui"] }),
      taskView({ id: "TASK-3", labels: ["docs"] }),
    ];
    expect(ids(taskTableRows(rows, sorted("labels")))).toEqual(["TASK-3", "TASK-2", "TASK-1"]);
    expect(ids(taskTableRows(rows, sorted("labels", true)))).toEqual(["TASK-2", "TASK-3", "TASK-1"]);
  });

  it("moves 段なし with the direction, as the lowest of four steps", () => {
    const rows = [
      taskView({ id: "TASK-1", priority: null }),
      taskView({ id: "TASK-2", priority: "high" }),
      taskView({ id: "TASK-3", priority: "low" }),
      taskView({ id: "TASK-4", priority: "urgent" }),
    ];
    expect(ids(taskTableRows(rows, sorted("priority")))).toEqual(["TASK-1", "TASK-4", "TASK-3", "TASK-2"]);
    expect(ids(taskTableRows(rows, sorted("priority", true)))).toEqual([
      "TASK-2",
      "TASK-3",
      "TASK-1",
      "TASK-4",
    ]);
  });

  it("orders 保存区分 as 通常・draft・completed・archive", () => {
    const rows = [
      taskView({ id: "TASK-1", storageState: "archive" }),
      taskView({ id: "TASK-2", storageState: "completed" }),
      taskView({ id: "TASK-3", storageState: "active" }),
      taskView({ id: "TASK-4", storageState: "draft" }),
    ];
    expect(ids(taskTableRows(rows, sorted("storage")))).toEqual(["TASK-3", "TASK-4", "TASK-2", "TASK-1"]);
  });

  it("compares updated dates as dates", () => {
    const rows = [
      taskView({ id: "TASK-1", updatedDate: "2026-12-01 09:00" }),
      taskView({ id: "TASK-2", updatedDate: "2026-02-10" }),
      taskView({ id: "TASK-3", updatedDate: null }),
    ];
    expect(ids(taskTableRows(rows, sorted("updated", true)))).toEqual(["TASK-1", "TASK-2", "TASK-3"]);
  });

  it("compares Type by its values", () => {
    const rows = [
      taskView({ id: "TASK-1", types: [type("feature")] }),
      taskView({ id: "TASK-2", types: [] }),
      taskView({ id: "TASK-3", types: [type("bug")] }),
    ];
    expect(ids(taskTableRows(rows, sorted("type")))).toEqual(["TASK-3", "TASK-1", "TASK-2"]);
  });

  it("breaks a tie on ID 昇順 whatever the direction", () => {
    const rows = [
      taskView({ id: "TASK-3", status: "To Do" }),
      taskView({ id: "TASK-1", status: "Done" }),
      taskView({ id: "TASK-2", status: "To Do" }),
    ];
    expect(ids(taskTableRows(rows, sorted("status", true)))).toEqual(["TASK-2", "TASK-3", "TASK-1"]);
  });

  it("keeps read order between rows with no ID", () => {
    const rows = [
      taskView({ id: null, sourcePath: "b.md" }),
      taskView({ id: null, sourcePath: "a.md" }),
      taskView({ id: "TASK-1" }),
    ];
    const paths = taskTableRows(rows, sorted("id")).map((view) => view.task.sourcePath);
    expect(paths).toEqual(["backlog/tasks/task-TASK-1.md", "b.md", "a.md"]);
  });

  it("does not reorder the array it was given", () => {
    const rows = [taskView({ id: "TASK-2" }), taskView({ id: "TASK-1" })];
    taskTableRows(rows, sorted("id"));
    expect(ids(rows)).toEqual(["TASK-2", "TASK-1"]);
  });
});

describe("前後移動 in the タスク表", () => {
  const rows = [
    taskView({ id: "TASK-1", sourcePath: "a.md" }),
    taskView({ id: "TASK-2", sourcePath: "b.md" }),
    taskView({ id: "TASK-3", sourcePath: "c.md" }),
  ];

  it("takes the rows as ordered, with the table as the group", () => {
    const middle = tableNeighbours(rows, "b.md");
    expect(middle).toMatchObject({ group: { kind: "table" }, position: 2, total: 3 });
    expect(middle?.previous?.task.sourcePath).toBe("a.md");
    expect(middle?.next?.task.sourcePath).toBe("c.md");
    expect(tableNeighbours(rows, "a.md")?.previous).toBeNull();
    expect(tableNeighbours(rows, "c.md")?.next).toBeNull();
  });

  it("states no position for a task that is not a row", () => {
    expect(tableNeighbours(rows, "z.md")).toBeNull();
  });

  it("names the group 表", () => {
    expect(laneGroupLabel({ kind: "table" })).toBe("表");
  });
});
