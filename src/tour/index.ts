import "./tour.css";
import { GuidedTour } from "./GuidedTour";
import { TOUR_STEPS } from "./steps";

/** Single shared instance. App.tsx registers the host and calls onStudioEntered(). */
export const orbitTour = new GuidedTour({ steps: TOUR_STEPS, stepDurationMs: 4000 });

/**
 * Manual replay. Follows ORBIT's existing "astronia:*" window-event convention:
 *   window.dispatchEvent(new CustomEvent("astronia:restart-tour"))
 * It only runs while Studio is on screen.
 */
declare global {
  interface Window {
    orbitTour?: GuidedTour;
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("astronia:restart-tour", () => {
    if (document.querySelector('nav[aria-label="Primary Workspaces Navigation"]')) void orbitTour.restart();
  });
  if (import.meta.env.DEV) {
    window.orbitTour = orbitTour;
  }
}

export type { TourHost, TourState, TourStep } from "./types";
