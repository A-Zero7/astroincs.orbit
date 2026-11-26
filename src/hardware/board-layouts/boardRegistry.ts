import type { BoardLayoutDefinition, PhysicalBoardPin } from "./types";
import { AstronicsAlphaLayout } from "./astronicsAlpha";

export const BOARD_LAYOUT_REGISTRY: Record<string, BoardLayoutDefinition> = {
  "astronics-alpha": AstronicsAlphaLayout,
};

export function getBoardLayout(boardId: string): BoardLayoutDefinition | undefined {
  return BOARD_LAYOUT_REGISTRY[boardId] ?? BOARD_LAYOUT_REGISTRY["astronics-alpha"];
}

export function getBoardPin(boardId: string, pinId: string): PhysicalBoardPin | undefined {
  const layout = getBoardLayout(boardId);
  if (!layout) return undefined;
  return layout.pins.find((p) => p.id === pinId);
}

export function getPinsByCapability(
  boardId: string,
  capability: PhysicalBoardPin["capabilities"][number]
): PhysicalBoardPin[] {
  const layout = getBoardLayout(boardId);
  if (!layout) return [];
  return layout.pins.filter((p) => p.capabilities.includes(capability));
}

