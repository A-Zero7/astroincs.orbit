import { createTourStorage } from "./storage";
import {
  type Box,
  nextFrames,
  queryVisible,
  resolveTargets,
  scrollIntoViewIfClipped,
  sleep,
  unionBox,
} from "./dom";
import { type TourAction, TourView } from "./view";
import type { StepCtx, TourHost, TourState, TourStep, WorkspaceId } from "./types";

export interface GuidedTourOptions {
  steps: TourStep[];
  storageKey?: string;
  /** Time each panel remains highlighted before auto-advancing (default: 4000 ms). */
  stepDurationMs?: number;
  onStateChange?: (state: TourState) => void;
  onEnd?: (state: "completed" | "skipped") => void;
}

/**
 * Reusable guided-tour engine. It owns progression, persistence and exit handling and renders
 * a separate overlay layer. It never edits ORBIT's own DOM, styles, project, circuit or code.
 */
export class GuidedTour {
  private readonly steps: TourStep[];
  private readonly storage;
  private readonly view = new TourView();
  private readonly opts: GuidedTourOptions;

  private host: TourHost | null = null;
  private active = false;
  private index = -1;
  private token = 0;
  private busy = false;
  private raf = 0;
  private box: Box | null = null;
  private sig = "";
  private vsig = "";
  private origin: WorkspaceId | null = null;
  private returnFocus: Element | null = null;
  private listening = false;
  private autoTimer = 0;
  private readonly stepDurationMs: number;
  /** scope -> (key -> undo action) for panels the tour opened itself. */
  private scopes = new Map<string, Map<string, () => void>>();

  constructor(opts: GuidedTourOptions) {
    this.opts = opts;
    this.steps = opts.steps;
    this.stepDurationMs = opts.stepDurationMs ?? 4000;
    this.storage = createTourStorage(opts.storageKey ?? "orbit.walkthrough.v1");
  }

  /* ------------------------------ public API ------------------------------ */

  /** Registered from App.tsx; refreshed whenever the theme changes. */
  setHost(host: TourHost) {
    this.host = host;
    this.view.setTheme(host.isDark ? "dark" : "light");
  }

  get state(): TourState {
    return this.storage.get();
  }

  get isActive() {
    return this.active || this.view.hasWelcome;
  }

  /**
   * Call after Studio has mounted from the Home Screen's Open Studio button.
   * Ignored for completed/skipped users and for any other entry source.
   */
  onStudioEntered({ source }: { source?: string } = {}) {
    if (source !== "open-studio" || !this.host || this.isActive) return;
    const s = this.state;
    if (s === "completed" || s === "skipped") return;
    this.listen();
    this.view.showWelcome(
      () => void this.start(),
      () => this.end("skipped"),
    );
  }

  /** Starts the tour (no welcome modal). Used for manual replay from Settings. */
  async start(fromIndex = 0) {
    if (!this.host) return;
    this.view.closeWelcome();
    if (this.active) this.teardown();
    this.active = true;
    this.origin = this.host.getWorkspace();
    this.returnFocus = document.activeElement;
    this.setState("in_progress");
    this.listen();
    this.view.mount((a) => this.onAction(a));
    this.raf = requestAnimationFrame(this.tick);
    await this.goTo(fromIndex, 1);
  }

  restart() {
    return this.start(0);
  }

  next() {
    return this.index >= this.steps.length - 1 ? this.end("completed") : this.goTo(this.index + 1, 1);
  }

  prev() {
    return this.index > 0 ? this.goTo(this.index - 1, -1) : undefined;
  }

  skip() {
    this.end("skipped");
  }

  /* ------------------------------ progression ----------------------------- */

  private onAction(a: TourAction) {
    if (a === "skip") this.skip();
    else if (a === "prev") void this.prev();
    else void this.next();
  }

  private scopeOf(step: TourStep) {
    return step.scope ?? step.id;
  }

