import { describe, it, expect } from "vitest";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

describe("Pushbutton Single-Button Toggle Behavior", () => {
  // Helper mirroring ComponentInspector's pushbutton single-button toggle state
  function computePushButtonButtonState(
    componentId: string,
    buttonStates: Record<string, boolean>,
    properties: Record<string, unknown>
  ) {
    const isPressed = Boolean(
      buttonStates?.[componentId] ||
      properties["isPressed"] ||
      properties["pressed"] ||
      properties["state"] === "pressed" ||
      properties["state"] === "on"
    );

    return {
      isPressed,
      label: isPressed ? "Pressed" : "Released",
      position: isPressed ? "on" : "off",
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

  const pushButton: CircuitComponent = {
    id: "btn-1",
    type: "push-button",
    name: "Pushbutton",
    x: 300,
    y: 100,
    rotation: 0,
    properties: {},
  };

  const testLed: CircuitComponent = {
    id: "led-1",
    type: "led",
    name: "Indicator LED",
    x: 500,
    y: 100,
    rotation: 0,
    properties: { color: "blue" },
  };

  const testResistor: CircuitComponent = {
    id: "res-1",
    type: "resistor",
    name: "220Ω Resistor",
    x: 500,
    y: 150,
    rotation: 0,
    properties: { resistance: 220 },
  };

  // 5V -> btn-1 (pin1a).
  // btn-1 (pin2a) -> led-1 (anode).
  // led-1 (cathode) -> res-1 (pin1).
  // res-1 (pin2) -> alpha-core (GND).
  const connections: CircuitConnection[] = [
    { id: "c1", from: { componentId: "alpha-core", pinId: "5V" }, to: { componentId: "btn-1", pinId: "pin1a" }, color: "#ef4444" },
    { id: "c2", from: { componentId: "btn-1", pinId: "pin2a" }, to: { componentId: "led-1", pinId: "anode" }, color: "#f59e0b" },
    { id: "c3", from: { componentId: "led-1", pinId: "cathode" }, to: { componentId: "res-1", pinId: "pin1" }, color: "#10b981" },
    { id: "c4", from: { componentId: "res-1", pinId: "pin2" }, to: { componentId: "alpha-core", pinId: "GND" }, color: "#1e293b" },
  ];

  it("initially shows 'Released' and button is in OFF position", () => {
    const state = computePushButtonButtonState("btn-1", {}, {});
    expect(state.isPressed).toBe(false);
    expect(state.label).toBe("Released");
    expect(state.position).toBe("off");

    // Circuit contact is open: LED is unpowered / off
    const simState = solveCircuit([alphaBoard, pushButton, testLed, testResistor], connections, {}, true);
    expect(simState.activeLeds.has("led-1")).toBe(false);
  });

  it("when clicked once, shows 'Pressed' and turns button to ON position (contact closed)", () => {
    // Button clicked into ON / Pressed state
    const buttonStates = { "btn-1": true };
    const properties = { state: "pressed", isPressed: true };

    const state = computePushButtonButtonState("btn-1", buttonStates, properties);
    expect(state.isPressed).toBe(true);
    expect(state.label).toBe("Pressed");
    expect(state.position).toBe("on");

    // Circuit contact is closed: 5V flows through button to LED, LED is active
    const btnPressed = { ...pushButton, properties };
    const simState = solveCircuit([alphaBoard, btnPressed, testLed, testResistor], connections, buttonStates, true);
    expect(simState.activeLeds.has("led-1")).toBe(true);
  });

  it("when clicked again, shows 'Released' and turns button back to OFF position (contact open)", () => {
    // Button toggled back to OFF / Released state
    const buttonStates = { "btn-1": false };
    const properties = { state: "released", isPressed: false };

    const state = computePushButtonButtonState("btn-1", buttonStates, properties);
    expect(state.isPressed).toBe(false);
    expect(state.label).toBe("Released");
    expect(state.position).toBe("off");

    // Circuit contact is open again: LED turns off
    const btnReleased = { ...pushButton, properties };
    const simState = solveCircuit([alphaBoard, btnReleased, testLed, testResistor], connections, buttonStates, true);
    expect(simState.activeLeds.has("led-1")).toBe(false);
  });
});

