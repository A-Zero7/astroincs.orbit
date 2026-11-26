/**
 * Standard 400 Tie-Point Half Breadboard Layout Model
 *
 * Terminal Layout:
 * - 30 Numbered Rows (1 to 30)
 * - Upper Component Strip: Columns A, B, C, D, E (5 tie-points connected along each row)
 * - Center Divider (Trench): 0.3" pitch for DIP integrated circuits
 * - Lower Component Strip: Columns F, G, H, I, J (5 tie-points connected along each row)
 * - Top Power Rails: Positive (+) Red Bus, Negative (-) Blue/Black Bus
 * - Bottom Power Rails: Positive (+) Red Bus, Negative (-) Blue/Black Bus
 */

export interface BreadboardHole {
  id: string; // e.g. "row1-A", "rail-top-plus-5"
  netGroup: string; // all holes with the same netGroup are physically continuous
  row?: number; // 1 to 30
  col?: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J";
  isPowerRail: boolean;
  railPolarity?: "+" | "-";
  localX: number; // local mm/px offset from breadboard top-left
  localY: number;
}

export class BreadboardLayoutModel {
  public readonly totalTiePoints = 400;
  public readonly rows = 30;
  public readonly holes: Map<string, BreadboardHole> = new Map();
  public readonly netGroups: Map<string, string[]> = new Map(); // netGroup -> hole IDs

  constructor() {
    this.generateHoles();
  }

  private generateHoles() {
    const startX = 25;
    const stepX = 14; // pitch between numbered rows
    const stepY = 12; // pitch between letter columns

    // 1. Generate Terminal Strips (Rows 1 to 30)
    for (let row = 1; row <= this.rows; row++) {
      const x = startX + (row - 1) * stepX;

      // Upper Strip: Columns A to E (all 5 holes share netGroup "row-{row}-top")
      const topNet = `strip-row-${row}-top`;
      const topCols: Array<"A" | "B" | "C" | "D" | "E"> = ["A", "B", "C", "D", "E"];
      topCols.forEach((col, idx) => {
        const id = `r${row}-${col}`;
        const y = 45 + idx * stepY;
        this.addHole({
          id,
          netGroup: topNet,
          row,
          col,
          isPowerRail: false,
          localX: x,
          localY: y,
        });
      });

      // Lower Strip: Columns F to J (all 5 holes share netGroup "row-{row}-bottom")
      const bottomNet = `strip-row-${row}-bottom`;
      const bottomCols: Array<"F" | "G" | "H" | "I" | "J"> = ["F", "G", "H", "I", "J"];
      bottomCols.forEach((col, idx) => {
        const id = `r${row}-${col}`;
        const y = 130 + idx * stepY;
        this.addHole({
          id,
          netGroup: bottomNet,
          row,
          col,
          isPowerRail: false,
          localX: x,
          localY: y,
        });
      });

      // 2. Power Rails
      // Top Positive Rail (+): continuous across all 30 positions
      const topPlusId = `pwr-top-plus-${row}`;
      this.addHole({
        id: topPlusId,
        netGroup: "rail-top-positive",
        isPowerRail: true,
        railPolarity: "+",
        localX: x,
        localY: 15,
      });

      // Top Negative Rail (-): continuous across all 30 positions
      const topMinusId = `pwr-top-minus-${row}`;
      this.addHole({
        id: topMinusId,
        netGroup: "rail-top-negative",
        isPowerRail: true,
        railPolarity: "-",
        localX: x,
        localY: 27,
      });

      // Bottom Positive Rail (+): continuous across all 30 positions
      const botPlusId = `pwr-bot-plus-${row}`;
      this.addHole({
        id: botPlusId,
        netGroup: "rail-bot-positive",
        isPowerRail: true,
        railPolarity: "+",
        localX: x,
        localY: 200,
      });

      // Bottom Negative Rail (-): continuous across all 30 positions
      const botMinusId = `pwr-bot-minus-${row}`;
      this.addHole({
        id: botMinusId,
        netGroup: "rail-bot-negative",
        isPowerRail: true,
        railPolarity: "-",
        localX: x,
        localY: 212,
      });
    }
  }

  private addHole(hole: BreadboardHole) {
    this.holes.set(hole.id, hole);
    const existing = this.netGroups.get(hole.netGroup) || [];
    existing.push(hole.id);
    this.netGroups.set(hole.netGroup, existing);
  }

  /**
   * Returns all hole IDs that are electrically shorted to the given hole ID
   */
  public getElectricallyConnectedHoles(holeId: string): string[] {
    const hole = this.holes.get(holeId);
    if (!hole) return [];
    return this.netGroups.get(hole.netGroup) || [];
  }

  /**
   * Checks whether two breadboard holes are on the same internal contact clip
   */
  public areHolesConnected(holeA: string, holeB: string): boolean {
    const hA = this.holes.get(holeA);
    const hB = this.holes.get(holeB);
    if (!hA || !hB) return false;
    return hA.netGroup === hB.netGroup;
  }
}

export const breadboardLayoutModel = new BreadboardLayoutModel();

