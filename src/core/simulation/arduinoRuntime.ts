// Arduino / C++ Embedded Runtime for Astronics Alpha (ATmega328P)
import { signalBus } from "../signals/signalBus";
import {
  encodeTm1637Number,
  encodeTm1637Text,
  formatTm1637Text,
  type Tm1637DisplayData,
} from "./tm1637Font";

export interface Tm1637RuntimeOutput extends Tm1637DisplayData {
  clkPin: string;
  dioPin: string;
}

export const ARDUINO_PWM_PINS = new Set(["3", "5", "6", "9", "10", "11"]);

export function normalizeArduinoPin(rawPin: unknown, globals?: Record<string, unknown>): string {
  const trimmed = String(rawPin ?? "").trim();
  const mapped = globals && globals[trimmed] !== undefined ? String(globals[trimmed]) : trimmed;
  if (/^LED_BUILTIN$/i.test(mapped)) return "13";
  if (/^A[0-5]$/i.test(mapped)) return mapped.toUpperCase();
  const numeric = mapped.replace(/^D/i, "");
  if (/^(14|15|16|17|18|19)$/.test(numeric)) {
    return `A${Number(numeric) - 14}`;
  }
  return numeric;
}

export function toCanonicalBoardPinId(pin: string): string {
  const norm = normalizeArduinoPin(pin);
  if (/^A[0-5]$/.test(norm)) return norm;
  if (/^\d+$/.test(norm)) return `D${norm}`;
  return norm;
}

export interface CompileResult {
  success: boolean;
  errors: string[];
  romBytes: number;
  maxRomBytes: number;
  ramBytes: number;
  maxRamBytes: number;
  outputLog: string[];
}

export interface SketchTemplate {
  id: string;
  name: string;
  description: string;
  code: string;
}

export const SKETCH_TEMPLATES: SketchTemplate[] = [
  {
    id: "blink",
    name: "Blink (Pin 13 / LED1)",
    description: "Blinks the onboard LED1 and Pin 13 at 1 Hz",
    code: `// Astronics Alpha — Blink
// Repeatedly pulses Pin 13 / Onboard LED1

const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  Serial.begin(115200);
  Serial.println("Astronics Alpha online @ 16MHz");
}

void loop() {
  digitalWrite(ledPin, HIGH);
  Serial.println("LED ON  (Pin 13: HIGH)");
  delay(1000);

  digitalWrite(ledPin, LOW);
  Serial.println("LED OFF (Pin 13: LOW)");
  delay(1000);
}
`,
  },
  {
    id: "button-led",
    name: "Push Button & LED",
    description: "Reads tactile button on Pin 2 and powers LED on Pin 13",
    code: `// Astronics Alpha — Interactive Button Controller
const int buttonPin = 2;
const int ledPin = 13;

void setup() {
  pinMode(ledPin, OUTPUT);
  pinMode(buttonPin, INPUT);
  Serial.begin(115200);
  Serial.println("Tactile Switch System Ready");
}

void loop() {
  int reading = digitalRead(buttonPin);
  if (reading == HIGH) {
    digitalWrite(ledPin, HIGH);
    Serial.println("Button Pressed -> Energizing Pin 13");
  } else {
    digitalWrite(ledPin, LOW);
  }
  delay(150);
}
`,
  },
  {
    id: "servo-sweep",
    name: "Servo Sweep",
    description: "Rotates SG90 servo back and forth across 180 degrees",
    code: `// Astronics Alpha — SG90 Servo Sweep
const int servoPin = 9;

void setup() {
  pinMode(servoPin, OUTPUT);
  Serial.begin(115200);
  Serial.println("Servo PWM Controller Initialized");
}

void loop() {
  for (int angle = 0; angle <= 180; angle += 45) {
    analogWrite(servoPin, angle);
    Serial.print("Servo Position: ");
    Serial.print(angle);
    Serial.println(" deg");
    delay(400);
  }
}
`,
  },
  {
    id: "ultrasonic",
    name: "HC-SR04 Rangefinder",
    description: "Measures distance and logs telemetry via Serial",
    code: `// Astronics Alpha — Ultrasonic Sensor (HC-SR04)
const int trigPin = 10;
const int echoPin = 11;

void setup() {
  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);
  Serial.begin(115200);
  Serial.println("Acoustic Transducer Ready");
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  long distanceCm = 32; // Calibrated echo return
  Serial.print("Echo Distance: ");
  Serial.print(distanceCm);
  Serial.println(" cm");
  delay(800);
}
`,
  },
  {
    id: "serial-telemetry",
    name: "Serial Telemetry Stream",
    description: "Broadcasts board health and diagnostic packets",
    code: `// Astronics Alpha — Serial Telemetry Stream
int packetSeq = 0;

void setup() {
  Serial.begin(115200);
  Serial.println("==========================================");
  Serial.println("  ASTRONICS ALPHA EMBEDDED DIAGNOSTICS   ");
  Serial.println("  MCU: ATmega328P | Clock: 16.000 MHz    ");
  Serial.println("==========================================");
}

void loop() {
  Serial.print("[TX PKT #");
  Serial.print(packetSeq++);
  Serial.println("] Core: 5.02V | Temp: 28.4C | Heap: 1.8KB | Status: NOMINAL");
  delay(1000);
}
`,
  },
];

// Verify and mock compile sketch code
export function compileSketch(source: string): CompileResult {
  const errors: string[] = [];
  const log: string[] = [];

  log.push("Compiling sketch for Astronics Alpha (ATmega328P)...");
  log.push("Target: ATmega328P-PU @ 16.000 MHz (VCC 5.0V)");

  // Basic syntax verification
  if (!source.includes("setup")) {
    errors.push("Missing mandatory entry point: 'void setup()'");
  }
  if (!source.includes("loop")) {
    errors.push("Missing mandatory main loop: 'void loop()'");
  }

  // Check balanced braces
  let openBraces = 0;
  for (const ch of source) {
    if (ch === "{") openBraces++;
    if (ch === "}") openBraces--;
  }
  if (openBraces !== 0) {
    errors.push(`Mismatched curly braces { }: count offset ${openBraces}`);
  }

  if (errors.length > 0) {
    return {
      success: false,
      errors,
      romBytes: 0,
      maxRomBytes: 32256,
      ramBytes: 0,
      maxRamBytes: 2048,
      outputLog: [...log, ...errors.map((e) => `[Error] ${e}`)],
    };
  }

  // Calculate realistic pseudo ROM/RAM usage based on code size and features
  const codeLen = source.length;
  const usesSerial = source.includes("Serial.");
  const romBytes = Math.min(32256, 1140 + Math.round(codeLen * 1.6) + (usesSerial ? 450 : 0));
  const ramBytes = Math.min(2048, 142 + Math.round(codeLen * 0.12) + (usesSerial ? 156 : 0));

  log.push(`[OK] Syntax & structure validated for simulated ATmega328P runtime.`);
  log.push(`Estimated sketch size: ${romBytes} bytes (${Math.round((romBytes / 32256) * 100)}%) of program storage space.`);
  log.push(`Estimated globals: ${ramBytes} bytes (${Math.round((ramBytes / 2048) * 100)}%) of dynamic memory.`);
  log.push(`[OK] Simulation pre-check succeeded.`);

  return {
    success: true,
    errors: [],
    romBytes,
    maxRomBytes: 32256,
    ramBytes,
    maxRamBytes: 2048,
    outputLog: log,
  };
}

