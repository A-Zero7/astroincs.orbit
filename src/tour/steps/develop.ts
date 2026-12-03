import type { StepCtx, TourStep } from "../types";

const t = (id: string) => `[data-tour="${id}"]`;
const TOGGLE_RIGHT_PANEL = '[aria-label="Toggle Astronia AI panel"]';
const SECTION = "Develop Workspace";

/** Ensures the bottom console is expanded for the step and restored on leave. */
async function ensureConsoleOpen(ctx: StepCtx) {
  const wasCollapsed = ctx.isVisible('[aria-label="Open console"]');
  if (!wasCollapsed) return;

  ctx.restoreOnLeave(() => {
    ctx.click('[aria-label="Close console"]');
  }, "console");

  ctx.click('[aria-label="Open console"]');
}

const openAiPanel = async (ctx: StepCtx) => {
  await ctx.openIfClosed(t("develop-ai"), TOGGLE_RIGHT_PANEL);
};

export const DEVELOP_STEPS: TourStep[] = [
  {
    id: "develop-editor",
    section: SECTION,
    workspace: "develop",
    target: t("develop-editor"),
    title: "Code Board",
    description: "Write and edit Arduino C++ firmware for your Astronics Alpha board with line diagnostics.",
  },
  {
    id: "develop-sketches",
    section: SECTION,
    workspace: "develop",
    target: t("develop-sketches"),
    union: true,
    placement: "right",
    title: "Sketches Panel",
    description: "Create, rename, and organize the firmware sketch files in your project.",
  },
  {
    id: "develop-templates",
    section: SECTION,
    workspace: "develop",
    target: t("develop-templates"),
    union: true,
    placement: "right",
    title: "Templates Panel",
    description: "Load ready-made example programs so you can start testing hardware right away.",
  },
  {
    id: "develop-ai",
    section: SECTION,
    workspace: "develop",
    scope: "develop-ai",
    target: t("develop-ai"),
    placement: "left",
    title: "Astronia AI Assistant",
    description: "Generate Arduino sketches from prompts or fix compiler diagnostics with AI.",
    before: openAiPanel,
  },
  {
    id: "develop-console",
    section: SECTION,
    workspace: "develop",
    scope: "develop-console",
    target: t("develop-console"),
    placement: "top",
    title: "Bottom Panel",
    description: "Monitor live Serial output and inspect pin waveforms in the Serial Plotter.",
    before: ensureConsoleOpen,
  },
];
