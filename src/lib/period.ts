/**
 * 更新期間の暦日 (doc-7 §5.2), and the text a 並び順 compares a date by (doc-7 §5.4). The one place
 * that reads a frontmatter timestamp: it turns one — and a 相対指定 — into the `YYYY-MM-DD` a 期間の端
 * is compared against, and respells one for the card orders. What the ends then *do* to a card is
 * `filter.ts`; how they are shown and taken back is `token.ts`; which orders read the key is
 * `swimlane.ts`.
 *
 * ## Referent table (doc-7 term → identifier here)
 *
 * | doc-7 | here | is |
 * |---|---|---|
 * | §5.4 日付の比べ方 | [`dateSortKey`] | a timestamped value respelled as its UTC instant, `YYYY-MM-DD HH:MM:SS` |
 * | 暦日 | a `YYYY-MM-DD` string | one day, with no instant in it |
 * | 基準時間帯 | [`ZoneOffset`] / [`SYSTEM_ZONE`] | the zone a written timestamp is read in |
 * | 相対指定 | [`relativeStart`] | いまから X 日 / 週 / 月 → a 始端 |
 * | 解決時点 | the `now` argument | the instant a 相対指定 is turned into a 暦日 at |
 * | 解析できない値 | `localDay` returning `null` | a value in none of the accepted forms |
 *
 * **Why this module reads the machine's zone at all**, when 並び順 has the opposite rule (doc-7
 * §5.4's 「timezone を発明しない」, and doc-4 §7's 「比較は locale を読まない」 — the second moved
 * there with TASK-165): a 並び順 only needs the *relative* order of two values, and a uniform shift
 * leaves that untouched, so the sort never picks a zone — [`dateSortKey`] only respells each value
 * in UTC, by the zone it names. A 期間 compares each value against an *absolute* boundary the user
 * named, and the boundary is a day on the user's own calendar — 「今日更新したもの」 is a question
 * whose answer depends on where the person asking is. The shift therefore lands directly on which
 * cards survive, and refusing to apply it would not make the screen zone-independent; it would only
 * make it read every timestamp in a zone nobody is in.
 *
 * **Measured, not assumed**: Backlog CLI v1.54.0 writes `created_date` / `updated_date` in **UTC**
 * (measured 2026-11-11 on v1.54.0, TASK-208: a clock reading `2026-11-11 17:50` NZDT produced
 * `'2026-11-11 04:50'`). The observation that established this was made on v1.48.0
 * (2026-08-10, TASK-133: `2026-08-10 10:46` NZST → `'2026-08-09 22:46'`) and is kept because it is
 * where the rule came from; the version this note asserts about is the one above it.
 * Reading such a value as local wall clock would put a task updated a minute ago outside 「今日」
 * by twelve hours.
 */

import { msg } from "./messages";
import type { PeriodUnit } from "./wire";

/**
 * Minutes **east** of UTC at a given instant — the sign convention of the offset as it is written
 * (`+12:00` → `720`), which is the opposite of `Date.prototype.getTimezoneOffset`.
 *
 * Injectable because it is the only thing in this module the environment decides, and a test that
 * had to arrange the machine's zone to state a rule would be testing the machine.
 */
export type ZoneOffset = (instant: Date) => number;

/** The zone the app actually runs in. The only caller that reads it is a default argument below. */
export const SYSTEM_ZONE: ZoneOffset = (instant) => -instant.getTimezoneOffset();

// `PeriodUnit` is declared in `wire.ts`: a 保存したフィルタ要件 persists the unit of a 相対指定.
export type { PeriodUnit };

/** The units 相対指定 offers, in the order the control lists them. */
export const PERIOD_UNITS: readonly PeriodUnit[] = ["day", "week", "month"];

/** The screen's word for each unit. */
export function periodUnitLabel(unit: PeriodUnit): string {
  return msg().filter.periodUnit[unit];
}