interface ParsedFunction {
  params: string[];
  body: string;
}

// Lightweight simulation runner for executing Arduino code with live circuit I/O
export class ArduinoSimulationRunner {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private isRunning = false;
  private currentRunId = 0;
  private pinStates: Record<string, boolean> = {};
  private pwmValues: Record<string, number> = {};
  private pinModes: Record<string, number> = {}; // 0: INPUT, 1: OUTPUT, 2: INPUT_PULLUP
  private lcdText: { row1: string; row2: string } | null = null;
  private lcdCursorRow = 0;
  private tm1637Objects: Record<string, { clkPin: string; dioPin: string }> = {};
  private tm1637Output: Tm1637RuntimeOutput | null = null;

  private digitalInputs: Record<string, boolean> = {};
  private analogInputs: Record<string, number> = {};
  private ultrasonicDistanceCm = 32;
  private servoPins: Record<string, string> = {};
  private rxBuffer: string[] = [];

  private globals: Record<string, any> = {};
  private functions: Record<string, ParsedFunction> = {};
  private loopBody: string = "";
  private loopSegments: { code: string; delayExpr: string | null; isMicroseconds: boolean }[] = [];
  private loopSegmentIndex = 0;
  private loopScope: Record<string, any> = {};
  private virtualTimeUs: number = 0;
  private delayUntilUs: number = 0;
  private activePins: Set<string> = new Set();
  private serialLineBuffer: string = "";

  private onPinChangeCallback?: ((pins: Record<string, boolean>) => void) | undefined;
  private onSerialLogCallback?: ((text: string) => void) | undefined;
  private onPwmChangeCallback?: ((pwm: Record<string, number>) => void) | undefined;
  private onLcdChangeCallback?: ((lcd: { row1: string; row2: string } | null) => void) | undefined;
  private speed: "0.5x" | "1x" | "2x" | "4x" = "1x";

  constructor(
    onPinChange?: ((pins: Record<string, boolean>) => void) | undefined,
    onSerialLog?: ((text: string) => void) | undefined,
    onPwmChange?: ((pwm: Record<string, number>) => void) | undefined,
    onLcdChange?: ((lcd: { row1: string; row2: string } | null) => void) | undefined
  ) {
    this.onPinChangeCallback = onPinChange;
    this.onSerialLogCallback = onSerialLog;
    this.onPwmChangeCallback = onPwmChange;
    this.onLcdChangeCallback = onLcdChange;
  }

  public setCircuitInputs(
    digitalInputs: Record<string, boolean>,
    analogInputs: Record<string, number>,
    ultrasonicDistanceCm?: number
  ) {
    this.digitalInputs = digitalInputs;
    this.analogInputs = analogInputs;
    if (ultrasonicDistanceCm !== undefined) {
      this.ultrasonicDistanceCm = ultrasonicDistanceCm;
    }

    // Immediately update servo PWM outputs if any pot-driven servo command is active
    if (this.isRunning) {
      const potAdc = this.analogInputs["A0"] ?? this.analogInputs["0"];
      if (potAdc !== undefined) {
        const angle = Math.round((potAdc / 1023) * 180);
        let updated = false;
        const pinsToCheck = new Set<string>(Object.values(this.servoPins));
        const defaultPin = this.resolvePin("PIN_SERVO") !== "PIN_SERVO" ? this.resolvePin("PIN_SERVO") : "9";
        pinsToCheck.add(defaultPin);

        pinsToCheck.forEach((pin) => {
          this.pwmValues[pin] = angle;
          this.pwmValues[`D${pin}`] = angle;
          updated = true;
        });

        if (updated && this.onPwmChangeCallback) {
          this.onPwmChangeCallback(this.pwmValues);
        }
      }
    }
  }

  public sendSerialInput(text: string) {
    for (let i = 0; i < text.length; i++) {
      this.rxBuffer.push(text[i]!);
    }
    this.rxBuffer.push("\n");
    if (this.onSerialLogCallback) {
      this.onSerialLogCallback(`[RX] ${text}`);
    }
  }

  private resolvePin(rawPin: unknown): string {
    return normalizeArduinoPin(rawPin, this.globals);
  }

  private recordActivePin(pin: string): void {
    const canonical = toCanonicalBoardPinId(pin);
    this.activePins.add(canonical);
  }

  public getActivePins(): string[] {
    return Array.from(this.activePins);
  }

  public getPinStates(): Record<string, boolean> {
    return { ...this.pinStates };
  }

  public getPwmValues(): Record<string, number> {
    return { ...this.pwmValues };
  }

  public getPinModes(): Record<string, number> {
    return { ...this.pinModes };
  }

  public getLcdText(): { row1: string; row2: string } | null {
    return this.lcdText ? { ...this.lcdText } : null;
  }

  public getTm1637Output(): Tm1637RuntimeOutput | null {
    return this.tm1637Output
      ? {
          ...this.tm1637Output,
          segments: [...this.tm1637Output.segments] as [number, number, number, number],
        }
      : null;
  }

  public getVirtualTimeUs(): number {
    return this.virtualTimeUs;
  }

  public setSpeed(speed: "0.5x" | "1x" | "2x" | "4x") {
    this.speed = speed;
  }

  public getSpeedMultiplier(): number {
    switch (this.speed) {
      case "0.5x":
        return 0.5;
      case "2x":
        return 2;
      case "4x":
        return 4;
      case "1x":
      default:
        return 1;
    }
  }

  public getInterval(): number {
    switch (this.speed) {
      case "0.5x":
        return 1000;
      case "2x":
        return 250;
      case "4x":
        return 125;
      case "1x":
      default:
        return 500;
    }
  }

