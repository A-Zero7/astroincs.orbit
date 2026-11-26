import { describe, it, expect } from "vitest";
import { astronicsAlpha } from "../core/components/alpha";
import { AstronicsAlphaLayout } from "../hardware/board-layouts/astronicsAlpha";
import { isPowerPin, isGroundPin } from "../core/simulation/circuitSimulationEngine";

describe("Astronics Alpha Microcontroller Schematic Accuracy (Rev 2.4)", () => {
  it("matches core microcontroller specifications from the official schematic", () => {
    expect(astronicsAlpha.id).toBe("astronics-alpha");
    expect(astronicsAlpha.mcu).toContain("ATmega328P");
    expect(astronicsAlpha.clockSpeed).toBe("16 MHz");
    expect(astronicsAlpha.operatingVoltage).toContain("5V");
  });

  it("contains the complete 2x3 ICSP programming header (ISCP1 & ISCP2 in schematic)", () => {
    const icspPinIds = [
      "ICSP_MISO",
      "ICSP_SCK",
      "ICSP_RST",
      "ICSP_5V",
      "ICSP_MOSI",
      "ICSP_GND",
    ];

    for (const id of icspPinIds) {
      const pin = astronicsAlpha.pins.find((p) => p.id === id);
      expect(pin, `Pin ${id} must exist in astronicsAlpha.pins`).toBeDefined();
      expect(pin?.headerGroup).toBe("icsp");
      expect(pin?.x).toBeGreaterThan(0);
      expect(pin?.y).toBeGreaterThan(0);
      expect(pin?.disabled).toBe(true);
    }

    // Verify pin types match schematic signals
    const miso = astronicsAlpha.pins.find((p) => p.id === "ICSP_MISO");
    expect(miso?.type).toBe("digital");
    expect(miso?.capabilities).toContain("MISO");

    const mosi = astronicsAlpha.pins.find((p) => p.id === "ICSP_MOSI");
    expect(mosi?.type).toBe("digital");
    expect(mosi?.capabilities).toContain("MOSI");

    const sck = astronicsAlpha.pins.find((p) => p.id === "ICSP_SCK");
    expect(sck?.type).toBe("digital");
    expect(sck?.capabilities).toContain("SCK");

    const rst = astronicsAlpha.pins.find((p) => p.id === "ICSP_RST");
    expect(rst?.type).toBe("digital");
    expect(rst?.capabilities).toContain("RESET");

    const pwr5v = astronicsAlpha.pins.find((p) => p.id === "ICSP_5V");
    expect(pwr5v?.type).toBe("power");

    const gnd = astronicsAlpha.pins.find((p) => p.id === "ICSP_GND");
    expect(gnd?.type).toBe("ground");
  });

  it("identifies ICSP power and ground pins in the simulation engine", () => {
    expect(isPowerPin("alpha-1", "ICSP_5V")).toBe(true);
    expect(isGroundPin("alpha-1", "ICSP_GND")).toBe(true);
  });

  it("contains the 3x5 center power distribution matrix matching the schematic rails", () => {
    // 5 pins of 5V
    for (let i = 1; i <= 5; i++) {
      const p = astronicsAlpha.pins.find((pin) => pin.id === `PWR_5V_${i}`);
      expect(p, `PWR_5V_${i} must be defined`).toBeDefined();
      expect(p?.type).toBe("power");
      expect(p?.headerGroup).toBe("powerMatrix");
    }

    // 5 pins of GND
    for (let i = 1; i <= 5; i++) {
      const p = astronicsAlpha.pins.find((pin) => pin.id === `PWR_GND_${i}`);
      expect(p, `PWR_GND_${i} must be defined`).toBeDefined();
      expect(p?.type).toBe("ground");
      expect(p?.headerGroup).toBe("powerMatrix");
    }

    // 5 pins of 3.3V
    for (let i = 1; i <= 5; i++) {
      const p = astronicsAlpha.pins.find((pin) => pin.id === `PWR_3V3_${i}`);
      expect(p, `PWR_3V3_${i} must be defined`).toBeDefined();
      expect(p?.type).toBe("power");
      expect(p?.headerGroup).toBe("powerMatrix");
    }
  });

  it("mirrors all ICSP pins in the hardware board layout registry as disabled", () => {
    const layout = AstronicsAlphaLayout;
    expect(layout.pins.some((p) => p.id === "ICSP_MISO" && p.disabled)).toBe(true);
    expect(layout.pins.some((p) => p.id === "ICSP_MOSI" && p.disabled)).toBe(true);
    expect(layout.pins.some((p) => p.id === "ICSP_SCK" && p.disabled)).toBe(true);
    expect(layout.pins.some((p) => p.id === "ICSP_RST" && p.disabled)).toBe(true);
    expect(layout.pins.some((p) => p.id === "ICSP_5V" && p.disabled)).toBe(true);
    expect(layout.pins.some((p) => p.id === "ICSP_GND" && p.disabled)).toBe(true);
  });

  it("ensures each physical pin has distinct coordinates and does not overlap or displace other pins", () => {
    const d11 = astronicsAlpha.pins.find((p) => p.id === "D11")!;
    const d12 = astronicsAlpha.pins.find((p) => p.id === "D12")!;
    const d13 = astronicsAlpha.pins.find((p) => p.id === "D13")!;
    const icspMosi = astronicsAlpha.pins.find((p) => p.id === "ICSP_MOSI")!;
    const icspMiso = astronicsAlpha.pins.find((p) => p.id === "ICSP_MISO")!;
    const icspSck = astronicsAlpha.pins.find((p) => p.id === "ICSP_SCK")!;
    const top5V = astronicsAlpha.pins.find((p) => p.id === "5V")!;
    const icsp5V = astronicsAlpha.pins.find((p) => p.id === "ICSP_5V")!;
    const pwr5v1 = astronicsAlpha.pins.find((p) => p.id === "PWR_5V_1")!;
    const top3V3 = astronicsAlpha.pins.find((p) => p.id === "3V3")!;
    const pwr3v31 = astronicsAlpha.pins.find((p) => p.id === "PWR_3V3_1")!;

    // Digital pins D11, D12, D13 are on the bottom header (y > 400)
    expect(d11.y).toBeGreaterThan(400);
    expect(d12.y).toBeGreaterThan(400);
    expect(d13.y).toBeGreaterThan(400);

    // ICSP header is at top right (y < 120)
    expect(icspMosi.y).toBeLessThan(120);
    expect(icspMiso.y).toBeLessThan(120);
    expect(icspSck.y).toBeLessThan(120);

    // They must NOT have the same coordinates
    expect(d11.y).not.toBe(icspMosi.y);
    expect(d12.y).not.toBe(icspMiso.y);
    expect(d13.y).not.toBe(icspSck.y);

    // Top 5V must not have the same coordinates as ICSP 5V or power matrix 5V
    expect(top5V.y).not.toBe(pwr5v1.y);
    expect(top5V.x).not.toBe(icsp5V.x);

    // Top 3.3V must not have the same coordinates as power matrix 3.3V
    expect(top3V3.y).not.toBe(pwr3v31.y);
  });
});
