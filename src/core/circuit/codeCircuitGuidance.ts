import type { CircuitComponent, CircuitConnection } from "../types/circuit";
import type { CircuitValidationIssue } from "../simulation/circuitSimulationEngine";
import { toCanonicalBoardPinId } from "../simulation/arduinoRuntime";

export type PinRoleHint =
  | "led"
  | "rgb-red"
  | "rgb-green"
  | "rgb-blue"
  | "servo"
  | "buzzer"
  | "ultrasonic-trig"
  | "ultrasonic-echo"
  | "potentiometer"
  | "photoresistor"
  | "push-button"
  | "slide-switch"
  | "pir-sensor"
  | "dht11"
  | "dc-motor"
  | "lcd-rs"
  | "lcd-e"
  | "lcd-db4"
  | "lcd-db5"
  | "lcd-db6"
  | "lcd-db7"
  | "oled-sda"
  | "oled-scl"
  | "tm1637-clk"
  | "tm1637-dio"
  | "keypad"
  | "generic-output"
  | "generic-input"
  | "generic-analog";

export type PinUsageMode =
  | "OUTPUT"
  | "INPUT"
  | "INPUT_PULLUP"
  | "PWM"
  | "ANALOG"
  | "SERVO"
  | "TONE"
  | "I2C"
  | "LCD"
  | "DHT"
  | "PULSE_IN";

export interface CodePinAssignment {
  mcuPin: string;
  varNames: string[];
  modes: PinUsageMode[];
  roleHints: PinRoleHint[];
  primaryRole: PinRoleHint;
  usesPwm: boolean;
  usesAnalogRead: boolean;
}

export interface FirmwarePinAnalysis {
  hasCode: boolean;
  assignmentsByPin: Map<string, CodePinAssignment>;
  assignments: CodePinAssignment[];
  usesI2c: boolean;
  lcdPins: Partial<Record<"rs" | "e" | "db4" | "db5" | "db6" | "db7", string>>;
  tm1637Pins: Partial<Record<"clk" | "dio", string>>;
  nonPwmAnalogWritePins: string[];
}

export interface ComponentPinMappingSuggestion {
  componentPin: string;
  componentPinLabel: string;
  suggestedTarget: string;
  actualTarget: string | null;
  status: "matched" | "mismatch" | "missing" | "info";
  reason: string;
}

export interface AssemblyGuideStep {
  title: string;
  detail: string;
  componentId?: string;
  status?: "matched" | "mismatch" | "pending" | "info";
  pinSuggestions?: ComponentPinMappingSuggestion[];
}

const HARDWARE_PWM_PINS = new Set(["D3", "D5", "D6", "D9", "D10", "D11"]);
const ANALOG_INPUT_PINS = new Set(["A0", "A1", "A2", "A3", "A4", "A5"]);

const PREFERRED_DIGITAL_PINS = [
  "D13", "D12", "D11", "D10", "D9", "D8", "D7", "D6", "D5", "D4", "D3", "D2",
];
const PREFERRED_PWM_PINS = ["D9", "D10", "D11", "D6", "D5", "D3"];
const PREFERRED_ANALOG_PINS = ["A0", "A1", "A2", "A3", "A4", "A5"];

function stripCppComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\r\n]*/g, " ");
}

/**
 * Normalizes an Arduino pin token (e.g. "13", "LED_BUILTIN", "A0", "SDA") into canonical
 * Astronics Alpha board pin format ("D0".."D13", "A0".."A5", or null if invalid).
 */
export function normalizeArduinoPinToken(rawToken: string, forAnalogRead = false): string | null {
  const token = rawToken.trim();
  if (!token) return null;
  const upper = token.toUpperCase();

  if (upper === "LED_BUILTIN") return "D13";
  if (upper === "SDA") return "A4";
  if (upper === "SCL") return "A5";

  if (/^A[0-5]$/.test(upper)) {
    return upper;
  }
  if (/^D([0-9]|1[0-3])$/.test(upper)) {
    return upper;
  }
  if (/^\d+$/.test(token)) {
    const num = Number(token);
    if (forAnalogRead && num >= 0 && num <= 5) {
      return `A${num}`;
    }
    if (num >= 0 && num <= 13) {
      return `D${num}`;
    }
    if (num >= 14 && num <= 19) {
      return `A${num - 14}`;
    }
    return null;
  }

  const canonical = toCanonicalBoardPinId(upper);
  if (/^(D([0-9]|1[0-3])|A[0-5])$/.test(canonical)) {
    return canonical;
  }
  return null;
}

function classifyRoleFromIdentifier(name: string): PinRoleHint | null {
  const lower = name.toLowerCase();
  if (lower.includes("trig")) return "ultrasonic-trig";
  if (lower.includes("echo")) return "ultrasonic-echo";
  if (lower.includes("servo")) return "servo";
  if (lower.includes("buzz") || lower.includes("piezo") || lower.includes("speaker") || lower.includes("tone")) {
    return "buzzer";
  }
  if (lower.includes("pot") || lower.includes("knob") || lower.includes("dial")) return "potentiometer";
  if (lower.includes("ldr") || lower.includes("photo") || lower.includes("light") || lower.includes("lux")) {
    return "photoresistor";
  }
  if (lower.includes("pir") || lower.includes("motion")) return "pir-sensor";
  if (lower.includes("dht") || lower.includes("humid") || lower.includes("temp")) return "dht11";
  if (lower.includes("motor") || lower.includes("fan")) return "dc-motor";
  if (lower.includes("keypad") || /^row|^col/.test(lower)) return "keypad";
  if (lower.includes("red") || lower === "rpin" || lower === "r_pin") return "rgb-red";
  if (lower.includes("green") || lower === "gpin" || lower === "g_pin") return "rgb-green";
  if (lower.includes("blue") || lower === "bpin" || lower === "b_pin") return "rgb-blue";
  if (lower.includes("btn") || lower.includes("button")) return "push-button";
  if (lower.includes("switch") || lower === "swpin" || lower === "sw") return "slide-switch";
  if (lower.includes("led") || lower.includes("lamp")) return "led";
  if (lower === "sda" || lower.includes("sdapin")) return "oled-sda";
  if (lower === "scl" || lower.includes("sclpin")) return "oled-scl";
  if (/^rs(_?pin)?$/.test(lower) || lower === "lcd_rs") return "lcd-rs";
  if (/^(e|en|enable)(_?pin)?$/.test(lower) || lower === "lcd_en") return "lcd-e";
  if (/^db?4(_?pin)?$/.test(lower)) return "lcd-db4";
  if (/^db?5(_?pin)?$/.test(lower)) return "lcd-db5";
  if (/^db?6(_?pin)?$/.test(lower)) return "lcd-db6";
  if (/^db?7(_?pin)?$/.test(lower)) return "lcd-db7";
  return null;
}

function isLikelyPinDeclarationName(name: string): boolean {
  const lower = name.toLowerCase();
  if (classifyRoleFromIdentifier(lower) !== null) return true;
  return /(pin|gpio|sig|out|in|anode|cathode|sensor)$/.test(lower);
}

/**
 * Extracts pin variable bindings, hardware peripheral declarations, and I/O calls
 * from the active AVR C++ sketch.
 */
