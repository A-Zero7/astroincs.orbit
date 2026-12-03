import type { TourStep } from "../types";

const t = (id: string) => `[data-tour="${id}"]`;
const TOGGLE_RIGHT_PANEL = '[aria-label="Toggle Astronia AI panel"]';
const SECTION = "Design Workspace";

export const DESIGN_STEPS: TourStep[] = [
  {
    id: "design-canvas",
    section: SECTION,
    workspace: "design",
    target: t("design-canvas"),
    title: "Circuit Canvas",
    description: "Main workbench where you place parts, draw wire connections, and simulate your circuit.",
  },
  {
    id: "design-components",
    section: SECTION,
    workspace: "design",
    target: t("design-components"),
    placement: "right",
    title: "Components Panel",
    description: "Browse LEDs, resistors, sensors, and boards, then drag or click parts onto the canvas.",
  },
  {
    id: "design-properties",
    section: SECTION,
    workspace: "design",
    target: t("design-properties"),
    placement: "left",
    title: "Configuration Panel",
    description: "Inspect pins, live simulation readings, and configure values for the selected component.",
    before: async (ctx) => {
      await ctx.openIfClosed(t("design-properties"), TOGGLE_RIGHT_PANEL);
    },
  },
  {
    id: "design-bottom-panel",
    section: SECTION,
    workspace: "design",
    target: t("design-bottom-panel"),
    placement: "top",
    title: "Bottom Panel",
    description: "View circuit errors, electrical warnings, and step-by-step assembly guidance.",
  },
];
