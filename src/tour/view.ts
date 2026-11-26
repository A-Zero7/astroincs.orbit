import { type Box, placeTooltip } from "./dom";
import type { TourStep } from "./types";

export const COPY = {
  welcomeTitle: "Welcome to ORBIT Studio",
  welcomeIntro:
    "ORBIT is where you design circuits, write code for your Astronics Alpha board, and inspect it in 3D, all in your browser.",
  welcomeCovers:
    "This short tour shows you the main panels in each workspace and what they are for. You can skip it at any time and restart it later from Settings.",
  welcomeList: [
    ["Design", "Build and wire circuits"],
    ["Develop", "Write, verify and upload code"],
    ["Explore", "See your circuit in 3D"],
  ] as Array<[string, string]>,
  start: "Start Tour",
  skipForNow: "Skip for Now",
  skip: "Skip Tour",
  prev: "Previous",
  next: "Next",
  finish: "Finish",
  q: ["What is it?", "What is it used for?", "How to use it?"],
};

export type TourAction = "skip" | "prev" | "next";
type Theme = "dark" | "light";

const ISOLATED_EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "dblclick", "contextmenu"];

/** Stops events from reaching ORBIT's document-level "click outside" handlers (menus, dialogs). */
function isolate(el: HTMLElement) {
  for (const type of ISOLATED_EVENTS) el.addEventListener(type, (e) => e.stopPropagation());
}

export class TourView {
  private root: HTMLElement | null = null;
  private spot!: HTMLElement;
  private tip!: HTMLElement;
  private welcome: HTMLElement | null = null;
  private movingTimer = 0;
  private theme: Theme = "dark";

  /* ---------------------------- theme ---------------------------- */

  setTheme(theme: Theme) {
    this.theme = theme;
    this.root?.setAttribute("data-otour-theme", theme);
    this.welcome?.setAttribute("data-otour-theme", theme);
  }

  /* ---------------------------- overlay -------------------------- */

  get isMounted() {
    return !!this.root;
  }

  get tooltip() {
    return this.tip;
  }