  private async goTo(i: number, dir: 1 | -1): Promise<void> {
    if (!this.active || !this.host) return;
    if (i >= this.steps.length) return this.end("completed");
    if (i < 0) { i = 0; dir = 1; }

    clearTimeout(this.autoTimer);
    const token = ++this.token;
    const step = this.steps[i]!;
    const needsWorkspaceSwitch = !!(step.workspace && this.host.getWorkspace() !== step.workspace);
    this.busy = true;
    if (needsWorkspaceSwitch) {
      this.view.setLoading(true);
    }

    // Undo anything the previous step opened, unless this step shares its scope.
    if (this.runScopeCleanups(this.scopeOf(step))) await nextFrames(2);

    try {
      if (needsWorkspaceSwitch && step.workspace) {
        await this.host.setWorkspace(step.workspace);
        await this.waitForWorkspace(step.workspace);
        await nextFrames(2);
      }
      await step.before?.(this.makeCtx(this.scopeOf(step)));
    } catch (err) {
      console.warn("[ORBIT tour] step setup failed:", step.id, err);
    }
    if (token !== this.token || !this.active) return;

    const found = await this.waitForTarget(step, token);
    if (token !== this.token || !this.active) return;

    if (step.target && !found.length && step.skipIfMissing) {
      this.busy = false;
      return this.goTo(i + dir, dir);
    }

    const first = this.index < 0;
    this.index = i;
    found.forEach(scrollIntoViewIfClipped);
    await nextFrames(1);

    this.view.renderStep(step, i, this.steps.length);
    this.box = unionBox(resolveTargets(step), step.padding ?? 6);
    this.sig = this.vsig = "";
    if (!first) this.view.flagMoving();
    this.view.layout(this.box, step);
    if (first) this.view.reveal();

    this.busy = false;
    this.view.setLoading(false);
    this.view.focusNext();
    this.view.startAutoProgress(this.stepDurationMs);
    this.scheduleAutoAdvance(token);
  }

  private scheduleAutoAdvance(token: number) {
    clearTimeout(this.autoTimer);
    if (this.stepDurationMs <= 0) return;
    this.autoTimer = window.setTimeout(() => {
      if (!this.active || token !== this.token) return;
      void this.next();
    }, this.stepDurationMs);
  }

  private async waitForWorkspace(ws: WorkspaceId) {
    const t0 = performance.now();
    while (performance.now() - t0 < 1500 && this.host?.getWorkspace() !== ws) await sleep(30);
  }

  private async waitForTarget(step: TourStep, token: number): Promise<HTMLElement[]> {
    if (!step.target) return [];
    const timeout = step.timeout ?? 2500;
    const t0 = performance.now();
    while (performance.now() - t0 < timeout) {
      if (token !== this.token || !this.active) return [];
      const f = resolveTargets(step);
      if (f.length) return f;
      await sleep(50);
    }
    return resolveTargets(step);
  }

  /** Follows the target every frame so resize, scroll, panel animations and layout shifts stay aligned. */
  private tick = () => {
    if (!this.active) return;
    this.raf = requestAnimationFrame(this.tick);
    if (this.busy || this.index < 0) return;
    const step = this.steps[this.index]!;
    const box = unionBox(resolveTargets(step), step.padding ?? 6);
    const sig = box ? [box.left, box.top, box.width, box.height].map((v) => Math.round(v * 2)).join(",") : "none";
    const vsig = `${innerWidth}x${innerHeight}`;
    if (sig === this.sig && vsig === this.vsig) return;
    this.sig = sig;
    this.vsig = vsig;
    this.box = box;
    this.view.layout(box, step);
  };

  /* --------------------------- step helper context ------------------------ */

