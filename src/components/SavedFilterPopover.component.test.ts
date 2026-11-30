import { afterEach, describe, expect, it } from "vitest";
import { tick } from "svelte";
import SavedFilterPopover from "./SavedFilterPopover.svelte";
import { DEFAULT_FILTER } from "../lib/filter";
import { savedFilterFrom } from "../lib/saved-filter";
import { byText, cleanup, click, press, render } from "../lib/render";
import type { SavedFilter } from "../lib/wire";

afterEach(cleanup);

/**
 * The popover's exits (doc-7 §5.2 の 閉じる契機) have to stay reachable from the keyboard through every
 * row change. Each change removes the control that was just pressed, and a removed element hands the
 * focus to `body` — outside the popover, where Escape is never heard and typing goes nowhere.
 */
function mounted(names: string[]) {
  let list: SavedFilter[] = names.map((name) => savedFilterFrom(name, DEFAULT_FILTER));
  let closed = 0;
  const handle = render(SavedFilterPopover, {
    get list() {
      return list;
    },
    filter: DEFAULT_FILTER,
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

describe("保存したフィルタ要件のポップオーバーのフォーカス", () => {
  it("改名を押すと入力欄へ移り、そこから Escape で閉じる", async () => {
    const m = mounted(["ui"]);
    click(byText(m.host, "button", "改名"));
    await settled();

    expect(document.activeElement?.tagName).toBe("INPUT");
    expect(within(m.host)).toBe(true);
    press(document.activeElement as Element, "Escape");
    expect(m.closed()).toBe(1);
  });

  it("改名を取り消すと名前の控えへ戻る", async () => {
    const m = mounted(["ui"]);
    click(byText(m.host, "button", "改名"));
    await settled();
    click(byText(m.host, "button", "キャンセル"));
    await settled();

    expect(document.activeElement?.textContent?.trim()).toBe("ui");
  });

  it("削除の 1 段目は やめる へ、やめる は 削除 へ戻る", async () => {
    const m = mounted(["ui"]);
    click(byText(m.host, "button", "削除"));
    await settled();
    expect(document.activeElement?.textContent?.trim()).toBe("やめる");

    click(byText(m.host, "button", "やめる"));
    await settled();
    expect(document.activeElement?.textContent?.trim()).toBe("削除");
  });

  it("削除した後もポップオーバーの中に残り、Escape が効く", async () => {
    const m = mounted(["ui", "other"]);
    const first = m.host.querySelector<HTMLElement>('li[data-at="0"]');
    if (first === null) {
      throw new Error("no first row");
    }
    click(byText(first, "button", "削除"));
    await settled();
    click(byText(first, "button", "削除する"));
    await settled();

    expect(m.list().map((saved) => saved.name)).toEqual(["other"]);
    expect(within(m.host)).toBe(true);
    press(document.activeElement as Element, "Escape");
    expect(m.closed()).toBe(1);
  });
});
