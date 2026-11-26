import { describe, it, expect } from "vitest";
import { formatResistance } from "../components/circuit/ComponentVisuals";

describe("Resistor Adjustment Synchronization & Range Slider Mechanics", () => {
  // Helper mirroring ComponentInspector's safe property parsing & clamping
  function computeResistorSyncState(rawRes: unknown) {
    const currentRes =
      typeof rawRes === "number"
        ? rawRes
            : rawRes !== undefined && rawRes !== "" && !isNaN(Number(rawRes))
            ? Number(rawRes)
            : 220;

    const sliderVal = Math.min(10000, Math.max(0, currentRes));

    const presets = [220, 330, 1000, 10000];
    const activePreset = presets.includes(currentRes) ? currentRes : null;

    const displayLabel =
      currentRes >= 1000
        ? `${currentRes} Ω (${(currentRes / 1000).toFixed(currentRes % 1000 === 0 ? 0 : 2)} kΩ)`
        : `${currentRes} Ω`;

    return {
      currentRes,
      sliderVal,
      activePreset,
      displayLabel,
    };
  }

  it("should initialize default resistance to 220 Ω and sync slider", () => {
    const state = computeResistorSyncState(undefined);
    expect(state.currentRes).toBe(220);
    expect(state.sliderVal).toBe(220);
    expect(state.activePreset).toBe(220);
    expect(state.displayLabel).toBe("220 Ω");
  });

  it("should preserve 0 Ω resistance and not reset to 220 Ω", () => {
    const state = computeResistorSyncState(0);
    expect(state.currentRes).toBe(0);
    expect(state.sliderVal).toBe(0);
    expect(state.activePreset).toBeNull();
    expect(state.displayLabel).toBe("0 Ω");
  });

  it("should sync slider smoothly between 0 and 10,000 Ω", () => {
    const testPoints = [0, 1, 100, 220, 330, 500, 1000, 4700, 8200, 10000];
    for (const val of testPoints) {
      const state = computeResistorSyncState(val);
      expect(state.currentRes).toBe(val);
      expect(state.sliderVal).toBe(val);
    }
  });

  it("should clamp slider at 10,000 Ω when numeric input exceeds 10k", () => {
    const state47k = computeResistorSyncState(47000);
    expect(state47k.currentRes).toBe(47000);
    expect(state47k.sliderVal).toBe(10000);
    expect(state47k.activePreset).toBeNull();
    expect(state47k.displayLabel).toBe("47000 Ω (47 kΩ)");

    const state100k = computeResistorSyncState(100000);
    expect(state100k.currentRes).toBe(100000);
    expect(state100k.sliderVal).toBe(10000);
    expect(state100k.displayLabel).toBe("100000 Ω (100 kΩ)");
  });

  it("should highlight matching preset button when slider lands on standard values", () => {
    expect(computeResistorSyncState(220).activePreset).toBe(220);
    expect(computeResistorSyncState(330).activePreset).toBe(330);
    expect(computeResistorSyncState(1000).activePreset).toBe(1000);
    expect(computeResistorSyncState(10000).activePreset).toBe(10000);

    // Non-preset values should have no active preset
    expect(computeResistorSyncState(221).activePreset).toBeNull();
    expect(computeResistorSyncState(5000).activePreset).toBeNull();
  });

  it("should correctly format resistance values for visual presentation", () => {
    expect(formatResistance(220)).toBe("220 Ω");
    expect(formatResistance(1000)).toBe("1 kΩ");
    expect(formatResistance(4700)).toBe("4.7 kΩ");
    expect(formatResistance(10000)).toBe("10 kΩ");
    expect(formatResistance(1000000)).toBe("1 MΩ");
  });
});