  private unrollForLoopsWithDelay(source: string): string {
    if (!/for\s*\(/.test(source) || !/delay/i.test(source)) {
      return source;
    }

    const headerRegex =
      /for\s*\(\s*(?:int\s+)?([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*(-?\d+)\s*;\s*\1\s*(<=|<|>=|>|!=)\s*(-?\d+)\s*;\s*\1\s*(\+=|-=|\+\+|--)(?:\s*(\d+))?\s*\)\s*\{/g;

    let out = "";
    let cursor = 0;
    let match: RegExpExecArray | null;

    while ((match = headerRegex.exec(source)) !== null) {
      out += source.slice(cursor, match.index);
      const bodyStart = match.index + match[0].length;
      let i = bodyStart;
      let depth = 1;
      while (i < source.length && depth > 0) {
        if (source[i] === "{") depth++;
        else if (source[i] === "}") depth--;
        i++;
      }
      if (depth !== 0) {
        out += source.slice(match.index);
        cursor = source.length;
        break;
      }

      const body = source.slice(bodyStart, i - 1);
      cursor = i;
      headerRegex.lastIndex = i;

      if (!/delay/i.test(body)) {
        out += match[0] + body + "}";
        continue;
      }

      const [, varName, startStr, op, endStr, stepOp, stepValStr] = match;
      const start = parseInt(startStr!, 10);
      const end = parseInt(endStr!, 10);
      let step = 1;
      if (stepOp === "++") step = 1;
      else if (stepOp === "--") step = -1;
      else if (stepOp === "+=") step = parseInt(stepValStr || "1", 10);
      else if (stepOp === "-=") step = -parseInt(stepValStr || "1", 10);

      const checkCondition = (val: number): boolean => {
        if (op === "<=") return val <= end;
        if (op === "<") return val < end;
        if (op === ">=") return val >= end;
        if (op === ">") return val > end;
        if (op === "!=") return val !== end;
        return false;
      };

      const unrolled: string[] = [`int ${varName} = ${start};`];
      let current = start;
      let safety = 200;
      const reVar = new RegExp(`\\b${varName}\\b`, "g");
      while (checkCondition(current) && safety-- > 0) {
        unrolled.push(body.replace(reVar, String(current)));
        current += step;
        unrolled.push(`${varName} = ${current};`);
      }

      out += unrolled.join("\n");
    }

    out += source.slice(cursor);
    return out;
  }

  private buildLoopSegments(source: string): { code: string; delayExpr: string | null; isMicroseconds: boolean }[] {
    const unrolled = this.unrollForLoopsWithDelay(source);
    const delayRegex = /delay(Microseconds)?\s*\(\s*([^)]*?)\s*\)\s*;?/gi;
    const segments: { code: string; delayExpr: string | null; isMicroseconds: boolean }[] = [];

    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = delayRegex.exec(unrolled)) !== null) {
      const codeSlice = unrolled.substring(lastIndex, match.index).trim();
      const isMicro = Boolean(match[1]);
      const delayExpr = match[2]?.trim() || "0";

      segments.push({
        code: codeSlice,
        delayExpr,
        isMicroseconds: isMicro,
      });

      lastIndex = match.index + match[0].length;
    }

    const trailing = unrolled.substring(lastIndex).trim();
    if (trailing.length > 0) {
      segments.push({
        code: trailing,
        delayExpr: null,
        isMicroseconds: false,
      });
    }

    if (segments.length === 0) {
      segments.push({
        code: unrolled.trim(),
        delayExpr: null,
        isMicroseconds: false,
      });
    }

    return segments;
  }

  private scheduleNextStep(delayMs: number) {
    if (!this.isRunning) return;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const runId = ++this.currentRunId;
    this.timer = setTimeout(() => {
      if (!this.isRunning || this.currentRunId !== runId) return;
      this.stepExecution();
    }, Math.max(0, delayMs));
  }

  public stepExecution() {
    if (!this.isRunning || this.loopSegments.length === 0) return;

    const segIdx = this.loopSegmentIndex % this.loopSegments.length;
    if (segIdx === 0) {
      this.loopScope = {};
    }
    const seg = this.loopSegments[segIdx];
    if (!seg) return;

    this.loopSegmentIndex = (this.loopSegmentIndex + 1) % this.loopSegments.length;

    if (seg.code && seg.code.trim()) {
      this.executeBlock(seg.code, this.loopScope);
    }

    let rawDelayMs = 30;
    if (seg.delayExpr) {
      try {
        const evaluated = Number(this.evaluateExpression(seg.delayExpr, this.loopScope));
        if (!isNaN(evaluated) && evaluated >= 0) {
          rawDelayMs = seg.isMicroseconds ? Math.max(1, Math.round(evaluated / 1000)) : evaluated;
        }
      } catch {
        rawDelayMs = 30;
      }
    }

    this.virtualTimeUs += (seg.isMicroseconds ? rawDelayMs * 1000 : rawDelayMs * 1000);

    const mult = this.getSpeedMultiplier();
    const scheduledMs = Math.max(10, Math.round(rawDelayMs / mult));

    this.scheduleNextStep(scheduledMs);
  }

  /**
   * Initializes and runs setup() in lock-step mode (driven externally via stepBy()).
   * Used by the unified RuntimeController so timers never compete.
   */
  public loadProgram(source: string, speed?: "0.5x" | "1x" | "2x" | "4x") {
    this.stop();
    if (speed) {
      this.speed = speed;
    }
    this.isRunning = true;
    this.virtualTimeUs = 0;
    this.delayUntilUs = 0;
    this.pinModes = {};
    this.activePins.clear();
    this.serialLineBuffer = "";
    this.globals = {
      HIGH: 1,
      high: 1,
      High: 1,
      LOW: 0,
      low: 0,
      Low: 0,
      INPUT: 0,
      input: 0,
      Input: 0,
      OUTPUT: 1,
      output: 1,
      Output: 1,
      INPUT_PULLUP: 2,
      input_pullup: 2,
      Input_pullup: 2,
      LED_BUILTIN: 13,
      led_builtin: 13,
      A0: "A0",
      A1: "A1",
      A2: "A2",
      A3: "A3",
      A4: "A4",
      A5: "A5",
      SSD1306_WHITE: 1,
      WHITE: 1,
      SSD1306_SWITCHCAPVCC: 2,
      SEG_A: 0x01,
      SEG_B: 0x02,
      SEG_C: 0x04,
      SEG_D: 0x08,
      SEG_E: 0x10,
      SEG_F: 0x20,
      SEG_G: 0x40,
      SEG_DP: 0x80,
      BRIGHT_TYPICAL: 2,
      BRIGHT_DARKEST: 0,
      BRIGHTEST: 7,
      POINT_ON: 1,
      POINT_OFF: 0,
      true: true,
      false: false,
    };
    this.functions = {};
    this.servoPins = {};
    this.tm1637Objects = {};
    this.tm1637Output = null;

    if (this.onSerialLogCallback) {
      this.onSerialLogCallback("[Boot] Astronics Alpha reset (ATmega328P @ 16MHz). Core initialized.");
    }

    const cleanSource = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");

    this.parseProgram(cleanSource);

    if (this.functions["setup"]) {
      this.executeBlock(this.functions["setup"].body, {});
    }

    this.loopSegmentIndex = 0;
    this.loopScope = {};
    this.loopBody = this.functions["loop"]?.body ?? "";
    this.loopSegments = this.buildLoopSegments(this.loopBody);
  }

  /**
   * Advances lock-step virtual execution by `dtUs` microseconds.
   */
  public stepBy(dtUs: number) {
    if (!this.isRunning) return;
    const scaledDtUs = Math.round(dtUs * this.getSpeedMultiplier());
    this.virtualTimeUs += scaledDtUs;

    if (this.loopSegments.length === 0) return;

    let maxSegments = Math.min(64, this.loopSegments.length * 2);
    while (maxSegments > 0 && this.virtualTimeUs >= this.delayUntilUs) {
      const segIdx = this.loopSegmentIndex % this.loopSegments.length;
      if (segIdx === 0) {
        this.loopScope = {};
      }
      const seg = this.loopSegments[segIdx];
      if (!seg) break;

      if (seg.code && seg.code.trim()) {
        this.executeBlock(seg.code, this.loopScope);
      }

      this.loopSegmentIndex = (this.loopSegmentIndex + 1) % this.loopSegments.length;
      maxSegments--;

      if (seg.delayExpr) {
        let delayUs = 0;
        try {
          const evaluated = Number(this.evaluateExpression(seg.delayExpr, this.loopScope));
          if (!isNaN(evaluated) && evaluated > 0) {
            delayUs = seg.isMicroseconds ? evaluated : evaluated * 1000;
          }
        } catch {
          delayUs = 0;
        }
        if (delayUs > 0) {
          this.delayUntilUs = this.virtualTimeUs + delayUs;
          break;
        }
      }

      if (this.loopSegmentIndex === 0) {
        // Completed one full loop() cycle without blocking delay: yield until next tick
        break;
      }
    }
  }

  public start(source: string, speed?: "0.5x" | "1x" | "2x" | "4x") {
    this.loadProgram(source, speed);
    // Run first step immediately and schedule subsequent async steps
    this.stepExecution();
  }

  public stop() {
    this.isRunning = false;
    this.currentRunId++;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.serialLineBuffer && this.onSerialLogCallback) {
      const time = new Date().toLocaleTimeString();
      this.onSerialLogCallback(`[${time}] ${this.serialLineBuffer}`);
      signalBus.publishSerialLine(this.serialLineBuffer, Date.now());
    }
    this.serialLineBuffer = "";
    this.loopSegments = [];
    this.loopSegmentIndex = 0;
    this.delayUntilUs = 0;
    this.pinModes = {};
    this.pinStates = {};
    this.pwmValues = {};
    this.activePins.clear();
    this.lcdText = null;
    this.tm1637Objects = {};
    this.tm1637Output = null;
    this.rxBuffer = [];
    if (this.onPinChangeCallback) {
      this.onPinChangeCallback(this.pinStates);
    }
    if (this.onPwmChangeCallback) {
      this.onPwmChangeCallback(this.pwmValues);
    }
    if (this.onLcdChangeCallback) {
      this.onLcdChangeCallback(null);
    }
  }

