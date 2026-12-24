import { describe, expect, it } from "vitest";
import {
  BAND_ORDER,
  ledgerReadOnlyBand,
  cliDegradedBand,
  topBands,
  unwatchedBand,
  type BandInputs,
  type BandKind,
} from "./band";
import { discardConfirmQuestion } from "./edit";
import { CONFIRMED_CLI_VERSION } from "./confirmed-version";

/** Nothing standing: every band below is raised by naming one input. */
const QUIET: BandInputs = {
  confirming: false,
  readiness: { state: "ready", version: CONFIRMED_CLI_VERSION },
  ledgerReadOnly: false,
  unwatchedReason: null,
  notice: null,
};

/** Every band standing at once — doc-11 §4's worst case, and the cap it puts on the stack. */
const ALL: BandInputs = {
  confirming: true,
  readiness: { state: "unavailable", detail: "not on PATH" },
  ledgerReadOnly: true,
  unwatchedReason: "変更監視が動いていない行があります",
  notice: "行の並べ替えに失敗しました",
};

function kinds(inputs: BandInputs): BandKind[] {
  return topBands(inputs).map((band) => band.kind);
}

describe("上部帯の順と本数", () => {
  it("stacks every kind in doc-11 §4's fixed order", () => {
    expect(kinds(ALL)).toEqual([
      "confirm",
      "cliDegraded",
      "ledgerReadOnly",
      "unwatched",
      "notice",
    ]);
  });

  it("keeps the order when the bands are raised in another order (AC #4)", () => {
    // 出現順にしない: the 通知 was set long before the 確認 was asked for, and the 確認 still goes on
    // top — this is the case doc-11 §4 exists for, since ⑤ under ① is what buries a 回答待ち.
    const noticeFirst: BandInputs = { ...QUIET, notice: "行の並べ替えに失敗しました" };
    expect(kinds(noticeFirst)).toEqual(["notice"]);
    expect(kinds({ ...noticeFirst, confirming: true })).toEqual(["confirm", "notice"]);
  });

  /**
   * The worst case is every kind at once, and it is checked as「本表の帯がすべて立った状態」rather than
   * against a number: doc-11 §4's closed set is the table, and a literal count here would be a third
   * place to keep in step with it. TASK-131 took ⑥ out; TASK-134 was expected to take ⑤ and did not
   * (成功 left ⑤, but 失敗・差し控え・画面が述べない帰結 stayed), which is the case this form is for —
   * whether a row falls is not known until the work is done.
   */
  it("stands one band per kind at the worst case, and lets no kind stand twice (AC #4)", () => {
    const raised = kinds(ALL);
    expect(raised).toHaveLength(BAND_ORDER.length);
    expect(new Set(raised).size).toBe(BAND_ORDER.length);
    expect(new Set(BAND_ORDER)).toEqual(new Set(raised));
  });

  /**
   * AC #4: 上部帯から ⑥ 非表示の行 が無くなり、`BandKind` から同じ 1 種が消えている。Checked by absence
   * from the order — the record in `topBands` is keyed by `BandKind`, so a kind that is gone from here
   * has no text left anywhere either.
   */
  it("no longer carries 行非表示 as a band (AC #4)", () => {
    expect(BAND_ORDER).not.toContain("hiddenRows" as BandKind);
    expect(kinds(ALL)).not.toContain("hiddenRows" as BandKind);
  });

  it("raises nothing while every state is normal", () => {
    expect(topBands(QUIET)).toEqual([]);
  });
});

describe("閉じられる帯", () => {
  it("gives the × to 通知 alone (AC #1, AC #5)", () => {
    // ①〜④ describe a state that is still true after a click — a 回答待ち, an 発行できない state, a
    // display that may be behind the files — so dismissing them would only hide the thing that says
    // so.
    const closable = topBands(ALL).filter((band) => band.closable);
    expect(closable.map((band) => band.kind)).toEqual(["notice"]);
  });
});

describe("CLI 縮退帯 (②)", () => {
  it("stands down while a supported backlog is present", () => {
    expect(cliDegradedBand({ state: "ready", version: CONFIRMED_CLI_VERSION })).toBeNull();
    expect(kinds({ ...QUIET, readiness: { state: "ready", version: CONFIRMED_CLI_VERSION } })).toEqual([]);
  });

  it("distinguishes 確認中 from 検出できない, since the two lead to different actions", () => {
    expect(cliDegradedBand(null)).toContain("確認中");
    expect(cliDegradedBand({ state: "unavailable", detail: "not on PATH" })).toContain(
      "解決できません",
    );
  });

  it("names the whole version range when the CLI is out of it, on either side", () => {
    // The too-old side needs the upper end as well: told a minimum alone, the user installs the
    // latest and lands on the other side.
    const range = { minimum: CONFIRMED_CLI_VERSION, limit: "77.0.0" };
    const tooOld = cliDegradedBand({ state: "unsupported", version: "0.9.9", ...range });
    const tooNew = cliDegradedBand({ state: "tooNew", version: "88.0.0", ...range });
    expect(tooOld).toContain("0.9.9");
    expect(tooNew).toContain("88.0.0");
    for (const band of [tooOld, tooNew]) {
      expect(band).toContain(CONFIRMED_CLI_VERSION);
      expect(band).toContain(range.limit);
    }
    expect(tooNew).toContain("新しすぎ");
    expect(tooOld).not.toContain("新しすぎ");
  });

  it("stays independent of 台帳読取専用, each naming what the other's failure leaves working", () => {
    // doc-10 §3: one is about where Atlas writes, the other about whether the Backlog CLI runs, and
    // one can stand without the other (AC #3 独立した帯). Side by side they must not read as one
    // failure, which is why each says what it does *not* reach.
    expect(cliDegradedBand(null)).toContain("登録内容の更新は影響を受けません");
    expect(ledgerReadOnlyBand()).toContain("文書・マイルストーン・新規タスク");
    expect(kinds({ ...QUIET, ledgerReadOnly: true })).toEqual(["ledgerReadOnly"]);
    expect(kinds({ ...QUIET, readiness: null })).toEqual(["cliDegraded"]);
  });
});

describe("帯の 1 行 (doc-11 §4 の縮約)", () => {
  it("keeps every band's text to one line's worth and free of line breaks", () => {
    // 折り返しを許すと「フィルタ帯 1 行 ＋ 本表の帯」で頭打ちという性質が崩れる (doc-11 §4). The bound
    // is a 縮約 check, not a layout measurement: the full reason lives at the operation itself.
    for (const band of topBands(ALL)) {
      expect(band.text).not.toContain("\n");
      expect(band.text.length).toBeLessThanOrEqual(70);
    }
  });

  it("states what 継続検出停止 costs, and sends the user nowhere to resolve it", () => {
    // The 再読込 is a control in the band itself (doc-11 §4: 帯が持つ操作は縮約しても帯に残す), so the
    // text carries the consequence rather than directions to a row's mark that may be off screen.
    const text = unwatchedBand("変更監視が動いていない行があります");
    expect(text).toContain("古い可能性");
    expect(text).not.toContain("印");
  });

  it("asks the 破棄前確認 in the same words the other four routes use", () => {
    expect(topBands({ ...QUIET, confirming: true })[0]?.text).toBe(discardConfirmQuestion());
  });
});
