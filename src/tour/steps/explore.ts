import type { TourStep } from "../types";

const t = (id: string) => `[data-tour="${id}"]`;
const SECTION = "Explore Workspace";

export const EXPLORE_STEPS: TourStep[] = [
  {
    id: "explore-canvas",
    section: SECTION,
    workspace: "explore",
    target: t("explore-canvas"),
    title: "3D Board",
    description: "Interactive 3D view of your Astronics Alpha board and wired components synced with 2D simulation.",
  },
  {
    id: "explore-objects",
    section: SECTION,
    workspace: "explore",
    target: t("explore-objects"),
    placement: "right",
    title: "Circuit Objects",
    description: "Browse the component tree and click any part to locate and inspect it in 3D space.",
  },
  {
    id: "explore-top-controls",
    section: SECTION,
    workspace: "explore",
    target: t("explore-top-controls"),
    placement: "bottom",
    title: "Top Controls",
    description: "Switch camera angles (Iso, Top, Front, Side) or adjust viewport zoom cleanly.",
  },
  {
    id: "explore-bottom-controls",
    section: SECTION,
    workspace: "explore",
    target: t("explore-bottom-controls"),
    placement: "top",
    title: "Bottom Controls",
    description: "Switch Orbit, Pan, and Zoom modes or toggle Turntable rotation, grid, and labels.",
  },
];