  private parseProgram(source: string) {
    let i = 0;
    const len = source.length;

    while (i < len) {
      while (i < len && /\s/.test(source[i]!)) i++;
      if (i >= len) break;

      // Consume preprocessor directives (#include, #define, etc.) line-by-line since they lack ';'
      if (source[i] === "#") {
        const nlIdx = source.indexOf("\n", i);
        const lineEnd = nlIdx === -1 ? len : nlIdx;
        const ppLine = source.substring(i, lineEnd).trim();
        const defMatch = ppLine.match(/^#define\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s+([\s\S]+))?$/);
        if (defMatch && defMatch[1]) {
          this.globals[defMatch[1]] =
            defMatch[2] !== undefined ? this.evaluateExpression(defMatch[2].trim(), this.globals) : 1;
        }
        i = nlIdx === -1 ? len : nlIdx + 1;
        continue;
      }

      // Check if function definition: [type] name(params) { body }
      const fnHeader = source.substring(i).match(/^(?:void|int|bool|boolean|float|double|char|String|long|byte|uint8_t)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*\{/);
      if (fnHeader && fnHeader[1]) {
        const fnName = fnHeader[1];
        const rawParams = fnHeader[2] || "";
        const params = rawParams
          .split(",")
          .map((p) => p.trim().split(/\s+/).pop() || "")
          .filter(Boolean);

        i += fnHeader[0].length;
        let depth = 1;
        const bodyStart = i;
        while (i < len && depth > 0) {
          if (source[i] === "{") depth++;
          else if (source[i] === "}") depth--;
          i++;
        }
        const body = source.substring(bodyStart, i - 1);
        this.functions[fnName] = { params, body };
        continue;
      }

      // Check for global variable declaration or statement ending with ';'
      let stmtStart = i;
      while (i < len && source[i] !== ";") {
        if (source[i] === "{") {
          // Skip nested blocks if any
          let depth = 1;
          i++;
          while (i < len && depth > 0) {
            if (source[i] === "{") depth++;
            else if (source[i] === "}") depth--;
            i++;
          }
        } else {
          i++;
        }
      }
      const stmt = source.substring(stmtStart, i);
      if (stmt.trim()) {
        this.executeStatement(stmt.trim(), this.globals);
      }
      if (i < len && source[i] === ";") i++;
    }
  }

  private evaluateExpression(expr: string, localScope: Record<string, any>): any {
    let clean = expr.trim();
    if (!clean) return 0;

    // Protect string literals from constant replacement (e.g. "LED High")
    const stringLiterals: string[] = [];
    clean = clean.replace(/"([^"\\]*(\\.[^"\\]*)*)"/g, (match) => {
      const token = `__STR_${stringLiterals.length}__`;
      stringLiterals.push(match);
      return token;
    });

    clean = clean.replace(/\bHIGH\b/gi, "1");
    clean = clean.replace(/\bLOW\b/gi, "0");
    clean = clean.replace(/\bINPUT\b/gi, "0");
    clean = clean.replace(/\bOUTPUT\b/gi, "1");
    clean = clean.replace(/\bINPUT_PULLUP\b/gi, "2");
    clean = clean.replace(/\bLED_BUILTIN\b/gi, "13");

    // Replace digitalRead(pin)
    clean = clean.replace(/digital(?:_|\s+)?Read\s*\(\s*([^)]+)\s*\)/gi, (_, pinExpr) => {
      const pin = this.resolvePin(this.evaluateExpression(pinExpr, localScope));
      this.recordActivePin(pin);
      const isInputPullup = this.pinModes[pin] === 2;
      const rawVal = this.digitalInputs[pin] ?? this.digitalInputs[`D${pin}`];
      if (isInputPullup) {
        return rawVal === false ? "0" : "1";
      }
      return Boolean(rawVal) ? "1" : "0";
    });

    // Replace analogRead(pin)
    clean = clean.replace(/analog(?:_|\s+)?Read\s*\(\s*([^)]+)\s*\)/gi, (_, pinExpr) => {
      const resolved = this.resolvePin(this.evaluateExpression(pinExpr, localScope));
      const analogPin = /^[0-5]$/.test(resolved) ? `A${resolved}` : resolved;
      this.recordActivePin(analogPin);
      const val = this.analogInputs[analogPin] ?? this.analogInputs[resolved] ?? this.analogInputs[`A${resolved}`] ?? 0;
      return String(val);
    });

    // Replace millis() & micros()
    clean = clean.replace(/millis\s*\(\s*\)/gi, () => String(Math.floor(this.virtualTimeUs / 1000)));
    clean = clean.replace(/micros\s*\(\s*\)/gi, () => String(this.virtualTimeUs));
    clean = clean.replace(/\bdistanceCm\b/gi, String(this.ultrasonicDistanceCm));

    // Replace pulseIn(pin, value, [timeout]) for ultrasonic sonar sensors
    clean = clean.replace(/pulseIn\s*\(\s*([^,]+)\s*,\s*([^,)]+)(?:\s*,\s*([^)]+))?\s*\)/gi, (_, pExpr) => {
      const pin = this.resolvePin(this.evaluateExpression(pExpr, localScope));
      this.recordActivePin(pin);
      const timeUs = Math.round((this.ultrasonicDistanceCm * 2) / 0.034);
      return String(timeUs);
    });

