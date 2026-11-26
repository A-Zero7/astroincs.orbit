export type TourState = "not_started" | "in_progress" | "completed" | "skipped";
export type WorkspaceId = "design" | "develop" | "explore";
export type Side = "right" | "left" | "bottom" | "top";

/** What the tour needs from the host app. Registered once from App.tsx. */
export interface TourHost {
  getWorkspace(): WorkspaceId;
  setWorkspace(workspace: WorkspaceId): void | Promise<void>;
  isDark: boolean;
}

/** Helpers handed to a step's `before` hook. */
export interface StepCtx {
  click(selector: string): void;
  isVisible(selector: string): boolean;
  waitFor(selector: string, timeoutMs?: number): Promise<HTMLElement | null>;
  /**
   * Opens a collapsed panel/menu for this step and closes it again when the tour leaves
   * the step's scope (or ends). Returns true when the panel is available.
   */
  openIfClosed(panelSelector: string, toggleSelector: string): Promise<boolean>;
  /**
   * Registers an undo action that runs when the tour leaves this step's scope.
   * Registrations with the same `key` in one scope are ignored after the first, so several
   * steps can safely call it. Returns true if it registered.
   */
  restoreOnLeave(fn: () => void, key?: string): boolean;
}

export interface TourStep {
  id: string;
  /** Short label shown above the title, e.g. "Design Workspace". */
  section: string;
  workspace?: WorkspaceId;
  title: string;
  /** The three-part explanation shown in the tooltip. */
  what: string;
  use: string;
  how: string;
  /** CSS selector(s). Without `union`, the first selector with a visible match wins. */
  target?: string | string[];
  /** Combine every visible match of every selector into one spotlight. */
  union?: boolean;
  placement?: Side | Side[];
  padding?: number;
  radius?: number;
  /** Steps sharing a scope keep opened panels open between them. Defaults to the step id. */
  scope?: string;
  before?(ctx: StepCtx): void | Promise<void>;
  /** Silently skip this step if its target is not on screen. */
  skipIfMissing?: boolean;
  timeout?: number;
}
