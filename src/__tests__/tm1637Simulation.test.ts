import { describe, expect, it } from "vitest";
import { ArduinoSimulationRunner } from "../core/simulation/arduinoRuntime";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import {
  TM1637_CHAR_SEGMENTS,
  encodeTm1637Number,
  encodeTm1637Text,
} from "../core/simulation/tm1637Font";
import { analyzeCodeWiringIssues, analyzeFirmwarePinUsage } from "../core/circuit/codeCircuitGuidance";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

function makeBaseComponents(): CircuitComponent[] {
  return [
    {
      id: "alpha-1",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 100,
      y: 200,
      rotation: 0,
      properties: {},
    },
    {
      id: "tm-1",
      type: "tm1637",
      name: "4-Digit Display",
      x: 420,
      y: 200,
      rotation: 0,
      properties: {
        displayText: "12:00",
        colon: true,
        brightness: 7,
      },
    },
  ];
}

function makeValidConnections(clkPin = "D2", dioPin = "D3"): CircuitConnection[] {
  return [
    {
      id: "w-vcc",
      from: { componentId: "tm-1", pinId: "vcc" },
      to: { componentId: "alpha-1", pinId: "5V" },
      color: "#ef4444",
    },
    {
      id: "w-gnd",
      from: { componentId: "tm-1", pinId: "gnd" },
      to: { componentId: "alpha-1", pinId: "GND_BOT" },
      color: "#1f2937",
    },
    {
      id: "w-clk",
      from: { componentId: "tm-1", pinId: "clk" },
      to: { componentId: "alpha-1", pinId: clkPin },
      color: "#3b82f6",
    },
    {
      id: "w-dio",
      from: { componentId: "tm-1", pinId: "dio" },
      to: { componentId: "alpha-1", pinId: dioPin },
      color: "#eab308",
    },
  ];
}