/**
 * The largest 相対指定 the control takes: four digits, which is 27 years in 日, 191 in 週 and 833 in
 * 月 — past any ledger's life, and every unit still resolves to a real day well inside what `Date`
 * can hold. **This is the width of the field, not a limit of the calendar**: `relativeStart` answers
 * `null` for anything it cannot resolve whether or not it came through this control.
 */
export const MAX_RELATIVE_COUNT = 9999;

/** Whether a 相対指定 count is one the control offers — 1〜`MAX_RELATIVE_COUNT`, whole. */
export function usableCount(count: number): boolean {
  return Number.isInteger(count) && count >= 1 && count <= MAX_RELATIVE_COUNT;
}

/**
 * The forms a `created_date` / `updated_date` is accepted in (doc-7 §5.2). The first three occur in
 * real ledgers: this repository's own `backlog/tasks/` holds nine tasks whose `updated_date` is a
 * bare `2026-07-22`, v1.50.1 writes `'2026-08-09 22:46'`, and v1.55.3 writes
 * `'2026-11-11T02:22:00Z'` (measured 2026-11-11, TASK-213) without rewriting the values already in
 * a file, so one root carries both timestamped forms.
 *
 * A space-separated value names no zone and is read as UTC because that is what the CLI wrote it in.
 * A `T`-separated value has to name its zone — `Z` or `±HH:MM` — and is moved to UTC by what it
 * names, which converts rather than invents. A `T` value naming no zone is 解析できない: ISO 8601
 * reads it as local time, which zone that was is exactly what the file no longer says.
 */
const DAY_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const SPACED = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?$/;
const ZONED = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:(Z)|([+-])(\d{2}):(\d{2}))$/;

const MINUTE_MS = 60_000;

type Timestamp = { kind: "day"; day: string } | { kind: "instant"; ms: number };

/**
 * 実在する暦日・時刻としての値、または `null`. `Date.UTC` normalises overflow (2026-02-31 becomes
 * 2026-03-03), so the round trip is what rejects a date that does not exist rather than a range check
 * per field — and it is also what rejects a two-digit year, since `Date.UTC(26, …)` means 1926.
 */
function utcInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): number | null {
  if (hour > 23 || minute > 59 || second > 59) {
    return null;
  }
  const ms = Date.UTC(year, month - 1, day, hour, minute, second);
  const back = new Date(ms);
  const real =
    back.getUTCFullYear() === year &&
    back.getUTCMonth() === month - 1 &&
    back.getUTCDate() === day;
  return real ? ms : null;
}

function formatDay(year: number, month: number, day: number): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
}