export function analyzeFirmwarePinUsage(rawCode?: string): FirmwarePinAnalysis {
  const empty: FirmwarePinAnalysis = {
    hasCode: false,
    assignmentsByPin: new Map(),
    assignments: [],
    usesI2c: false,
    lcdPins: {},
    tm1637Pins: {},
    nonPwmAnalogWritePins: [],
  };

  if (!rawCode || !rawCode.trim()) {
    return empty;
  }

  const code = stripCppComments(rawCode);
  const symbolRawValues = new Map<string, string>();
  const declaredPinVars = new Map<string, string>();

  // 1. Parse #define NAME VALUE
  const defineRegex = /#define\s+([A-Za-z_]\w*)\s+([A-Za-z0-9_]+)/g;
  let match: RegExpExecArray | null;
  while ((match = defineRegex.exec(code)) !== null) {
    const name = match[1]!;
    const val = match[2]!;
    symbolRawValues.set(name, val);
    if (isLikelyPinDeclarationName(name)) {
      declaredPinVars.set(name, val);
    }
  }

  // 2. Parse typed integer/pin declarations: const int ledPin = 13;
  const varDeclRegex =
    /(?:^|[;{}\r\n])\s*(?:const\s+|constexpr\s+|static\s+)*(?:int|uint8_t|byte|unsigned\s+char|short|long)\s+([A-Za-z_]\w*)\s*=\s*([A-Za-z0-9_]+)\s*;/g;
  while ((match = varDeclRegex.exec(code)) !== null) {
    const name = match[1]!;
    const val = match[2]!;
    symbolRawValues.set(name, val);
    if (isLikelyPinDeclarationName(name)) {
      declaredPinVars.set(name, val);
    }
  }

  // 3. Parse array declarations e.g. const int ledPins[] = {2, 3, 4};
  const arrayDeclRegex =
    /(?:const\s+|static\s+)*(?:int|uint8_t|byte)\s+([A-Za-z_]\w*)\s*\[\s*\d*\s*\]\s*=\s*\{([^}]+)\}/g;
  const arraySymbols = new Map<string, string[]>();
  while ((match = arrayDeclRegex.exec(code)) !== null) {
    const arrName = match[1]!;
    const items = match[2]!
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    arraySymbols.set(arrName, items);
  }

  const resolveExprToPin = (expr: string, forAnalogRead = false): { mcuPin: string | null; varName: string | null } => {
    const clean = expr.trim();
    const arrMatch = clean.match(/^([A-Za-z_]\w*)\s*\[\s*(\d+)\s*\]$/);
    if (arrMatch) {
      const items = arraySymbols.get(arrMatch[1]!);
      const idx = Number(arrMatch[2]);
      if (items && items[idx] !== undefined) {
        const inner = resolveExprToPin(items[idx]!, forAnalogRead);
        return { mcuPin: inner.mcuPin, varName: `${arrMatch[1]}[${idx}]` };
      }
    }

    const direct = normalizeArduinoPinToken(clean, forAnalogRead);
    if (direct) {
      return { mcuPin: direct, varName: null };
    }

    let cursor = clean;
    for (let hop = 0; hop < 3; hop++) {
      const next = symbolRawValues.get(cursor);
      if (!next) break;
      const resolved = normalizeArduinoPinToken(next, forAnalogRead);
      if (resolved) {
        return { mcuPin: resolved, varName: clean };
      }
      cursor = next;
    }

    return { mcuPin: null, varName: null };
  };

  const assignmentsByPin = new Map<string, CodePinAssignment>();

  const ensureAssignment = (mcuPin: string): CodePinAssignment => {
    let entry = assignmentsByPin.get(mcuPin);
    if (!entry) {
      entry = {
        mcuPin,
        varNames: [],
        modes: [],
        roleHints: [],
        primaryRole: "generic-output",
        usesPwm: false,
        usesAnalogRead: false,
      };
      assignmentsByPin.set(mcuPin, entry);
    }
    return entry;
  };

  const recordPinUsage = (
    mcuPin: string,
    options: {
      varName?: string | null;
      mode?: PinUsageMode;
      roleHint?: PinRoleHint | null;
      usesPwm?: boolean;
      usesAnalogRead?: boolean;
    }
  ) => {
    const entry = ensureAssignment(mcuPin);
    if (options.varName && !entry.varNames.includes(options.varName)) {
      entry.varNames.push(options.varName);
      const varRole = classifyRoleFromIdentifier(options.varName);
      if (varRole && !entry.roleHints.includes(varRole)) {
        entry.roleHints.push(varRole);
      }
    }
    if (options.mode && !entry.modes.includes(options.mode)) {
      entry.modes.push(options.mode);
    }
    if (options.roleHint && !entry.roleHints.includes(options.roleHint)) {
      entry.roleHints.push(options.roleHint);
    }
    if (options.usesPwm) entry.usesPwm = true;
    if (options.usesAnalogRead) entry.usesAnalogRead = true;
  };

  // Record explicit pin variable declarations first so unused declared pins still guide the user
  declaredPinVars.forEach((rawVal, varName) => {
    const roleHint = classifyRoleFromIdentifier(varName);
    const isAnalogRole = roleHint === "potentiometer" || roleHint === "photoresistor";
    const resolved = resolveExprToPin(rawVal, isAnalogRole);
    if (resolved.mcuPin) {
      recordPinUsage(resolved.mcuPin, { varName, roleHint });
    }
  });

  // Also expand pin arrays with clear role identifiers (e.g. ledPins[] = {2, 3, 4})
  arraySymbols.forEach((items, arrName) => {
    const roleHint = classifyRoleFromIdentifier(arrName);
    if (!roleHint && !isLikelyPinDeclarationName(arrName)) return;
    items.forEach((item, idx) => {
      const resolved = resolveExprToPin(item, false);
      if (resolved.mcuPin) {
        recordPinUsage(resolved.mcuPin, {
          varName: `${arrName}[${idx}]`,
          roleHint,
        });
      }
    });
  });

  // 4. pinMode(pin, OUTPUT | INPUT | INPUT_PULLUP)
  const pinModeRegex = /\bpinMode\s*\(\s*([^,)]+)\s*,\s*(OUTPUT|INPUT_PULLUP|INPUT)\s*\)/g;
  while ((match = pinModeRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    const mode = match[2]! as "OUTPUT" | "INPUT" | "INPUT_PULLUP";
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode });
    }
  }

  // 5. digitalWrite(pin, ...)
  const digitalWriteRegex = /\bdigitalWrite\s*\(\s*([^,)]+)\s*,/g;
  while ((match = digitalWriteRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "OUTPUT" });
    }
  }

  // 6. digitalRead(pin)
  const digitalReadRegex = /\bdigitalRead\s*\(\s*([^,)]+)\s*\)/g;
  while ((match = digitalReadRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "INPUT" });
    }
  }

  // 7. analogWrite(pin, ...)
  const analogWriteRegex = /\banalogWrite\s*\(\s*([^,)]+)\s*,/g;
  const nonPwmAnalogWritePins: string[] = [];
  while ((match = analogWriteRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "PWM", usesPwm: true });
      const varLower = (varName ?? "").toLowerCase();
      if (!HARDWARE_PWM_PINS.has(mcuPin) && !varLower.includes("servo")) {
        if (!nonPwmAnalogWritePins.includes(mcuPin)) {
          nonPwmAnalogWritePins.push(mcuPin);
        }
      }
    }
  }

  // 8. analogRead(pin)
  const analogReadRegex = /\banalogRead\s*\(\s*([^,)]+)\s*\)/g;
  while ((match = analogReadRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!, true);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "ANALOG", usesAnalogRead: true });
    }
  }

  // 9. tone(pin, ...)
  const toneRegex = /\btone\s*\(\s*([^,)]+)/g;
  while ((match = toneRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "TONE", roleHint: "buzzer" });
    }
  }

  // 10. Servo attach: <obj>.attach(pin)
  const servoAttachRegex = /\b[A-Za-z_]\w*\.attach\s*\(\s*([^,)]+)/g;
  while ((match = servoAttachRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "SERVO", roleHint: "servo", usesPwm: true });
    }
  }

  // 11. pulseIn(pin, ...)
  const pulseInRegex = /\bpulseIn\s*\(\s*([^,)]+)\s*,/g;
  while ((match = pulseInRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "PULSE_IN", roleHint: "ultrasonic-echo" });
    }
  }

  // 12. DHT instance: DHT dht(pin, DHT11);
  const dhtCtorRegex = /\bDHT\s+[A-Za-z_]\w*\s*\(\s*([^,)]+)\s*,/g;
  while ((match = dhtCtorRegex.exec(code)) !== null) {
    const { mcuPin, varName } = resolveExprToPin(match[1]!);
    if (mcuPin) {
      recordPinUsage(mcuPin, { varName, mode: "DHT", roleHint: "dht11" });
    }
  }

  // 13. LiquidCrystal lcd(rs, [rw,] en, d4, d5, d6, d7)
  const lcdPins: Partial<Record<"rs" | "e" | "db4" | "db5" | "db6" | "db7", string>> = {};
  const lcdRegex = /\bLiquidCrystal\s+[A-Za-z_]\w*\s*\(([^)]+)\)/g;
  while ((match = lcdRegex.exec(code)) !== null) {
    const args = match[1]!
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (args.length === 6 || args.length === 7) {
      const roles: Array<"rs" | "e" | "db4" | "db5" | "db6" | "db7"> =
        args.length === 6
          ? ["rs", "e", "db4", "db5", "db6", "db7"]
          : ["rs", "e", "db4", "db5", "db6", "db7"];
      const pickedArgs =
        args.length === 6
          ? args
          : [args[0]!, args[2]!, args[3]!, args[4]!, args[5]!, args[6]!];
      pickedArgs.forEach((arg, idx) => {
        const { mcuPin, varName } = resolveExprToPin(arg);
        const roleKey = roles[idx]!;
        if (mcuPin) {
          lcdPins[roleKey] = mcuPin;
          recordPinUsage(mcuPin, {
            varName,
            mode: "LCD",
            roleHint: `lcd-${roleKey}` as PinRoleHint,
          });
        }
      });
    }
  }

  // 14. I2C / OLED detection
  const usesI2c =
    /\bWire\.begin\b/.test(code) ||
    /\bAdafruit_SSD1306\b/.test(code) ||
    /\bSSD1306\b/.test(code) ||
    /\bU8G2\b/i.test(code) ||
    /\boled\b/i.test(code);
  if (usesI2c) {
    recordPinUsage("A4", { mode: "I2C", roleHint: "oled-sda" });
    recordPinUsage("A5", { mode: "I2C", roleHint: "oled-scl" });
  }

  // 15. TM1637 4-digit display instance: TM1637Display display(CLK, DIO);
  const tm1637Pins: Partial<Record<"clk" | "dio", string>> = {};
  const tmRegex = /\b(?:TM1637Display|TM1637|SevenSegmentTM1637)\s+[A-Za-z_]\w*\s*\(\s*([^,)]+)\s*,\s*([^)]+)\s*\)/g;
  while ((match = tmRegex.exec(code)) !== null) {
    const clkRes = resolveExprToPin(match[1]!);
    const dioRes = resolveExprToPin(match[2]!);
    if (clkRes.mcuPin) {
      tm1637Pins.clk = clkRes.mcuPin;
      recordPinUsage(clkRes.mcuPin, {
        varName: clkRes.varName,
        mode: "OUTPUT",
        roleHint: "tm1637-clk",
      });
    }
    if (dioRes.mcuPin) {
      tm1637Pins.dio = dioRes.mcuPin;
      recordPinUsage(dioRes.mcuPin, {
        varName: dioRes.varName,
        mode: "OUTPUT",
        roleHint: "tm1637-dio",
      });
    }
  }

  // Assign each entry its strongest primary role
  assignmentsByPin.forEach((entry) => {
    if (entry.roleHints.length > 0) {
      entry.primaryRole = entry.roleHints[0]!;
    } else if (entry.usesAnalogRead || ANALOG_INPUT_PINS.has(entry.mcuPin)) {
      entry.primaryRole = "generic-analog";
    } else if (entry.modes.includes("INPUT") || entry.modes.includes("INPUT_PULLUP")) {
      entry.primaryRole = "generic-input";
    } else {
      entry.primaryRole = "generic-output";
    }
  });

  return {
    hasCode: true,
    assignmentsByPin,
    assignments: Array.from(assignmentsByPin.values()),
    usesI2c,
    lcdPins,
    tm1637Pins,
    nonPwmAnalogWritePins,
  };
}

