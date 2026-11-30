/**
 * doc-11 §2.2 動きのトークン and §16.5 動きを減らす設定, as a check over the shipped CSS.
 *
 * 動きを減らす設定 reaches a motion only through the tokens: `app.scss` overrides them in one media query,
 * and no screen branches on its own (§16.5). So the claim "the setting stops every motion" is the same
 * claim as "every `animation` and `transition` takes its time and easing from a token" — and that one is
 * checkable, where watching each motion under the setting is not. A screen that writes `1.6s ease-out`
 * looks identical to one that writes the tokens until the setting is on, which is why this file exists.
 *
 * The motions CSS cannot run — a layer leaving, the side panel sliding, a row folding — are Svelte
 * transitions, and the same claim holds for them by another route: every one is a function of
 * `lib/motion.ts`, which reads the tokens when the transition starts. So the second half of this file
 * checks that no template reaches a transition from anywhere else.
 *
 * Sources come through `import.meta.glob` and sass for the reasons `text-scale.test.ts` gives: no
 * `node:fs` in the `unit` project, and the compiled `<style>` is what reaches the mixins in `_shared.scss`.
 */
import { describe, expect, it } from "vitest";
import * as sass from "sass";
import * as motion from "./motion";
import { parseEasing, parseTime } from "./motion";

const SOURCES: Record<string, string> = import.meta.glob("../**/*.svelte", {
  eager: true,
  query: "?raw",
  import: "default",
});

