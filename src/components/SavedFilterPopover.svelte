<script lang="ts">
  // 保存したフィルタ要件のポップオーバー (doc-7 §5.2). It holds no list of its own: the shell owns the
  // list and writes it to アプリ設定 (decision-13 の 保存したフィルタ要件の追加 §4), and every operation
  // here hands back the list as it now stands. What it does own is the state of a press in progress —
  // the name being typed, the row being renamed, the row waiting for its second 削除.
  import { tick } from "svelte";
  import type { CardFilter } from "../lib/filter";
  import {
    addSavedFilter,
    deleteSavedFilter,
    overwriteSavedFilter,
    renameSavedFilter,
    savedFilterNameProblem,
    type SavedFilterNameProblem,
  } from "../lib/saved-filter";
  import { matchShortcut, textEntryFocused } from "../lib/shortcuts";
  import { MAC_KEYBOARD } from "../lib/platform";
  import { messages } from "../lib/messages-context";
  import type { SavedFilter } from "../lib/wire";

  interface Props {
    list: readonly SavedFilter[];
    /** The filter in force — what 保存 and 上書き write down. */
    filter: CardFilter;
    /** The box a press counts as "inside": the bar's anchor, which holds the opener as well. */
    boundary: HTMLElement | null;
    onrecall: (saved: SavedFilter) => void;
    onchange: (list: SavedFilter[]) => void;
    onclose: () => void;
  }

  let { list, filter, boundary, onrecall, onchange, onclose }: Props = $props();

  const t = messages();

  let name = $state("");
  /** The row being renamed and what its field holds, or `null`. Rows are positions (decision-47). */
  let renaming = $state<{ at: number; text: string } | null>(null);
  /** The row whose 削除 has been pressed once (doc-7 §5.2 の 2 段押し), or `null`. */
  let confirming = $state<number | null>(null);

  function problemText(problem: SavedFilterNameProblem, typed: string): string {
    return problem === "empty" ? t().savedFilter.nameEmpty : t().savedFilter.nameDuplicate(typed.trim());
  }

  let saveProblem = $derived(savedFilterNameProblem(list, name));
  let renameProblem = $derived(
    renaming === null ? null : savedFilterNameProblem(list, renaming.text, renaming.at),
  );

  const SAVE_BLOCKED_ID = "saved-filter-save-blocked";
  const RENAME_BLOCKED_ID = "saved-filter-rename-blocked";

  function save(): void {
    if (saveProblem !== null) {
      return;
    }
    onchange(addSavedFilter(list, name, filter));
    name = "";
  }

  /**
   * Every row change below swaps out the control that was just pressed, and a removed element takes
   * the focus with it — to `body`, outside this popover, where neither typing nor Escape reaches it.
   * So each one says where the focus goes once the row has redrawn, and the popover itself catches it
   * when that control is not there.
   */
  async function focusAfter(selector: string | null): Promise<void> {
    await tick();
    const target = selector === null ? null : (root?.querySelector<HTMLElement>(selector) ?? null);
    (target ?? root)?.focus();
  }

  function row(at: number, control: string): string {
    return `li[data-at="${at}"] ${control}`;
  }

  function startRename(at: number): void {
    confirming = null;
    renaming = { at, text: list[at].name };
    void focusAfter(row(at, "input"));
  }

  function confirmRename(): void {
    if (renaming === null || renameProblem !== null) {
      return;
    }
    const at = renaming.at;
    onchange(renameSavedFilter(list, at, renaming.text));
    renaming = null;
    void focusAfter(row(at, "button.name"));
  }

  function cancelRename(at: number): void {
    renaming = null;
    void focusAfter(row(at, "button.name"));
  }

  // The second press is offered on the safe side: an Enter repeated by accident lands on やめる.
  function askRemove(at: number): void {
    renaming = null;
    confirming = at;
    void focusAfter(row(at, "button.keep"));
  }

  function keepRow(at: number): void {
    confirming = null;
    void focusAfter(row(at, "button.remove"));
  }

  function remove(at: number): void {
    confirming = null;
    onchange(deleteSavedFilter(list, at));
    void focusAfter(null);
  }

  // 呼び出し is a 閉じる契機 (doc-7 §5.2): one set is all that can be chosen, so the errand is over.
  function recall(saved: SavedFilter): void {
    onrecall(saved);
    onclose();
  }

  function enter(event: KeyboardEvent, action: () => void): void {
    // An IME's 確定 Enter is not a submit (`isComposing`, and Safari's keyCode 229 after it).
    if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) {
      return;
    }
    event.preventDefault();
    action();
  }

  let root = $state<HTMLDivElement | null>(null);

  $effect(() => {
    root?.focus();
  });

  // ポップオーバーの外側の押下, judged where the press starts — the 値一覧's rule (doc-7 §5.2).
  $effect(() => {
    function outside(event: PointerEvent): void {
      const box = boundary ?? root;
      if (box !== null && !box.contains(event.target as Node)) {
        onclose();
      }
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  });

  function keydown(event: KeyboardEvent): void {
    const binding = matchShortcut(event, {
      scopes: ["overlay"],
      textEntry: textEntryFocused(document.activeElement),
      mac: MAC_KEYBOARD,
    });
    if (binding?.action !== "closeOverlay") {
      return;
    }
    event.stopPropagation();
    onclose();
  }
</script>

<div
  class="popover"
  role="dialog"
  aria-label={t().savedFilter.popoverLabel}
  tabindex="-1"
  bind:this={root}
  onkeydown={keydown}
>
  {#if list.length === 0}
    <p class="none"><span class="dash">—</span> {t().savedFilter.empty}</p>
  {:else}
    <ul class="list">
      <!-- Keyed by position (decision-47): the screen keeps names unique, a hand-edited file need not. -->
      {#each list as saved, at (at)}
        <li class="row" data-at={at}>
          {#if renaming !== null && renaming.at === at}
            <input
              type="text"
              aria-label={t().savedFilter.renameLabel(saved.name)}
              aria-describedby={renameProblem === null ? undefined : RENAME_BLOCKED_ID}
              bind:value={renaming.text}
              onkeydown={(event) => enter(event, confirmRename)}
            />
            <button
              type="button"
              class="plain"
              aria-disabled={renameProblem !== null}
              aria-describedby={renameProblem === null ? undefined : RENAME_BLOCKED_ID}
              onclick={confirmRename}>{t().savedFilter.renameConfirm}</button
            >
            <button type="button" class="plain" onclick={() => cancelRename(at)}
              >{t().action.cancel}</button
            >
            {#if renameProblem !== null}
              <span class="blocked" id={RENAME_BLOCKED_ID}>{problemText(renameProblem, renaming.text)}</span>
            {/if}
          {:else if confirming === at}
            <span class="name static">{saved.name}</span>
            <button type="button" class="plain" onclick={() => remove(at)}
              >{t().savedFilter.removeConfirm}</button
            >
            <button type="button" class="plain keep" onclick={() => keepRow(at)}
              >{t().savedFilter.removeCancel}</button
            >
          {:else}
            <button
              type="button"
              class="name"
              title={t().savedFilter.recallHint}
              onclick={() => recall(saved)}>{saved.name}</button
            >
            <button
              type="button"
              class="plain"
              title={t().savedFilter.overwriteHint}
              onclick={() => onchange(overwriteSavedFilter(list, at, filter))}
              >{t().savedFilter.overwrite}</button
            >
            <button type="button" class="plain" onclick={() => startRename(at)}
              >{t().savedFilter.rename}</button
            >
            <button type="button" class="plain remove" onclick={() => askRemove(at)}
              >{t().savedFilter.remove}</button
            >
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  <div class="new">
    <input
      type="text"
      aria-label={t().savedFilter.nameLabel}
      placeholder={t().savedFilter.namePlaceholder}
      bind:value={name}
      onkeydown={(event) => enter(event, save)}
    />
    <!-- 無効化提示 (doc-11 §5): in place, `aria-disabled`, the reason beside it. -->
    <button
      type="button"
      class="plain"
      title={t().savedFilter.saveHint}
      aria-disabled={saveProblem !== null}
      aria-describedby={saveProblem === null ? undefined : SAVE_BLOCKED_ID}
      onclick={save}>{t().savedFilter.save}</button
    >
    {#if saveProblem !== null}
      <!-- An empty field is the state the popover opens in, so its reason is kept off screen until
           something has been typed (doc-11 §8) — and stays reachable through `aria-describedby`. -->
      <span class={saveProblem === "empty" ? "unseen" : "blocked"} id={SAVE_BLOCKED_ID}
        >{problemText(saveProblem, name)}</span
      >
    {/if}
  </div>

  <footer>
    <button type="button" class="plain" onclick={onclose}>{t().action.close}</button>
  </footer>
</div>

<style lang="scss">
  // The 値一覧ポップオーバー's frame (`FilterPopover.svelte`), so the two layers the bar opens read as
  // one family. Wider by the three row controls a set carries beside its name.
  .popover {
    box-sizing: border-box;
    position: absolute;
    z-index: 3;
    top: calc(100% + 0.25rem);
    right: 0;
    display: flex;
    width: 20rem;
    flex-direction: column;
    gap: 0.3rem;
    padding: 0.45rem;
    border: 1px solid var(--line-strong);
    border-radius: 6px;
    background: var(--panel);
    box-shadow: 0 4px 12px color-mix(in srgb, var(--fg) 18%, transparent);
    font-size: var(--text-md);
    text-align: left;
  }

  .none {
    margin: 0;
    color: var(--muted);
    font-size: var(--text-sm);
  }

  .dash {
    color: var(--faint);
  }

  .list {
    display: flex;
    max-height: 17rem;
    flex-direction: column;
    gap: 0.2rem;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }

  .row,
  .new {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem;
  }

  // The name is the 呼び出し control, so it takes the row's free width and elides rather than wraps.
  .name {
    min-width: 0;
    flex: 1;
    overflow: hidden;
    padding: 0.1rem 0.3rem;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: var(--text-sm);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--fg) 10%, transparent);
    }

    &.static {
      cursor: default;

      &:hover {
        background: transparent;
      }
    }
  }

  // フォーム部品の高さ (doc-11 §2.2), the 1.4rem step the 値一覧 takes.
  input[type="text"],
  .plain {
    box-sizing: border-box;
    height: 1.4rem;
  }

  input[type="text"] {
    min-width: 0;
    flex: 1;
    padding: 0.15rem 0.35rem;
    border: 1px solid var(--line-strong);
    border-radius: 4px;
    background: var(--bg);
    color: inherit;
    font: inherit;
    font-size: var(--text-sm);
  }

  .plain {
    padding: 0.1rem 0.4rem;
    border: 1px solid var(--line-strong);
    border-radius: 4px;
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: var(--text-sm);
    white-space: nowrap;
    cursor: pointer;
  }

  .new {
    padding-top: 0.3rem;
    border-top: 1px solid var(--line);
  }

  .blocked {
    flex-basis: 100%;
    color: var(--muted);
    font-size: var(--text-xs);
  }

  .unseen {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 0.25rem;
    border-top: 1px solid var(--line);
  }
</style>
