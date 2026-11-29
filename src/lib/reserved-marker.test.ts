/**
 * 予約マーカー行の関門 (TASK-211): which lines count, and that every path carrying a body to a file the
 * read layer parses refuses one.
 *
 * The line rule is held against `reserved-marker-lines.json`, the sample `read/parse.rs`'s own test
 * reads too — two implementations of one rule, kept together by one set of answers.
 *
 * The site set is held the way `comma.test.ts` holds its own: every option `allowed_options` permits is
 * classified here, so a new body-carrying option fails until somebody decides its gate. **Classified
 * per sub-command, not per option name** — `draft edit` (TASK-209) would carry `--description` and
 * `--notes` under a command this table has never seen, and a table keyed on the names alone would
 * already count them as gated.
 */
import { describe, expect, it } from "vitest";
import { buildSave, saveAvailability, setField, startSession } from "./edit";
import {
  EMPTY_MILESTONE_ADD,
  EMPTY_TASK_CREATE,
  buildMilestoneAdd,
  buildMilestoneDescribe,
  buildTaskCreate,
} from "./manage";
import { milestoneView, taskView } from "./fixtures";
import { isReservedMarkerLine } from "./reserved-marker";
import SAMPLE from "./reserved-marker-lines.json";

const CRATE: Record<string, string> = import.meta.glob("../../src-tauri/src/update.rs", {
  eager: true,
  query: "?raw",
  import: "default",
});

/** `"task edit --notes"` for every option each arm of `allowed_options` permits. */
function emittablePairs(): string[] {
  const source = Object.values(CRATE)[0];
  if (source === undefined) {
    throw new Error("update.rs was not among the scanned crate sources");
  }
  const start = source.indexOf("fn allowed_options");
  const body = source.slice(start, source.indexOf("\n}", start));
  const pairs: string[] = [];
  for (const arm of body.matchAll(/\[([^\]]*)\]\s*=>\s*&\[([^\]]*)\]/g)) {
    const command = [...arm[1].matchAll(/"([^"]+)"/g)].map((word) => word[1]).join(" ");
    for (const option of arm[2].matchAll(/"(-[^"\s]+)"/g)) {
      pairs.push(`${command} ${option[1]}`);
    }
  }
  return pairs.sort();
}

const FAMILIES = [
  "SECTION:DESCRIPTION",
  "SECTION:PLAN",
  "SECTION:NOTES",
  "SECTION:FINAL_SUMMARY",
  "AC",
  "DOD",
  "COMMENTS",
] as const;

const MARKER_LINES = FAMILIES.flatMap((family) =>
  (["BEGIN", "END"] as const).map((kind) => `<!-- ${family}:${kind} -->`),
);

function body(line: string): string {
  return `before\n${line}\nafter`;
}

function refused(plan: ReturnType<typeof buildSave>): string | null {
  return plan.state === "refused" ? plan.reason : null;
}

function blocked(plan: { state: string; reason?: string }): string | null {
  return plan.state === "blocked" ? (plan.reason ?? null) : null;
}

const editDescription = (text: string) =>
  refused(buildSave(setField(startSession(taskView()), "description", text)));
const editPlan = (text: string) =>
  refused(buildSave(setField(startSession(taskView()), "plan", text)));
const editNotes = (text: string) =>
  refused(buildSave(setField(startSession(taskView()), "notes", text)));
const appendNotes = (text: string) =>
  refused(
    buildSave(setField(setField(startSession(taskView()), "notesMode", "append"), "notes", text)),
  );
const createDescription = (text: string) =>
  blocked(buildTaskCreate({ ...EMPTY_TASK_CREATE, title: "T", description: text }));
const addMilestoneDescription = (text: string) =>
  blocked(buildMilestoneAdd({ ...EMPTY_MILESTONE_ADD, name: "m", description: text }));
const describeMilestone = (text: string) =>
  blocked(buildMilestoneDescribe(milestoneView({ description: "old" }), text));

/**
 * `gated` names the path a reader reaches the option through. `notBody` says why no gate is owed: the
 * value is one line, Atlas builds it, or it lands in a file whose body the read layer does not parse.
 */
type Classification =
  | { kind: "gated"; refuse: (text: string) => string | null; trimsFirstLine: boolean }
  | { kind: "notBody"; note: string };

const SINGLE_LINE = "1 行の値。本文の区切りの中に入らない";

