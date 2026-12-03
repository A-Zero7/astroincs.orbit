import { describe, expect, it } from "vitest";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

function makeAllUnwiredComponents(): CircuitComponent[] {
  return [
    { id: "alpha-1", type: "astronics-alpha", name: "Alpha", x: 100, y: 100, rotation: 0, properties: {} },
    { id: "bat-1", type: "battery-9v", name: "9V", x: 50, y: 100, rotation: 0, properties: { voltage: 9 } },
    { id: "led-1", type: "led", name: "LED", x: 300, y: 100, rotation: 0, properties: { color: "red" } },
    { id: "rgb-1", type: "rgb-led", name: "RGB", x: 360, y: 100, rotation: 0, properties: {} },
    { id: "servo-1", type: "servo", name: "Servo", x: 420, y: 100, rotation: 0, properties: { angle: 120 } },
    { id: "motor-1", type: "dc-motor", name: "Motor", x: 500, y: 100, rotation: 0, properties: {} },
    { id: "buzzer-1", type: "buzzer", name: "Buzzer", x: 580, y: 100, rotation: 0, properties: { isPlaying: true } },
    { id: "us-1", type: "ultrasonic", name: "Ultrasonic", x: 640, y: 100, rotation: 0, properties: { distance: 45 } },
    { id: "pir-1", type: "pir-sensor", name: "PIR", x: 740, y: 100, rotation: 0, properties: { motionDetected: true } },
    { id: "dht-1", type: "dht11", name: "DHT11", x: 820, y: 100, rotation: 0, properties: {} },
    { id: "ldr-1", type: "photoresistor", name: "LDR", x: 890, y: 100, rotation: 0, properties: {} },
    { id: "lcd-1", type: "lcd-16x2", name: "LCD", x: 300, y: 260, rotation: 0, properties: { textRow1: "Hello", textRow2: "World" } },
    { id: "oled-1", type: "oled", name: "OLED", x: 500, y: 260, rotation: 0, properties: { textRow1: "Hello" } },
    { id: "tm-1", type: "tm1637", name: "TM1637", x: 680, y: 260, rotation: 0, properties: { displayText: "12:00" } },
  ];
}

describe("Unwired vs Connected Component Animation Gating", () => {
  it("keeps ALL components inactive when zero wires are connected even during simulation", () => {
    const components = makeAllUnwiredComponents();
    const state = solveCircuit(
      components,
      [],
      {},
      true,
      { D13: true, "13": true, D9: true },
      { D9: 120, "9": 120 },
      { row1: "LIVE", row2: "DATA" },
      {},
      {},
      { clkPin: "D2", dioPin: "D3", segments: [0x3f, 0x06, 0x5b, 0x4f], colon: true, brightness: 7, text: "01:23" },
      {}
    );

    expect(state.activeLeds.size).toBe(0);
    expect(state.activeServos.size).toBe(0);
    expect(state.activeMotors.size).toBe(0);
    expect(state.activeBuzzers.size).toBe(0);
    expect(state.activeSensors.size).toBe(0);
    expect(state.activeLcds.size).toBe(0);
    expect(state.activeTransistors.size).toBe(0);
    expect(state.activeDiodes.size).toBe(0);
    expect(state.rgbLedChannels["rgb-1"]).toEqual({ red: false, green: false, blue: false });
    expect(state.servoAngles["servo-1"]).toBeUndefined();
    expect(state.tm1637Outputs["tm-1"]).toBeUndefined();
  });

  it("keeps RGB LED off when simulation stops or series resistor is missing", () => {
    const components = makeAllUnwiredComponents();
    const wiresNoResistor: CircuitConnection[] = [
      { id: "w1", from: { componentId: "rgb-1", pinId: "common" }, to: { componentId: "alpha-1", pinId: "GND_BOT" }, color: "#000" },
      { id: "w2", from: { componentId: "rgb-1", pinId: "red" }, to: { componentId: "alpha-1", pinId: "5V" }, color: "#f00" },
    ];

    const stoppedState = solveCircuit(components, wiresNoResistor, {}, false);
    expect(stoppedState.rgbLedChannels["rgb-1"]).toEqual({ red: false, green: false, blue: false });

    const burstState = solveCircuit(components, wiresNoResistor, {}, true);
    expect(burstState.burstLeds.has("rgb-1")).toBe(true);
    expect(burstState.rgbLedChannels["rgb-1"]).toEqual({ red: false, green: false, blue: false });
  });

  it("activates battery-powered DC motor & buzzer ONLY when wired across supply + return", () => {
    const components = makeAllUnwiredComponents();
    const batteryWires: CircuitConnection[] = [
      { id: "m1", from: { componentId: "motor-1", pinId: "positive" }, to: { componentId: "bat-1", pinId: "positive" }, color: "#ef4444" },
      { id: "m2", from: { componentId: "motor-1", pinId: "negative" }, to: { componentId: "bat-1", pinId: "negative" }, color: "#111827" },
      { id: "b1", from: { componentId: "buzzer-1", pinId: "positive" }, to: { componentId: "bat-1", pinId: "positive" }, color: "#ef4444" },
      { id: "b2", from: { componentId: "buzzer-1", pinId: "negative" }, to: { componentId: "bat-1", pinId: "negative" }, color: "#111827" },
    ];

    const activeState = solveCircuit(components, batteryWires, {}, true);
    expect(activeState.activeMotors.has("motor-1")).toBe(true);
    expect(activeState.activeBuzzers.has("buzzer-1")).toBe(true);
    // Unwired components on same canvas still remain off
    expect(activeState.activeSensors.size).toBe(0);
    expect(activeState.activeServos.size).toBe(0);
    expect(activeState.activeLcds.size).toBe(0);

    // Turning simulation off stops everything
    const offState = solveCircuit(components, batteryWires, {}, false);
    expect(offState.activeMotors.size).toBe(0);
    expect(offState.activeBuzzers.size).toBe(0);
  });

  it("does not activate a servo wired to power only with an unconnected signal pin", () => {
    const components = makeAllUnwiredComponents();
    const powerOnlyWires: CircuitConnection[] = [
      { id: "s1", from: { componentId: "servo-1", pinId: "vcc" }, to: { componentId: "alpha-1", pinId: "5V" }, color: "#ef4444" },
      { id: "s2", from: { componentId: "servo-1", pinId: "gnd" }, to: { componentId: "alpha-1", pinId: "GND_BOT" }, color: "#111827" },
    ];

    const state = solveCircuit(components, powerOnlyWires, {}, true);
    expect(state.activeServos.has("servo-1")).toBe(false);
    expect(state.servoAngles["servo-1"]).toBeUndefined();
  });
});
