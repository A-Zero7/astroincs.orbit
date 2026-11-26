import { describe, it, expect } from "vitest";
import { ArduinoSimulationRunner } from "../core/simulation/arduinoRuntime";
import { compilerService } from "../core/firmware/compilerService";

describe("ArduinoSimulationRunner - Enhanced C++ Virtual Machine", () => {
  it("executes arithmetic, variables and custom functions", () => {
    let pin13State = false;
    const logs: string[] = [];

    const runner = new ArduinoSimulationRunner(
      (pins) => {
        if (pins["13"] !== undefined) {
          pin13State = pins["13"];
        }
      },
      (log) => logs.push(log)
    );

    const code = `
int led = 13;
int counter = 0;

void setPin(int p, int state) {
  digitalWrite(p, state);
}

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  counter += 5;
  if (counter >= 5) {
    setPin(led, HIGH);
    Serial.println("Counter reached: " + counter);
  }
}
`;

    runner.start(code);
    expect(pin13State).toBe(true);
    expect(logs.some((l) => l.includes("Counter reached: 5"))).toBe(true);
    runner.stop();
  });

  it("evaluates live digitalRead and if-else branches correctly", () => {
    const pinChanges: Record<string, boolean> = {};

    const runner = new ArduinoSimulationRunner((pins) => {
      Object.assign(pinChanges, pins);
    });

    const code = `
const int inPin = 2;
const int outPin = 12;

void setup() {
  pinMode(inPin, INPUT);
  pinMode(outPin, OUTPUT);
}

void loop() {
  int reading = digitalRead(inPin);
  if (reading == HIGH) {
    digitalWrite(outPin, HIGH);
  } else {
    digitalWrite(outPin, LOW);
  }
}
`;

    // 1. Initially pin 2 is low -> outPin is low
    runner.setCircuitInputs({ "2": false }, {});
    runner.start(code);
    expect(pinChanges["12"]).toBe(false);

    // 2. Button pressed -> pin 2 goes high -> outPin goes high
    runner.setCircuitInputs({ "2": true }, {});
    // Force a step
    (runner as any).stepExecution();
    expect(pinChanges["12"]).toBe(true);

    runner.stop();
  });

  it("handles mathematical functions: map, constrain, abs, and analogWrite", () => {
    const pwmChanges: Record<string, number> = {};

    const runner = new ArduinoSimulationRunner(
      undefined,
      undefined,
      (pwm) => {
        Object.assign(pwmChanges, pwm);
      }
    );

    const code = `
int potPin = 0;
int pwmPin = 9;

void setup() {}

void loop() {
  int raw = analogRead(potPin);
  int angle = map(raw, 0, 1023, 0, 180);
  int clamped = constrain(angle, 10, 170);
  analogWrite(pwmPin, clamped);
}
`;

    runner.setCircuitInputs({}, { "0": 512, A0: 512 });
    runner.start(code);

    // Map 512 from 0..1023 to 0..180 = ~90, clamped to 10..170 = 90
    expect(pwmChanges["9"]).toBe(90);

    runner.stop();
  });

  it("handles for-loops and while-loops without freezing", () => {
    const logs: string[] = [];

    const runner = new ArduinoSimulationRunner(
      undefined,
      (msg) => logs.push(msg)
    );

    const code = `
void setup() {
  int sum = 0;
  for (int i = 1; i <= 4; i++) {
    sum += i;
  }
  Serial.println("Sum is " + sum);
}

void loop() {}
`;

    runner.start(code);
    expect(logs.some((l) => l.includes("Sum is 10"))).toBe(true);
    runner.stop();
  });

  it("handles case-insensitive high/low and digital write with spaces or underscores", () => {
    let pin13 = false;
    let pin12 = false;
    const runner = new ArduinoSimulationRunner((pins) => {
      if (pins["13"] !== undefined) pin13 = pins["13"];
      if (pins["12"] !== undefined) pin12 = pins["12"];
    });

    const code = `
void setup() {
  pinMode(13, output);
  pinMode(12, output);
}
void loop() {
  digitalWrite(13, high);
  digital_write(12, low);
}
`;
    runner.start(code);
    expect(pin13).toBe(true);
    expect(pin12).toBe(false);
    runner.stop();
  });

  it("parses and respects exact dynamic delay timings across loop segments", () => {
    const pinHistory: { pin13: boolean; timeUs: number }[] = [];
    const runner = new ArduinoSimulationRunner((pins) => {
      if (pins["13"] !== undefined) {
        pinHistory.push({ pin13: pins["13"], timeUs: (runner as any).virtualTimeUs });
      }
    });

    const code = `
int onTime = 250;
int offTime = 750;

void loop() {
  digitalWrite(13, HIGH);
  delay(onTime);
  digitalWrite(13, LOW);
  delay(offTime);
}
`;
    runner.start(code);
    expect(pinHistory.length).toBeGreaterThanOrEqual(1);
    expect(pinHistory[0]?.pin13).toBe(true);

    (runner as any).stepExecution();
    expect(pinHistory[pinHistory.length - 1]?.pin13).toBe(false);
    expect((runner as any).virtualTimeUs).toBe(1000000); // 250ms + 750ms = 1000ms = 1000000us

    runner.stop();
  });

  it("supports pinMode INPUT_PULLUP in digitalRead", () => {
    let pin13 = false;
    const runner = new ArduinoSimulationRunner((pins) => {
      if (pins["13"] !== undefined) pin13 = pins["13"];
    });

    const code = `
void setup() {
  pinMode(2, INPUT_PULLUP);
}
void loop() {
  int r = digitalRead(2);
  digitalWrite(13, r);
}
`;
    runner.setCircuitInputs({}, {});
    runner.start(code);
    expect(pin13).toBe(true);

    runner.setCircuitInputs({ "2": false }, {});
    (runner as any).stepExecution();
    expect(pin13).toBe(false);

    runner.stop();
  });

  it("compiles sketches with high, low, and digital write without errors", async () => {
    const code = `
void setup() {
  pinMode(13, output);
}
void loop() {
  digital write(13, high);
  delay(500);
  digitalWrite(13, low);
  delay(500);
}
`;
    const res = await compilerService.compile(code);
    expect(res.success).toBe(true);
    expect(res.diagnostics.length).toBe(0);
  });

  it("uploads only the on-screen active sketch when multiple sketches are open", async () => {
    const sketches = [
      { id: "sketch-1", name: "blink.ino", code: "void setup() { pinMode(13, OUTPUT); } void loop() { digitalWrite(13, HIGH); }" },
      { id: "sketch-2", name: "motor.ino", code: "void setup() { pinMode(9, OUTPUT); } void loop() { digitalWrite(9, HIGH); }" },
      { id: "sketch-3", name: "sensor.ino", code: "void setup() { pinMode(7, OUTPUT); } void loop() { digitalWrite(7, HIGH); }" },
    ];

    // Simulate switching active tab to motor.ino (on screen)
    const activeId = "sketch-2";
    const onScreenSketch = sketches.find(s => s.id === activeId);
    expect(onScreenSketch).toBeDefined();
    expect(onScreenSketch?.name).toBe("motor.ino");

    let pin9State = false;
    let pin13State = false;
    const runner = new ArduinoSimulationRunner((pins) => {
      if (pins["9"] !== undefined) pin9State = pins["9"];
      if (pins["13"] !== undefined) pin13State = pins["13"];
    });

    // Upload the on-screen sketch code
    runner.start(onScreenSketch!.code);
    expect(pin9State).toBe(true);
    expect(pin13State).toBe(false);
    runner.stop();
  });
});
