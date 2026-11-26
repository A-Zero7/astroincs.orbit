/**
 * ASTRONIA ELECTRICAL RULES & SOLVER KERNEL
 * Implements fundamental circuit theory:
 * - Ohm's Law: V = I * R
 * - Power Dissipation: P = V * I = I^2 * R
 * - Voltage Dividers: Vout = Vin * (R2 / (R1 + R2))
 * - Series Resistance: R_eq = sum(R_i)
 * - Parallel Resistance: 1 / R_eq = sum(1 / R_i)
 */

export interface BranchCalculation {
  componentId: string;
  voltageDrop: number;
  currentAmps: number;
  powerWatts: number;
  operatingProperly: boolean;
  notes?: string | undefined;
}

/**
 * Calculates current, voltage drop, and power for a passive resistive branch
 */
export function solveOhmicBranch(
  voltageA: number,
  voltageB: number,
  resistanceOhms: number,
  componentId: string = "branch"
): BranchCalculation {
  const vDrop = Math.abs(voltageA - voltageB);
  const r = Math.max(0.001, resistanceOhms);
  const current = vDrop / r;
  const power = vDrop * current;

  return {
    componentId,
    voltageDrop: vDrop,
    currentAmps: current,
    powerWatts: power,
    operatingProperly: power <= 0.5,
    notes: power > 0.25 ? "Warning: Power dissipation exceeds 1/4 Watt rating." : undefined,
  };
}

/**
 * Solves a standard two-resistor voltage divider
 */
export function solveVoltageDivider(vin: number, rTopOhms: number, rBottomOhms: number): number {
  const totalR = rTopOhms + rBottomOhms;
  if (totalR <= 0) return 0;
  return vin * (rBottomOhms / totalR);
}

/**
 * Calculates equivalent resistance for multiple resistors in series
 */
export function calculateSeriesResistance(resistances: number[]): number {
  return resistances.reduce((acc, r) => acc + Math.max(0, r), 0);
}

/**
 * Calculates equivalent resistance for multiple resistors in parallel
 */
export function calculateParallelResistance(resistances: number[]): number {
  if (resistances.length === 0) return 0;
  if (resistances.some((r) => r <= 0)) return 0; // Short circuit

  const invSum = resistances.reduce((acc, r) => acc + 1 / r, 0);
  return 1 / invSum;
}