interface PinTopologyInfo {
  directMcuPins: string[];
  resistorMcuPins: string[];
  allMcuPins: string[];
  directPowerRails: string[];
  allPowerRails: string[];
  connectedConnectionIds: string[];
}

interface CircuitTopology {
  board: CircuitComponent | null;
  getPinTopology: (componentId: string, pinId: string) => PinTopologyInfo;
  findConnectionIdsForComponentPin: (componentId: string, pinId: string) => string[];
}

function normalizeBoardPinKey(pinId: string): string {
  const upper = pinId.toUpperCase();
  if (/^([0-9]|1[0-3])$/.test(upper)) return `D${upper}`;
  if (upper === "LED1") return "D13";
  if (upper === "SDA") return "A4";
  if (upper === "SCL") return "A5";
  if (["VCC", "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5", "ICSP_5V", "5V"].includes(upper)) {
    return "5V";
  }
  if (["3V3", "3.3V", "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5"].includes(upper)) {
    return "3V3";
  }
  if (
    ["GND", "GND_TOP", "GND_BOT", "PWR_GND_1", "PWR_GND_2", "PWR_GND_3", "PWR_GND_4", "PWR_GND_5", "ICSP_GND"].includes(upper)
  ) {
    return "GND";
  }
  return pinId;
}

function buildTopologyGraph(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  includePassiveSeries: boolean
): Map<string, Set<string>> {
  const graph = new Map<string, Set<string>>();
  const addEdge = (a: string, b: string) => {
    if (!a || !b || a === b) return;
    if (!graph.has(a)) graph.set(a, new Set());
    if (!graph.has(b)) graph.set(b, new Set());
    graph.get(a)!.add(b);
    graph.get(b)!.add(a);
  };

  connections.forEach((conn) => {
    addEdge(`${conn.from.componentId}:${conn.from.pinId}`, `${conn.to.componentId}:${conn.to.pinId}`);
  });

  components.forEach((comp) => {
    if (comp.type === "astronics-alpha") {
      for (let i = 0; i <= 13; i++) {
        addEdge(`${comp.id}:D${i}`, `${comp.id}:${i}`);
      }
      addEdge(`${comp.id}:D13`, `${comp.id}:LED1`);
      ["VCC", "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5", "ICSP_5V"].forEach((p) =>
        addEdge(`${comp.id}:5V`, `${comp.id}:${p}`)
      );
      ["3.3V", "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5"].forEach((p) =>
        addEdge(`${comp.id}:3V3`, `${comp.id}:${p}`)
      );
      ["GND", "GND_TOP", "PWR_GND_1", "PWR_GND_2", "PWR_GND_3", "PWR_GND_4", "PWR_GND_5", "ICSP_GND"].forEach((p) =>
        addEdge(`${comp.id}:GND_BOT`, `${comp.id}:${p}`)
      );
      addEdge(`${comp.id}:SDA`, `${comp.id}:A4`);
      addEdge(`${comp.id}:SCL`, `${comp.id}:A5`);
    } else if (comp.type === "breadboard") {
      for (let i = 1; i <= 30; i++) {
        addEdge(`${comp.id}:top_pwr_pos`, `${comp.id}:top_pos_${i}`);
        addEdge(`${comp.id}:top_pwr_neg`, `${comp.id}:top_neg_${i}`);
        addEdge(`${comp.id}:bot_pwr_pos`, `${comp.id}:bot_pos_${i}`);
        addEdge(`${comp.id}:bot_pwr_neg`, `${comp.id}:bot_neg_${i}`);
      }
      addEdge(`${comp.id}:rail_top_pos`, `${comp.id}:top_pwr_pos`);
      addEdge(`${comp.id}:rail_top_neg`, `${comp.id}:top_pwr_neg`);
      addEdge(`${comp.id}:rail_bot_pos`, `${comp.id}:bot_pwr_pos`);
      addEdge(`${comp.id}:rail_bot_neg`, `${comp.id}:bot_pwr_neg`);

      for (let col = 1; col <= 30; col++) {
        const topHub = `${comp.id}:col_${col}_top`;
        (["f", "g", "h", "i", "j", "F", "G", "H", "I", "J"] as const).forEach((row) => {
          addEdge(topHub, `${comp.id}:${row}${col}`);
        });
        const botHub = `${comp.id}:col_${col}_bot`;
        (["a", "b", "c", "d", "e", "A", "B", "C", "D", "E"] as const).forEach((row) => {
          addEdge(botHub, `${comp.id}:${row}${col}`);
        });
      }
    } else if (comp.type === "push-button") {
      addEdge(`${comp.id}:pin1a`, `${comp.id}:pin1b`);
      addEdge(`${comp.id}:pin1a`, `${comp.id}:pin1`);
      addEdge(`${comp.id}:pin2a`, `${comp.id}:pin2b`);
      addEdge(`${comp.id}:pin2a`, `${comp.id}:pin2`);
    } else if (comp.type === "slide-switch") {
      const state = String(comp.properties["state"] || "left").toLowerCase();
      if (state === "right" || state === "on" || state === "terminal2") {
        addEdge(`${comp.id}:terminal2`, `${comp.id}:common`);
      } else {
        addEdge(`${comp.id}:terminal1`, `${comp.id}:common`);
      }
    } else if (comp.type === "resistor") {
      addEdge(`${comp.id}:pin1`, `${comp.id}:terminal-1`);
      addEdge(`${comp.id}:pin1`, `${comp.id}:terminal1`);
      addEdge(`${comp.id}:pin2`, `${comp.id}:terminal-2`);
      addEdge(`${comp.id}:pin2`, `${comp.id}:terminal2`);
      if (includePassiveSeries) {
        addEdge(`${comp.id}:pin1`, `${comp.id}:pin2`);
      }
    } else if (comp.type === "diode" && includePassiveSeries) {
      addEdge(`${comp.id}:anode`, `${comp.id}:cathode`);
    }
  });

  return graph;
}

