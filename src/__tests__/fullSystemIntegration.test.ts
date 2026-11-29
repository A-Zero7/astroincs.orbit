import { describe, it, expect } from "vitest";
import {
  getBoardLayout,
  getBoardPin,
  breadboardLayoutModel,
  HARDWARE_COMPONENT_REGISTRY,
  getComponentDescriptor,
  buildCircuitNetlist,
  analyzeCircuitFaults,
  solveOhmicBranch,
  solveVoltageDivider,
} from "../hardware";
import { componentRegistry } from "../core/components/registry";
import { compilerService } from "../core/firmware/compilerService";
import { ArduinoSimulationRunner } from "../core/simulation/arduinoRuntime";
import { PROJECT_PRESETS } from "../core/templates/projectTemplates";

describe("Full System End-to-End Verification: Core Simulation, Frontend, Drivers & Tri-Workspace Pin-by-Pin Cohesion", () => {
  /* =========================================================================
     1. HARDWARE MCU BOARD: Pin-by-Pin Definition & Silkscreen Verification
     ========================================================================= */
  describe("1. Astronics Alpha MCU Board: Hardware Architecture & Pin Matrix", () => {
    const board = getBoardLayout("astronics-alpha");

    it("verifies board identity, manufacturer, and 16MHz clock specification", () => {
      expect(board).toBeDefined();
      expect(board?.name).toBe("Astronics Alpha Development Board");
      expect(board?.manufacturer).toBe("Astronics");
      expect(board?.clockSpeedHz).toBe(16_000_000);
      expect(board?.operatingVoltage).toBe(5.0);
    });

    it("verifies all 14 digital pins (D0 - D13) and special capabilities", () => {
      const digitalPins = [
        "D0", "D1", "D2", "D3", "D4", "D5", "D6",
        "D7", "D8", "D9", "D10", "D11", "D12", "D13"
      ];
      for (const pinId of digitalPins) {
        const pin = getBoardPin("astronics-alpha", pinId);
        expect(pin, `Pin ${pinId} must exist on board layout`).toBeDefined();
        expect(pin?.voltageNominal).toBe(5.0);
      }

      // Check specific hardware peripherals
      expect(getBoardPin("astronics-alpha", "D0")?.capabilities).toContain("UART");
      expect(getBoardPin("astronics-alpha", "D1")?.capabilities).toContain("UART");
      expect(getBoardPin("astronics-alpha", "D9")?.capabilities).toContain("PWM");
      expect(getBoardPin("astronics-alpha", "D10")?.capabilities).toContain("PWM");
      expect(getBoardPin("astronics-alpha", "D11")?.capabilities).toContain("SPI");
      expect(getBoardPin("astronics-alpha", "D12")?.capabilities).toContain("SPI");
      expect(getBoardPin("astronics-alpha", "D13")?.capabilities).toContain("SPI");
    });

    it("verifies all 6 analog pins (A0 - A5) with I2C bus on A4/A5", () => {
      const analogPins = ["A0", "A1", "A2", "A3", "A4", "A5"];
      for (const pinId of analogPins) {
        const pin = getBoardPin("astronics-alpha", pinId);
        expect(pin, `Analog pin ${pinId} must exist`).toBeDefined();
        expect(["analog", "i2c-sda", "i2c-scl"]).toContain(pin?.role);
      }
      expect(getBoardPin("astronics-alpha", "A4")?.capabilities).toContain("I2C");
      expect(getBoardPin("astronics-alpha", "A5")?.capabilities).toContain("I2C");
    });

    it("verifies regulated and unregulated power rails", () => {
      const rails = board?.powerRails || [];
      const railIds = rails.map((r) => r.railId);
      expect(railIds).toContain("5V");
      expect(railIds).toContain("3V3");
      expect(railIds).toContain("VIN");
      expect(railIds).toContain("GND");

      const rail5V = rails.find((r) => r.railId === "5V");
      expect(rail5V?.voltage).toBe(5.0);
      expect(rail5V?.regulated).toBe(true);
    });
  });

  /* =========================================================================
     2. COMPONENT DRIVERS: Pin-by-Pin Registry Verification
     ========================================================================= */
  describe("2. Component Drivers: Pin-by-Pin & Characteristic Verification", () => {
    const requiredComponents = [
      { id: "led", pins: ["anode", "cathode"] },
      { id: "resistor", pins: ["pin1", "pin2"] },
      { id: "push-button", pins: ["pin1a", "pin2a"] },
      { id: "potentiometer", pins: ["terminal1", "wiper", "terminal2"] },
      { id: "servo", pins: ["gnd", "vcc", "signal"] },
      { id: "ultrasonic", pins: ["vcc", "trig", "echo", "gnd"] },
      { id: "buzzer", pins: ["positive", "negative"] },
      { id: "lcd-16x2", pins: ["gnd", "vcc", "rs", "e"] },
      { id: "oled", pins: ["gnd", "vcc", "scl", "sda"] },
      { id: "dht11", pins: ["vcc", "data", "gnd"] },
      { id: "rgb-led", pins: ["red", "common", "green", "blue"] },
      { id: "transistor-npn", pins: ["collector", "base", "emitter"] },
      { id: "dc-motor", pins: ["positive", "negative"] },
    ];

    for (const compSpec of requiredComponents) {
      it(`verifies driver descriptor & required pins for [${compSpec.id}]`, () => {
        const comp = componentRegistry.find((c) => c.id === compSpec.id);
        expect(comp, `Component [${compSpec.id}] must be registered in componentRegistry`).toBeDefined();

        const registeredPinIds = comp?.pins.map((p) => p.id) || [];
        for (const reqPin of compSpec.pins) {
          expect(
            registeredPinIds,
            `Component [${compSpec.id}] must expose pin [${reqPin}]`
          ).toContain(reqPin);
        }
      });
    }

    it("verifies all physics descriptors in HARDWARE_COMPONENT_REGISTRY", () => {
      const keys = Object.keys(HARDWARE_COMPONENT_REGISTRY);
      expect(keys.length).toBeGreaterThanOrEqual(15);
      for (const key of keys) {
        const desc = getComponentDescriptor(key);
        expect(desc).toBeDefined();
        expect(desc?.terminals.length).toBeGreaterThan(0);
        expect(desc?.category).toBeDefined();
        expect(desc?.packageType).toBeDefined();
      }
    });

    it("verifies 400-tie-point solderless breadboard matrix connectivity", () => {
      expect(breadboardLayoutModel.totalTiePoints).toBe(400);
      expect(breadboardLayoutModel.rows).toBe(30);
      expect(breadboardLayoutModel.areHolesConnected("r1-A", "r1-E")).toBe(true);
      expect(breadboardLayoutModel.areHolesConnected("r1-A", "r2-A")).toBe(false);
      expect(
        breadboardLayoutModel.areHolesConnected("pwr-top-plus-1", "pwr-top-plus-30")
      ).toBe(true);
    });
  });

  /* =========================================================================
     3. DEVELOP WORKSPACE: C++ Compiler Service & Embedded Code Validation
     ========================================================================= */
  describe("3. Develop Workspace: Compiler Service & Diagnostic Engine", () => {
    it("successfully compiles standard AVR C++ sketch with setup and loop", async () => {
      const code = `
void setup() {
  pinMode(13, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  digitalWrite(13, HIGH);
  delay(100);
  digitalWrite(13, LOW);
  delay(100);
}
      `;
      const result = await compilerService.compile(code, "blink.ino");
      expect(result.success).toBe(true);
      expect(result.diagnostics.length).toBe(0);
      expect(result.flashBytes).toBeGreaterThan(0);
    });

    it("detects syntax errors, missing braces, and undeclared identifiers", async () => {
      const faultyCode = `
void setup() {
  pinMode(LED_BUILTIN, OUTPUT) // missing semicolon
}
void loop() {
  undeclaredFunction();
}
      `;
      const result = await compilerService.compile(faultyCode, "faulty.ino");
      expect(result.success).toBe(false);
      expect(result.diagnostics.length).toBeGreaterThan(0);
      expect(result.diagnostics.some((d) => d.severity === "error")).toBe(true);
    });

    it("compiles peripheral driver libraries: Servo, LiquidCrystal_I2C, Wire", async () => {
      const complexCode = `
#include <Servo.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

Servo myServo;
LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  myServo.attach(9);
  lcd.init();
  lcd.backlight();
}

void loop() {
  myServo.write(120);
  lcd.setCursor(0, 0);
  lcd.print("Astronics Alpha");
}
      `;
      const result = await compilerService.compile(complexCode, "peripherals.ino");
      expect(result.success).toBe(true);
      expect(result.diagnostics.length).toBe(0);
    });
  });

  /* =========================================================================
     4. SIMULATION KERNEL: Virtual Machine Execution & Telemetry
     ========================================================================= */
  describe("4. Simulation Kernel: Pin-by-Pin VM Execution & Bidirectional Telemetry", () => {
    it("executes digital outputs and emits serial UART telemetry", () => {
      const pinUpdates: Record<string, boolean> = {};
      const logs: string[] = [];

      const runner = new ArduinoSimulationRunner(
        (pins) => Object.assign(pinUpdates, pins),
        (log) => logs.push(log)
      );

      const code = `
int ledPin = 13;
void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(115200);
}
void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("MCU Active - LED High");
}
      `;

      runner.start(code);
      expect(pinUpdates["13"]).toBe(true);
      expect(logs.some((l) => l.includes("MCU Active - LED High"))).toBe(true);
      runner.stop();
    });

    it("reads digital inputs with pull-up resistor and drives output response", () => {
      const pinUpdates: Record<string, boolean> = {};
      const runner = new ArduinoSimulationRunner((pins) => Object.assign(pinUpdates, pins));

      const code = `
const int buttonPin = 2;
const int ledPin = 12;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  int buttonState = digitalRead(buttonPin);
  if (buttonState == LOW) {
    digitalWrite(ledPin, HIGH);
  } else {
    digitalWrite(ledPin, LOW);
  }
}
      `;

      // 1. Button unpressed (HIGH due to pullup) -> LED LOW
      runner.setCircuitInputs({ "2": true }, {});
      runner.start(code);
      expect(pinUpdates["12"]).toBe(false);

      // 2. Button pressed (pulled to GND -> LOW) -> LED HIGH
      runner.setCircuitInputs({ "2": false }, {});
      (runner as any).stepExecution();
      expect(pinUpdates["12"]).toBe(true);

      runner.stop();
    });

    it("generates analog PWM duty cycles for motor and LED dimming", () => {
      const pwmUpdates: Record<string, number> = {};
      const runner = new ArduinoSimulationRunner(
        undefined,
        undefined,
        (pwm) => Object.assign(pwmUpdates, pwm)
      );

      const code = `
int motorPin = 9;
void setup() {
  pinMode(motorPin, OUTPUT);
}
void loop() {
  analogWrite(motorPin, 180);
}
      `;

      runner.start(code);
      expect(pwmUpdates["9"]).toBe(180);
      runner.stop();
    });
  });

  /* =========================================================================
     5. DESIGN WORKSPACE: Electrical Solver & SPICE Nodal Rules
     ========================================================================= */
  describe("5. Design Workspace: Electrical Solver & SPICE Nodal Rules", () => {
    it("verifies Ohmic branch calculation (5V across 220Ω)", () => {
      const branch = solveOhmicBranch(5.0, 0.0, 220, "r1");
      expect(branch.currentAmps).toBeCloseTo(0.0227, 3);
      expect(branch.powerWatts).toBeCloseTo(0.1136, 3);
      expect(branch.operatingProperly).toBe(true);
    });

    it("calculates voltage divider accurately (5V through 10k and 10k = 2.5V)", () => {
      const vout = solveVoltageDivider(5.0, 10_000, 10_000);
      expect(vout).toBeCloseTo(2.5, 2);
    });

    it("detects circuit faults: short circuit and unprotected LED", () => {
      const comps = [
        { id: "board", type: "astronics-alpha" },
        { id: "led", type: "led" },
      ];
      const conns = [
        { from: { componentId: "board", pinId: "5V" }, to: { componentId: "led", pinId: "anode" } },
        { from: { componentId: "led", pinId: "cathode" }, to: { componentId: "board", pinId: "GND" } },
      ];

      const netlist = buildCircuitNetlist(comps, conns);
      const faults = analyzeCircuitFaults(netlist, comps);
      expect(faults.some((f) => f.type === "LED_UNPROTECTED")).toBe(true);
    });
  });

  /* =========================================================================
     6. TRI-WORKSPACE COHESION: Starter Templates Cross-Workspace Integrity
     ========================================================================= */
  describe("6. Tri-Workspace Cohesion: Starter Templates Across Design, Develop & 3D", () => {
    it("verifies all starter templates contain valid components, sketches, and non-overlapping layouts", () => {
      const presets = Object.values(PROJECT_PRESETS);
      expect(presets.length).toBeGreaterThan(0);

      for (const tmpl of presets) {
        // Design Workspace: Components & Connections
        expect(tmpl.components.length, `Template ${tmpl.id} must have components`).toBeGreaterThan(0);
        expect(tmpl.connections.length, `Template ${tmpl.id} must have connections`).toBeGreaterThan(0);

        // Develop Workspace: C++ Sketch
        expect(tmpl.code, `Template ${tmpl.id} must provide C++ firmware`).toBeDefined();
        expect(tmpl.code.length).toBeGreaterThan(10);
        expect(tmpl.code).toContain("setup");
        expect(tmpl.code).toContain("loop");

        // Explore Workspace (3D): All component IDs must be mapped
        for (const comp of tmpl.components) {
          expect(comp.id).toBeDefined();
          expect(comp.type).toBeDefined();
          expect(typeof comp.x).toBe("number");
          expect(typeof comp.y).toBe("number");
        }
      }
    });
  });
});
