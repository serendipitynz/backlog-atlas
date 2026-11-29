/**
 * 受入条件の改行の関門 (TASK-220, doc-5 §3.1): an Acceptance Criterion Atlas passes to `--ac` may not
 * hold a line break.
 *
 * **The set is CR and LF, judged on the value as sent.** It is the union of the two readers: the read
 * layer splits the AC block on LF, so a criterion carrying one degrades the task, and v1.57.4 refuses
 * either character anywhere in the raw value, ends included (measured 2026-11-29). Judging a trimmed
 * value would let `"x\n"` through to a refusal on that CLI.
 */

import { msg } from "./messages";

const LINE_BREAK = /\r\n|\r|\n/;

/** As `comma.ts`'s cut: the quote names the item, and the reason is drawn in a 固定行 (doc-11 §13). */
const QUOTED_VALUE_LIMIT = 20;

/** The 保留理由 for the first of `items` that holds a line break, else `null`. */
export function acLineBreakReason(items: readonly string[]): string | null {
  const broken = items.find((item) => LINE_BREAK.test(item));
  return broken === undefined ? null : msg().field.acLineBreak(quoted(broken));
}

function quoted(item: string): string {
  const points = [...item.split(new RegExp(LINE_BREAK, "g")).join("↵")];
  return points.length > QUOTED_VALUE_LIMIT
    ? `${points.slice(0, QUOTED_VALUE_LIMIT).join("")}…`
    : points.join("");
}
