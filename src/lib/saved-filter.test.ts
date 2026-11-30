import { describe, expect, it } from "vitest";
import { DEFAULT_FILTER, matchesFilter, type CardFilter } from "./filter";
import { taskView } from "./fixtures";
import type { ZoneOffset } from "./period";
import {
  addSavedFilter,
  deleteSavedFilter,
  overwriteSavedFilter,
  recallSavedFilter,
  renameSavedFilter,
  savedFilterFrom,
  savedFilterNameProblem,
  savedFilterNamed,
} from "./saved-filter";
import {
  addCondition,
  filterTokens,
  removeCondition,
  removeLastCondition,
  setPeriodEnd,
  setRelativeStart,
} from "./token";
import type { SavedFilter, TaskView } from "./wire";

const UTC: ZoneOffset = () => 0;
const notInconsistent = (_: TaskView): boolean => false;

/** A filter built the way the bar builds one, so `order` is what a user's presses leave behind. */
function built(): CardFilter {
  let filter = addCondition(DEFAULT_FILTER, { facet: "label", value: "ui" });
  filter = addCondition(filter, { facet: "type", value: { kind: "value", value: "bug" } });
  filter = addCondition(filter, { facet: "storage", value: "draft" });
  filter = setPeriodEnd(filter, "to", "2026-11-30");
  return filter;
}

describe("保存と呼び出し (doc-7 §5.2, decision-13 の 保存したフィルタ要件の追加 §2)", () => {
  it("brings back every facet and the order the conditions were added in", () => {
    const filter = {
      ...built(),
      priorities: ["high"],
      assignees: ["@someone"],
      text: "TASK-1",
      inconsistentOnly: true,
    };
    const recalled = recallSavedFilter(savedFilterFrom("レビュー待ち", filter), new Date(), UTC);
    expect(recalled).toEqual(filter);
    // 直前の 1 つを戻す peels in the saved order, which is the whole reason `order` is stored.
    expect(removeLastCondition(recalled).updatedTo).toBe("");
  });

  it("stores a 始端 made by 相対指定 as the 相対指定 and resolves it when called up", () => {
    const madeOn = new Date("2026-11-30T09:00:00Z");
    const filter = setRelativeStart(DEFAULT_FILTER, { count: 7, unit: "day" }, "2026-11-23");
    const saved = savedFilterFrom("直近", filter);
    expect(saved.updated_from_relative).toEqual({ count: 7, unit: "day" });

    // A month later the same set still means the last seven days, not the seven after 2026-11-16.
    const later = recallSavedFilter(saved, new Date("2026-12-30T09:00:00Z"), UTC);
    expect(later.updatedFrom).toBe("2026-12-23");
    expect(later.updatedFromRelative).toEqual({ count: 7, unit: "day" });
    expect(recallSavedFilter(saved, madeOn, UTC).updatedFrom).toBe("2026-11-23");
  });

  it("stores a 始端 entered as a day as that day", () => {
    const filter = setPeriodEnd(DEFAULT_FILTER, "from", "2026-11-01");
    const saved = savedFilterFrom("11 月から", filter);
    expect(saved.updated_from_relative).toBeUndefined();
    expect(recallSavedFilter(saved, new Date("2027-03-01T00:00:00Z"), UTC).updatedFrom).toBe("2026-11-01");
  });

  it("forgets the 相対指定 once the 始端 is corrected by a day or taken off", () => {
    const relative = setRelativeStart(DEFAULT_FILTER, { count: 2, unit: "week" }, "2026-11-16");
    expect(setPeriodEnd(relative, "from", "2026-11-10").updatedFromRelative).toBeNull();
    const removed = removeCondition(relative, { facet: "updated", end: "from", value: "2026-11-16" });
    expect(removed.updatedFromRelative).toBeNull();
    expect(savedFilterFrom("x", removed).updated_from_relative).toBeUndefined();
  });

  it("gives no 始端 for a 相対指定 that resolves to no day", () => {
    // A count only a hand-edit can put in the file (the control stops at 9999).
    const saved: SavedFilter = {
      ...savedFilterFrom("壊れた", DEFAULT_FILTER),
      updated_from: "2026-11-23",
      updated_from_relative: { count: 0, unit: "day" },
    };
    const recalled = recallSavedFilter(saved, new Date(), UTC);
    expect(recalled.updatedFrom).toBe("");
    expect(recalled.updatedFromRelative).toBeNull();
  });
});