const OPTIONS: Record<string, Classification> = {
  // `trimsFirstLine` is measured, on v1.54.0 and v1.57.4: every task body option writes ` <!-- X -->`
  // as its first line without the space, and `milestone add -d` keeps it.
  "task create --description": { kind: "gated", refuse: createDescription, trimsFirstLine: true },
  "task edit --description": { kind: "gated", refuse: editDescription, trimsFirstLine: true },
  "task edit --plan": { kind: "gated", refuse: editPlan, trimsFirstLine: true },
  "task edit --notes": { kind: "gated", refuse: editNotes, trimsFirstLine: true },
  "task edit --append-notes": { kind: "gated", refuse: appendNotes, trimsFirstLine: true },
  "milestone add --description": {
    kind: "gated",
    refuse: addMilestoneDescription,
    trimsFirstLine: false,
  },
  "task create --ac": {
    kind: "notBody",
    note: "項目は 1 行で書かれる。改行を含む項目は ac-line-break.ts の関門が拒む（TASK-220）",
  },
  "task edit --ac": {
    kind: "notBody",
    note: "項目は 1 行で書かれる。改行を含む項目は ac-line-break.ts の関門が拒む（TASK-220）",
  },
  "task edit --title": { kind: "notBody", note: "frontmatter の 1 値" },
  "doc update --title": { kind: "notBody", note: "frontmatter の 1 値" },
  "doc update --content": {
    kind: "notBody",
    note: "文書の本文。読み取り層は文書の本文に区切りを探さない",
  },
  "doc update --tags": { kind: "notBody", note: SINGLE_LINE },
  "doc update --type": { kind: "notBody", note: "固定候補" },
  "doc update --path": { kind: "notBody", note: SINGLE_LINE },
  "doc create --type": { kind: "notBody", note: "固定候補" },
  "doc create --path": { kind: "notBody", note: SINGLE_LINE },
  "task create --status": { kind: "notBody", note: "固定候補" },
  "task create --labels": { kind: "notBody", note: SINGLE_LINE },
  "task create --priority": { kind: "notBody", note: "固定候補" },
  "task create --milestone": { kind: "notBody", note: SINGLE_LINE },
  "task edit --status": { kind: "notBody", note: "固定候補" },
  "task edit --priority": { kind: "notBody", note: "固定候補" },
  "task edit --milestone": { kind: "notBody", note: SINGLE_LINE },
  "task edit --assignee": { kind: "notBody", note: SINGLE_LINE },
  "task edit --add-label": { kind: "notBody", note: SINGLE_LINE },
  "task edit --remove-label": { kind: "notBody", note: SINGLE_LINE },
  "task edit --remove-ac": { kind: "notBody", note: "Atlas が組む index" },
  "task edit --check-ac": { kind: "notBody", note: "Atlas が組む index" },
  "task edit --uncheck-ac": { kind: "notBody", note: "Atlas が組む index" },
  "task edit --ref": { kind: "notBody", note: SINGLE_LINE },
  "task edit --clear-refs": { kind: "notBody", note: "値を持たないフラグ" },
  "task edit --depends-on": { kind: "notBody", note: SINGLE_LINE },
  "task edit --clear-deps": { kind: "notBody", note: "値を持たないフラグ" },
  "milestone rename --no-update-tasks": { kind: "notBody", note: "値を持たないフラグ" },
  "milestone remove --task-handling": { kind: "notBody", note: "画面が選ぶ 3 値のいずれか" },
  "milestone remove --reassign-to": { kind: "notBody", note: "台帳が持つマイルストーン名" },
};

const GATED = Object.entries(OPTIONS).flatMap(([pair, how]) =>
  how.kind === "gated" ? [[pair, how.refuse, how.trimsFirstLine] as const] : [],
);

describe("予約マーカー行の判定 (TASK-211)", () => {
  it("見本のすべての行で、読み取り層と同じ答えを返す", () => {
    expect(SAMPLE.length).toBeGreaterThan(30);
    const wrong = SAMPLE.filter((sample) => isReservedMarkerLine(sample.line) !== sample.delimiter);
    expect(wrong).toEqual([]);
  });
});