  private makeCtx(scope: string): StepCtx {
    const ctx: StepCtx = {
      click: (sel) => queryVisible(sel)[0]?.click(),
      isVisible: (sel) => queryVisible(sel).length > 0,
      waitFor: async (sel, timeout = 2000) => {
        const t0 = performance.now();
        while (performance.now() - t0 < timeout) {
          const el = queryVisible(sel)[0];
          if (el) return el;
          await sleep(50);
        }
        return null;
      },
      openIfClosed: async (panelSel, toggleSel) => {
        if (queryVisible(panelSel).length) return true;
        ctx.click(toggleSel);
        const el = await ctx.waitFor(panelSel);
        if (el) this.registerRestore(scope, toggleSel, () => ctx.click(toggleSel));
        return !!el;
      },
      restoreOnLeave: (fn, key) => this.registerRestore(scope, key ?? `fn:${this.scopes.get(scope)?.size ?? 0}`, fn),
    };
    return ctx;
  }

  private registerRestore(scope: string, key: string, fn: () => void): boolean {
    let m = this.scopes.get(scope);
    if (!m) this.scopes.set(scope, (m = new Map()));
    if (m.has(key)) return false;
    m.set(key, fn);
    return true;
  }

  /** Runs and clears the undo actions of every scope except `keep`. Returns true if any ran. */
  private runScopeCleanups(keep?: string): boolean {
    let ran = false;
    for (const [scope, fns] of [...this.scopes]) {
      if (scope === keep) continue;
      this.scopes.delete(scope);
      for (const fn of [...fns.values()].reverse()) {
        try { fn(); ran = true; } catch { /* element gone - nothing to undo */ }
      }
    }
    return ran;
  }

  /* --------------------------------- exit --------------------------------- */

  private end(state: "completed" | "skipped") {
    if (!this.isActive) return;
    const wasActive = this.active;
    const origin = this.origin;
    const focusBack = this.returnFocus;

    this.teardown();            // overlay, spotlight and tooltip vanish immediately
    this.view.closeWelcome();
    this.unlisten();
    this.setState(state);

    // Put ORBIT back exactly as the user had it.
    if (wasActive && origin && this.host && this.host.getWorkspace() !== origin) {
      void this.host.setWorkspace(origin);
    }
    try { (focusBack as HTMLElement | null)?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
    this.opts.onEnd?.(state);
  }

  private teardown() {
    clearTimeout(this.autoTimer);
    this.active = false;
    this.index = -1;
    this.token++;
    cancelAnimationFrame(this.raf);
    this.runScopeCleanups();
    this.view.unmount();
  }

  private setState(s: TourState) {
    this.storage.set(s);
    this.opts.onStateChange?.(s);
  }

  /* ------------------------------- keyboard ------------------------------- */

  private listen() {
    if (this.listening) return;
    this.listening = true;
    for (const t of ["keydown", "keyup", "keypress"] as const) window.addEventListener(t, this.onKey, true);
  }

  private unlisten() {
    if (!this.listening) return;
    this.listening = false;
    for (const t of ["keydown", "keyup", "keypress"] as const) window.removeEventListener(t, this.onKey, true);
  }

  /**
   * While the tour is up, ORBIT must not react to the keyboard (Delete, R, Ctrl+Z ... would
   * edit the user's circuit). Everything is swallowed except what the tour itself uses.
   */
  private onKey = (e: KeyboardEvent) => {
    if (!this.isActive) return;
    e.stopPropagation();
    if (e.type !== "keydown") return;

    if (e.key === "Escape") { e.preventDefault(); this.skip(); return; }
    if (!this.active) return;
    if (e.key === "ArrowRight") { e.preventDefault(); void this.next(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); void this.prev(); }
    else if (e.key === "Tab") {
      const btns = [...this.view.tooltip.querySelectorAll<HTMLButtonElement>("button:not([disabled])")];
      if (!btns.length) return;
      const i = btns.indexOf(document.activeElement as HTMLButtonElement);
      const n = e.shiftKey ? (i <= 0 ? btns.length - 1 : i - 1) : (i + 1) % btns.length;
      e.preventDefault();
      btns[n]!.focus();
    }
  };
}