function collectReachable(startKey: string, graph: Map<string, Set<string>>): Set<string> {
  const visited = new Set<string>([startKey]);
  const queue = [startKey];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = graph.get(curr);
    if (!neighbors) continue;
    neighbors.forEach((next) => {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    });
  }
  return visited;
}

/**
 * Traces electrical connectivity on the canvas across direct jumper wires,
 * breadboard strips, MCU pin aliases, and passive series components (resistors/diodes).
 */
export function buildCircuitTopology(
  components: CircuitComponent[],
  connections: CircuitConnection[]
): CircuitTopology {
  const board = components.find((c) => c.type === "astronics-alpha") ?? null;
  const directGraph = buildTopologyGraph(components, connections, false);
  const fullGraph = buildTopologyGraph(components, connections, true);

  const extractSignalsAndRails = (nodes: Set<string>) => {
    const mcuPins: string[] = [];
    const powerRails: string[] = [];
    nodes.forEach((nodeKey) => {
      const sep = nodeKey.indexOf(":");
      if (sep < 0) return;
      const compId = nodeKey.slice(0, sep);
      const pinId = nodeKey.slice(sep + 1);
      const comp = components.find((c) => c.id === compId);
      if (!comp) return;
      if (comp.type === "astronics-alpha") {
        const norm = normalizeBoardPinKey(pinId);
        if (/^(D([0-9]|1[0-3])|A[0-5])$/.test(norm)) {
          if (!mcuPins.includes(norm)) mcuPins.push(norm);
        } else if (norm === "5V" || norm === "3V3" || norm === "GND") {
          if (!powerRails.includes(norm)) powerRails.push(norm);
        }
      } else if (comp.type === "battery-9v") {
        if (pinId === "positive" && !powerRails.includes("9V+")) powerRails.push("9V+");
        if (pinId === "negative" && !powerRails.includes("GND")) powerRails.push("GND");
      }
    });
    return { mcuPins, powerRails };
  };

  const findConnectionIdsForComponentPin = (componentId: string, pinId: string): string[] => {
    const key = `${componentId}:${pinId}`;
    return connections
      .filter(
        (c) =>
          `${c.from.componentId}:${c.from.pinId}` === key ||
          `${c.to.componentId}:${c.to.pinId}` === key
      )
      .map((c) => c.id);
  };

  const getPinTopology = (componentId: string, pinId: string): PinTopologyInfo => {
    const startKey = `${componentId}:${pinId}`;
    const directReach = collectReachable(startKey, directGraph);
    const fullReach = collectReachable(startKey, fullGraph);

    const directInfo = extractSignalsAndRails(directReach);
    const fullInfo = extractSignalsAndRails(fullReach);
    const resistorMcuPins = fullInfo.mcuPins.filter((p) => !directInfo.mcuPins.includes(p));

    return {
      directMcuPins: directInfo.mcuPins,
      resistorMcuPins,
      allMcuPins: fullInfo.mcuPins,
      directPowerRails: directInfo.powerRails,
      allPowerRails: fullInfo.powerRails,
      connectedConnectionIds: findConnectionIdsForComponentPin(componentId, pinId),
    };
  };

  return {
    board,
    getPinTopology,
    findConnectionIdsForComponentPin,
  };
}

function formatPinForDisplay(mcuPin: string, firmware: FirmwarePinAnalysis): string {
  const assignment = firmware.assignmentsByPin.get(mcuPin);
  if (assignment && assignment.varNames.length > 0) {
    return `${mcuPin} (${assignment.varNames[0]})`;
  }
  return mcuPin;
}

function scoreAssignmentForComponent(
  comp: CircuitComponent,
  compPin: string,
  desiredRoles: PinRoleHint[],
  assignment: CodePinAssignment,
  actualConnectedPins: string[]
): number {
  let score = 0;

  if (desiredRoles.some((r) => assignment.roleHints.includes(r))) {
    score += 60;
  } else if (desiredRoles.includes(assignment.primaryRole)) {
    score += 35;
  } else if (
    (comp.type === "led" || comp.type === "buzzer" || comp.type === "dc-motor") &&
    assignment.primaryRole === "generic-output"
  ) {
    score += 20;
  } else if (
    (comp.type === "push-button" || comp.type === "slide-switch" || comp.type === "pir-sensor") &&
    assignment.primaryRole === "generic-input"
  ) {
    score += 20;
  } else if (
    (comp.type === "potentiometer" || comp.type === "photoresistor") &&
    assignment.primaryRole === "generic-analog"
  ) {
    score += 25;
  }

  // Affinity by color / component name vs C++ identifier
  const compTokens = `${comp.name} ${String(comp.properties["color"] ?? "")} ${compPin}`.toLowerCase();
  const varTokens = assignment.varNames.join(" ").toLowerCase();
  for (const kw of ["red", "green", "blue", "yellow", "white", "trig", "echo", "left", "right"]) {
    if (compTokens.includes(kw) && varTokens.includes(kw)) {
      score += 30;
    }
  }

  // Slight tie-breaker if already wired to this pin
  if (actualConnectedPins.includes(assignment.mcuPin)) {
    score += 12;
  }

  return score;
}

function pickBestCodePinForRole(
  comp: CircuitComponent,
  compPin: string,
  desiredRoles: PinRoleHint[],
  firmware: FirmwarePinAnalysis,
  claimedPins: Set<string>,
  actualConnectedPins: string[]
): CodePinAssignment | null {
  let best: CodePinAssignment | null = null;
  let bestScore = 0;

  for (const assignment of firmware.assignments) {
    if (claimedPins.has(assignment.mcuPin)) continue;
    const score = scoreAssignmentForComponent(comp, compPin, desiredRoles, assignment, actualConnectedPins);
    if (score >= 20 && score > bestScore) {
      best = assignment;
      bestScore = score;
    }
  }

  return best;
}

function pickUnusedDefaultPin(candidates: string[], claimedPins: Set<string>): string {
  for (const pin of candidates) {
    if (!claimedPins.has(pin)) return pin;
  }
  return candidates[0] ?? "D13";
}

interface ComponentPinExpectation {
  component: CircuitComponent;
  pinId: string;
  pinLabel: string;
  desiredRoles: PinRoleHint[];
  expectedType: "signal-out" | "signal-pwm" | "signal-in" | "analog-in" | "i2c-sda" | "i2c-scl" | "power-5v" | "ground";
  suggestedPin: string;
  fromCode: boolean;
  codeSymbol: string | null;
  topology: PinTopologyInfo;
  actualPrimaryMcuPin: string | null;
}