  mount(onAction: (a: TourAction) => void) {
    const root = document.createElement("div");
    root.className = "otour-root is-hidden";
    root.setAttribute("data-otour-theme", this.theme);
    root.innerHTML = `
      <div class="otour-blocker"></div>
      <div class="otour-spot"></div>
      <div class="otour-tip" role="dialog" aria-modal="true" aria-labelledby="otour-title" tabindex="-1">
        <div class="otour-chip"></div>
        <h3 class="otour-title" id="otour-title"></h3>
        <div class="otour-qa"><div class="otour-q"></div><p class="otour-a" data-k="what"></p></div>
        <div class="otour-qa"><div class="otour-q"></div><p class="otour-a" data-k="use"></p></div>
        <div class="otour-qa"><div class="otour-q"></div><p class="otour-a" data-k="how"></p></div>
        <div class="otour-meta">
          <span class="otour-count" aria-live="polite"></span>
          <div class="otour-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="otour-bar"></div></div>
        </div>
        <div class="otour-foot">
          <button type="button" class="otour-btn otour-ghost" data-act="skip"></button>
          <div class="otour-nav">
            <button type="button" class="otour-btn" data-act="prev"></button>
            <button type="button" class="otour-btn otour-primary" data-act="next"></button>
          </div>
        </div>
      </div>`;
    const qs = root.querySelectorAll<HTMLElement>(".otour-q");
    COPY.q.forEach((q, i) => (qs[i]!.textContent = q));
    root.querySelector<HTMLElement>('[data-act="skip"]')!.textContent = COPY.skip;
    root.querySelector<HTMLElement>('[data-act="prev"]')!.textContent = COPY.prev;
    root.querySelector<HTMLElement>('[data-act="next"]')!.textContent = COPY.next;

    isolate(root);
    root.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act as TourAction | undefined;
      if (act) onAction(act);
    });

    document.body.append(root);
    this.root = root;
    this.spot = root.querySelector(".otour-spot")!;
    this.tip = root.querySelector(".otour-tip")!;
  }

  unmount() {
    clearTimeout(this.movingTimer);
    this.root?.remove();
    this.root = null;
  }

  setLoading(loading: boolean) {
    this.root?.classList.toggle("is-loading", loading);
  }

  reveal() {
    void this.root?.offsetWidth; // commit the initial position before fading in
    this.root?.classList.remove("is-hidden");
  }

  flagMoving() {
    if (!this.root) return;
    this.root.classList.add("is-moving");
    clearTimeout(this.movingTimer);
    this.movingTimer = window.setTimeout(() => this.root?.classList.remove("is-moving"), 450);
  }

  renderStep(step: TourStep, index: number, total: number) {
    const t = this.tip;
    const chip = t.querySelector<HTMLElement>(".otour-chip")!;
    chip.textContent = step.section;
    chip.hidden = !step.section;
    t.querySelector(".otour-title")!.textContent = step.title;
    t.querySelector('[data-k="what"]')!.textContent = step.what;
    t.querySelector('[data-k="use"]')!.textContent = step.use;
    t.querySelector('[data-k="how"]')!.textContent = step.how;
    t.querySelector(".otour-count")!.textContent = `${index + 1} of ${total}`;
    const pct = Math.round(((index + 1) / total) * 100);
    t.querySelector<HTMLElement>(".otour-bar")!.style.width = `${pct}%`;
    t.querySelector(".otour-progress")!.setAttribute("aria-valuenow", String(pct));
    t.querySelector<HTMLButtonElement>('[data-act="prev"]')!.disabled = index === 0;
    t.querySelector<HTMLElement>('[data-act="next"]')!.textContent = index === total - 1 ? COPY.finish : COPY.next;
  }

  focusNext() {
    this.tip.querySelector<HTMLElement>('[data-act="next"]')?.focus({ preventScroll: true });
  }

  /** Moves the spotlight cut-out and tooltip. `box` is null for steps without a target. */
  layout(box: Box | null, step: TourStep) {
    if (!this.root) return;
    const s = this.spot.style;
    if (box) {
      s.left = `${box.left}px`;
      s.top = `${box.top}px`;
      s.width = `${box.width}px`;
      s.height = `${box.height}px`;
      s.borderRadius = `${step.radius ?? 8}px`;
      this.spot.classList.remove("is-empty");
    } else {
      s.left = `${innerWidth / 2}px`;
      s.top = `${innerHeight / 2}px`;
      s.width = "0px";
      s.height = "0px";
      this.spot.classList.add("is-empty");
    }
    const { x, y } = placeTooltip(box, this.tip.offsetWidth, this.tip.offsetHeight, step.placement);
    this.tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /* ----------------------------- welcome ------------------------- */

  showWelcome(onStart: () => void, onSkip: () => void) {
    const el = document.createElement("div");
    el.className = "otour-welcome";
    el.setAttribute("data-otour-theme", this.theme);
    el.innerHTML = `
      <div class="otour-welcome-card" role="dialog" aria-modal="true" aria-labelledby="otour-w-title">
        <h2 id="otour-w-title" class="otour-w-title"></h2>
        <p class="otour-w-body" data-k="intro"></p>
        <p class="otour-w-body" data-k="covers"></p>
        <ul class="otour-w-list"></ul>
        <div class="otour-w-actions">
          <button type="button" class="otour-btn otour-ghost" data-act="w-skip"></button>
          <button type="button" class="otour-btn otour-primary" data-act="w-start"></button>
        </div>
      </div>`;
    el.querySelector(".otour-w-title")!.textContent = COPY.welcomeTitle;
    el.querySelector('[data-k="intro"]')!.textContent = COPY.welcomeIntro;
    el.querySelector('[data-k="covers"]')!.textContent = COPY.welcomeCovers;
    el.querySelector('[data-act="w-skip"]')!.textContent = COPY.skipForNow;
    el.querySelector('[data-act="w-start"]')!.textContent = COPY.start;
    const list = el.querySelector(".otour-w-list")!;
    for (const [name, desc] of COPY.welcomeList) {
      const li = document.createElement("li");
      const b = document.createElement("strong");
      b.textContent = name;
      li.append(b, ` - ${desc}`);
      list.append(li);
    }
    isolate(el);
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
      if (act === "w-start") onStart();
      else if (act === "w-skip") onSkip();
    });
    document.body.append(el);
    this.welcome = el;
    el.querySelector<HTMLElement>('[data-act="w-start"]')!.focus({ preventScroll: true });
  }

  get hasWelcome() {
    return !!this.welcome;
  }

  closeWelcome() {
    this.welcome?.remove();
    this.welcome = null;
  }
}