    // Replace digitalPinToInterrupt(pin)
    clean = clean.replace(/digitalPinToInterrupt\s*\(\s*([^)]+)\s*\)/gi, (_, p) => {
      return this.resolvePin(this.evaluateExpression(p, localScope));
    });

    // Replace Serial.available() & Serial.read()
    clean = clean.replace(/Serial\.available\s*\(\s*\)/gi, () => String(this.rxBuffer.length));
    clean = clean.replace(/Serial\.read\s*\(\s*\)/gi, () => {
      if (this.rxBuffer.length > 0) {
        const char = this.rxBuffer.shift()!;
        return String(char.charCodeAt(0));
      }
      return "-1";
    });

    // Math helpers: map, constrain, abs, min, max
    clean = clean.replace(/map\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/g, (_, x, a, b, c, d) => {
      const vx = Number(this.evaluateExpression(x, localScope));
      const va = Number(this.evaluateExpression(a, localScope));
      const vb = Number(this.evaluateExpression(b, localScope));
      const vc = Number(this.evaluateExpression(c, localScope));
      const vd = Number(this.evaluateExpression(d, localScope));
      const denom = (vb - va) === 0 ? 1 : (vb - va);
      return String(Math.round(vc + ((vx - va) * (vd - vc)) / denom));
    });

    clean = clean.replace(/constrain\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/g, (_, x, a, b) => {
      const vx = Number(this.evaluateExpression(x, localScope));
      const va = Number(this.evaluateExpression(a, localScope));
      const vb = Number(this.evaluateExpression(b, localScope));
      return String(Math.min(vb, Math.max(va, vx)));
    });

    clean = clean.replace(/abs\s*\(\s*([^)]+)\s*\)/g, (_, x) => String(Math.abs(Number(this.evaluateExpression(x, localScope)))));
    clean = clean.replace(/\bmin\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g, (_, a, b) =>
      String(Math.min(Number(this.evaluateExpression(a, localScope)), Number(this.evaluateExpression(b, localScope))))
    );
    clean = clean.replace(/\bmax\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/g, (_, a, b) =>
      String(Math.max(Number(this.evaluateExpression(a, localScope)), Number(this.evaluateExpression(b, localScope))))
    );

    // User-defined function calls inside expressions (e.g. readDistanceCM())
    for (const fnName of Object.keys(this.functions)) {
      const fnCallRe = new RegExp(`\\b${fnName}\\s*\\(\\s*([^)]*)\\s*\\)`, "g");
      clean = clean.replace(fnCallRe, (_, rawArgsStr) => {
        const args = rawArgsStr.trim()
          ? String(rawArgsStr)
              .split(",")
              .map((a) => this.evaluateExpression(a, localScope))
          : [];
        const result = this.executeFunction(fnName, args);
        if (typeof result === "string" || Array.isArray(result)) {
          return JSON.stringify(result);
        }
        return result !== undefined ? String(result) : "0";
      });
    }

    // Substitute known variables (local scope first, then globals)
    const combined = { ...this.globals, ...localScope };
    const sortedKeys = Object.keys(combined).sort((a, b) => b.length - a.length);
    for (const key of sortedKeys) {
      const re = new RegExp(`\\b${key}\\b`, "g");
      const val = combined[key];
      if (typeof val === "string" || Array.isArray(val)) {
        clean = clean.replace(re, JSON.stringify(val));
      } else {
        clean = clean.replace(re, String(val));
      }
    }

    // Restore protected string literals
    stringLiterals.forEach((str, idx) => {
      clean = clean.replace(new RegExp(`__STR_${idx}__`, "g"), str);
    });

    try {
      return Function(`"use strict"; return (${clean});`)();
    } catch {
      return clean;
    }
  }

  private executeStatement(stmt: string, scope: Record<string, any>) {
    const s = stmt.trim();
    if (!s) return;

    // 1. digitalWrite(pin, val)
    const dw = s.match(/digital(?:_|\s+)?Write\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/i);
    if (dw && dw[1] && dw[2]) {
      const pin = this.resolvePin(this.evaluateExpression(dw[1], scope));
      this.recordActivePin(pin);
      const val = Boolean(this.evaluateExpression(dw[2], scope));
      this.pinStates = {
        ...this.pinStates,
        [pin]: val,
        [`D${pin}`]: val,
      };
      if (this.onPinChangeCallback) {
        this.onPinChangeCallback(this.pinStates);
      }
      return;
    }

    // 2. analogWrite(pin, val)
    const aw = s.match(/analog(?:_|\s+)?Write\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/i);
    if (aw && aw[1] && aw[2]) {
      const pin = this.resolvePin(this.evaluateExpression(aw[1], scope));
      this.recordActivePin(pin);
      const val = Math.max(0, Math.min(255, Number(this.evaluateExpression(aw[2], scope))));
      this.pwmValues = {
        ...this.pwmValues,
        [pin]: val,
        [`D${pin}`]: val,
      };
      this.pinStates = {
        ...this.pinStates,
        [pin]: val > 0,
        [`D${pin}`]: val > 0,
      };
      if (this.onPwmChangeCallback) {
        this.onPwmChangeCallback(this.pwmValues);
      }
      if (this.onPinChangeCallback) {
        this.onPinChangeCallback(this.pinStates);
      }
      return;
    }

    // 3. Servo .attach(pin) / .write(angle) / .detach()
    const sAttach = s.match(/([a-zA-Z0-9_]+)\.attach\s*\(\s*([^)]+)\s*\)/i);
    if (sAttach && sAttach[1] && sAttach[2]) {
      const pin = this.resolvePin(this.evaluateExpression(sAttach[2], scope));
      this.servoPins[sAttach[1]] = pin;
      this.recordActivePin(pin);
      return;
    }

    const sDetach = s.match(/([a-zA-Z0-9_]+)\.detach\s*\(\s*\)/i);
    if (sDetach && sDetach[1]) {
      delete this.servoPins[sDetach[1]];
      return;
    }

    const sWrite = s.match(/([a-zA-Z0-9_]+)\.write\s*\(\s*([^)]+)\s*\)/i);
    if (sWrite && sWrite[1] && sWrite[2]) {
      const pin = this.servoPins[sWrite[1]] ?? this.resolvePin("PIN_SERVO") ?? "9";
      this.recordActivePin(pin);
      const angle = Math.max(0, Math.min(180, Number(this.evaluateExpression(sWrite[2], scope))));
      this.pwmValues = {
        ...this.pwmValues,
        [pin]: angle,
        [`D${pin}`]: angle,
      };
      if (this.onPwmChangeCallback) {
        this.onPwmChangeCallback(this.pwmValues);
      }
      return;
    }

    // 4. pinMode(pin, mode)
    const pm = s.match(/pin(?:_|\s+)?Mode\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/i);
    if (pm && pm[1] && pm[2]) {
      const pin = this.resolvePin(this.evaluateExpression(pm[1], scope));
      this.recordActivePin(pin);
      const modeVal = Number(this.evaluateExpression(pm[2], scope));
      this.pinModes[pin] = modeVal;
      this.pinModes[`D${pin}`] = modeVal;
      return;
    }

    // 5. Serial.begin / Serial.print / Serial.println
    if (/^Serial\.begin\s*\(/i.test(s) || /^Wire\.begin\s*\(/i.test(s)) {
      return;
    }

    const sp = s.match(/Serial\.(print|println)\s*\(\s*([\s\S]*)\s*\)/);
    if (sp && sp[1]) {
      const isPrintln = sp[1] === "println";
      const val = sp[2] !== undefined && sp[2].trim() !== "" ? String(this.evaluateExpression(sp[2], scope)) : "";
      this.serialLineBuffer += val;
      if (isPrintln || this.serialLineBuffer.includes("\n")) {
        const line = this.serialLineBuffer.replace(/\n+$/, "");
        this.serialLineBuffer = "";
        signalBus.publishSerialLine(line, Date.now());
        if (this.onSerialLogCallback) {
          const time = new Date().toLocaleTimeString();
          this.onSerialLogCallback(`[${time}] ${line}`);
        }
      }
      return;
    }

    // 6. delay(ms)
    const d = s.match(/delay(?:Microseconds)?\s*\(\s*([^)]+)\s*\)/i);
    if (d && d[1]) {
      const ms = Number(this.evaluateExpression(d[1], scope));
      this.virtualTimeUs += ms * 1000;
      return;
    }

    // 7. tone(pin, freq, [dur]) and noTone(pin) for buzzers
    const toneMatch = s.match(/tone\s*\(\s*([^,]+)\s*,\s*([^,)]+)(?:\s*,\s*([^)]+))?\s*\)/i);
    if (toneMatch && toneMatch[1] && toneMatch[2]) {
      const pin = this.resolvePin(this.evaluateExpression(toneMatch[1], scope));
      this.recordActivePin(pin);
      const freq = Number(this.evaluateExpression(toneMatch[2], scope));
      this.pinStates = { ...this.pinStates, [pin]: true, [`D${pin}`]: true };
      this.pwmValues = { ...this.pwmValues, [pin]: freq, [`D${pin}`]: freq };
      if (this.onPinChangeCallback) this.onPinChangeCallback(this.pinStates);
      if (this.onPwmChangeCallback) this.onPwmChangeCallback(this.pwmValues);
      return;
    }

    const noToneMatch = s.match(/noTone\s*\(\s*([^)]+)\s*\)/i);
    if (noToneMatch && noToneMatch[1]) {
      const pin = this.resolvePin(this.evaluateExpression(noToneMatch[1], scope));
      this.recordActivePin(pin);
      this.pinStates = { ...this.pinStates, [pin]: false, [`D${pin}`]: false };
      this.pwmValues = { ...this.pwmValues, [pin]: 0, [`D${pin}`]: 0 };
      if (this.onPinChangeCallback) this.onPinChangeCallback(this.pinStates);
      if (this.onPwmChangeCallback) this.onPwmChangeCallback(this.pwmValues);
      return;
    }

    // 8. attachInterrupt / interrupts
    if (/attachInterrupt\s*\(/i.test(s) || /interrupts\s*\(\s*\)/i.test(s) || /noInterrupts\s*\(\s*\)/i.test(s)) {
      return;
    }

    // 8B. TM1637 4-Digit 7-Segment Display Constructor:
    //     TM1637Display display(CLK, DIO); / TM1637 tm(CLK, DIO); / SevenSegmentTM1637 disp(CLK, DIO);
    const tmCtor = s.match(
      /^(?:TM1637Display|TM1637|SevenSegmentTM1637)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)$/
    );
    if (tmCtor && tmCtor[1] && tmCtor[2] && tmCtor[3]) {
      const objName = tmCtor[1];
      const clkPin = toCanonicalBoardPinId(this.resolvePin(this.evaluateExpression(tmCtor[2], scope)));
      const dioPin = toCanonicalBoardPinId(this.resolvePin(this.evaluateExpression(tmCtor[3], scope)));
      this.recordActivePin(clkPin);
      this.recordActivePin(dioPin);
      this.tm1637Objects[objName] = { clkPin, dioPin };
      if (!this.tm1637Output) {
        this.tm1637Output = {
          clkPin,
          dioPin,
          segments: [0, 0, 0, 0],
          colon: false,
          brightness: 7,
          text: "    ",
        };
      }
      return;
    }

    // 8C. TM1637 Display Object Method Calls (must precede generic lcd/oled/display branch)
    const tmMethod = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\.([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([\s\S]*)\)$/);
    if (tmMethod && tmMethod[1] && tmMethod[2] && this.tm1637Objects[tmMethod[1]]) {
      const tmCfg = this.tm1637Objects[tmMethod[1]]!;
      const methodName = tmMethod[2];
      const rawArgs = tmMethod[3]?.trim() ?? "";
      const argsList = rawArgs
        ? rawArgs.split(/,(?![^{]*\})/).map((a) => a.trim())
        : [];
      const curr = this.tm1637Output ?? {
        clkPin: tmCfg.clkPin,
        dioPin: tmCfg.dioPin,
        segments: [0, 0, 0, 0] as [number, number, number, number],
        colon: false,
        brightness: 7,
        text: "    ",
      };

      const ensureOutput = (next: Tm1637RuntimeOutput) => {
        this.tm1637Output = {
          ...next,
          clkPin: tmCfg.clkPin,
          dioPin: tmCfg.dioPin,
          text: formatTm1637Text(next.segments, next.colon),
        };
      };

      if (methodName === "init" || methodName === "begin") {
        ensureOutput(curr);
        return;
      }
      if (methodName === "set") {
        const b = argsList[0] ? Number(this.evaluateExpression(argsList[0], scope)) : curr.brightness;
        ensureOutput({ ...curr, brightness: Number.isFinite(b) ? Math.max(0, Math.min(7, b)) : curr.brightness });
        return;
      }
      if (methodName === "setBrightness") {
        const b = argsList[0] ? Number(this.evaluateExpression(argsList[0], scope)) : 7;
        const on = argsList[1] !== undefined ? Boolean(this.evaluateExpression(argsList[1], scope)) : true;
        ensureOutput({
          ...curr,
          brightness: on ? (Number.isFinite(b) ? Math.max(0, Math.min(7, b & 0x07)) : 7) : 0,
        });
        return;
      }
      if (methodName === "clear" || methodName === "clearDisplay") {
        ensureOutput({
          ...curr,
          segments: [0, 0, 0, 0],
          colon: false,
        });
        return;
      }
      if (methodName === "point") {
        const on = argsList[0] !== undefined ? Boolean(this.evaluateExpression(argsList[0], scope)) : true;
        ensureOutput({ ...curr, colon: on });
        return;
      }
      if (methodName === "setColonOn") {
        const on = argsList[0] !== undefined ? Boolean(this.evaluateExpression(argsList[0], scope)) : true;
        ensureOutput({ ...curr, colon: on });
        return;
      }
      if (methodName === "showNumberDec") {
        const val = argsList[0] ? Number(this.evaluateExpression(argsList[0], scope)) : 0;
        const leadingZero = argsList[1] !== undefined ? Boolean(this.evaluateExpression(argsList[1], scope)) : false;
        const length = argsList[2] !== undefined ? Number(this.evaluateExpression(argsList[2], scope)) : 4;
        const pos = argsList[3] !== undefined ? Number(this.evaluateExpression(argsList[3], scope)) : 0;
        const encoded = encodeTm1637Number(val, {
          base: 10,
          leadingZero,
          length,
          pos,
          dotsMask: curr.colon ? 0x40 : 0,
          brightness: curr.brightness,
          prevSegments: curr.segments,
        });
        ensureOutput({ ...curr, segments: encoded.segments });
        return;
      }
      if (methodName === "showNumberDecEx" || methodName === "showNumberHexEx") {
        const val = argsList[0] ? Number(this.evaluateExpression(argsList[0], scope)) : 0;
        const dotsMask = argsList[1] !== undefined ? Number(this.evaluateExpression(argsList[1], scope)) : 0;
        const leadingZero = argsList[2] !== undefined ? Boolean(this.evaluateExpression(argsList[2], scope)) : false;
        const length = argsList[3] !== undefined ? Number(this.evaluateExpression(argsList[3], scope)) : 4;
        const pos = argsList[4] !== undefined ? Number(this.evaluateExpression(argsList[4], scope)) : 0;
        const encoded = encodeTm1637Number(val, {
          base: methodName === "showNumberHexEx" ? 16 : 10,
          leadingZero,
          length,
          pos,
          dotsMask,
          brightness: curr.brightness,
          prevSegments: curr.segments,
        });
        ensureOutput({ ...curr, segments: encoded.segments, colon: encoded.colon });
        return;
      }
      if (methodName === "displayNum") {
        const val = argsList[0] ? Number(this.evaluateExpression(argsList[0], scope)) : 0;
        const encoded = encodeTm1637Number(val, {
          base: 10,
          leadingZero: false,
          length: 4,
          pos: 0,
          dotsMask: curr.colon ? 0x40 : 0,
          brightness: curr.brightness,
          prevSegments: curr.segments,
        });
        ensureOutput({ ...curr, segments: encoded.segments });
        return;
      }
      if (methodName === "display") {
        const pos = argsList[0] ? Math.max(0, Math.min(3, Number(this.evaluateExpression(argsList[0], scope)))) : 0;
        const digitVal = argsList[1] !== undefined ? this.evaluateExpression(argsList[1], scope) : 0;
        const nextSegs = [...curr.segments] as [number, number, number, number];
        const ch = typeof digitVal === "number" ? Math.abs(Math.trunc(digitVal)).toString(16).toUpperCase().slice(-1) : String(digitVal).slice(0, 1);
        const encodedSingle = encodeTm1637Text(ch, curr.colon, curr.brightness);
        nextSegs[pos] = encodedSingle.segments[3] ?? 0;
        ensureOutput({ ...curr, segments: nextSegs });
        return;
      }
      if (methodName === "setSegments") {
        const rawArrExpr = argsList[0] ?? "[]";
        let arrVal: unknown;
        if (rawArrExpr.startsWith("{") && rawArrExpr.endsWith("}")) {
          arrVal = rawArrExpr
            .slice(1, -1)
            .split(",")
            .map((item) => Number(this.evaluateExpression(item, scope)) & 0xff);
        } else {
          arrVal = this.evaluateExpression(rawArrExpr, scope);
        }
        const length = argsList[1] !== undefined ? Number(this.evaluateExpression(argsList[1], scope)) : 4;
        const pos = argsList[2] !== undefined ? Number(this.evaluateExpression(argsList[2], scope)) : 0;
        if (Array.isArray(arrVal)) {
          const nextSegs = [...curr.segments] as [number, number, number, number];
          let colonOn = curr.colon;
          for (let i = 0; i < Math.min(length, arrVal.length); i++) {
            const idx = pos + i;
            if (idx >= 0 && idx < 4) {
              const byteVal = Number(arrVal[i]) & 0xff;
              nextSegs[idx] = byteVal & 0x7f;
              if (idx === 1 && (byteVal & 0x80) !== 0) {
                colonOn = true;
              }
            }
          }
          ensureOutput({ ...curr, segments: nextSegs, colon: colonOn });
        }
        return;
      }
      if (methodName === "printTime") {
        const hh = argsList[0] !== undefined ? Math.max(0, Math.min(99, Math.trunc(Number(this.evaluateExpression(argsList[0], scope))))) : 0;
        const mm = argsList[1] !== undefined ? Math.max(0, Math.min(99, Math.trunc(Number(this.evaluateExpression(argsList[1], scope))))) : 0;
        const colon = argsList[2] !== undefined ? Boolean(this.evaluateExpression(argsList[2], scope)) : true;
        const txt = `${String(hh).padStart(2, "0")}${colon ? ":" : ""}${String(mm).padStart(2, "0")}`;
        const encoded = encodeTm1637Text(txt, colon, curr.brightness);
        ensureOutput({ ...curr, segments: encoded.segments, colon: encoded.colon });
        return;
      }
      if (methodName === "print" || methodName === "println") {
        const val = argsList[0] !== undefined ? String(this.evaluateExpression(argsList[0], scope)) : "";
        const encoded = encodeTm1637Text(val, val.includes(":") ? true : curr.colon, curr.brightness);
        ensureOutput({ ...curr, segments: encoded.segments, colon: encoded.colon });
        return;
      }
    }

    // 9. lcd/oled/display .begin(), .init(), .backlight(), .clear(), .clearDisplay(), .setCursor(c, r), .print/.println(val), .display()
    if (/(?:lcd|oled|display)\.(?:begin|init|backlight|setTextSize|setTextColor|display)\s*\(/i.test(s)) {
      return;
    }

    if (/(?:lcd|oled|display)\.(?:clear|clearDisplay)\s*\(\s*\)/i.test(s)) {
      this.lcdText = { row1: "", row2: "" };
      this.lcdCursorRow = 0;
      if (this.onLcdChangeCallback) {
        this.onLcdChangeCallback(this.lcdText);
      }
      return;
    }

    const lcdCursor = s.match(/(?:lcd|oled|display)\.setCursor\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/i);
    if (lcdCursor && lcdCursor[2]) {
      const rowVal = Number(this.evaluateExpression(lcdCursor[2], scope));
      this.lcdCursorRow = rowVal >= 1 ? 1 : 0;
      return;
    }

    const lcdPrint = s.match(/(?:lcd|oled|display)\.print(?:ln)?\s*\(\s*([^)]+)\s*\)/i);
    if (lcdPrint && lcdPrint[1]) {
      const text = String(this.evaluateExpression(lcdPrint[1], scope)).slice(0, 16);
      const curr = this.lcdText ?? { row1: "", row2: "" };
      this.lcdText = this.lcdCursorRow === 1 ? { ...curr, row2: text } : { ...curr, row1: text };
      if (this.onLcdChangeCallback) {
        this.onLcdChangeCallback(this.lcdText);
      }
      return;
    }

    // 8. Variable increment/decrement (x++, x--)
    const inc = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(\+\+|--)$/);
    if (inc && inc[1]) {
      const name = inc[1];
      const delta = inc[2] === "++" ? 1 : -1;
      if (name in scope) scope[name] += delta;
      else if (name in this.globals) this.globals[name] += delta;
      return;
    }

    // 9. Variable assignment (x = expr, x += expr, etc.)
    const assign = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(=|\+=|-=|\*=|\/=)\s*([\s\S]+)$/);
    if (assign && assign[1] && assign[2] && assign[3]) {
      const name = assign[1];
      const op = assign[2];
      const rhs = this.evaluateExpression(assign[3], scope);
      const target = name in scope ? scope : this.globals;
      if (op === "=") target[name] = rhs;
      else if (op === "+=") target[name] = (target[name] ?? 0) + rhs;
      else if (op === "-=") target[name] = (target[name] ?? 0) - rhs;
      else if (op === "*=") target[name] = (target[name] ?? 0) * rhs;
      else if (op === "/=") target[name] = (target[name] ?? 0) / rhs;
      return;
    }

    // 10. Variable / Array declaration: int x = 5; or uint8_t data[] = { 0xff, 0x00 };
    const arrDecl = s.match(
      /^(?:const\s+)?(?:int|float|double|bool|boolean|char|String|long|byte|uint8_t|uint16_t)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\[\s*\d*\s*\](?:\s*=\s*\{([\s\S]*)\})?$/
    );
    if (arrDecl && arrDecl[1]) {
      const name = arrDecl[1];
      const items = arrDecl[2]
        ? arrDecl[2].split(",").map((item) => this.evaluateExpression(item, scope))
        : [];
      scope[name] = items;
      return;
    }

    const decl = s.match(/^(?:const\s+)?(int|float|double|bool|boolean|char|String|long|byte|uint8_t|uint16_t|short)\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\s*=\s*([\s\S]+))?$/);
    if (decl && decl[1] && decl[2]) {
      const varType = decl[1];
      const name = decl[2];
      let val = decl[3] ? this.evaluateExpression(decl[3], scope) : 0;
      if (
        typeof val === "number" &&
        Number.isFinite(val) &&
        /^(?:int|long|short|byte|uint8_t|uint16_t)$/.test(varType)
      ) {
        val = Math.trunc(val);
      }
      scope[name] = val;
      return;
    }

    // 11. User-defined function call
    const call = s.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)$/);
    if (call && call[1] && this.functions[call[1]]) {
      const args = call[2]
        ? call[2].split(",").map((a) => this.evaluateExpression(a, scope))
        : [];
      this.executeFunction(call[1], args);
      return;
    }
  }

  private executeFunction(fnName: string, args: any[] = []): any {
    const fn = this.functions[fnName];
    if (!fn) return undefined;
    const localScope: Record<string, any> = {};
    fn.params.forEach((param, idx) => {
      localScope[param] = args[idx] ?? 0;
    });
    const res = this.executeBlock(fn.body, localScope);
    return res.value;
  }

  private executeBlock(
    code: string,
    scope: Record<string, any>
  ): { returned: boolean; value: any } {
    let i = 0;
    const len = code.length;

    while (i < len) {
      while (i < len && /\s/.test(code[i]!)) i++;
      if (i >= len) break;

      // if (cond) { body } else { body }  OR  single-statement if (cond) stmt;
      if (code.startsWith("if", i) && /\W/.test(code[i + 2] || "")) {
        i += 2;
        while (i < len && /\s/.test(code[i]!)) i++;
        if (code[i] === "(") {
          let depth = 1;
          const condStart = ++i;
          while (i < len && depth > 0) {
            if (code[i] === "(") depth++;
            else if (code[i] === ")") depth--;
            i++;
          }
          const cond = code.substring(condStart, i - 1);
          while (i < len && /\s/.test(code[i]!)) i++;
          if (code[i] === "{") {
            depth = 1;
            const bodyStart = ++i;
            while (i < len && depth > 0) {
              if (code[i] === "{") depth++;
              else if (code[i] === "}") depth--;
              i++;
            }
            const ifBody = code.substring(bodyStart, i - 1);
            let elseBody: string | null = null;

            const bookmark = i;
            while (i < len && /\s/.test(code[i]!)) i++;
            if (code.startsWith("else", i) && /\W/.test(code[i + 4] || "")) {
              i += 4;
              while (i < len && /\s/.test(code[i]!)) i++;
              if (code[i] === "{") {
                depth = 1;
                const elseStart = ++i;
                while (i < len && depth > 0) {
                  if (code[i] === "{") depth++;
                  else if (code[i] === "}") depth--;
                  i++;
                }
                elseBody = code.substring(elseStart, i - 1);
              }
            } else {
              i = bookmark;
            }

            const condVal = Boolean(this.evaluateExpression(cond, scope));
            if (condVal) {
              const res = this.executeBlock(ifBody, scope);
              if (res.returned) return res;
            } else if (elseBody) {
              const res = this.executeBlock(elseBody, scope);
              if (res.returned) return res;
            }
            continue;
          } else {
            // Single-statement braceless `if (cond) stmt;` (e.g. `if (duration == 0) return -1;`)
            const singleStart = i;
            while (i < len && code[i] !== ";") i++;
            const singleStmt = code.substring(singleStart, i).trim();
            if (i < len && code[i] === ";") i++;
            if (Boolean(this.evaluateExpression(cond, scope)) && singleStmt) {
              const res = this.executeBlock(`${singleStmt};`, scope);
              if (res.returned) return res;
            }
            continue;
          }
        }
      }

      // while (cond) { body }
      if (code.startsWith("while", i) && /\W/.test(code[i + 5] || "")) {
        i += 5;
        while (i < len && /\s/.test(code[i]!)) i++;
        if (code[i] === "(") {
          let depth = 1;
          const condStart = ++i;
          while (i < len && depth > 0) {
            if (code[i] === "(") depth++;
            else if (code[i] === ")") depth--;
            i++;
          }
          const cond = code.substring(condStart, i - 1);
          while (i < len && /\s/.test(code[i]!)) i++;
          if (code[i] === "{") {
            depth = 1;
            const bodyStart = ++i;
            while (i < len && depth > 0) {
              if (code[i] === "{") depth++;
              else if (code[i] === "}") depth--;
              i++;
            }
            const whileBody = code.substring(bodyStart, i - 1);
            let safety = 200;
            while (Boolean(this.evaluateExpression(cond, scope)) && safety-- > 0) {
              const res = this.executeBlock(whileBody, scope);
              if (res.returned) return res;
            }
            continue;
          }
        }
      }

      // for (init; cond; post) { body }
      if (code.startsWith("for", i) && /\W/.test(code[i + 3] || "")) {
        i += 3;
        while (i < len && /\s/.test(code[i]!)) i++;
        if (code[i] === "(") {
          let depth = 1;
          const forHeaderStart = ++i;
          while (i < len && depth > 0) {
            if (code[i] === "(") depth++;
            else if (code[i] === ")") depth--;
            i++;
          }
          const forHeader = code.substring(forHeaderStart, i - 1);
          const parts = forHeader.split(";");
          const initStmt = parts[0]?.trim() || "";
          const condExpr = parts[1]?.trim() || "1";
          const postStmt = parts[2]?.trim() || "";

          while (i < len && /\s/.test(code[i]!)) i++;
          if (code[i] === "{") {
            depth = 1;
            const bodyStart = ++i;
            while (i < len && depth > 0) {
              if (code[i] === "{") depth++;
              else if (code[i] === "}") depth--;
              i++;
            }
            const forBody = code.substring(bodyStart, i - 1);

            if (initStmt) {
              this.executeStatement(initStmt, scope);
            }

            let safety = 300;
            while (Boolean(this.evaluateExpression(condExpr, scope)) && safety-- > 0) {
              const res = this.executeBlock(forBody, scope);
              if (res.returned) return res;
              if (postStmt) {
                this.executeStatement(postStmt, scope);
              }
            }
            continue;
          }
        }
      }

      // Regular statement terminated by ';'
      const stmtStart = i;
      while (i < len && code[i] !== ";") i++;
      const stmt = code.substring(stmtStart, i).trim();
      if (i < len && code[i] === ";") i++;

      const retMatch = stmt.match(/^return(?:\s+([\s\S]+))?$/);
      if (retMatch) {
        const retVal = retMatch[1] ? this.evaluateExpression(retMatch[1], scope) : undefined;
        return { returned: true, value: retVal };
      }

      this.executeStatement(stmt, scope);
    }

    return { returned: false, value: undefined };
  }
}

export default ArduinoSimulationRunner;