function resolveComponentExpectations(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  firmware: FirmwarePinAnalysis
): {
  topology: CircuitTopology;
  expectationsByComponent: Map<string, ComponentPinExpectation[]>;
} {
  const topology = buildCircuitTopology(components, connections);
  const claimedCodePins = new Set<string>();
  const claimedFallbackPins = new Set<string>(firmware.assignmentsByPin.keys());
  const expectationsByComponent = new Map<string, ComponentPinExpectation[]>();

  const pushExpectation = (
    comp: CircuitComponent,
    cfg: {
      pinId: string;
      pinLabel: string;
      desiredRoles: PinRoleHint[];
      expectedType: ComponentPinExpectation["expectedType"];
      defaultCandidates: string[];
      explicitPin?: string;
    }
  ): ComponentPinExpectation => {
    const pinInfo = topology.getPinTopology(comp.id, cfg.pinId);
    const actualPrimaryMcuPin = pinInfo.directMcuPins[0] ?? pinInfo.resistorMcuPins[0] ?? null;

    let suggestedPin = "";
    let fromCode = false;
    let codeSymbol: string | null = null;

    if (cfg.expectedType === "power-5v") {
      suggestedPin = "5V";
    } else if (cfg.expectedType === "ground") {
      suggestedPin = "GND";
    } else if (cfg.expectedType === "i2c-sda") {
      suggestedPin = "A4";
      fromCode = firmware.usesI2c;
    } else if (cfg.expectedType === "i2c-scl") {
      suggestedPin = "A5";
      fromCode = firmware.usesI2c;
    } else if (cfg.explicitPin) {
      suggestedPin = cfg.explicitPin;
      fromCode = true;
      codeSymbol = firmware.assignmentsByPin.get(cfg.explicitPin)?.varNames[0] ?? null;
      claimedCodePins.add(cfg.explicitPin);
    } else {
      const matched = pickBestCodePinForRole(
        comp,
        cfg.pinId,
        cfg.desiredRoles,
        firmware,
        claimedCodePins,
        pinInfo.allMcuPins
      );
      if (matched) {
        suggestedPin = matched.mcuPin;
        fromCode = true;
        codeSymbol = matched.varNames[0] ?? null;
        claimedCodePins.add(matched.mcuPin);
      } else {
        suggestedPin = pickUnusedDefaultPin(cfg.defaultCandidates, claimedFallbackPins);
        claimedFallbackPins.add(suggestedPin);
      }
    }

    const exp: ComponentPinExpectation = {
      component: comp,
      pinId: cfg.pinId,
      pinLabel: cfg.pinLabel,
      desiredRoles: cfg.desiredRoles,
      expectedType: cfg.expectedType,
      suggestedPin,
      fromCode,
      codeSymbol,
      topology: pinInfo,
      actualPrimaryMcuPin,
    };

    const list = expectationsByComponent.get(comp.id) ?? [];
    list.push(exp);
    expectationsByComponent.set(comp.id, list);
    return exp;
  };

  for (const comp of components) {
    if (comp.type === "led") {
      pushExpectation(comp, {
        pinId: "anode",
        pinLabel: "Anode (+)",
        desiredRoles: ["led"],
        expectedType: "signal-out",
        defaultCandidates: PREFERRED_DIGITAL_PINS,
      });
      pushExpectation(comp, {
        pinId: "cathode",
        pinLabel: "Cathode (-)",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "rgb-led") {
      pushExpectation(comp, {
        pinId: "red",
        pinLabel: "Red (R)",
        desiredRoles: ["rgb-red", "led"],
        expectedType: "signal-pwm",
        defaultCandidates: PREFERRED_PWM_PINS,
      });
      pushExpectation(comp, {
        pinId: "green",
        pinLabel: "Green (G)",
        desiredRoles: ["rgb-green", "led"],
        expectedType: "signal-pwm",
        defaultCandidates: PREFERRED_PWM_PINS,
      });
      pushExpectation(comp, {
        pinId: "blue",
        pinLabel: "Blue (B)",
        desiredRoles: ["rgb-blue", "led"],
        expectedType: "signal-pwm",
        defaultCandidates: PREFERRED_PWM_PINS,
      });
      pushExpectation(comp, {
        pinId: "common",
        pinLabel: "Common (COM)",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "servo") {
      pushExpectation(comp, {
        pinId: "signal",
        pinLabel: "Signal (SIG)",
        desiredRoles: ["servo"],
        expectedType: "signal-pwm",
        defaultCandidates: PREFERRED_PWM_PINS,
      });
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "Power (VCC)",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "Ground (GND)",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "buzzer") {
      pushExpectation(comp, {
        pinId: "positive",
        pinLabel: "Positive (+)",
        desiredRoles: ["buzzer"],
        expectedType: "signal-out",
        defaultCandidates: ["D8", "D3", "D11", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "negative",
        pinLabel: "Negative (-)",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "dc-motor") {
      pushExpectation(comp, {
        pinId: "positive",
        pinLabel: "Positive (+)",
        desiredRoles: ["dc-motor"],
        expectedType: "signal-pwm",
        defaultCandidates: PREFERRED_PWM_PINS,
      });
      pushExpectation(comp, {
        pinId: "negative",
        pinLabel: "Negative (-)",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "ultrasonic") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "trig",
        pinLabel: "TRIG",
        desiredRoles: ["ultrasonic-trig"],
        expectedType: "signal-out",
        defaultCandidates: ["D10", "D9", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "echo",
        pinLabel: "ECHO",
        desiredRoles: ["ultrasonic-echo"],
        expectedType: "signal-in",
        defaultCandidates: ["D11", "D10", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "potentiometer") {
      pushExpectation(comp, {
        pinId: "terminal1",
        pinLabel: "Terminal 1",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "wiper",
        pinLabel: "Wiper (WIP)",
        desiredRoles: ["potentiometer"],
        expectedType: "analog-in",
        defaultCandidates: PREFERRED_ANALOG_PINS,
      });
      pushExpectation(comp, {
        pinId: "terminal2",
        pinLabel: "Terminal 2",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "photoresistor") {
      // One terminal bridges 5V, the other terminal forms the sensing node with pull-down resistor
      const t1 = topology.getPinTopology(comp.id, "terminal1");
      const t2 = topology.getPinTopology(comp.id, "terminal2");
      const signalSide = t1.allMcuPins.length > 0 && t2.allMcuPins.length === 0 ? "terminal1" : "terminal2";
      const supplySide = signalSide === "terminal1" ? "terminal2" : "terminal1";

      pushExpectation(comp, {
        pinId: supplySide,
        pinLabel: supplySide === "terminal1" ? "Terminal 1" : "Terminal 2",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: signalSide,
        pinLabel: signalSide === "terminal1" ? "Terminal 1 (Sense)" : "Terminal 2 (Sense)",
        desiredRoles: ["photoresistor"],
        expectedType: "analog-in",
        defaultCandidates: PREFERRED_ANALOG_PINS,
      });
    } else if (comp.type === "push-button") {
      const p1 = topology.getPinTopology(comp.id, "pin1a");
      const p2 = topology.getPinTopology(comp.id, "pin2a");
      const signalSide = p2.allMcuPins.length > 0 && p1.allMcuPins.length === 0 ? "pin2a" : "pin1a";
      const railSide = signalSide === "pin1a" ? "pin2a" : "pin1a";

      const matched = pickBestCodePinForRole(
        comp,
        signalSide,
        ["push-button"],
        firmware,
        new Set(claimedCodePins),
        signalSide === "pin1a" ? p1.allMcuPins : p2.allMcuPins
      );
      const usesPullup = matched?.modes.includes("INPUT_PULLUP") ?? false;

      pushExpectation(comp, {
        pinId: signalSide,
        pinLabel: signalSide === "pin1a" ? "Terminal 1a (Signal)" : "Terminal 2a (Signal)",
        desiredRoles: ["push-button"],
        expectedType: "signal-in",
        defaultCandidates: ["D2", "D3", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: railSide,
        pinLabel: railSide === "pin1a" ? "Terminal 1a (Return)" : "Terminal 2a (Return)",
        desiredRoles: [],
        expectedType: usesPullup ? "ground" : "power-5v",
        defaultCandidates: [usesPullup ? "GND" : "5V"],
      });
    } else if (comp.type === "slide-switch") {
      pushExpectation(comp, {
        pinId: "common",
        pinLabel: "Common (COM)",
        desiredRoles: ["slide-switch", "push-button"],
        expectedType: "signal-in",
        defaultCandidates: ["D2", "D4", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "terminal1",
        pinLabel: "Terminal 1",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
      pushExpectation(comp, {
        pinId: "terminal2",
        pinLabel: "Terminal 2",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
    } else if (comp.type === "pir-sensor") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "out",
        pinLabel: "OUT",
        desiredRoles: ["pir-sensor", "push-button"],
        expectedType: "signal-in",
        defaultCandidates: ["D2", "D3", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "dht11") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "data",
        pinLabel: "DATA",
        desiredRoles: ["dht11"],
        expectedType: "signal-in",
        defaultCandidates: ["D2", "D4", ...PREFERRED_DIGITAL_PINS],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
    } else if (comp.type === "lcd-16x2") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
      pushExpectation(comp, {
        pinId: "rs",
        pinLabel: "RS",
        desiredRoles: ["lcd-rs"],
        expectedType: "signal-out",
        defaultCandidates: ["D12"],
        ...(firmware.lcdPins.rs ? { explicitPin: firmware.lcdPins.rs } : {}),
      });
      pushExpectation(comp, {
        pinId: "e",
        pinLabel: "E (Enable)",
        desiredRoles: ["lcd-e"],
        expectedType: "signal-out",
        defaultCandidates: ["D11"],
        ...(firmware.lcdPins.e ? { explicitPin: firmware.lcdPins.e } : {}),
      });
      pushExpectation(comp, {
        pinId: "db4",
        pinLabel: "DB4",
        desiredRoles: ["lcd-db4"],
        expectedType: "signal-out",
        defaultCandidates: ["D5"],
        ...(firmware.lcdPins.db4 ? { explicitPin: firmware.lcdPins.db4 } : {}),
      });
      pushExpectation(comp, {
        pinId: "db5",
        pinLabel: "DB5",
        desiredRoles: ["lcd-db5"],
        expectedType: "signal-out",
        defaultCandidates: ["D4"],
        ...(firmware.lcdPins.db5 ? { explicitPin: firmware.lcdPins.db5 } : {}),
      });
      pushExpectation(comp, {
        pinId: "db6",
        pinLabel: "DB6",
        desiredRoles: ["lcd-db6"],
        expectedType: "signal-out",
        defaultCandidates: ["D3"],
        ...(firmware.lcdPins.db6 ? { explicitPin: firmware.lcdPins.db6 } : {}),
      });
      pushExpectation(comp, {
        pinId: "db7",
        pinLabel: "DB7",
        desiredRoles: ["lcd-db7"],
        expectedType: "signal-out",
        defaultCandidates: ["D2"],
        ...(firmware.lcdPins.db7 ? { explicitPin: firmware.lcdPins.db7 } : {}),
      });
    } else if (comp.type === "oled") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
      pushExpectation(comp, {
        pinId: "sda",
        pinLabel: "SDA",
        desiredRoles: ["oled-sda"],
        expectedType: "i2c-sda",
        defaultCandidates: ["A4"],
      });
      pushExpectation(comp, {
        pinId: "scl",
        pinLabel: "SCL",
        desiredRoles: ["oled-scl"],
        expectedType: "i2c-scl",
        defaultCandidates: ["A5"],
      });
    } else if (comp.type === "tm1637") {
      pushExpectation(comp, {
        pinId: "vcc",
        pinLabel: "VCC",
        desiredRoles: [],
        expectedType: "power-5v",
        defaultCandidates: ["5V"],
      });
      pushExpectation(comp, {
        pinId: "gnd",
        pinLabel: "GND",
        desiredRoles: [],
        expectedType: "ground",
        defaultCandidates: ["GND"],
      });
      pushExpectation(comp, {
        pinId: "clk",
        pinLabel: "CLK",
        desiredRoles: ["tm1637-clk"],
        expectedType: "signal-out",
        defaultCandidates: ["D2"],
        ...(firmware.tm1637Pins.clk ? { explicitPin: firmware.tm1637Pins.clk } : {}),
      });
      pushExpectation(comp, {
        pinId: "dio",
        pinLabel: "DIO",
        desiredRoles: ["tm1637-dio"],
        expectedType: "signal-out",
        defaultCandidates: ["D3"],
        ...(firmware.tm1637Pins.dio ? { explicitPin: firmware.tm1637Pins.dio } : {}),
      });
    }
  }

  return { topology, expectationsByComponent };
}

function evaluatePinExpectation(
  exp: ComponentPinExpectation,
  firmware: FirmwarePinAnalysis
): {
  status: "matched" | "mismatch" | "missing" | "info";
  actualLabel: string | null;
  reason: string;
} {
  const { expectedType, suggestedPin, topology, actualPrimaryMcuPin, fromCode, codeSymbol } = exp;
  const codeSourceNote = codeSymbol ? `code (${codeSymbol})` : "firmware code";

  if (expectedType === "power-5v") {
    const hasPower = topology.allPowerRails.includes("5V") || topology.allPowerRails.includes("3V3");
    if (hasPower) {
      const rail = topology.allPowerRails.includes("5V") ? "5V" : "3V3";
      return { status: "matched", actualLabel: rail, reason: `Powered from ${rail} rail.` };
    }
    if (topology.allPowerRails.includes("GND")) {
      return {
        status: "mismatch",
        actualLabel: "GND",
        reason: `Connected to GND instead of 5V supply.`,
      };
    }
    if (actualPrimaryMcuPin) {
      return {
        status: "mismatch",
        actualLabel: actualPrimaryMcuPin,
        reason: `Connected to ${actualPrimaryMcuPin}; should tie to 5V rail.`,
      };
    }
    return { status: "missing", actualLabel: null, reason: `Connect to Astronics Alpha 5V.` };
  }

  if (expectedType === "ground") {
    if (topology.allPowerRails.includes("GND")) {
      return { status: "matched", actualLabel: "GND", reason: `Referenced to GND.` };
    }
    if (topology.allPowerRails.includes("5V") || topology.allPowerRails.includes("3V3")) {
      return {
        status: "mismatch",
        actualLabel: topology.allPowerRails[0]!,
        reason: `Connected to ${topology.allPowerRails[0]} instead of GND.`,
      };
    }
    if (actualPrimaryMcuPin) {
      return {
        status: "mismatch",
        actualLabel: actualPrimaryMcuPin,
        reason: `Connected to GPIO ${actualPrimaryMcuPin}; connect to GND instead.`,
      };
    }
    return { status: "missing", actualLabel: null, reason: `Connect to Astronics Alpha GND.` };
  }

  if (expectedType === "i2c-sda" || expectedType === "i2c-scl") {
    const expectedCanon = expectedType === "i2c-sda" ? "A4" : "A5";
    const expectedDisplay = expectedType === "i2c-sda" ? "SDA (A4)" : "SCL (A5)";
    const swappedCanon = expectedType === "i2c-sda" ? "A5" : "A4";
    const swappedDisplay = expectedType === "i2c-sda" ? "SCL (A5)" : "SDA (A4)";

    if (topology.allMcuPins.includes(expectedCanon)) {
      return {
        status: "matched",
        actualLabel: expectedDisplay,
        reason: `Matched I2C bus on ${expectedDisplay}.`,
      };
    }
    if (topology.allMcuPins.includes(swappedCanon)) {
      return {
        status: "mismatch",
        actualLabel: swappedDisplay,
        reason: `I2C lines swapped: wired to ${swappedDisplay}, must go to ${expectedDisplay}.`,
      };
    }
    if (actualPrimaryMcuPin) {
      return {
        status: "mismatch",
        actualLabel: actualPrimaryMcuPin,
        reason: `Wired to ${actualPrimaryMcuPin}; ATmega328P hardware I2C requires ${expectedDisplay}.`,
      };
    }
    return {
      status: "missing",
      actualLabel: null,
      reason: `Wire to Astronics Alpha ${expectedDisplay}.`,
    };
  }

  // Signal pins (Digital out, PWM, Digital in, Analog in)
  if (topology.allMcuPins.includes(suggestedPin)) {
    return {
      status: "matched",
      actualLabel: suggestedPin,
      reason: fromCode
        ? `Matches ${codeSourceNote} pin ${suggestedPin}.`
        : `Connected to recommended pin ${suggestedPin}.`,
    };
  }

  if (actualPrimaryMcuPin) {
    if (fromCode) {
      return {
        status: "mismatch",
        actualLabel: actualPrimaryMcuPin,
        reason: `Wired to ${actualPrimaryMcuPin}, but ${codeSourceNote} expects ${suggestedPin}.`,
      };
    }

    if (expectedType === "analog-in" && !ANALOG_INPUT_PINS.has(actualPrimaryMcuPin)) {
      return {
        status: "mismatch",
        actualLabel: actualPrimaryMcuPin,
        reason: `Wired to digital pin ${actualPrimaryMcuPin}; move to analog input ${suggestedPin}.`,
      };
    }

    const codeOnActual = firmware.assignmentsByPin.get(actualPrimaryMcuPin);
    if (codeOnActual) {
      return {
        status: "info",
        actualLabel: actualPrimaryMcuPin,
        reason: `Wired to ${formatPinForDisplay(actualPrimaryMcuPin, firmware)}.`,
      };
    }

    return {
      status: "info",
      actualLabel: actualPrimaryMcuPin,
      reason: `Wired to ${actualPrimaryMcuPin} (suggested default: ${suggestedPin}).`,
    };
  }

  if (topology.directPowerRails.length > 0 && !actualPrimaryMcuPin) {
    return {
      status: "mismatch",
      actualLabel: topology.directPowerRails[0]!,
      reason: `Tied directly to ${topology.directPowerRails[0]} rail instead of signal pin ${suggestedPin}.`,
    };
  }

  return {
    status: "missing",
    actualLabel: null,
    reason: fromCode
      ? `Suggested: ${suggestedPin} from ${codeSourceNote}.`
      : `Suggested pin: ${suggestedPin}.`,
  };
}

/**
 * Generates an interactive Build Manual synchronized with placed components,
 * active wire connections, and MCU pin assignments read from firmware code.
 */
export function buildCodeAwareAssemblySteps(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  code?: string
): AssemblyGuideStep[] {
  const firmware = analyzeFirmwarePinUsage(code);
  const { topology, expectationsByComponent } = resolveComponentExpectations(
    components,
    connections,
    firmware
  );

  const steps: AssemblyGuideStep[] = [];
  const board = topology.board;
  const breadboards = components.filter((c) => c.type === "breadboard");

  if (!board) {
    steps.push({
      title: "Place the Astronics Alpha Board",
      detail:
        "Drag the Astronics Alpha MCU board onto the workspace canvas first. It supplies regulated 5V, 3.3V, GND, digital GPIO (D0-D13), and analog inputs (A0-A5).",
      status: "pending",
    });
  } else {
    const codeSummary =
      firmware.assignments.length > 0
        ? ` Active firmware assigns ${firmware.assignments
            .slice(0, 5)
            .map((a) => formatPinForDisplay(a.mcuPin, firmware))
            .join(", ")}${firmware.assignments.length > 5 ? ", ..." : ""}.`
        : " Add pin declarations or pinMode() calls in the firmware editor to auto-bind component pins.";
    steps.push({
      title: "Prepare Power & MCU Reference Rails",
      detail: `Confirm the Astronics Alpha board sits cleanly on the workspace.${
        breadboards.length > 0
          ? " Bridge 5V to the breadboard (+) rail and GND to the (-) rail."
          : ""
      }${codeSummary}`,
      componentId: board.id,
      status: "matched",
    });
  }

  if (breadboards.length > 0) {
    steps.push({
      title: "Seat Passive & Dip Parts Across Center Trench",
      detail:
        "Insert components on the Half Breadboard rows (a-e and f-j). Each 5-hole vertical column is internally connected; horizontal (+) and (-) rails distribute 5V and GND.",
      componentId: breadboards[0]!.id,
      status: "matched",
    });
  }

  // Generate pin-by-pin build steps for every interactive component
  const hardwareComponents = components.filter(
    (c) => c.type !== "astronics-alpha" && c.type !== "breadboard"
  );

  const resistors = components.filter((c) => c.type === "resistor");
  const batteries = components.filter((c) => c.type === "battery-9v");

  hardwareComponents.forEach((comp) => {
    const exps = expectationsByComponent.get(comp.id);
    if (exps && exps.length > 0) {
      const pinSuggestions: ComponentPinMappingSuggestion[] = exps.map((exp) => {
        const evalResult = evaluatePinExpectation(exp, firmware);
        return {
          componentPin: exp.pinId,
          componentPinLabel: exp.pinLabel,
          suggestedTarget: exp.suggestedPin,
          actualTarget: evalResult.actualLabel,
          status: evalResult.status,
          reason: evalResult.reason,
        };
      });

      const hasMismatch = pinSuggestions.some((p) => p.status === "mismatch");
      const allMatched = pinSuggestions.every((p) => p.status === "matched");
      const anyCodeDriven = exps.some((e) => e.fromCode);

      const summaryParts = pinSuggestions.map((p) => {
        const displayTarget =
          p.suggestedTarget === "A4" && p.componentPin === "sda"
            ? "SDA (A4)"
            : p.suggestedTarget === "A5" && p.componentPin === "scl"
              ? "SCL (A5)"
              : p.suggestedTarget;
        if (p.status === "matched") {
          return `${p.componentPinLabel} -> ${p.actualTarget} [OK]`;
        }
        if (p.status === "mismatch") {
          return `${p.componentPinLabel}: wired to ${p.actualTarget}, expected ${displayTarget}`;
        }
        return `${p.componentPinLabel} -> wire to ${displayTarget}`;
      });

      let extraNote = "";
      if (comp.type === "led" || comp.type === "rgb-led") {
        extraNote = " Always place a 220-330 ohm current-limiting resistor in series with the LED anode/channel.";
      } else if (comp.type === "photoresistor") {
        extraNote = " Pair the sensing node with a 10k ohm pull-down resistor to GND to form a voltage divider.";
      } else if (comp.type === "dc-motor") {
        extraNote = " Avoid driving high-current DC motors straight off GPIO; use an NPN transistor stage if needed.";
      }

      const compRoleTitle = anyCodeDriven
        ? `Wire ${comp.name} (Synced with Code)`
        : `Wire ${comp.name}`;

      steps.push({
        title: compRoleTitle,
        detail: `${summaryParts.join(" | ")}.${extraNote}`,
        componentId: comp.id,
        status: hasMismatch ? "mismatch" : allMatched ? "matched" : "pending",
        pinSuggestions,
      });
      return;
    }

    if (comp.type === "resistor") {
      const resistance = comp.properties["resistance"] ?? 220;
      const p1 = topology.getPinTopology(comp.id, "pin1");
      const p2 = topology.getPinTopology(comp.id, "pin2");
      const mcu = [...p1.directMcuPins, ...p2.directMcuPins][0];
      steps.push({
        title: `Connect ${comp.name} (${resistance} ohm)`,
        detail: mcu
          ? `Bridged with MCU pin ${formatPinForDisplay(mcu, firmware)} — verify the opposite terminal leads to your LED anode, sensor divider node, or GND return.`
          : "Place in series with an LED/RGB channel (220-330 ohm) or as a 10k ohm pull-up/pull-down resistor for switches and LDR voltage dividers.",
        componentId: comp.id,
        status: mcu ? "matched" : "info",
      });
    } else if (comp.type === "battery-9v") {
      steps.push({
        title: `Route ${comp.name} Supply`,
        detail:
          "Connect Positive (+) to the Astronics Alpha VIN pin (7V-12V regulator input) and Negative (-) to GND. Never tie 9V directly to 5V logic pins or GPIO.",
        componentId: comp.id,
        status: "info",
      });
    } else if (comp.type === "keypad-4x4") {
      steps.push({
        title: `Wire ${comp.name}`,
        detail:
          "Connect Row pins R1-R4 and Column pins C1-C4 to sequential digital pins (for example D2-D9) matching your Keypad rowPins[] and colPins[] arrays in code.",
        componentId: comp.id,
        status: "pending",
      });
    } else if (comp.type === "transistor-npn") {
      steps.push({
        title: `Wire ${comp.name}`,
        detail:
          "Connect Base (B) through a 1k ohm resistor to your MCU control pin, Emitter (E) to GND, and Collector (C) to the low side of your inductive load.",
        componentId: comp.id,
        status: "info",
      });
    } else if (comp.type === "diode" || comp.type === "capacitor") {
      steps.push({
        title: `Install ${comp.name}`,
        detail:
          comp.type === "diode"
            ? "Orient the striped cathode band toward higher potential when used as flyback protection across a DC motor, or forward-biased for signal rectification."
            : "Connect capacitor cathode (-) to GND and anode (+) to the 5V supply rail or timing node for decoupling.",
        componentId: comp.id,
        status: "info",
      });
    }
  });

  if (hardwareComponents.length === 0) {
    if (firmware.assignments.length > 0) {
      steps.push({
        title: "Add Components Referenced by Your Code",
        detail: `Your firmware references ${firmware.assignments
          .map((a) => `${formatPinForDisplay(a.mcuPin, firmware)}`)
          .join(", ")}. Drag matching components from the left palette onto the canvas to complete the build.`,
        status: "pending",
      });
    } else if (batteries.length === 0 && resistors.length === 0) {
      steps.push({
        title: "Add Actuators, Sensors & Resistors",
        detail:
          "Drag components such as an LED + 220 ohm Resistor, Push Button, Servo, or Sensor onto the canvas. Pin suggestions update automatically as you write firmware.",
        status: "pending",
      });
    }
  }

  steps.push({
    title: "Verify Polarity & Run Simulation",
    detail:
      "Confirm no Errors & Guidance alerts remain, verify GND continuity between board and peripherals, then click Start Simulation to execute the firmware on the live circuit.",
    status: "info",
  });

  return steps;
}

/**
 * Analyzes code-declared pins vs actual canvas connections to produce non-destructive
 * CircuitValidationIssue entries (to be appended AFTER electrical solver issues).
 */
export function analyzeCodeWiringIssues(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  code?: string
): CircuitValidationIssue[] {
  const firmware = analyzeFirmwarePinUsage(code);
  if (!firmware.hasCode) return [];

  const { topology, expectationsByComponent } = resolveComponentExpectations(
    components,
    connections,
    firmware
  );

  if (!topology.board) return [];

  const boardId = topology.board.id;
  const issues: CircuitValidationIssue[] = [];
  const seenIds = new Set<string>();

  const pushUniqueIssue = (issue: CircuitValidationIssue) => {
    if (seenIds.has(issue.id)) return;
    seenIds.add(issue.id);
    issues.push(issue);
  };

  // 1. Check component pin connections against firmware assignments
  expectationsByComponent.forEach((exps) => {
    exps.forEach((exp) => {
      const { component, pinId, pinLabel, suggestedPin, fromCode, codeSymbol, topology: pinInfo, actualPrimaryMcuPin, expectedType } = exp;

      // Exact wrong GPIO pin vs code assignment
      if (
        fromCode &&
        expectedType !== "power-5v" &&
        expectedType !== "ground" &&
        actualPrimaryMcuPin &&
        !pinInfo.allMcuPins.includes(suggestedPin)
      ) {
        const expectedDisplay =
          expectedType === "i2c-sda"
            ? "SDA (A4)"
            : expectedType === "i2c-scl"
              ? "SCL (A5)"
              : formatPinForDisplay(suggestedPin, firmware);
        const codeVarText = codeSymbol ? ` (${codeSymbol})` : "";
        const issue: CircuitValidationIssue = {
          id: `code-pin-mismatch-${component.id}-${pinId}`,
          type: "warning",
          title: `Wrong Pin Connection: ${component.name} (${pinLabel})`,
          message: `${component.name} ${pinLabel} is wired to ${actualPrimaryMcuPin}, but firmware uses ${expectedDisplay}${codeVarText}. Move the wire to ${suggestedPin} or update the pin number in your code.`,
          componentIds: [component.id, boardId],
        };
        if (pinInfo.connectedConnectionIds.length > 0) {
          issue.connectionIds = pinInfo.connectedConnectionIds;
        }
        pushUniqueIssue(issue);
        return;
      }

      // Check mode / direction conflicts on wired signal pin
      if (
        actualPrimaryMcuPin &&
        expectedType !== "power-5v" &&
        expectedType !== "ground"
      ) {
        const actualCode = firmware.assignmentsByPin.get(actualPrimaryMcuPin);
        if (actualCode) {
          const isInputComponent =
            expectedType === "signal-in" || expectedType === "analog-in";
          const isOutputComponent =
            expectedType === "signal-out" || expectedType === "signal-pwm";

          const codeIsStrictOutput =
            (actualCode.modes.includes("OUTPUT") ||
              actualCode.modes.includes("PWM") ||
              actualCode.modes.includes("TONE")) &&
            !actualCode.modes.includes("INPUT") &&
            !actualCode.modes.includes("INPUT_PULLUP");

          const codeIsStrictInput =
            (actualCode.modes.includes("INPUT") ||
              actualCode.modes.includes("INPUT_PULLUP") ||
              actualCode.modes.includes("ANALOG")) &&
            !actualCode.modes.includes("OUTPUT") &&
            !actualCode.modes.includes("PWM");

          if (isInputComponent && codeIsStrictOutput) {
            pushUniqueIssue({
              id: `code-mode-conflict-${component.id}-${pinId}`,
              type: "warning",
              title: `Pin Mode Conflict on ${actualPrimaryMcuPin}: ${component.name}`,
              message: `${component.name} (${pinLabel}) is an input wired to ${actualPrimaryMcuPin}, which the code configures as an OUTPUT. Move to an INPUT pin or change pinMode(${actualCode.varNames[0] ?? actualPrimaryMcuPin}, INPUT).`,
              componentIds: [component.id, boardId],
            });
          } else if (isOutputComponent && codeIsStrictInput) {
            pushUniqueIssue({
              id: `code-mode-conflict-${component.id}-${pinId}`,
              type: "warning",
              title: `Pin Mode Conflict on ${actualPrimaryMcuPin}: ${component.name}`,
              message: `${component.name} (${pinLabel}) is an output wired to ${actualPrimaryMcuPin}, which the code reads as an INPUT. Use an OUTPUT pin or update pinMode(${actualCode.varNames[0] ?? actualPrimaryMcuPin}, OUTPUT).`,
              componentIds: [component.id, boardId],
            });
          }
        }

        // Analog input component wired to non-analog digital pin while code uses analogRead
        if (expectedType === "analog-in" && !ANALOG_INPUT_PINS.has(actualPrimaryMcuPin)) {
          pushUniqueIssue({
            id: `code-analog-mismatch-${component.id}-${pinId}`,
            type: "warning",
            title: `Analog Pin Required: ${component.name}`,
            message: `${component.name} ${pinLabel} is wired to digital pin ${actualPrimaryMcuPin}. Move it to an analog pin (${suggestedPin}) to read analog values.`,
            componentIds: [component.id, boardId],
          });
        }
      }

      // Component on canvas has an unwired signal pin while firmware explicitly defines a pin for it
      if (
        fromCode &&
        expectedType !== "power-5v" &&
        expectedType !== "ground" &&
        !actualPrimaryMcuPin &&
        pinInfo.allPowerRails.length === 0
      ) {
        const expectedDisplay =
          expectedType === "i2c-sda"
            ? "SDA (A4)"
            : expectedType === "i2c-scl"
              ? "SCL (A5)"
              : suggestedPin;
        pushUniqueIssue({
          id: `code-pin-unwired-${component.id}-${pinId}`,
          type: "info",
          title: `Code Pin Not Wired: ${component.name} (${pinLabel})`,
          message: `Firmware assigns ${expectedDisplay}${codeSymbol ? ` (${codeSymbol})` : ""}, but ${component.name} ${pinLabel} is not wired yet. Connect ${pinLabel} to ${expectedDisplay}.`,
          componentIds: [component.id, boardId],
        });
      }
    });
  });

  // 2. Hardware PWM warning for analogWrite() called on non-PWM digital pin
  firmware.nonPwmAnalogWritePins.forEach((pin) => {
    const info = firmware.assignmentsByPin.get(pin);
    pushUniqueIssue({
      id: `code-non-pwm-${pin}`,
      type: "info",
      title: `Non-PWM Pin Used in analogWrite(): ${pin}`,
      message: `Firmware calls analogWrite(${info?.varNames[0] ?? pin}, ...) on ${pin}, which lacks hardware PWM on ATmega328P. Hardware PWM pins are D3, D5, D6, D9, D10, and D11.`,
      componentIds: [boardId],
    });
  });

  return issues;
}