describe("ワークスペースに無い値 (decision-13 の同節 §3, AC #6)", () => {
  it("is kept on recall: its token stands and no card matches it", () => {
    const filter = addCondition(DEFAULT_FILTER, { facet: "label", value: "retired-label" });
    const recalled = recallSavedFilter(savedFilterFrom("古い", filter), new Date(), UTC);

    expect(recalled.labels).toEqual(["retired-label"]);
    expect(filterTokens(recalled).map((token) => token.key)).toContain("label:retired-label");
    // Dropped, the facet would restrict nothing and this card would come back — a wider set than saved.
    const card = taskView({ labels: ["ui"] });
    expect(matchesFilter(card, recalled, notInconsistent)).toBe(false);
    expect(matchesFilter(card, DEFAULT_FILTER, notInconsistent)).toBe(true);
  });
});

describe("保存した組は黙って書き替わらない (AC #3)", () => {
  it("leaves the stored set as it was when the recalled filter is changed", () => {
    const list = addSavedFilter([], "ui", built());
    const before = structuredClone(list);
    const recalled = recallSavedFilter(list[0], new Date(), UTC);

    addCondition(recalled, { facet: "label", value: "extra" });
    recalled.labels.push("mutated");
    recalled.types.push({ kind: "unset" });
    expect(list).toEqual(before);
  });

  it("changes a set's conditions only through 上書き, which keeps its name", () => {
    const list = addSavedFilter(addSavedFilter([], "ui", built()), "other", DEFAULT_FILTER);
    const changed = addCondition(built(), { facet: "priority", value: "high" });
    const overwritten = overwriteSavedFilter(list, 0, changed);
    expect(overwritten[0].name).toBe("ui");
    expect(overwritten[0].priorities).toEqual(["high"]);
    expect(overwritten[1]).toBe(list[1]);
    expect(list[0].priorities).toEqual([]);
  });
});

describe("改名と削除 (AC #4)", () => {
  const list = addSavedFilter(addSavedFilter([], "ui", built()), "other", DEFAULT_FILTER);

  it("renames one set and keeps its conditions", () => {
    const renamed = renameSavedFilter(list, 0, "  画面  ");
    expect(renamed.map((saved) => saved.name)).toEqual(["画面", "other"]);
    expect({ ...renamed[0], name: "ui" }).toEqual(list[0]);
  });

  it("deletes one set by position", () => {
    expect(deleteSavedFilter(list, 0).map((saved) => saved.name)).toEqual(["other"]);
    expect(list).toHaveLength(2);
  });

  it("addresses a set by position, so a duplicate name from a hand-edit touches only the one chosen", () => {
    const twins = [list[0], { ...list[1], name: "ui" }];
    expect(deleteSavedFilter(twins, 1)).toEqual([list[0]]);
    expect(renameSavedFilter(twins, 1, "b").map((saved) => saved.name)).toEqual(["ui", "b"]);
  });
});

describe("名前の条件 (doc-7 §5.2)", () => {
  const list = addSavedFilter([], "ui", DEFAULT_FILTER);

  it("refuses an empty name, judged after trimming", () => {
    expect(savedFilterNameProblem(list, "")).toBe("empty");
    expect(savedFilterNameProblem(list, "  　")).toBe("empty");
  });

  it("refuses a name another set already has, judged after trimming and with case", () => {
    expect(savedFilterNameProblem(list, " ui ")).toBe("duplicate");
    expect(savedFilterNameProblem(list, "UI")).toBeNull();
  });

  it("lets a set keep its own name when it is renamed", () => {
    expect(savedFilterNameProblem(list, "ui", 0)).toBeNull();
    expect(savedFilterNameProblem(list, "ui", 1)).toBe("duplicate");
  });

  it("finds the set 保存 would overwrite by the same match, and none for an empty name", () => {
    const twins = [...list, { ...list[0] }];
    expect(savedFilterNamed(twins, " ui ")).toBe(0);
    expect(savedFilterNamed(list, "UI")).toBe(-1);
    expect(savedFilterNamed(list, "  ")).toBe(-1);
  });

  it("stores the trimmed name", () => {
    expect(addSavedFilter([], "  名前  ", DEFAULT_FILTER)[0].name).toBe("名前");
  });
});
