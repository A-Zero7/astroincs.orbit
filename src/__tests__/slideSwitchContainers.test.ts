import { describe, it, expect } from "vitest";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

describe("Slide Switch Two-Container Selection & Electrical Connectivity", () => {
  // Helper mirroring ComponentInspector's slide switch container logic
  function computeSlideSwitchContainerStates(rawState: unknown) {
    const s = String(rawState || "left").toLowerCase();
    const isRight = s === "right" || s === "on" || s === "terminal2";
    const isLeft = !isRight;

    return {
      leftActive: isLeft,
      rightActive: isRight,
      effectiveState: isRight ? "right" : "left",
      activeLabel: isRight ? "RIGHT" : "LEFT",
    };
  }

  const alphaBoard: CircuitComponent = {
    id: "alpha-core",
    type: "astronics-alpha",
    name: "Astronics Alpha",
    x: 100,
    y: 100,
    rotation: 0,
    properties: {},
  };

  const slideSwitch: CircuitComponent = {
    id: "sw-1",
    type: "slide-switch",
    name: "SPDT Slide Switch",
    x: 300,
    y: 100,
    rotation: 0,
    properties: { state: "left" },
  };

  const ledLeft: CircuitComponent = {
    id: "led-left",
    type: "led",
    name: "Left Terminal LED",
    x: 500,
    y: 100,
    rotation: 0,
    properties: { color: "red" },
  };

  const resistorLeft: CircuitComponent = {
    id: "res-left",
    type: "resistor",
    name: "220Ω Resistor Left",
    x: 500,
    y: 150,
    rotation: 0,
    properties: { resistance: 220 },
  };

  const ledRight: CircuitComponent = {
    id: "led-right",
    type: "led",
    name: "Right Terminal LED",
    x: 500,
    y: 250,
    rotation: 0,
    properties: { color: "green" },
  };

  const resistorRight: CircuitComponent = {
    id: "res-right",
    type: "resistor",
    name: "220Ω Resistor Right",
    x: 500,
    y: 300,
    rotation: 0,
    properties: { resistance: 220 },
  };

  // 5V connects to switch common.
  // Switch terminal1 (left) connects to ledLeft -> resistorLeft -> GND.
  // Switch terminal2 (right) connects to ledRight -> resistorRight -> GND.
  const connections: CircuitConnection[] = [
    { id: "c-pwr", from: { componentId: "alpha-core", pinId: "5V" }, to: { componentId: "sw-1", pinId: "common" }, color: "#ef4444" },

    // Left branch
    { id: "c-t1-led", from: { componentId: "sw-1", pinId: "terminal1" }, to: { componentId: "led-left", pinId: "anode" }, color: "#f59e0b" },
    { id: "c-t1-res", from: { componentId: "led-left", pinId: "cathode" }, to: { componentId: "res-left", pinId: "pin1" }, color: "#10b981" },
    { id: "c-t1-gnd", from: { componentId: "res-left", pinId: "pin2" }, to: { componentId: "alpha-core", pinId: "GND" }, color: "#1e293b" },

    // Right branch
    { id: "c-t2-led", from: { componentId: "sw-1", pinId: "terminal2" }, to: { componentId: "led-right", pinId: "anode" }, color: "#3b82f6" },
    { id: "c-t2-res", from: { componentId: "led-right", pinId: "cathode" }, to: { componentId: "res-right", pinId: "pin1" }, color: "#10b981" },
    { id: "c-t2-gnd", from: { componentId: "res-right", pinId: "pin2" }, to: { componentId: "alpha-core", pinId: "GND" }, color: "#1e293b" },
  ];

  it("activates Left container by default and powers Left terminal branch only", () => {
    const containerState = computeSlideSwitchContainerStates(undefined);
    expect(containerState.leftActive).toBe(true);
    expect(containerState.rightActive).toBe(false);
    expect(containerState.effectiveState).toBe("left");

    // Electrical simulation
    const swLeft = { ...slideSwitch, properties: { state: "left" } };
    const simState = solveCircuit([alphaBoard, swLeft, ledLeft, resistorLeft, ledRight, resistorRight], connections, {}, true);

    // Left branch LED is energized, right branch is open/off
    expect(simState.activeLeds.has("led-left")).toBe(true);
    expect(simState.activeLeds.has("led-right")).toBe(false);
  });

  it("activates Right container when selected and powers Right terminal branch only", () => {
    const containerState = computeSlideSwitchContainerStates("right");
    expect(containerState.leftActive).toBe(false);
    expect(containerState.rightActive).toBe(true);
    expect(containerState.effectiveState).toBe("right");

    // Electrical simulation
    const swRight = { ...slideSwitch, properties: { state: "right" } };
    const simState = solveCircuit([alphaBoard, swRight, ledLeft, resistorLeft, ledRight, resistorRight], connections, {}, true);

    // Right branch LED is energized, left branch is open/off
    expect(simState.activeLeds.has("led-left")).toBe(false);
    expect(simState.activeLeds.has("led-right")).toBe(true);
  });

  it("supports legacy 'off' as left and 'on' as right seamlessly", () => {
    const offState = computeSlideSwitchContainerStates("off");
    expect(offState.leftActive).toBe(true);
    expect(offState.rightActive).toBe(false);
    expect(offState.activeLabel).toBe("LEFT");

    const onState = computeSlideSwitchContainerStates("on");
    expect(onState.leftActive).toBe(false);
    expect(onState.rightActive).toBe(true);
    expect(onState.activeLabel).toBe("RIGHT");
  });
});
