/**
 * 受入条件の改行の関門 (TASK-220): every path that hands an Acceptance Criterion to `--ac` refuses one
 * holding a line break, and names the item.
 */
import { describe, expect, it } from "vitest";
import { type AcDraft, buildSave, saveAvailability, setField, startSession } from "./edit";
import { EMPTY_TASK_CREATE, buildTaskCreate } from "./manage";
import { taskView } from "./fixtures";

const BREAKS = ["\n", "\r\n", "\r"] as const;

function saveWith(ac: AcDraft) {
  const view = taskView({ acceptanceCriteria: [{ number: 1, text: "old", checked: false }] });
  return buildSave(setField(startSession(view), "ac", ac));
}

const replaceWith = (...texts: string[]) =>
  saveWith({ mode: "replace", items: texts.map((text) => ({ text, checked: false })) });

const addWith = (...texts: string[]) =>
  saveWith({ mode: "delta", delta: { add: texts, remove: [], check: [], uncheck: [] } });

const createWith = (...texts: string[]) =>
  buildTaskCreate({ ...EMPTY_TASK_CREATE, title: "T", acceptanceCriteria: texts });

function reasonOf(plan: { state: string; reason?: string }): string | null {
  return plan.state === "refused" || plan.state === "blocked" ? (plan.reason ?? null) : null;
}

const PATHS = [
  ["全体差し替え", replaceWith],
  ["項目単位の追加", addWith],
  ["作成フォーム", createWith],
] as const;

describe("改行を含む Acceptance Criterion を発行前に拒む (TASK-220)", () => {
  for (const [path, issue] of PATHS) {
    it(`${path}は、LF・CRLF・CR のどれを内側に含む項目も拒み、その項目を名指す`, () => {
      for (const lineBreak of BREAKS) {
        const reason = reasonOf(issue("fine", `first${lineBreak}second`));
        expect(reason, JSON.stringify(lineBreak)).not.toBeNull();
        expect(reason, JSON.stringify(lineBreak)).toContain("「first↵second」");
      }
    });

    it(`${path}は、改行を含まない項目を通す`, () => {
      expect(reasonOf(issue("one", "two, with a comma"))).toBeNull();
    });
  }

  it("編集セッションは、項目の末尾の改行も拒む — v1.57.4 は値の両端の改行も拒むので", () => {
    expect(reasonOf(replaceWith("trailing\n"))).toContain("「trailing↵」");
    expect(reasonOf(addWith("\nleading"))).toContain("「↵leading」");
  });

  it("作成フォームは、項目の両端の改行を落としてから判定する — 両端を落とした値を渡すので", () => {
    const plan = createWith("\ntrimmed\n");
    expect(plan.state).toBe("ready");
    expect(plan.state === "ready" ? plan.action : []).toEqual([
      { op: "taskCreate", title: "T", acceptanceCriteria: ["trimmed"] },
    ]);
  });

  it("引用は項目の頭だけを切り出す", () => {
    const reason = reasonOf(replaceWith(`${"x".repeat(30)}\ny`));
    expect(reason).toContain(`「${"x".repeat(20)}…」`);
  });

  it("保存の控えは押せず、理由が出る", () => {
    const availability = saveAvailability(replaceWith("a\nb"), { fileMissing: false, busy: false });
    expect(availability.state).toBe("blocked");
    expect(availability.state === "blocked" ? availability.reason : "").toContain("改行");
  });
});
