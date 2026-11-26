import type { Side, TourStep } from "./types";

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const nextFrames = (n = 2) =>
  new Promise<void>((resolve) => {
    let left = n;
    const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });

export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** True for elements that are actually on screen. ORBIT keeps all three workspaces mounted but hidden. */
export function isVisible(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
}

export function queryVisible(selector: string): HTMLElement[] {
  let list: NodeListOf<HTMLElement>;
  try {
    list = document.querySelectorAll<HTMLElement>(selector);
  } catch {
    return [];
  }
  return Array.from(list).filter(isVisible);
}

export function resolveTargets(step: Pick<TourStep, "target" | "union">): HTMLElement[] {
  const selectors = ([] as string[]).concat(step.target ?? []);
  const out: HTMLElement[] = [];
  for (const sel of selectors) {
    const matches = queryVisible(sel);
    if (!matches.length) continue;
    if (!step.union) return [matches[0]!];
    out.push(...matches);
  }
  return out;
}

export function unionBox(els: Element[], pad = 0): Box | null {
  if (!els.length) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const el of els) {
    const q = el.getBoundingClientRect();
    l = Math.min(l, q.left);
    t = Math.min(t, q.top);
    r = Math.max(r, q.right);
    b = Math.max(b, q.bottom);
  }
  l -= pad; t -= pad; r += pad; b += pad;
  return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
}

/**
 * Scroll only when the element is clipped by the viewport or by a scrollable ancestor
 * (for example a long dropdown). Avoids nudging ORBIT's fixed, overflow-hidden layout.
 */
export function scrollIntoViewIfClipped(el: HTMLElement): void {
  const r = el.getBoundingClientRect();
  let clipped = r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth;
  for (let p = el.parentElement; p && !clipped; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && p.scrollHeight > p.clientHeight) {
      const pr = p.getBoundingClientRect();
      clipped = r.top < pr.top - 1 || r.bottom > pr.bottom + 1;
    }
  }
  if (clipped) el.scrollIntoView({ block: "nearest", inline: "nearest" });
}

/**
 * Picks the side of the target with the most room. If the target is too large for any side
 * (for example the whole canvas), the tooltip sits inside its visible area instead.
 */
export function placeTooltip(
  box: Box | null,
  w: number,
  h: number,
  prefs?: Side | Side[],
): { x: number; y: number } {
  const M = 12, G = 16, vw = innerWidth, vh = innerHeight;
  if (!box) return { x: (vw - w) / 2, y: (vh - h) / 2 };

  const order: Side[] = prefs ? ([] as Side[]).concat(prefs) : ["right", "left", "bottom", "top"];
  for (const s of ["right", "left", "bottom", "top"] as Side[]) if (!order.includes(s)) order.push(s);

  let best: { x: number; y: number; over: number } | null = null;
  for (const side of order) {
    let x: number, y: number;
    if (side === "right") { x = box.right + G; y = box.top + box.height / 2 - h / 2; }
    else if (side === "left") { x = box.left - G - w; y = box.top + box.height / 2 - h / 2; }
    else if (side === "bottom") { x = box.left + box.width / 2 - w / 2; y = box.bottom + G; }
    else { x = box.left + box.width / 2 - w / 2; y = box.top - G - h; }
    const over =
      Math.max(0, M - x) + Math.max(0, x + w - (vw - M)) +
      Math.max(0, M - y) + Math.max(0, y + h - (vh - M));
    if (!best || over < best.over) best = { x, y, over };
    if (over === 0) break;
  }

  let { x, y } = best!;
  if (best!.over > 0) {
    const vl = Math.max(box.left, 0), vr = Math.min(box.right, vw), vb = Math.min(box.bottom, vh);
    x = (vl + vr) / 2 - w / 2;
    y = vb - h - G;
  }
  return { x: clamp(x, M, Math.max(M, vw - w - M)), y: clamp(y, M, Math.max(M, vh - h - M)) };
}
