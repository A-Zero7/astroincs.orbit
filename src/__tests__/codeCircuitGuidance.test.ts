import { describe, it, expect } from "vitest";
import type { CircuitComponent, CircuitConnection } from "../core/types/circuit";
import { solveCircuit } from "../core/simulation/circuitSimulationEngine";
import {
  analyzeFirmwarePinUsage,
  buildCodeAwareAssemblySteps,
  analyzeCodeWiringIssues,
} from "../core/circuit/codeCircuitGuidance";

function makeComp(
  id: string,
  type: string,
  name: string,
  properties: Record<string, string | number | boolean> = {}
): CircuitComponent {
  return { id, type, name, x: 0, y: 0, rotation: 0, properties };
}

function makeWire(
  id: string,
  fromComp: string,
  fromPin: string,
  toComp: string,
  toPin: string
): CircuitConnection {
  return {
    id,
    from: { componentId: fromComp, pinId: fromPin },
    to: { componentId: toComp, pinId: toPin },
  };
}

describe("Code-Synchronized Assembly Guide & Error Guidance", () => {
  it("extracts pin declarations, modes, and peripherals from Arduino C++ code", () => {
    const code = `
      #define BUZZER_PIN 8
      const int ledPin = 13;
      const int potPin = A0;
      const int trigPin = 10;
      const int echoPin = 11;
      Servo armServo;
      LiquidCrystal lcd(12, 7, 5, 4, 3, 2);

      void setup() {
        pinMode(ledPin, OUTPUT);
        pinMode(trigPin, OUTPUT);
        pinMode(echoPin, INPUT);
        armServo.attach(9);
        Wire.begin();
      }
      void loop() {
        int val = analogRead(potPin);
        digitalWrite(ledPin, HIGH);
        tone(BUZZER_PIN, 440);
        pulseIn(echoPin, HIGH);
      }
    `;

    const analysis = analyzeFirmwarePinUsage(code);
    expect(analysis.hasCode).toBe(true);
    expect(analysis.assignmentsByPin.get("D13")?.primaryRole).toBe("led");
    expect(analysis.assignmentsByPin.get("D8")?.primaryRole).toBe("buzzer");
    expect(analysis.assignmentsByPin.get("A0")?.primaryRole).toBe("potentiometer");
    expect(analysis.assignmentsByPin.get("D10")?.primaryRole).toBe("ultrasonic-trig");
    expect(analysis.assignmentsByPin.get("D11")?.primaryRole).toBe("ultrasonic-echo");
    expect(analysis.assignmentsByPin.get("D9")?.primaryRole).toBe("servo");
    expect(analysis.lcdPins).toEqual({
      rs: "D12",
      e: "D7",
      db4: "D5",
      db5: "D4",
      db6: "D3",
      db7: "D2",
    });
    expect(analysis.usesI2c).toBe(true);
  });

  it("auto-suggests component pins from code and verifies breadboard + resistor paths as matched", () => {
    const board = makeComp("mcu", "astronics-alpha", "Astronics Alpha");
    const bb = makeComp("bb", "breadboard", "Half Breadboard");
    const res = makeComp("r1", "resistor", "Resistor 220", { resistance: 220 });
    const led = makeComp("led1", "led", "Red LED", { color: "red" });
    const servo = makeComp("srv1", "servo", "SG90 Servo");

    const code = `
      const int ledPin = 12;
      const int servoPin = 9;
      void setup() {
        pinMode(ledPin, OUTPUT);
        pinMode(servoPin, OUTPUT);
      }
      void loop() {
        digitalWrite(ledPin, HIGH);
        analogWrite(servoPin, 90);
      }
    `;

    // Wire LED anode through breadboard row 5 and resistor to D12; cathode to GND
    // Wire Servo signal to D9, VCC to 5V, GND to GND
    const connections: CircuitConnection[] = [
      makeWire("w1", "mcu", "D12", "r1", "pin1"),
      makeWire("w2", "r1", "pin2", "bb", "a5"),
      makeWire("w3", "bb", "e5", "led1", "anode"),
      makeWire("w4", "led1", "cathode", "mcu", "GND_BOT"),
      makeWire("w5", "mcu", "D9", "srv1", "signal"),
      makeWire("w6", "mcu", "5V", "srv1", "vcc"),
      makeWire("w7", "mcu", "GND", "srv1", "gnd"),
    ];

    const steps = buildCodeAwareAssemblySteps([board, bb, res, led, servo], connections, code);
    const ledStep = steps.find((s) => s.componentId === "led1");
    const servoStep = steps.find((s) => s.componentId === "srv1");

    expect(ledStep).toBeDefined();
    expect(ledStep?.status).toBe("matched");
    expect(ledStep?.pinSuggestions?.find((p) => p.componentPin === "anode")).toMatchObject({
      suggestedTarget: "D12",
      actualTarget: "D12",
      status: "matched",
    });

    expect(servoStep).toBeDefined();
    expect(servoStep?.status).toBe("matched");
    expect(servoStep?.pinSuggestions?.find((p) => p.componentPin === "signal")).toMatchObject({
      suggestedTarget: "D9",
      actualTarget: "D9",
      status: "matched",
    });

    const issues = analyzeCodeWiringIssues([board, bb, res, led, servo], connections, code);
    expect(issues).toHaveLength(0);
  });

  it("auto-suggests the new code pin dynamically when user edits the code pin before rewiring", () => {
    const board = makeComp("mcu", "astronics-alpha", "Astronics Alpha");
    const led = makeComp("led1", "led", "LED");
    const code = `
      const int ledPin = 7;
      void setup() { pinMode(ledPin, OUTPUT); }
      void loop() { digitalWrite(ledPin, HIGH); }
    `;

    // Unwired LED placed on canvas while sketch assigns pin 7
    const steps = buildCodeAwareAssemblySteps([board, led], [], code);
    const ledStep = steps.find((s) => s.componentId === "led1");
    expect(ledStep?.status).toBe("pending");
    expect(ledStep?.pinSuggestions?.find((p) => p.componentPin === "anode")).toMatchObject({
      suggestedTarget: "D7",
      status: "missing",
    });
  });

  it("detects wrong MCU pin wiring vs code while keeping existing electrical validation intact", () => {
    const board = makeComp("mcu", "astronics-alpha", "Astronics Alpha");
    const led = makeComp("led1", "led", "LED 1", { color: "red" });

    // Code expects LED on D13, but user wired LED anode straight to D8 without a resistor!
    const code = `
      const int ledPin = 13;
      void setup() { pinMode(ledPin, OUTPUT); }
      void loop() { digitalWrite(ledPin, HIGH); }
    `;
    const connections: CircuitConnection[] = [
      makeWire("w1", "mcu", "D8", "led1", "anode"),
      makeWire("w2", "led1", "cathode", "mcu", "GND"),
    ];

    const electricalState = solveCircuit([board, led], connections, {}, true, { D8: true });
    const codeIssues = analyzeCodeWiringIssues([board, led], connections, code);
    const mergedIssues = [...electricalState.issues, ...codeIssues];

    // Existing electrical solver issue (LED powered without resistor / current hazard) must remain
    expect(electricalState.issues.length).toBeGreaterThan(0);

    // Code mismatch warning must be emitted and name both D8 (actual) and D13 (expected)
    const mismatchIssue = codeIssues.find((i) => i.id.startsWith("code-pin-mismatch-led1"));
    expect(mismatchIssue).toBeDefined();
    expect(mismatchIssue?.message).toContain("D8");
    expect(mismatchIssue?.message).toContain("D13");
    expect(mismatchIssue?.componentIds).toContain("led1");

    // Combined list preserves electrical issues and adds code mismatch guidance
    expect(mergedIssues.length).toBe(electricalState.issues.length + codeIssues.length);

    // Assembly Guide also reflects the mismatch visually
    const steps = buildCodeAwareAssemblySteps([board, led], connections, code);
    const ledStep = steps.find((s) => s.componentId === "led1");
    expect(ledStep?.status).toBe("mismatch");
    expect(ledStep?.pinSuggestions?.find((p) => p.componentPin === "anode")).toMatchObject({
      suggestedTarget: "D13",
      actualTarget: "D8",
      status: "mismatch",
    });
  });

  it("detects swapped Ultrasonic TRIG/ECHO pins and analog/digital pin mismatches", () => {
    const board = makeComp("mcu", "astronics-alpha", "Astronics Alpha");
    const us = makeComp("us1", "ultrasonic", "HC-SR04");
    const pot = makeComp("pot1", "potentiometer", "Potentiometer");

    const code = `
      const int trigPin = 10;
      const int echoPin = 11;
      const int potPin = A0;
      void setup() {
        pinMode(trigPin, OUTPUT);
        pinMode(echoPin, INPUT);
      }
      void loop() {
        int raw = analogRead(potPin);
      }
    `;

    // Intentionally swap TRIG (D11) and ECHO (D10), and wire pot wiper to digital D4
    const connections: CircuitConnection[] = [
      makeWire("w1", "mcu", "5V", "us1", "vcc"),
      makeWire("w2", "mcu", "GND", "us1", "gnd"),
      makeWire("w3", "mcu", "D11", "us1", "trig"),
      makeWire("w4", "mcu", "D10", "us1", "echo"),
      makeWire("w5", "mcu", "5V", "pot1", "terminal1"),
      makeWire("w6", "mcu", "GND", "pot1", "terminal2"),
      makeWire("w7", "mcu", "D4", "pot1", "wiper"),
    ];

    const issues = analyzeCodeWiringIssues([board, us, pot], connections, code);
    const trigIssue = issues.find((i) => i.id === "code-pin-mismatch-us1-trig");
    const echoIssue = issues.find((i) => i.id === "code-pin-mismatch-us1-echo");
    const potIssue = issues.find((i) => i.id === "code-pin-mismatch-pot1-wiper");

    expect(trigIssue).toBeDefined();
    expect(trigIssue?.message).toContain("D11");
    expect(trigIssue?.message).toContain("D10");

    expect(echoIssue).toBeDefined();
    expect(echoIssue?.message).toContain("D10");
    expect(echoIssue?.message).toContain("D11");

    expect(potIssue).toBeDefined();
    expect(potIssue?.message).toContain("D4");
    expect(potIssue?.message).toContain("A0");
  });

  it("detects I2C OLED SDA/SCL swapped or wired to wrong pins", () => {
    const board = makeComp("mcu", "astronics-alpha", "Astronics Alpha");
    const oled = makeComp("oled1", "oled", "OLED Display");
    const code = `
      #include <Wire.h>
      void setup() { Wire.begin(); }
      void loop() {}
    `;

    const swappedConnections: CircuitConnection[] = [
      makeWire("w1", "mcu", "5V", "oled1", "vcc"),
      makeWire("w2", "mcu", "GND", "oled1", "gnd"),
      makeWire("w3", "mcu", "SCL", "oled1", "sda"),
      makeWire("w4", "mcu", "SDA", "oled1", "scl"),
    ];

    const swappedIssues = analyzeCodeWiringIssues([board, oled], swappedConnections, code);
    expect(swappedIssues.some((i) => i.id === "code-pin-mismatch-oled1-sda")).toBe(true);
    expect(swappedIssues.some((i) => i.id === "code-pin-mismatch-oled1-scl")).toBe(true);

    const validConnections: CircuitConnection[] = [
      makeWire("w1", "mcu", "5V", "oled1", "vcc"),
      makeWire("w2", "mcu", "GND", "oled1", "gnd"),
      makeWire("w3", "mcu", "A4", "oled1", "sda"),
      makeWire("w4", "mcu", "A5", "oled1", "scl"),
    ];

    const validIssues = analyzeCodeWiringIssues([board, oled], validConnections, code);
    expect(validIssues).toHaveLength(0);
  });
});