const DOC_11: Record<string, string> = import.meta.glob("../../backlog/docs/doc-11*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});

function styleBlock(source: string): string {
  const start = source.indexOf("<style");
  if (start === -1) {
    return "";
  }
  const open = source.indexOf(">", start);
  const end = source.indexOf("</style>", open);
  return open === -1 || end === -1 ? "" : source.slice(open + 1, end);
}

/** Compiled CSS keeps `/* … *\/` comments, and several of them quote the declarations they explain. */
const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

const COMPILED_STYLES: [string, string][] = Object.entries(SOURCES).flatMap(([path, source]) => {
  const scss = styleBlock(source);
  if (scss.trim() === "") {
    return [];
  }
  const directory = path.replace(/^\.\.\//, "src/").replace(/\/[^/]+$/, "");
  return [[path, withoutComments(sass.compileString(scss, { loadPaths: [directory] }).css)]];
});

const GROUND_CSS = withoutComments(sass.compile("src/app.scss").css);

/** `animation: …;`, `transition: …;` and their longhands, one line each. */
const DECLARATION = /\b((?:animation|transition)(?:-[a-z-]+)?):\s*([^;\n]+);/g;

const declarationsIn = (css: string) =>
  [...css.matchAll(DECLARATION)].map(([, property, value]) => ({ property, value: value.trim() }));

/** The three tokens, and the one time the copy fade keeps in its script (doc-11 §16.3). */
const TIMES = ["--motion-duration", "--motion-emphasis", "--copy-fade"];

/** A time spelled as a number — `0.15s`, `450ms`, `.2s` — rather than taken from a variable. */
const LITERAL_TIME = /(?:^|[\s,(])[\d.]+m?s\b/;

/**
 * Why one declaration does not pass, or `null` when it does.
 *
 * The duration has to be one of `TIMES` and the easing has to be `--motion-ease`: the easing is the half
 * that turns a 強調 into a hold-then-cut under the setting (§16.5), so a declaration with a token time and
 * a spelled `ease-out` would still fade for the user who asked for no motion.
 */
function offence(value: string): string | null {
  if (value === "none") {
    return null;
  }
  if (LITERAL_TIME.test(value)) {
    return "spells a time";
  }
  const names = [...value.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(([, name]) => name);
  if (!names.some((name) => TIMES.includes(name))) {
    return "takes its time from no motion token";
  }
  if (!names.includes("--motion-ease")) {
    return "does not take --motion-ease";
  }
  return null;
}

/** `--name: value;` inside the first block that `selector` opens in `css`. */
function tokensUnder(css: string, selector: RegExp): Map<string, string> {
  const match = css.match(selector);
  expect(match, `${selector} が出荷される CSS に無い`).not.toBeNull();
  const block = match![1];
  return new Map([...block.matchAll(/(--motion-[a-z-]+):\s*([^;\n]+);/g)].map(([, n, v]) => [n, v.trim()]));
}

const ROOT_TOKENS = () => tokensUnder(GROUND_CSS, /:root\s*\{([^}]*--motion-[^}]*)\}/);
const REDUCED_TOKENS = () =>
  tokensUnder(GROUND_CSS, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*:root\s*\{([^}]*)\}/);

describe("走査する対象", () => {
  it("reaches the components' compiled styles and the ground, so nothing below passes by matching nothing", () => {
    expect(COMPILED_STYLES.length).toBeGreaterThan(15);
    expect(COMPILED_STYLES.every(([, css]) => css.length > 0)).toBe(true);
    expect(GROUND_CSS.length).toBeGreaterThan(1000);
    // The motions doc-11 §16.1 lists are there to be checked — a scan that finds none checks nothing.
    const withMotion = COMPILED_STYLES.filter(([, css]) => declarationsIn(css).length > 0).map(([path]) => path);
    for (const path of [
      "../components/Swimlane.svelte",
      "../components/TaskCard.svelte",
      "../components/task-detail/Heading.svelte",
    ]) {
      expect(withMotion).toContain(path);
    }
  });
});

describe("動き (doc-11 §16)", () => {
  it("takes every time and easing from the tokens, so 動きを減らす設定 reaches all of it", () => {
    const offenders = [...COMPILED_STYLES, ["src/app.scss", GROUND_CSS] as [string, string]].flatMap(
      ([path, css]) =>
        declarationsIn(css).flatMap(({ property, value }) => {
          const why = offence(value);
          return why === null ? [] : [`${path}: ${property}: ${value} — ${why}`];
        }),
    );
    expect(offenders).toEqual([]);
  });

  it("judges a declaration by both halves", () => {
    expect(offence("grid-template-columns var(--motion-duration) var(--motion-ease)")).toBeNull();
    expect(offence("color var(--copy-fade) var(--motion-ease)")).toBeNull();
    expect(offence("none")).toBeNull();
    expect(offence("landed-fade 1.6s ease-out both")).toBe("spells a time");
    expect(offence("color 450ms ease")).toBe("spells a time");
    expect(offence("width .25s var(--motion-ease)")).toBe("spells a time");
    expect(offence("width var(--motion-duration) ease-out")).toBe("does not take --motion-ease");
    expect(offence("width var(--my-time) var(--motion-ease)")).toBe("takes its time from no motion token");
  });

  it("leaves 動きを減らす設定 to app.scss alone — no screen reads the media query itself", () => {
    const readers = Object.entries(SOURCES)
      .filter(([, source]) => /prefers-reduced-motion/.test(styleBlock(source)))
      .map(([path]) => path);
    expect(readers).toEqual([]);
  });

});

/** The markup of a component: no `<script>`, no `<style>`, no HTML comments. */
const templateOf = (source: string) =>
  source
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");

/** `transition:name`, `in:name`, `out:name` — with or without `|global` and parameters. */
const DIRECTIVE = /\s(transition|in|out):([A-Za-z_$][\w$]*)/g;

describe("Svelte の transition (doc-11 §16)", () => {
  const directives = Object.entries(SOURCES).flatMap(([path, source]) =>
    [...templateOf(source).matchAll(DIRECTIVE)].map(([, kind, name]) => ({ path, kind, name })),
  );

  it("are found where doc-11 §16.1 puts them, so the case below cannot pass by finding none", () => {
    const paths = new Set(directives.map((d) => d.path));
    for (const path of [
      "../App.svelte",
      "../components/Modal.svelte",
      "../components/LaneCell.svelte",
      "../components/FilterPopover.svelte",
      "../components/SavedFilterPopover.svelte",
      "../components/HeaderMenu.svelte",
    ]) {
      expect(paths).toContain(path);
    }
  });

  it("are all functions of lib/motion.ts, which reads the tokens", () => {
    const exported = Object.keys(motion);
    const strangers = directives.filter((d) => !exported.includes(d.name)).map((d) => `${d.path}: ${d.kind}:${d.name}`);
    expect(strangers).toEqual([]);
    // A component importing Svelte's own transitions could name one `fade` and pass the case above.
    const importers = Object.entries(SOURCES)
      .filter(([, source]) => /from\s+["']svelte\/(transition|easing)["']/.test(source))
      .map(([path]) => path);
    expect(importers).toEqual([]);
  });

  it("read the time as the tokens write it, and fall to 0 — an instant change — when there is none", () => {
    expect(parseTime("0.25s")).toBe(250);
    expect(parseTime("250ms")).toBe(250);
    expect(parseTime("0s")).toBe(0);
    // jsdom loads no stylesheet, so the token reads as nothing there.
    expect(parseTime("")).toBe(0);
    expect(parseTime("var(--x)")).toBe(0);
  });

  it("hold the start until the end under step-end, as 動きを減らす設定 asks", () => {
    const step = parseEasing("step-end");
    expect([step(0), step(0.5), step(0.99), step(1)]).toEqual([0, 0, 0, 1]);
    expect(parseEasing("ease-out")(0.5)).toBeGreaterThan(0.5);
    expect(parseEasing("linear")(0.5)).toBe(0.5);
  });
});

describe("動きのトークン (doc-11 §2.2)", () => {
  // **期待値はこのファイルに書かない** — text-scale.test.ts と同じく、doc の行から読んで比べる。
  it("は doc-11 §2.2 が書いている値と一致する", () => {
    const doc = Object.values(DOC_11)[0];
    expect(doc, "doc-11 が読めていない").toBeTypeOf("string");
    const times = doc.match(/^\|\s*動きの時間\s*\|\s*フェード・スライド・折畳みの伸縮\s*([\d.]+s)\s*\/\s*一時的な強調\s*([\d.]+s)\s*\|/m);
    const easing = doc.match(/^\|\s*動きのイージング\s*\|\s*([a-z-]+)\s*\|/m);
    expect(times, "doc-11 §2.2 に 動きの時間 の行が無い").not.toBeNull();
    expect(easing, "doc-11 §2.2 に 動きのイージング の行が無い").not.toBeNull();
    const seconds = (value: string) => Number(value.replace(/s$/, ""));
    const root = ROOT_TOKENS();
    expect(seconds(root.get("--motion-duration") ?? "")).toBe(seconds(times![1]));
    expect(seconds(root.get("--motion-emphasis") ?? "")).toBe(seconds(times![2]));
    expect(root.get("--motion-ease")).toBe(easing![1]);
  });

  // §16.5: the fade goes, and the 強調 keeps its time and loses its motion. Not 0s for the 強調 — the
  // 着地 that scrolls nothing is stated by that tint alone (doc-7 §2.3).
  it("は 動きを減らす設定 の下でフェード・スライド・伸縮を 0s にし、イージングを step-end にし、強調の時間を残す", () => {
    const reduced = REDUCED_TOKENS();
    expect(Number((reduced.get("--motion-duration") ?? "").replace(/m?s$/, ""))).toBe(0);
    expect(reduced.get("--motion-ease")).toBe("step-end");
    expect(reduced.has("--motion-emphasis")).toBe(false);
  });
});
