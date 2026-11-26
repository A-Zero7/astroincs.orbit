import { describe, it, expect } from "vitest";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

describe("LED Burst Overcurrent Simulation (<220Ω or missing resistor)", () => {
  const alphaBoard: CircuitComponent = {
    id: "alpha-1",
    type: "astronics-alpha",
    name: "Astronics Alpha",
    x: 100,
    y: 100,
    rotation: 0,
    properties: {},
  };

  it("bursts an LED with NO resistor connected across 5V and GND", () => {
    const testLed: CircuitComponent = {
      id: "led-test",
      type: "led",
      name: "Test LED",
      x: 350,
      y: 100,
      rotation: 0,
      properties: { color: "red" },
    };

    const connections: CircuitConnection[] = [
      {
        id: "w1",
        from: { componentId: "alpha-1", pinId: "5V" },
        to: { componentId: "led-test", pinId: "anode" },
        color: "#ef4444",
      },
      {
        id: "w2",
        from: { componentId: "led-test", pinId: "cathode" },
        to: { componentId: "alpha-1", pinId: "GND" },
        color: "#0f172a",
      },
    ];

    const simState = solveCircuit([alphaBoard, testLed], connections, {}, true);

    expect(simState.burstLeds.has("led-test")).toBe(true);
    expect(simState.burstLedReasons["led-test"]).toBe("NO RESISTOR");
    expect(simState.activeLeds.has("led-test")).toBe(false);

    const burstHazard = simState.issues.find((i) => i.id === "led-burst-led-test");
    expect(burstHazard).toBeDefined();
    expect(burstHazard?.type).toBe("hazard");
  });

  it("bursts an LED when series resistance is below 220Ω (e.g. 100Ω)", () => {
    const testLed: CircuitComponent = {
      id: "led-test-100",
      type: "led",
      name: "Test LED 100",
      x: 350,
      y: 100,
      rotation: 0,
      properties: { color: "blue" },
    };

    const lowResistor: CircuitComponent = {
      id: "res-100",
      type: "resistor",
      name: "100Ω Resistor",
      x: 250,
      y: 100,
      rotation: 0,
      properties: { resistance: 100 },
    };

    const connections: CircuitConnection[] = [
      {
        id: "w1",
        from: { componentId: "alpha-1", pinId: "5V" },
        to: { componentId: "res-100", pinId: "pin1" },
        color: "#ef4444",
      },
      {
        id: "w2",
        from: { componentId: "res-100", pinId: "pin2" },
        to: { componentId: "led-test-100", pinId: "anode" },
        color: "#3b82f6",
      },
      {
        id: "w3",
        from: { componentId: "led-test-100", pinId: "cathode" },
        to: { componentId: "alpha-1", pinId: "GND" },
        color: "#0f172a",
      },
    ];

    const simState = solveCircuit([alphaBoard, testLed, lowResistor], connections, {}, true);

    expect(simState.burstLeds.has("led-test-100")).toBe(true);
    expect(simState.burstLedReasons["led-test-100"]).toBe("100Ω (<220Ω)");
    expect(simState.activeLeds.has("led-test-100")).toBe(false);
  });

  it("safely illuminates an LED when series resistance is in safe range (220Ω to 1000Ω)", () => {
    const testLed: CircuitComponent = {
      id: "led-safe",
      type: "led",
      name: "Safe LED",
      x: 350,
      y: 100,
      rotation: 0,
      properties: { color: "green" },
    };

    const safeResistor: CircuitComponent = {
      id: "res-220",
      type: "resistor",
      name: "220Ω Resistor",
      x: 250,
      y: 100,
      rotation: 0,
      properties: { resistance: 220 },
    };

    const connections: CircuitConnection[] = [
      {
        id: "w1",
        from: { componentId: "alpha-1", pinId: "5V" },
        to: { componentId: "res-220", pinId: "pin1" },
        color: "#ef4444",
      },
      {
        id: "w2",
        from: { componentId: "res-220", pinId: "pin2" },
        to: { componentId: "led-safe", pinId: "anode" },
        color: "#22c55e",
      },
      {
        id: "w3",
        from: { componentId: "led-safe", pinId: "cathode" },
        to: { componentId: "alpha-1", pinId: "GND" },
        color: "#0f172a",
      },
    ];

    const simState = solveCircuit([alphaBoard, testLed, safeResistor], connections, {}, true);

    expect(simState.burstLeds.has("led-safe")).toBe(false);
    expect(simState.activeLeds.has("led-safe")).toBe(true);
  });

  it("bursts an RGB LED if common cathode channel is powered without series resistance", () => {
    const rgbLed: CircuitComponent = {
      id: "rgb-test",
      type: "rgb-led",
      name: "RGB LED",
      x: 350,
      y: 100,
      rotation: 0,
      properties: { commonType: "cathode" },
    };

    const connections: CircuitConnection[] = [
      {
        id: "w1",
        from: { componentId: "alpha-1", pinId: "5V" },
        to: { componentId: "rgb-test", pinId: "red" },
        color: "#ef4444",
      },
      {
        id: "w2",
        from: { componentId: "rgb-test", pinId: "common" },
        to: { componentId: "alpha-1", pinId: "GND" },
        color: "#0f172a",
      },
    ];

    const simState = solveCircuit([alphaBoard, rgbLed], connections, {}, true);

    expect(simState.burstLeds.has("rgb-test")).toBe(true);
    expect(simState.burstLedReasons["rgb-test"]).toBe("NO RESISTOR");
  });
});
