import type { TourStep } from "../types";
import { DESIGN_STEPS } from "./design";
import { DEVELOP_STEPS } from "./develop";
import { EXPLORE_STEPS } from "./explore";

/** Tour order follows the left navigation bar. Add new workspace files here. */
export const TOUR_STEPS: TourStep[] = [...DESIGN_STEPS, ...DEVELOP_STEPS, ...EXPLORE_STEPS];
