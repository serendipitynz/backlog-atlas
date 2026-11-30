import { afterEach, describe, expect, it } from "vitest";
import { tick } from "svelte";
import SavedFilterPopover from "./SavedFilterPopover.svelte";
import { DEFAULT_FILTER, type CardFilter } from "../lib/filter";
import { savedFilterFrom } from "../lib/saved-filter";
import { byLabel, byText, cleanup, click, fill, press, render } from "../lib/render";
import { addCondition } from "../lib/token";
import type { SavedFilter } from "../lib/wire";

afterEach(cleanup);

/**
 * The popover's exits (doc-7 §5.2 の 閉じる契機) have to stay reachable from the keyboard through every
 * row change. Each change removes the control that was just pressed, and a removed element hands the
 * focus to `body` — outside the popover, where Escape is never heard and typing goes nowhere.
 */
function mounted(names: string[], filter: CardFilter = DEFAULT_FILTER) {
  let list: SavedFilter[] = names.map((name) => savedFilterFrom(name, DEFAULT_FILTER));
  let closed = 0;
  const handle = render(SavedFilterPopover, {
    get list() {
      return list;
    },
    filter,
    boundary: null,
    onrecall: () => undefined,
    onchange: (next: SavedFilter[]) => {
      list = next;
    },
    onclose: () => {
      closed += 1;
    },
  });
  return { host: handle.host, closed: () => closed, list: () => list };
}

function within(host: HTMLElement): boolean {
  return host.contains(document.activeElement);
}

async function settled(): Promise<void> {
  await tick();
  await tick();
}

function focusedLabel(): string | null {
  return document.activeElement?.getAttribute("aria-label") ?? null;
}

function focusedText(): string | undefined {
  return document.activeElement?.textContent?.trim();
}

describe("保存したフィルタ要件のポップオーバーのフォーカス", () => {
  it("編集を押すと入力欄へ移り、そこから Escape で閉じる", async () => {
    const m = mounted(["ui"]);
    click(byLabel(m.host, "button", "「ui」を編集"));
    await settled();

    expect(document.activeElement?.tagName).toBe("INPUT");
    expect(within(m.host)).toBe(true);
    press(document.activeElement as Element, "Escape");
    expect(m.closed()).toBe(1);
  });

  it("編集を取り消すと編集の控えへ戻る", async () => {
    const m = mounted(["ui"]);
    click(byLabel(m.host, "button", "「ui」を編集"));
    await settled();
    click(byText(m.host, "button", "キャンセル"));
    await settled();

    expect(focusedLabel()).toBe("「ui」を編集");
  });

  it("改名を確定すると改めた名前の編集の控えへ戻る", async () => {
    const m = mounted(["ui"]);
    click(byLabel(m.host, "button", "「ui」を編集"));
    await settled();
    fill(document.activeElement as HTMLInputElement, "画面");
    press(document.activeElement as Element, "Enter");
    await settled();

    expect(m.list().map((saved) => saved.name)).toEqual(["画面"]);
    // The harness hands the list back without re-rendering, so the row is found by position.
    expect(document.activeElement).toBe(m.host.querySelector('li[data-at="0"] button.edit'));
  });
});

describe("削除の確認 (doc-7 §5.2)", () => {
  it("opens on キャンセル, and Escape answers it without closing or deleting", async () => {
    const m = mounted(["ui"]);
    click(byLabel(m.host, "button", "「ui」を編集"));
    await settled();
    click(byLabel(m.host, "button", "「ui」を削除"));
    await settled();

    expect(m.host.textContent).toContain("「ui」を削除しますか？");
    expect(focusedText()).toBe("キャンセル");
    press(document.activeElement as Element, "Escape");
    await settled();

    expect(m.closed()).toBe(0);
    expect(m.list()).toHaveLength(1);
    expect(focusedLabel()).toBe("「ui」を削除");
  });

  it("deletes on 削除する and keeps the focus inside, where Escape still closes", async () => {
    const m = mounted(["ui", "other"]);
    click(byLabel(m.host, "button", "「ui」を編集"));
    await settled();
    click(byLabel(m.host, "button", "「ui」を削除"));
    await settled();
    click(byText(m.host, "button", "削除する"));
    await settled();

    expect(m.list().map((saved) => saved.name)).toEqual(["other"]);
    expect(within(m.host)).toBe(true);
    press(document.activeElement as Element, "Escape");
    expect(m.closed()).toBe(1);
  });
});

describe("同じ名前での保存は上書きの確認になる (doc-7 §5.2, AC #3)", () => {
  const current = addCondition(DEFAULT_FILTER, { facet: "label", value: "ui" });

  async function typedExisting() {
    const m = mounted(["ui", "other"], current);
    const field = byLabel<HTMLInputElement>(m.host, "input", "名前");
    fill(field, " ui ");
    await settled();
    return { m, field };
  }

  it("turns 保存 into 上書き and changes nothing until the answer", async () => {
    const { m } = await typedExisting();
    click(byText(m.host, "button", "上書き"));
    await settled();

    expect(m.host.textContent).toContain("「ui」を、いまの絞り込みで上書きしますか？");
    click(byText(m.host, "button", "キャンセル"));
    await settled();
    expect(m.list()[0].labels).toEqual([]);
    expect(document.activeElement).toBe(byLabel(m.host, "input", "名前"));
  });

  it("overwrites that set in place on 上書きする, its name and position kept", async () => {
    const { m } = await typedExisting();
    click(byText(m.host, "button", "上書き"));
    await settled();
    click(byText(m.host, "button", "上書きする"));
    await settled();

    expect(m.list().map((saved) => saved.name)).toEqual(["ui", "other"]);
    expect(m.list()[0].labels).toEqual(["ui"]);
    const field = byLabel<HTMLInputElement>(m.host, "input", "名前");
    expect(field.value).toBe("");
    expect(document.activeElement).toBe(field);
  });
});
