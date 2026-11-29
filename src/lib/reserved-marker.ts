/**
 * 予約マーカー行の関門 (TASK-211, decision-48 §6): a body Atlas sends may not hold a line the read
 * layer takes as a block delimiter. From v1.51.0 the CLI refuses only the field's own delimiters and
 * writes every other one, and the file it writes then reads back as 想定外スキーマ — so the gate sits
 * here, before the CLI, and is decided by the read layer's rule rather than by the CLI's refusal.
 *
 * **The rule is `read/parse.rs`'s `marker` and `parse_marker`, written a second time**, because the
 * save control has to know synchronously. `reserved-marker-lines.json` is the one sample both test
 * suites run against, which is what holds the two to the same answer.
 *
 * Every body that reaches `parse_body` passes through here: a task's description, plan and notes
 * (replaced or appended), the create form's description, and a milestone's description on both of
 * its paths. A document's body is not one — the read layer does not look for delimiters in it.
 */

import { msg } from "./messages";

const PREFIX = "<!-- ";
const SUFFIX = " -->";
const SECTION = "SECTION:";

const FAMILY_MARKERS = new Set([
  "AC:BEGIN",
  "AC:END",
  "DOD:BEGIN",
  "DOD:END",
  "COMMENTS:BEGIN",
  "COMMENTS:END",
  "COMMENT:BEGIN",
  "COMMENT:END",
]);

/**
 * How much of a `SECTION:` name the reason quotes. A recognised line is short for every name the CLI
 * writes; the bound is for a name the reader typed, which has no length limit and is drawn in a 固定行
 * (doc-11 §13) — the same reason `comma.ts` cuts its quote.
 */
const QUOTED_LINE_LIMIT = 40;

/**
 * `trimEnd` removes the ECMAScript whitespace set, which is the set the CLI trims by and the set
 * `is_ecmascript_whitespace` reproduces on the Rust side — so the two agree without this naming it.
 */
function delimiterPayload(line: string): string | null {
  const trimmed = line.trimEnd();
  if (!trimmed.startsWith(PREFIX)) {
    return null;
  }
  const rest = trimmed.slice(PREFIX.length);
  if (!rest.endsWith(SUFFIX)) {
    return null;
  }
  const payload = rest.slice(0, -SUFFIX.length);
  if (FAMILY_MARKERS.has(payload)) {
    return payload;
  }
  if (!payload.startsWith(SECTION)) {
    return null;
  }
  const name = payload.slice(SECTION.length);
  const kind = name.slice(name.lastIndexOf(":") + 1);
  return name.includes(":") && (kind === "BEGIN" || kind === "END") ? payload : null;
}

export function isReservedMarkerLine(line: string): boolean {
  return delimiterPayload(line) !== null;
}

/**
 * The 保留理由 for `text` when one of its lines is a delimiter, else `null`. `what` names the field the
 * way its own screen does, since the sentence opens with it.
 */
export function reservedMarkerReason(what: string, text: string): string | null {
  const lines = text.split("\n");
  for (const [index, line] of lines.entries()) {
    const payload = delimiterPayload(line);
    if (payload !== null) {
      return msg().field.reservedMarkerLine(what, index + 1, quoted(`${PREFIX}${payload}${SUFFIX}`));
    }
  }
  return null;
}

function quoted(line: string): string {
  const points = [...line];
  return points.length > QUOTED_LINE_LIMIT
    ? `${points.slice(0, QUOTED_LINE_LIMIT).join("")}…`
    : line;
}
