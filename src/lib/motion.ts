/**
 * 動き (doc-11 §16) for the changes CSS cannot animate on its own: a layer leaving the DOM, the side
 * panel sliding in and out, and a row's cells folding away. Each is a Svelte transition whose time and
 * easing are read from the 動きのトークン at the moment it starts, so 動きを減らす設定 — which `app.scss`
 * applies by overriding those tokens — reaches these exactly as it reaches the CSS motions.
 *
 * A time that reads as nothing (`0s`, or no stylesheet at all, as under jsdom) gives a duration of 0, and
 * Svelte finishes a zero-length transition synchronously: the element enters or leaves at once.
 */
import { cubicOut, linear } from "svelte/easing";
import { slide, type TransitionConfig } from "svelte/transition";

/**
 * One 動きのトークン by its name without the leading `--`. Taken that way because `screen-text.test.ts`
 * reads any `--word` in a frontend string as a CLI option on its way to the screen, and these never are.
 */
function token(name: string): string {
  if (typeof document === "undefined") {
    return "";
  }
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

/** A CSS `<time>` in milliseconds; anything unreadable is 0, which makes the motion instant. */
export function parseTime(value: string): number {
  const match = value.match(/^([\d.]+)(m?s)$/);
  if (match === null) {
    return 0;
  }
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) {
    return 0;
  }
  return match[2] === "ms" ? amount : amount * 1000;
}

/**
 * The easing keyword `--motion-ease` holds, as the function a Svelte transition needs. Only the values
 * `app.scss` writes are mapped; `step-end` is what 動きを減らす設定 sets, and it holds the start until the
 * end (doc-11 §16.5).
 */
export function parseEasing(value: string): (t: number) => number {
  if (value === "linear") {
    return linear;
  }
  if (value === "step-end") {
    return (t) => (t < 1 ? 0 : 1);
  }
  return cubicOut;
}

function timing(): { duration: number; easing: (t: number) => number } {
  return { duration: parseTime(token("motion-duration")), easing: parseEasing(token("motion-ease")) };
}

/**
 * フェード: opacity 0 ↔ 1 as a layer appears or leaves (doc-11 §16.1). Svelte makes the leaving element
 * `inert` for the length of the fade, so a key pressed meanwhile cannot reach a layer that is going.
 */
export function fade(_node: Element): TransitionConfig {
  return { ...timing(), css: (t) => `opacity: ${t}` };
}

/**
 * フェード for a bar that takes a line of its own — the notification bars above the grid (doc-11 §16.1).
 * The height goes with the opacity: a bar that only faded would hold its line for the length of the fade
 * and then drop everything below it at once.
 */
export function foldBand(node: Element): TransitionConfig {
  const base = slide(node, timing());
  return { ...base, css: (t, u) => `${base.css?.(t, u) ?? ""}opacity: ${t};` };
}

/**
 * スライド: the side panel comes in from the window's right edge and goes back out to it (doc-11 §16.1).
 * The element animated is the slot around the panel, whose width grows from 0 while the panel inside keeps
 * its own width — so its content never reflows narrower than it will rest at — and the grid beside it
 * gives way a little each frame, which is what makes it read as the panel arriving rather than appearing.
 */
export function slideFromRight(node: HTMLElement): TransitionConfig {
  const width = node.getBoundingClientRect().width;
  return { ...timing(), css: (t) => `width: ${t * width}px; overflow: hidden;` };
}

/**
 * 折畳みの伸縮 for a row (doc-11 §16.1): the cells grow from or shrink to no height. `enabled` is false for
 * every creation that is not the row's own fold being pressed — the cells are also created when the grid
 * mounts and when a row is first read, and none of those is an answer to a press.
 */
export function foldRow(node: Element, { enabled }: { enabled: boolean }): TransitionConfig {
  if (!enabled) {
    return { duration: 0 };
  }
  return slide(node, timing());
}
