import { describe, it, expect } from "vitest";
import {
  // Circuit Logic
  solveOhmicBranch,
  solveVoltageDivider,
  calculateSeriesResistance,
  calculateParallelResistance,
  buildCircuitNetlist,
  analyzeCircuitFaults,
  // Board Layouts
  getBoardLayout,
  getBoardPin,
  breadboardLayoutModel,
  // Wiring Logic
  resolveWireColor,
  validateConnection,
  calculateOrthogonalRoute,
  generateSvgWirePath,
  // Component Architecture
  HARDWARE_COMPONENT_REGISTRY,
  getComponentDescriptor,
  getComponentsByCategory,
} from "../hardware";

describe("Hardware Domain: Circuit Logic, Board Layouts, Wiring & Component Architecture", () => {
  describe("1. Circuit Logic", () => {
    it("solves Ohm's law branch correctly (5V / 220Ω = 22.7mA)", () => {
      const branch = solveOhmicBranch(5.0, 0.0, 220, "r1");
      expect(branch.voltageDrop).toBeCloseTo(5.0, 2);
      expect(branch.currentAmps).toBeCloseTo(0.0227, 3);
      expect(branch.powerWatts).toBeCloseTo(0.1136, 3);
      expect(branch.operatingProperly).toBe(true);
    });

    it("solves standard voltage divider correctly", () => {
      // 10V across two 10k resistors -> 5V
      const vout = solveVoltageDivider(10, 10000, 10000);
      expect(vout).toBeCloseTo(5.0, 2);

      // 5V with 10k on top and 20k on bottom -> 5 * (20 / 30) = 3.33V
      const vout2 = solveVoltageDivider(5, 10000, 20000);
      expect(vout2).toBeCloseTo(3.33, 2);
    });

    it("calculates series and parallel resistances", () => {
      expect(calculateSeriesResistance([100, 220, 470])).toBe(790);
      // Two 100 ohm resistors in parallel -> 50 ohms
      expect(calculateParallelResistance([100, 100])).toBeCloseTo(50, 2);
    });

    it("builds netlists and detects direct dead shorts and unprotected LEDs", () => {
      const components = [
        { id: "board-1", type: "astronics-alpha" },
        { id: "led-1", type: "led" },
      ];

      // Direct LED connection without resistor across 5V and GND
      const connections = [
        {
          from: { componentId: "board-1", pinId: "5V" },
          to: { componentId: "led-1", pinId: "anode" },
        },
        {
          from: { componentId: "led-1", pinId: "cathode" },
          to: { componentId: "board-1", pinId: "GND" },
        },
      ];

      const netlist = buildCircuitNetlist(components, connections);
      expect(netlist.nets.has("NET_5V0")).toBe(true);
      expect(netlist.nets.has("NET_GND")).toBe(true);

      const faults = analyzeCircuitFaults(netlist, components);
      expect(faults.length).toBeGreaterThan(0);
      expect(faults[0]?.type).toBe("LED_UNPROTECTED");
    });
  });

  describe("2. Board Layouts", () => {
    it("provides complete pin layout for Astronics Alpha", () => {
      const board = getBoardLayout("astronics-alpha");
      expect(board).toBeDefined();
      expect(board?.name).toBe("Astronics Alpha Development Board");
      expect(board?.mcu).toContain("ATmega328P");
      expect(board?.clockSpeedHz).toBe(16_000_000);

      // Verify digital pin D13 and PWM pin D9 exist with correct roles
      const d13 = getBoardPin("astronics-alpha", "D13");
      expect(d13).toBeDefined();
      expect(d13?.role).toBe("digital");
      expect(d13?.capabilities).toContain("SPI");

      const d9 = getBoardPin("astronics-alpha", "D9");
      expect(d9).toBeDefined();
      expect(d9?.role).toBe("pwm");
      expect(d9?.capabilities).toContain("PWM");
    });

    it("models 400 tie-point breadboard connectivity", () => {
      expect(breadboardLayoutModel.totalTiePoints).toBe(400);

      // Verify row 1 columns A and E are in the same vertical net strip
      expect(breadboardLayoutModel.areHolesConnected("r1-A", "r1-E")).toBe(true);

      // Row 1 and Row 2 should NOT be connected
      expect(breadboardLayoutModel.areHolesConnected("r1-A", "r2-A")).toBe(false);

      // Top power rail (+) should be continuous across row 1 and row 30
      expect(
        breadboardLayoutModel.areHolesConnected("pwr-top-plus-1", "pwr-top-plus-30")
      ).toBe(true);
    });
  });

  describe("3. Wiring Logic", () => {
    it("resolves wire colors based on pin semantics", () => {
      expect(resolveWireColor("GND", "cathode")).toBe("#1e293b"); // Black
      expect(resolveWireColor("5V", "anode")).toBe("#ef4444"); // Red
      expect(resolveWireColor("3V3", "vcc")).toBe("#f97316"); // Orange
      expect(resolveWireColor("SDA", "A4")).toBe("#3b82f6"); // Blue (I2C)
      expect(resolveWireColor("D9", "pwm")).toBe("#eab308"); // Yellow (PWM)
      expect(resolveWireColor("D13", "pin1")).toBe("#10b981"); // Green (Default signal)
    });

    it("validates connections against self-loops and duplicate wires", () => {
      const conn = { componentId: "board-1", pinId: "D13" };

      // Self connection
      const selfRes = validateConnection(conn, conn, []);
      expect(selfRes.valid).toBe(false);
      expect(selfRes.code).toBe("SELF_CONNECTION");

      // Duplicate wire
      const existing = [{ from: conn, to: { componentId: "led-1", pinId: "anode" } }];
      const dupRes = validateConnection(conn, { componentId: "led-1", pinId: "anode" }, existing);
      expect(dupRes.valid).toBe(false);
      expect(dupRes.code).toBe("DUPLICATE_WIRE");
    });

    it("routes orthogonal wires and generates SVG paths with rounded fillets", () => {
      const route = calculateOrthogonalRoute({ x: 10, y: 10 }, { x: 100, y: 100 });
      expect(route.length).toBeGreaterThanOrEqual(3);

      const svgPath = generateSvgWirePath(route, 8);
      expect(svgPath).toContain("M 10 10");
      expect(svgPath).toContain("Q"); // Contains quadratic bezier fillet
      expect(svgPath).toContain("100 100");
    });
  });

  describe("4. Component Architecture", () => {
    it("registers all required hardware components", () => {
      expect(HARDWARE_COMPONENT_REGISTRY["resistor"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["led"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["ultrasonic"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["servo"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["lcd-16x2"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["tm1637"]).toBeDefined();
      expect(HARDWARE_COMPONENT_REGISTRY["potentiometer"]).toBeDefined();
    });

    it("filters components by category", () => {
      const sensors = getComponentsByCategory("sensor");
      expect(sensors.length).toBeGreaterThanOrEqual(3);
      expect(sensors.some((s) => s.type === "ultrasonic")).toBe(true);
      expect(sensors.some((s) => s.type === "dht11")).toBe(true);

      const actuators = getComponentsByCategory("actuator");
      expect(actuators.some((a) => a.type === "servo")).toBe(true);
      expect(actuators.some((a) => a.type === "dc-motor")).toBe(true);
    });

    it("solves ultrasonic sensor physics (time-of-flight echo calculation)", () => {
      const ultrasonic = getComponentDescriptor("ultrasonic");
      expect(ultrasonic?.solveBehavior).toBeDefined();

      const state = ultrasonic!.solveBehavior!({ distance: 50 }, {});
      expect(state.isActive).toBe(true);
      expect(state.statePayload?.distanceCm).toBe(50);
      // 50cm * 58.2us = 2910us
      expect(state.statePayload?.echoPulseWidthUs).toBe(2910);
    });
  });
});