describe("本文を運ぶオプションと関門の対 (TASK-211)", () => {
  it("アダプターが出せるサブコマンドとオプションの組は、すべて分類されている", () => {
    expect(emittablePairs().filter((pair) => !(pair in OPTIONS))).toEqual([]);
  });

  it("表にあって crate が出せない組を残さない", () => {
    const emittable = new Set(emittablePairs());
    expect(Object.keys(OPTIONS).filter((pair) => !emittable.has(pair))).toEqual([]);
  });

  it("走査は update.rs を現に読み、空でない集合を返す", () => {
    expect(emittablePairs().length).toBeGreaterThan(30);
    expect(GATED).toHaveLength(6);
  });

  for (const [pair, refuse, trimsFirstLine] of GATED) {
    it(`${pair} へ渡る経路は、7 族の BEGIN・END のどれを含む本文も拒み、その行番号を理由に載せる`, () => {
      for (const line of MARKER_LINES) {
        const reason = refuse(body(line));
        expect(reason, line).not.toBeNull();
        expect(reason, line).toContain("2 行目");
        expect(reason, line).toContain(line);
      }
    });

    it(`${pair} へ渡る経路は、行頭に空白を入れた行を本文として通す`, () => {
      for (const line of MARKER_LINES) {
        expect(refuse(body(` ${line}`)), line).toBeNull();
      }
    });

    it(`${pair} へ渡る経路は、本文の先頭の行を書き手が書く形で判定する`, () => {
      for (const line of MARKER_LINES) {
        for (const text of [` ${line}\nafter`, `\n\n\t${line}\nafter`]) {
          const reason = refuse(text);
          if (trimsFirstLine) {
            // The writer drops the indentation, so the line arrives as a delimiter: refused, with
            // the remedy that still works there.
            expect(reason, JSON.stringify(text)).toContain("先頭の行");
          } else {
            expect(reason, JSON.stringify(text)).toBeNull();
          }
        }
        // Unindented, the first line is a delimiter for every writer.
        expect(refuse(`${line}\nafter`), line).not.toBeNull();
      }
    });

    it(`${pair} へ渡る経路は、本文の両端を書き手と同じ空白の集合で落としてから判定する`, () => {
      // U+0085 is not JavaScript whitespace, but Rust's `str::trim` removes it; a line-by-line JS
      // reading let both of these through (PR #174, second round).
      for (const text of ["\u0085\n <!-- DOD:END -->", "before\n<!-- DOD:END -->\u0085"]) {
        const reason = refuse(text);
        if (trimsFirstLine) {
          expect(reason, JSON.stringify(text)).toContain("2 行目");
        } else {
          expect(reason, JSON.stringify(text)).toBeNull();
        }
      }
    });
  }

  it("マイルストーン説明の更新（直接書き込み）も同じ行を拒む", () => {
    for (const line of MARKER_LINES) {
      expect(describeMilestone(body(line)), line).not.toBeNull();
      expect(describeMilestone(body(`\t${line}`)), line).toBeNull();
      // `filled` trims the description (update.rs), so its first line is exposed as a task body's is.
      expect(describeMilestone(` ${line}\nafter`), line).toContain("先頭の行");
    }
    expect(describeMilestone("\u0085\n <!-- DOD:END -->")).toContain("2 行目");
    expect(describeMilestone("before\n<!-- DOD:END -->\u0085")).toContain("2 行目");
  });

  it("先頭の行の理由は、元の本文での行番号を名指す", () => {
    expect(editNotes("\n\n <!-- DOD:END -->\nafter")).toContain("3 行目");
  });

  it("行末に空白のある区切り行も拒む — 読み取り層も CLI も境界として読むので", () => {
    expect(editNotes(body("<!-- DOD:END -->　"))).not.toBeNull();
    expect(editPlan(body("<!-- SECTION:PLAN:END --> "))).not.toBeNull();
  });
});

describe("保存の控え (TASK-211 AC #1)", () => {
  it("予約マーカー行を含む下書きでは、保存が押せず、理由がその行を名指す", () => {
    const plan = buildSave(setField(startSession(taskView()), "plan", body("<!-- AC:END -->")));
    const availability = saveAvailability(plan, { fileMissing: false, busy: false });
    expect(availability.state).toBe("blocked");
    expect(availability.state === "blocked" ? availability.reason : "").toContain("<!-- AC:END -->");
  });
});

describe("3 欄 × 7 族の 21 通り (TASK-211 AC #2)", () => {
  const fields = [
    ["description", editDescription],
    ["plan", editPlan],
    ["notes", editNotes],
  ] as const;
  for (const [field, refuse] of fields) {
    for (const family of FAMILIES) {
      it(`${field} に ${family} の境界行を含む保存は拒まれる`, () => {
        expect(refuse(body(`<!-- ${family}:BEGIN -->`))).not.toBeNull();
        expect(refuse(body(`<!-- ${family}:END -->`))).not.toBeNull();
      });
    }
  }
});