describe("TM1637 4-Digit 7-Segment Display Module", () => {
  it("encodes 7-segment bitmasks and colon states accurately", () => {
    const encoded = encodeTm1637Text("12:45", undefined, 6);
    expect(encoded.segments).toEqual([
      TM1637_CHAR_SEGMENTS["1"],
      TM1637_CHAR_SEGMENTS["2"],
      TM1637_CHAR_SEGMENTS["4"],
      TM1637_CHAR_SEGMENTS["5"],
    ]);
    expect(encoded.colon).toBe(true);
    expect(encoded.brightness).toBe(6);
    expect(encoded.text).toBe("12:45");

    const numEncoded = encodeTm1637Number(45, { leadingZero: true, dotsMask: 0x40, brightness: 5 });
    expect(numEncoded.segments).toEqual([
      TM1637_CHAR_SEGMENTS["0"],
      TM1637_CHAR_SEGMENTS["0"],
      TM1637_CHAR_SEGMENTS["4"],
      TM1637_CHAR_SEGMENTS["5"],
    ]);
    expect(numEncoded.colon).toBe(true);
    expect(numEncoded.text).toBe("00:45");
  });

  it("executes Avishorp TM1637Display firmware and custom setSegments arrays", () => {
    const runner = new ArduinoSimulationRunner();
    const sketch = `
      #include <TM1637Display.h>
      #define CLK 2
      #define DIO 3
      TM1637Display display(CLK, DIO);

      const uint8_t dONE[] = {
        SEG_B | SEG_C | SEG_D | SEG_E | SEG_G,
        SEG_A | SEG_B | SEG_C | SEG_D | SEG_E | SEG_F,
        SEG_C | SEG_E | SEG_G,
        SEG_A | SEG_D | SEG_E | SEG_F | SEG_G
      };

      void setup() {
        display.setBrightness(7);
        display.showNumberDecEx(1245, 0b01000000, true);
      }

      void loop() {
        delay(500);
        display.setSegments(dONE);
      }
    `;

    runner.loadProgram(sketch);
    const setupOut = runner.getTm1637Output();
    expect(setupOut).not.toBeNull();
    expect(setupOut?.clkPin).toBe("D2");
    expect(setupOut?.dioPin).toBe("D3");
    expect(setupOut?.brightness).toBe(7);
    expect(setupOut?.colon).toBe(true);
    expect(setupOut?.text).toBe("12:45");

    runner.stepBy(600_000);
    runner.stepBy(600_000);
    const loopOut = runner.getTm1637Output();
    expect(loopOut?.segments).toEqual([0x5e, 0x3f, 0x54, 0x79]);
  });

  it("supports Grove TM1637 per-digit display() and point() APIs", () => {
    const runner = new ArduinoSimulationRunner();
    const sketch = `
      #include "TM1637.h"
      TM1637 tm1637(4, 5);
      void setup() {
        tm1637.init();
        tm1637.set(BRIGHT_TYPICAL);
        tm1637.point(POINT_ON);
        tm1637.display(0, 2);
        tm1637.display(1, 3);
        tm1637.display(2, 5);
        tm1637.display(3, 9);
      }
      void loop() {}
    `;

    runner.loadProgram(sketch);
    const out = runner.getTm1637Output();
    expect(out?.clkPin).toBe("D4");
    expect(out?.dioPin).toBe("D5");
    expect(out?.colon).toBe(true);
    expect(out?.brightness).toBe(2);
    expect(out?.text).toBe("23:59");
  });

  it("solves powered TM1637 circuits and catches polarity, missing GPIO, and pin mismatches", () => {
    const components = makeBaseComponents();

    // 1. Valid wiring + matching firmware runtime output
    const runner = new ArduinoSimulationRunner();
    runner.loadProgram(`
      #include <TM1637Display.h>
      TM1637Display display(2, 3);
      void setup() {
        display.setBrightness(6);
        display.showNumberDecEx(930, 0x40, true);
      }
      void loop() {}
    `);
    const validState = solveCircuit(
      components,
      makeValidConnections("D2", "D3"),
      {},
      true,
      runner.getPinStates(),
      runner.getPwmValues(),
      undefined,
      {},
      {},
      runner.getTm1637Output(),
      {}
    );

    expect(validState.activeLcds.has("tm-1")).toBe(true);
    expect(validState.tm1637Outputs["tm-1"]).toMatchObject({
      colon: true,
      brightness: 6,
      text: "09:30",
    });
    expect(validState.issues.filter((i) => i.componentIds?.includes("tm-1"))).toHaveLength(0);

    // 2. Reversed power polarity
    const reversedConnections: CircuitConnection[] = [
      {
        id: "w-vcc-bad",
        from: { componentId: "tm-1", pinId: "vcc" },
        to: { componentId: "alpha-1", pinId: "GND_BOT" },
        color: "#ef4444",
      },
      {
        id: "w-gnd-bad",
        from: { componentId: "tm-1", pinId: "gnd" },
        to: { componentId: "alpha-1", pinId: "5V" },
        color: "#1f2937",
      },
      {
        id: "w-clk",
        from: { componentId: "tm-1", pinId: "clk" },
        to: { componentId: "alpha-1", pinId: "D2" },
        color: "#3b82f6",
      },
      {
        id: "w-dio",
        from: { componentId: "tm-1", pinId: "dio" },
        to: { componentId: "alpha-1", pinId: "D3" },
        color: "#eab308",
      },
    ];
    const reversedState = solveCircuit(components, reversedConnections, {}, true);
    expect(reversedState.activeLcds.has("tm-1")).toBe(false);
    expect(reversedState.issues.some((i) => i.id.startsWith("tm1637-reverse-"))).toBe(true);

    // 3. Firmware CLK/DIO mismatch against physical D6/D7 wires
    const mismatchState = solveCircuit(
      components,
      makeValidConnections("D6", "D7"),
      {},
      true,
      runner.getPinStates(),
      runner.getPwmValues(),
      undefined,
      {},
      {},
      runner.getTm1637Output(),
      {}
    );
    expect(mismatchState.issues.some((i) => i.id.startsWith("tm1637-pin-mismatch-"))).toBe(true);
  });

  it("extracts TM1637 pins in code-circuit guidance", () => {
    const code = `
      #include <TM1637Display.h>
      TM1637Display clockDisplay(6, 7);
      void setup() {
        clockDisplay.setBrightness(7);
      }
      void loop() {}
    `;
    const analysis = analyzeFirmwarePinUsage(code);
    expect(analysis.tm1637Pins).toEqual({ clk: "D6", dio: "D7" });

    const wiringIssues = analyzeCodeWiringIssues(
      makeBaseComponents(),
      makeValidConnections("D2", "D3"),
      code
    );
    expect(wiringIssues.length).toBeGreaterThanOrEqual(1);
    expect(
      wiringIssues.some((issue) => issue.message.includes("D6") || issue.message.includes("D7"))
    ).toBe(true);
  });

  it("compiles and executes the Digital Measuring Scale template averaging HC-SR04 onto TM1637", async () => {
    const { PROJECT_PRESETS } = await import("../core/templates/projectTemplates");
    const { compilerService } = await import("../core/firmware/compilerService");

    const preset = PROJECT_PRESETS["template-measuring-scale"];
    expect(preset).toBeDefined();
    expect(preset?.name).toBe("Digital Measuring Scale");

    const compiled = await compilerService.compile(preset!.code, "digital_measuring_scale.ino");
    expect(
      compiled.success,
      `Compile diagnostics: ${compiled.diagnostics.map((d) => `${d.line}: ${d.message}`).join("; ")}`
    ).toBe(true);

    const runner = new ArduinoSimulationRunner();
    runner.setCircuitInputs({}, {}, 50);
    runner.loadProgram(preset!.code);
    for (let step = 0; step < 8; step++) {
      runner.stepBy(50_000);
    }

    const inRangeOut = runner.getTm1637Output();
    expect(inRangeOut).not.toBeNull();
    expect(inRangeOut?.clkPin).toBe("D2");
    expect(inRangeOut?.dioPin).toBe("D3");
    expect(inRangeOut?.text.trim()).toBe("50");

    // Out-of-range distance (> 400cm) should render "----" using OUT_OF_RANGE[]
    const outRangeRunner = new ArduinoSimulationRunner();
    outRangeRunner.setCircuitInputs({}, {}, 450);
    outRangeRunner.loadProgram(preset!.code);
    for (let step = 0; step < 8; step++) {
      outRangeRunner.stepBy(50_000);
    }
    const oorOut = outRangeRunner.getTm1637Output();
    expect(oorOut?.segments).toEqual([0x40, 0x40, 0x40, 0x40]);
    expect(oorOut?.text).toBe("----");

    // Full circuit wiring check produces zero validation issues
    const solved = solveCircuit(
      preset!.components,
      preset!.connections,
      {},
      true,
      runner.getPinStates(),
      runner.getPwmValues(),
      undefined,
      {},
      {},
      inRangeOut,
      {}
    );
    expect(solved.activeSensors.has("ultrasonic-scale-1")).toBe(true);
    expect(solved.activeLcds.has("tm1637-scale-1")).toBe(true);
    expect(solved.tm1637Outputs["tm1637-scale-1"]?.text.trim()).toBe("50");
    expect(solved.issues.filter((i) => i.type !== "info")).toHaveLength(0);
  });
});
