import type { TourState } from "./types";

const STATES: readonly TourState[] = ["not_started", "in_progress", "completed", "skipped"];

/** Persistence for the walkthrough state. Falls back to memory if localStorage is unavailable. */
export function createTourStorage(key: string) {
  let memory: TourState | null = null;
  return {
    get(): TourState {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(key);
      } catch {
        raw = memory;
      }
      return (STATES as readonly string[]).includes(raw ?? "") ? (raw as TourState) : "not_started";
    },
    set(state: TourState): void {
      try {
        localStorage.setItem(key, state);
      } catch {
        memory = state;
      }
    },
  };
}
