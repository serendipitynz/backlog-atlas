<script lang="ts">
  // すべてのタスク区画 (doc-10 §11, TASK-226): the タスク表.
  //
  // The rows, their order and which task is open all belong to the shell — the detail panel this
  // 区画 opens is the swimlane's one (doc-10 §11), and its 前後移動 reads the same ordered rows — so
  // this component draws and reports presses, and holds nothing of its own but the disclosure.
  import Icon from "../../lib/icons/Icon.svelte";
  import { cardIdentity, priorityStep } from "../../lib/card";
  import { inconsistencyLabel, inconsistencyReasons, type VersionConflict } from "../../lib/mark";
  import { messages } from "../../lib/messages-context";
  import { localDay } from "../../lib/period";
  import {
    OPTIONAL_TASK_TABLE_COLUMNS,
    sortedBy,
    taskTableColumnLabel,
    withColumn,
    type TaskTableState,
  } from "../../lib/task-table";
  import type { ProjectSnapshot, StorageState, TaskTableColumn, TaskView } from "../../lib/wire";

  interface Props {
    /** 読み取り結果。`null` は読み取り中 (ルート読取不能 は `unreadableNote` が述べる)。 */
    project: ProjectSnapshot | null;
    unreadableNote: string | null;
    /** The rows in 表の並べ替え's order — the shell's, because 前後移動 walks the same list. */
    rows: readonly TaskView[];
    table: TaskTableState;
    /** The task the detail panel has open, when it is one of this project's; else `null`. */
    openPath: string | null;
    conflictOf: (view: TaskView) => VersionConflict | null;
    onselect: (view: TaskView) => void;
    ontable: (next: TaskTableState) => void;
  }

  let { project, unreadableNote, rows, table, openPath, conflictOf, onselect, ontable }: Props =
    $props();

  const t = messages();

  const STORAGE_LABEL: Record<StorageState, string> = {
    active: "active",
    draft: "draft",
    completed: "completed",
    archive: "archive",
  };

  function joinedOrNull(values: readonly string[]): string | null {
    return values.length === 0 ? null : values.join(", ");
  }

  function ariaSort(column: TaskTableColumn): "ascending" | "descending" | undefined {
    if (table.sort !== column) {
      return undefined;
    }
    return table.descending ? "descending" : "ascending";
  }
</script>

