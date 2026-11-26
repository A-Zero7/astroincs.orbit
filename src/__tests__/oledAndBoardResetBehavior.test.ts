import { describe, it, expect } from "vitest";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import { OledVisual } from "../components/circuit/ComponentVisuals";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";

describe("OLED Power & Board Reset Behavior", () => {
  const alphaBoard: CircuitComponent = {
    id: "alpha-1",
    type: "astronics-alpha",
    name: "Astronics Alpha",
    x: 100,
    y: 100,
    rotation: 0,
    properties: {},
  };

  const oledDisplay: CircuitComponent = {
    id: "oled-1",
    type: "oled",
    name: "0.96 OLED Display",
    x: 500,
    y: 100,
    rotation: 0,
    properties: {
      textRow1: "Default Text",
      textColor: "cyan",
    },
  };

  const led5v: CircuitComponent = {
    id: "led-5v",
    type: "led",
    name: "5V Power Rail LED",
    x: 400,
    y: 100,
    rotation: 0,
    properties: { color: "green" },
  };

  const resistor5v: CircuitComponent = {
    id: "resistor-5v",
    type: "resistor",
    name: "220Ω Resistor",
    x: 400,
    y: 150,
    rotation: 0,
    properties: { resistance: 220 },
  };

  const ledD13: CircuitComponent = {
    id: "led-d13",
    type: "led",
    name: "GPIO D13 LED",
    x: 400,
    y: 250,
    rotation: 0,
    properties: { color: "red" },
  };

  const resistorD13: CircuitComponent = {
    id: "resistor-d13",
    type: "resistor",
    name: "220Ω Resistor D13",
    x: 400,
    y: 300,
    rotation: 0,
    properties: { resistance: 220 },
  };

  const servoD9: CircuitComponent = {
    id: "servo-d9",
    type: "servo",
    name: "SG90 Micro Servo",
    x: 400,
    y: 400,
    rotation: 0,
    properties: {},
  };

  const components: CircuitComponent[] = [
    alphaBoard,
    oledDisplay,
    led5v,
    resistor5v,
    ledD13,
    resistorD13,
    servoD9,
  ];

  // Connections:
  // 1. OLED to 5V, GND, SCL, SDA
  // 2. LED 5V: 5V -> Anode, Cathode -> Resistor pin1, Resistor pin2 -> GND
  // 3. LED D13: D13 -> Anode, Cathode -> Resistor pin1, Resistor pin2 -> GND
  // 4. Servo D9: VCC -> 5V, GND -> GND, Signal -> D9
  const connections: CircuitConnection[] = [
    // OLED connections
    { id: "c-oled-vcc", from: { componentId: "alpha-1", pinId: "5V" }, to: { componentId: "oled-1", pinId: "vcc" }, color: "#ef4444" },
    { id: "c-oled-gnd", from: { componentId: "alpha-1", pinId: "GND" }, to: { componentId: "oled-1", pinId: "gnd" }, color: "#1e293b" },
    { id: "c-oled-scl", from: { componentId: "alpha-1", pinId: "SCL" }, to: { componentId: "oled-1", pinId: "scl" }, color: "#a855f7" },
    { id: "c-oled-sda", from: { componentId: "alpha-1", pinId: "SDA" }, to: { componentId: "oled-1", pinId: "sda" }, color: "#06b6d4" },

    // 5V LED branch
    { id: "c-5v-led", from: { componentId: "alpha-1", pinId: "5V" }, to: { componentId: "led-5v", pinId: "anode" }, color: "#ef4444" },
    { id: "c-5v-res", from: { componentId: "led-5v", pinId: "cathode" }, to: { componentId: "resistor-5v", pinId: "pin1" }, color: "#10b981" },
    { id: "c-5v-gnd", from: { componentId: "resistor-5v", pinId: "pin2" }, to: { componentId: "alpha-1", pinId: "GND" }, color: "#1e293b" },

    // D13 GPIO LED branch
    { id: "c-d13-led", from: { componentId: "alpha-1", pinId: "D13" }, to: { componentId: "led-d13", pinId: "anode" }, color: "#f59e0b" },
    { id: "c-d13-res", from: { componentId: "led-d13", pinId: "cathode" }, to: { componentId: "resistor-d13", pinId: "pin1" }, color: "#10b981" },
    { id: "c-d13-gnd", from: { componentId: "resistor-d13", pinId: "pin2" }, to: { componentId: "alpha-1", pinId: "GND" }, color: "#1e293b" },

    // Servo D9 branch
    { id: "c-srv-vcc", from: { componentId: "alpha-1", pinId: "5V" }, to: { componentId: "servo-d9", pinId: "vcc" }, color: "#ef4444" },
    { id: "c-srv-gnd", from: { componentId: "alpha-1", pinId: "GND" }, to: { componentId: "servo-d9", pinId: "gnd" }, color: "#1e293b" },
    { id: "c-srv-sig", from: { componentId: "alpha-1", pinId: "D9" }, to: { componentId: "servo-d9", pinId: "signal" }, color: "#f97316" },
  ];

  it("turns OFF OLED display when USB power cable is pulled out (isSimulating = false)", () => {
    // When USB power cable is disconnected / retracted, simulation is off
    const state = solveCircuit(components, connections, {}, false, { D13: true }, { D9: 90 }, { row1: "Live Data", row2: "Online" });

    // OLED display must not be active
    expect(state.activeLcds.has("oled-1")).toBe(false);
    // All components should be inactive when USB power is disconnected
    expect(state.activeLeds.size).toBe(0);
    expect(state.activeServos.size).toBe(0);
  });

  it("when boards code is reset, only 5V and GND connected components work, and code-driven GPIO components stop", () => {
    // When the board's code is reset:
    // isSimulating is true (power rails 5V, 3.3V, GND stay powered)
    // mcuPinStates = {} (GPIO pins output 0V)
    // mcuPwmValues = {} (PWM outputs 0)
    // mcuLcdText = undefined (no I2C code data)
    const resetState = solveCircuit(
      components,
      connections,
      {},
      true, // isSimulating remains active (USB cable connected delivering 5V/GND)
      {},   // mcuPinStates reset to blank
      {},   // mcuPwmValues reset to blank
      undefined // mcuLcdText cleared
    );

    // 1. The 5V rail LED MUST WORK (active)
    expect(resetState.activeLeds.has("led-5v")).toBe(true);

    // 2. The D13 GPIO LED MUST STOP WORKING (inactive)
    expect(resetState.activeLeds.has("led-d13")).toBe(false);

    // 3. The Servo motor on D9 MUST STOP WORKING (inactive, not sweeping)
    expect(resetState.activeServos.has("servo-d9")).toBe(false);

    // 4. The OLED display MUST STOP WORKING (inactive, blank and pitch black screen)
    expect(resetState.activeLcds.has("oled-1")).toBe(false);
    expect(resetState.lcdOutputs["oled-1"]).toBeUndefined();
  });

  it("when firmware is running and transmitting, GPIO components and OLED display work", () => {
    // Simulation active with firmware driving D13, PWM on D9, and telemetry on OLED
    const runningState = solveCircuit(
      components,
      connections,
      {},
      true,
      { D13: true },
      { D9: 120 },
      { row1: "Temp: 24.5 C", row2: "Hum: 50%" }
    );

    // Both 5V and D13 LEDs are glowing
    expect(runningState.activeLeds.has("led-5v")).toBe(true);
    expect(runningState.activeLeds.has("led-d13")).toBe(true);

    // Servo is active and positioned at 120 degrees
    expect(runningState.activeServos.has("servo-d9")).toBe(true);
    expect(runningState.servoAngles["servo-d9"]).toBe(120);

    // OLED display is active and shows the telemetry text
    expect(runningState.activeLcds.has("oled-1")).toBe(true);
    expect(runningState.lcdOutputs["oled-1"]?.row1).toBe("Temp: 24.5 C");
    expect(runningState.lcdOutputs["oled-1"]?.row2).toBe("Hum: 50%");
  });

  it("OLED without I2C wiring does not activate even when powered", () => {
    // OLED with only VCC and GND, without SCL and SDA
    const powerOnlyConnections: CircuitConnection[] = [
      { id: "c-oled-vcc", from: { componentId: "alpha-1", pinId: "5V" }, to: { componentId: "oled-1", pinId: "vcc" }, color: "#ef4444" },
      { id: "c-oled-gnd", from: { componentId: "alpha-1", pinId: "GND" }, to: { componentId: "oled-1", pinId: "gnd" }, color: "#1e293b" },
    ];

    const state = solveCircuit(
      [alphaBoard, oledDisplay],
      powerOnlyConnections,
      {},
      true,
      {},
      {},
      { row1: "Test", row2: "Test" }
    );

    // Because I2C lines are not connected, OLED screen remains blank and black
    expect(state.activeLcds.has("oled-1")).toBe(false);
  });

  it("OledVisual component renders pitch black screen without standby text when isActive is false", () => {
    const vdom = OledVisual({
      component: oledDisplay,
      onPinClick: () => {},
      isActive: false,
    });

    expect(vdom).toBeDefined();
    const svgEl = vdom.props.children;
    const allChildren = Array.isArray(svgEl.props.children) ? svgEl.props.children : [svgEl.props.children];

    // Find the 142x84 OLED screen rect
    const screenRect = allChildren.find(
      (c: any) => c && c.type === "rect" && c.props.width === "142"
    );
    expect(screenRect).toBeDefined();
    // The fill must be solid pitch black (#000000)
    expect(screenRect.props.fill).toBe("#000000");

    // Standby text must NOT exist
    const hasStandbyText = allChildren.some(
      (c: any) => c && JSON.stringify(c).includes("OLED STANDBY")
    );
    expect(hasStandbyText).toBe(false);
  });
});