/** The 暦日 an instant falls on in the given zone. */
function dayAt(instantMs: number, zone: ZoneOffset): string {
  const shifted = new Date(instantMs + zone(new Date(instantMs)) * MINUTE_MS);
  return formatDay(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function readTimestamp(value: string): Timestamp | null {
  const plain = DAY_ONLY.exec(value);
  if (plain !== null) {
    const [, year, month, day] = plain;
    const real = utcInstant(Number(year), Number(month), Number(day), 0, 0, 0);
    return real === null ? null : { kind: "day", day: value };
  }

  const spaced = SPACED.exec(value);
  if (spaced !== null) {
    const [, year, month, day, hour, minute, second] = spaced;
    const ms = utcInstant(
      Number(year),
      Number(month),
      Number(day),
      Number(hour),
      Number(minute),
      Number(second ?? "0"),
    );
    return ms === null ? null : { kind: "instant", ms };
  }

  const zoned = ZONED.exec(value);
  if (zoned === null) {
    return null;
  }
  const [, year, month, day, hour, minute, second, utc, sign, offsetHour, offsetMinute] = zoned;
  const wall = utcInstant(
    Number(year),
    Number(month),
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? "0"),
  );
  if (wall === null) {
    return null;
  }
  if (utc !== undefined) {
    return { kind: "instant", ms: wall };
  }
  if (Number(offsetHour) > 23 || Number(offsetMinute) > 59) {
    return null;
  }
  const east = (sign === "+" ? 1 : -1) * (Number(offsetHour) * 60 + Number(offsetMinute));
  const ms = wall - east * MINUTE_MS;
  // An offset can carry 9999-12-31 into year 10000, which no other accepted form can name and which
  // a four-digit key cannot spell in order.
  return new Date(ms).getUTCFullYear() > 9999 ? null : { kind: "instant", ms };
}

/**
 * The 暦日 one `updated_date` falls on, or `null` for a missing or 解析できない value (doc-7 §5.2).
 *
 * **A value carrying no time is returned as it stands.** It is already a 暦日, and there is no
 * instant in it to move: converting it would mean choosing an hour for it first, which is the one
 * thing this module is written not to do. So a bare `2026-07-22` names 2026-07-22 in every zone,
 * while `2026-07-22 22:46` names the day it falls on where the reader is.
 */
export function localDay(value: string | null, zone: ZoneOffset = SYSTEM_ZONE): string | null {
  if (value === null) {
    return null;
  }
  const read = readTimestamp(value);
  if (read === null) {
    return null;
  }
  return read.kind === "day" ? read.day : dayAt(read.ms, zone);
}

/**
 * The text a 並び順 compares a date by (doc-7 §5.4): a timestamped value as its UTC instant in one
 * spelling, `YYYY-MM-DD HH:MM:SS`, so that the two forms one root carries order by time and not by
 * how they were written. A value with no time, and a 解析できない one, come back as they stand —
 * the first has no instant to spell, and the second keeps the place it had before this existed.
 */
export function dateSortKey(value: string): string {
  const read = readTimestamp(value);
  if (read === null || read.kind === "day") {
    return value;
  }
  const at = new Date(read.ms);
  const pad = (part: number) => String(part).padStart(2, "0");
  const day = formatDay(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate());
  return `${day} ${pad(at.getUTCHours())}:${pad(at.getUTCMinutes())}:${pad(at.getUTCSeconds())}`;
}

/** 今日の暦日 in the reader's zone — the latest day a 端 can usefully name. */
export function todayLocal(now: Date, zone: ZoneOffset = SYSTEM_ZONE): string {
  return dayAt(now.getTime(), zone);
}

/**
 * 相対指定 → 始端 (doc-7 §5.2): the 暦日 that is `count` 日 / 週 / 月 back from 今日, resolved at
 * `now` and returned as an absolute day. `null` for a `count` outside `usableCount` — which includes
 * the state the control offers it in before anything is typed — and for one that resolves to no real
 * day at all.
 *
 * 週 is seven 日; 月 is a 暦月, clamped to the end of the shorter month — 2026-03-31 の 1 か月前 is
 * 2026-02-28. The arithmetic runs on the *calendar* components rather than by subtracting a duration,
 * so a daylight-saving transition inside the span cannot move the answer by a day.
 */
export function relativeStart(
  count: number,
  unit: PeriodUnit,
  now: Date,
  zone: ZoneOffset = SYSTEM_ZONE,
): string | null {
  if (!usableCount(count)) {
    return null;
  }
  const [year, month, day] = todayLocal(now, zone).split("-").map(Number);

  if (unit === "month") {
    const anchor = new Date(Date.UTC(year, month - 1 - count, 1));
    if (Number.isNaN(anchor.getTime())) {
      return null;
    }
    const targetYear = anchor.getUTCFullYear();
    const targetMonth = anchor.getUTCMonth() + 1;
    // Day 0 of the following month is the last day of this one.
    const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
    return formatDay(targetYear, targetMonth, Math.min(day, lastDay));
  }

  const back = unit === "week" ? count * 7 : count;
  const shifted = new Date(Date.UTC(year, month - 1, day - back));
  // A count far enough back leaves the range `Date` can hold (±273,790 years), and every component
  // of an invalid `Date` reads `NaN` — which `formatDay` would happily render as `0NaN-NaN-NaN` and
  // install as a 始端, giving a token that names a day nobody can read beside a condition that no
  // longer says what the token says. `MAX_RELATIVE_COUNT` keeps the control away from here; this is
  // what makes a value that reached the function anyway produce no 始端 rather than a nonsense one.
  if (Number.isNaN(shifted.getTime())) {
    return null;
  }
  return formatDay(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}