{#snippet cell(view: TaskView, column: TaskTableColumn)}
  {#if column === "id"}
    <!-- The card's own 識別表示 (doc-7 §3): a task whose id did not read is named by its file. -->
    <span class="id">{cardIdentity(view)}</span>
  {:else if column === "title"}
    <!-- The row's keyboard path: Enter here is a click, and the click reaches the row. -->
    <button type="button" class="open" aria-current={openPath === view.task.sourcePath ? "true" : undefined}>
      {view.task.title ?? t().state.titleUnknown}
    </button>
  {:else if column === "status"}
    {view.task.status ?? t().state.statusUnknown}
  {:else if column === "priority"}
    {#if view.task.priority}
      <span class="priority" data-priority={priorityStep(view.task.priority)}>{view.task.priority}</span>
    {:else}
      <span class="absent">—</span>
    {/if}
  {:else if column === "type"}
    {#if view.interpretation.types.length === 0}
      <span class="absent">{t().state.typeUnset}</span>
    {:else}
      {#each view.interpretation.types as value, index (index)}
        <span class="type" class:unknown={!value.known}>
          {value.value}{value.known ? "" : t().state.valueUnknown}
        </span>
      {/each}
    {/if}
  {:else if column === "labels"}
    {joinedOrNull(view.task.labels) ?? "—"}
  {:else if column === "assignee"}
    {joinedOrNull(view.task.assignee) ?? "—"}
  {:else if column === "milestone"}
    {view.task.milestone ?? "—"}
  {:else if column === "updated"}
    {localDay(view.task.updatedDate) ?? view.task.updatedDate ?? "—"}
  {:else if column === "storage"}
    {view.task.storageState === null ? t().state.storageUnknown : STORAGE_LABEL[view.task.storageState]}
  {/if}
{/snippet}

<!-- すべてのタスク区画 (doc-10 §11). The heading row carries the count — the 区画ナビ's number, read
     after opening — and the 表示する列 control; the table scrolls under it on both axes, so the
     heading stays readable however far the rows go. -->
<section class="tasks-section">
  {#if unreadableNote !== null}
    <h2>{t().projectDetail.section.allTasks}</h2>
    <p class="unreadable">{unreadableNote}</p>
  {:else if project === null}
    <h2>{t().projectDetail.section.allTasks}</h2>
    <p class="neutral">{t().state.loading}</p>
  {:else}
    <div class="table-head">
      <h2>{t().taskTable.count(rows.length)}</h2>
      <!-- 表示する列 (doc-10 §11): a disclosure rather than a popover, so it needs no outside-press
           rule and stays reachable from the keyboard as it stands. ⚠️・ID・title are not listed —
           they cannot be taken away, and a control that cannot be pressed is not offered. -->
      <details class="columns-picker">
        <summary>{t().taskTable.columnsToggle}</summary>
        <fieldset>
          <legend>{t().taskTable.columnsToggle}</legend>
          {#each OPTIONAL_TASK_TABLE_COLUMNS as column (column)}
            <label>
              <input
                type="checkbox"
                checked={table.columns.includes(column)}
                onchange={(event) => ontable(withColumn(table, column, event.currentTarget.checked))}
              />
              {taskTableColumnLabel(column)}
            </label>
          {/each}
        </fieldset>
      </details>
    </div>
    {#if rows.length === 0}
      <p class="neutral">{t().taskTable.noTasks}</p>
    {:else}
      <div class="scroller">
        <table>
          <thead>
            <tr>
              <th scope="col" class="mark">
                <span role="img" aria-label={t().taskTable.inconsistentColumn} title={t().taskTable.inconsistentColumn}>
                  <Icon name="triangle-alert" />
                </span>
              </th>
              {#each table.columns as column (column)}
                {@const label = taskTableColumnLabel(column)}
                <th scope="col" class={column} aria-sort={ariaSort(column)}>
                  <!-- 列見出しの押下 (doc-10 §11): another column starts at 昇順, the same one turns round. -->
                  <button
                    type="button"
                    class="sort"
                    title={table.sort === column ? t().taskTable.sortReverse(label) : t().taskTable.sortBy(label)}
                    onclick={() => ontable(sortedBy(table, column))}
                  >
                    {label}
                    {#if table.sort === column}
                      <Icon name={table.descending ? "arrow-down" : "arrow-up"} />
                    {/if}
                  </button>
                </th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each rows as view (view.task.sourcePath)}
              {@const reasons = inconsistencyReasons(view, conflictOf(view))}
              <!-- The whole row is the selection (doc-10 §11); its keyboard path is the title button,
                   whose click bubbles here, so the row needs no key handler of its own. -->
              <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
              <tr class:current={openPath === view.task.sourcePath} onclick={() => onselect(view)}>
                <td class="mark">
                  {#if reasons.length > 0}
                    <!-- 不整合印 (decision-22): one ⚠️ from the derivation the card uses; the lines are read
                         in the detail panel's 不整合区画 (doc-8 §3), which the row opens. -->
                    <span
                      class="inconsistent"
                      role="img"
                      aria-label={inconsistencyLabel(reasons)}
                      title={inconsistencyLabel(reasons)}
                    >
                      <Icon name="triangle-alert" />
                    </span>
                  {/if}
                </td>
                {#each table.columns as column (column)}
                  <td class={column}>{@render cell(view, column)}</td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</section>

<style lang="scss">
  @use "./shared" as shared;

  .tasks-section {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;

    > h2,
    > p {
      margin-right: 0.75rem;
      margin-left: 0.75rem;
    }

    h2 {
      @include shared.heading-2;
    }
  }

  .table-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0 0.75rem;

    h2 {
      margin-bottom: 0.35rem;
    }
  }

  .columns-picker {
    position: relative;
    font-size: var(--text-md);

    summary {
      cursor: pointer;
    }

    fieldset {
      position: absolute;
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      margin: 0.25rem 0 0;
      padding: 0.4rem 0.6rem;
      border: 1px solid var(--line-strong);
      border-radius: 4px;
      background: var(--panel);
      white-space: nowrap;
    }

    legend {
      padding: 0;
      color: var(--muted);
      font-size: var(--text-sm);
    }
  }

  .neutral {
    color: var(--muted);
  }

  .unreadable {
    color: var(--mark-unreadable);
  }

  // The table scrolls on both axes inside the 区画: a narrow table beside the 併置サイドバー keeps its
  // columns readable by scrolling sideways rather than squeezing every cell.
  .scroller {
    flex: 1;
    min-height: 0;
    padding: 0 0.75rem 1.5rem;
    overflow: auto;
  }

  table {
    border-collapse: collapse;
    font-size: var(--text-md);
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    border-bottom: 1px solid var(--line-strong);
    background: var(--bg);
    text-align: left;
    white-space: nowrap;
  }

  th,
  td {
    padding: 0.25rem 0.5rem;
    vertical-align: baseline;
  }

  td {
    border-bottom: 1px solid var(--line);
  }

  th.mark,
  td.mark {
    width: 1.25rem;
    padding-right: 0;
    color: var(--mark-inconsistent);
  }

  .sort {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  tbody tr {
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--line) 40%, transparent);
    }

    &.current {
      background: color-mix(in srgb, var(--sel) 18%, transparent);
      outline: 2px solid var(--sel);
      outline-offset: -2px;
    }
  }

  .id,
  td.updated {
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  td.title {
    min-width: 14rem;
  }

  .open {
    padding: 0;
    border: none;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  td.status,
  td.milestone,
  td.storage,
  td.assignee,
  td.labels {
    white-space: nowrap;
  }

  .absent {
    color: var(--muted);
  }

  .type {
    margin-right: 0.25rem;

    &.unknown {
      color: var(--muted);
    }
  }

  .inconsistent {
    display: inline-flex;
    align-items: center;
  }

  // priority (decision-23): the card's chip — 文字＝優先度色、背景＝12%、枠＝45% — so one value is not
  // drawn two ways on two screens.
  .priority {
    padding: 0 0.3rem;
    border: 1px solid var(--line);
    border-radius: 3px;
    color: var(--muted);
    font-size: var(--text-sm);
    text-transform: uppercase;
    letter-spacing: 0.02em;

    &[data-priority="high"],
    &[data-priority="medium"],
    &[data-priority="low"] {
      border-color: color-mix(in srgb, var(--step) 45%, transparent);
      background: color-mix(in srgb, var(--step) 12%, transparent);
      color: var(--step);
    }

    &[data-priority="high"] {
      --step: var(--priority-high);
    }

    &[data-priority="medium"] {
      --step: var(--priority-medium);
    }

    &[data-priority="low"] {
      --step: var(--priority-low);
    }
  }
</style>
