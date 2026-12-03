import type {
  CircuitComponent,
  CircuitConnection,
  ConnectionEndpoint,
} from "../types/circuit";
import type { Tm1637RuntimeOutput } from "./arduinoRuntime";
import { encodeTm1637Text, type Tm1637DisplayData } from "./tm1637Font";

export interface CircuitValidationIssue {
  id: string;
  type: "hazard" | "warning" | "info";
  title: string;
  message: string;
  componentIds?: string[];
  connectionIds?: string[];
}

export interface CircuitSimulationState {
  isSimulating: boolean;
  activeLeds: Set<string>;
  burstLeds: Set<string>;
  burstLedReasons: Record<string, string>;
  activeServos: Set<string>;
  activeBuzzers: Set<string>;
  activeSensors: Set<string>;
  activeMotors: Set<string>;
  activeLcds: Set<string>;
  activeTransistors: Set<string>;
   activeDiodes: Set<string>;
  rgbLedChannels: Record<string, { red: boolean; green: boolean; blue: boolean }>;
  resistorCalculations: Record<string, { voltage: number; current: number; power: number }>;
  potentiometerWiperVoltages: Record<string, number>;
  ldrResistances: Record<string, number>;
  capacitorVoltages: Record<string, number>;
  servoAngles: Record<string, number>;
  lcdOutputs: Record<string, { row1: string; row2: string }>;
  tm1637Outputs: Record<string, Tm1637DisplayData>;
  mcuDigitalInputs: Record<string, boolean>;
  mcuAnalogInputs: Record<string, number>; // A0..A5 -> 0..1023
  buttonStates: Record<string, boolean>; // componentId -> isPressed
  mcuPinStates?: Record<string, boolean>;
  issues: CircuitValidationIssue[];
  shortCircuitDetected: boolean;
}

// Check if a pin is an intrinsic power source rail
export function isPowerPin(_componentId: string, pinId: string): boolean {
  const p = pinId.toUpperCase();
  return (
    p === "5V" ||
    p === "3V3" ||
    p === "3.3V" ||
    p === "VIN" ||
    p === "VCC" ||
    p === "POSITIVE" ||
    p.startsWith("PWR_5V") ||
    p.startsWith("PWR_3V3") ||
    p === "ICSP_5V"
  );
}

// Check if a pin is an intrinsic ground rail
export function isGroundPin(_componentId: string, pinId: string): boolean {
  const p = pinId.toUpperCase();
  return (
    p === "GND" ||
    p === "GND_TOP" ||
    p === "GND_BOT" ||
    p === "NEGATIVE" ||
    p.startsWith("PWR_GND") ||
    p === "ICSP_GND"
  );
}

// Calculate LDR resistance in Ohms from lightLevel (0% dark -> ~100kΩ, 100% bright -> ~500Ω)
export function getLdrResistance(lightLevel: number): number {
  const clamped = Math.max(0, Math.min(100, lightLevel));
  return Math.round(100_000 / (1 + (clamped / 100) * 199));
}

// Guidance check when user is dragging or hovering a wire
export function evaluatePinGuidance(
  from: ConnectionEndpoint,
  to: ConnectionEndpoint,
  components: CircuitComponent[]
): {
  status: "safe" | "warning" | "hazard";
  message: string;
} {
  if (from.componentId === to.componentId && from.pinId === to.pinId) {
    return { status: "hazard", message: "Cannot connect a pin to itself." };
  }

  const fromComp = components.find((c) => c.id === from.componentId);
  const toComp = components.find((c) => c.id === to.componentId);

  const fromPower =
    (fromComp?.type === "astronics-alpha" || fromComp?.type === "battery-9v") &&
    isPowerPin(from.componentId, from.pinId);
  const toPower =
    (toComp?.type === "astronics-alpha" || toComp?.type === "battery-9v") &&
    isPowerPin(to.componentId, to.pinId);
  const fromGnd =
    (fromComp?.type === "astronics-alpha" || fromComp?.type === "battery-9v") &&
    isGroundPin(from.componentId, from.pinId);
  const toGnd =
    (toComp?.type === "astronics-alpha" || toComp?.type === "battery-9v") &&
    isGroundPin(to.componentId, to.pinId);

  // 1. Direct Short Circuit: Power to GND without any load
  if ((fromPower && toGnd) || (fromGnd && toPower)) {
    return {
      status: "hazard",
      message: "[SHORT CIRCUIT HAZARD] Do not connect Power directly to Ground without a load!",
    };
  }

  // 2. Direct LED to 5V without Resistor Warning
  const isFromLedAnode = fromComp?.type === "led" && from.pinId === "anode";
  const isToLedAnode = toComp?.type === "led" && to.pinId === "anode";
  if ((fromPower && isToLedAnode) || (isFromLedAnode && toPower)) {
    return {
      status: "warning",
      message: "[CAUTION] Connect a 220Ω resistor in series with the LED to prevent burning it out.",
    };
  }

  // 3. LED Reverse Polarity
  const isFromLedCathode = fromComp?.type === "led" && from.pinId === "cathode";
  const isToLedCathode = toComp?.type === "led" && to.pinId === "cathode";
  if ((fromPower && isToLedCathode) || (isFromLedCathode && toPower)) {
    return {
      status: "warning",
      message: "[REVERSE POLARITY] LED Cathode (-) should connect to Ground, not Power.",
    };
  }

  // 4. Polarized Capacitor Reverse Polarity Check
  const isFromCapCathode = fromComp?.type === "capacitor" && from.pinId === "cathode";
  const isToCapCathode = toComp?.type === "capacitor" && to.pinId === "cathode";
  if ((fromPower && isToCapCathode) || (isFromCapCathode && toPower)) {
    return {
      status: "warning",
      message: "[POLARITY WARNING] Electrolytic capacitor cathode (-) must connect to Ground.",
    };
  }

  // 5. DC Motor direct GPIO drive check
  if (fromComp?.type === "dc-motor" || toComp?.type === "dc-motor") {
    const isMcuFrom = fromComp?.type === "astronics-alpha" && from.pinId.startsWith("D");
    const isMcuTo = toComp?.type === "astronics-alpha" && to.pinId.startsWith("D");
    if (isMcuFrom || isMcuTo) {
      return {
        status: "warning",
        message: "[CAUTION] DC Motor inrush current may exceed MCU GPIO rating. Use an NPN transistor driver.",
      };
    }
  }

  return {
    status: "safe",
    message: `[CONNECTED] Valid connection: ${fromComp?.name ?? "Pin"} (${from.pinId}) ↔ ${toComp?.name ?? "Pin"} (${to.pinId})`,
  };
}

// Keypad 4x4 Matrix lookup
const KEYPAD_MATRIX: Record<string, { row: string; col: string }> = {
  "1": { row: "r1", col: "c1" },
  "2": { row: "r1", col: "c2" },
  "3": { row: "r1", col: "c3" },
  "A": { row: "r1", col: "c4" },
  "4": { row: "r2", col: "c1" },
  "5": { row: "r2", col: "c2" },
  "6": { row: "r2", col: "c3" },
  "B": { row: "r2", col: "c4" },
  "7": { row: "r3", col: "c1" },
  "8": { row: "r3", col: "c2" },
  "9": { row: "r3", col: "c3" },
  "C": { row: "r3", col: "c4" },
  "*": { row: "r4", col: "c1" },
  "0": { row: "r4", col: "c2" },
  "#": { row: "r4", col: "c3" },
  "D": { row: "r4", col: "c4" },
};

/**
 * Solve Circuit Network (Pro-Grade Pin & Component Simulation):
 * Evaluates closed electrical loops, internal breadboard/switch/keypad busses,
 * active semiconductor switching (Diodes, NPN Transistors, LEDs, RGB LEDs),
 * voltage dividers (Potentiometers, Photoresistors), and MCU GPIO/ADC/PWM signals.
 */
export function solveCircuit(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  buttonStates: Record<string, boolean>,
  isSimulating: boolean,
  mcuPinStates: Record<string, boolean> = {},
  mcuPwmValues: Record<string, number> = {},
  mcuLcdText?: { row1: string; row2: string } | undefined,
  boardPinStates: Record<string, Record<string, boolean>> = {},
  boardPwmValues: Record<string, Record<string, number>> = {},
  mcuTm1637Output?: Tm1637RuntimeOutput | null,
  boardTm1637Outputs: Record<string, Tm1637RuntimeOutput | null> = {}
): CircuitSimulationState {
  const activeLeds = new Set<string>();
  const burstLeds = new Set<string>();
  const burstLedReasons: Record<string, string> = {};
  const activeServos = new Set<string>();
  const activeBuzzers = new Set<string>();
  const activeSensors = new Set<string>();
  const activeMotors = new Set<string>();
  const activeLcds = new Set<string>();
  const activeTransistors = new Set<string>();
  const activeDiodes = new Set<string>();
  const rgbLedChannels: Record<string, { red: boolean; green: boolean; blue: boolean }> = {};
  const resistorCalculations: Record<string, { voltage: number; current: number; power: number }> = {};
  const potentiometerWiperVoltages: Record<string, number> = {};
  const ldrResistances: Record<string, number> = {};
  const capacitorVoltages: Record<string, number> = {};
  const servoAngles: Record<string, number> = {};
  const lcdOutputs: Record<string, { row1: string; row2: string }> = {};
  const tm1637Outputs: Record<string, Tm1637DisplayData> = {};
  const mcuDigitalInputs: Record<string, boolean> = {};
  const mcuAnalogInputs: Record<string, number> = {};
  const issues: CircuitValidationIssue[] = [];
  let shortCircuitDetected = false;

  const pinKey = (endpoint: ConnectionEndpoint) => `${endpoint.componentId}:${endpoint.pinId}`;

  // 1. Graph of zero-resistance conductors (wires, closed switches, breadboard strips, keypad contacts)
  const directConductorsGraph = new Map<string, Set<string>>();

  // 2. Graph of conductors + active forward-biased semiconductors (no passive resistors)
  //    Used to verify whether an LED has a current-limiting resistor in series on its branch!
  const unresistedGraph = new Map<string, Set<string>>();

  // 3. Full electrical circuit graph (includes resistors, LDRs, potentiometers, and active loads)
  const fullCircuitGraph = new Map<string, Set<string>>();

  const addEdgeToGraph = (graph: Map<string, Set<string>>, a: string, b: string) => {
    if (!graph.has(a)) graph.set(a, new Set());
    if (!graph.has(b)) graph.set(b, new Set());
    graph.get(a)!.add(b);
    graph.get(b)!.add(a);
  };

  const addDirectEdge = (a: string, b: string) => {
    addEdgeToGraph(directConductorsGraph, a, b);
    addEdgeToGraph(unresistedGraph, a, b);
    addEdgeToGraph(fullCircuitGraph, a, b);
  };

  const addSemiconductorEdge = (a: string, b: string) => {
    addEdgeToGraph(unresistedGraph, a, b);
    addEdgeToGraph(fullCircuitGraph, a, b);
  };

  const addResistiveEdge = (a: string, b: string) => {
    addEdgeToGraph(fullCircuitGraph, a, b);
  };

  // Add all external jumper wires
  connections.forEach((conn) => {
    addDirectEdge(pinKey(conn.from), pinKey(conn.to));
  });

  // Add internal component pin aliases and passive conduction paths
  components.forEach((comp) => {
    if (comp.type === "astronics-alpha") {
      // Digital pin aliases: D0..D13 <-> 0..13
      for (let i = 0; i <= 13; i++) {
        addDirectEdge(`${comp.id}:D${i}`, `${comp.id}:${i}`);
      }
      // Onboard LEDs internally tied to D13 / power status
      addDirectEdge(`${comp.id}:D13`, `${comp.id}:LED1`);

      // Internal 5V bus
      ["VCC", "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5", "ICSP_5V"].forEach((p) =>
        addDirectEdge(`${comp.id}:5V`, `${comp.id}:${p}`)
      );
      // Internal 3.3V bus
      ["3.3V", "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5"].forEach((p) =>
        addDirectEdge(`${comp.id}:3V3`, `${comp.id}:${p}`)
      );
      // Internal GND bus
      ["GND", "GND_TOP", "PWR_GND_1", "PWR_GND_2", "PWR_GND_3", "PWR_GND_4", "PWR_GND_5", "ICSP_GND"].forEach((p) =>
        addDirectEdge(`${comp.id}:GND_BOT`, `${comp.id}:${p}`)
      );
      // ATmega328P I2C aliases: SDA <-> A4, SCL <-> A5
      addDirectEdge(`${comp.id}:SDA`, `${comp.id}:A4`);
      addDirectEdge(`${comp.id}:SCL`, `${comp.id}:A5`);

      // ICSP hardware aliases to ATmega328P SPI and Reset lines (from Schematic ISCP1 & ISCP2)
      addDirectEdge(`${comp.id}:ICSP_MISO`, `${comp.id}:D12`);
      addDirectEdge(`${comp.id}:ICSP_MOSI`, `${comp.id}:D11`);
      addDirectEdge(`${comp.id}:ICSP_SCK`, `${comp.id}:D13`);
      addDirectEdge(`${comp.id}:ICSP_RST`, `${comp.id}:RST`);
    } else if (comp.type === "breadboard") {
      // Top & Bottom power rail buses: all 30 holes internally connected along each horizontal rail
      for (let i = 1; i <= 30; i++) {
        addDirectEdge(`${comp.id}:top_pwr_pos`, `${comp.id}:top_pos_${i}`);
        addDirectEdge(`${comp.id}:top_pwr_neg`, `${comp.id}:top_neg_${i}`);
        addDirectEdge(`${comp.id}:bot_pwr_pos`, `${comp.id}:bot_pos_${i}`);
        addDirectEdge(`${comp.id}:bot_pwr_neg`, `${comp.id}:bot_neg_${i}`);
      }
      // Rail aliases
      addDirectEdge(`${comp.id}:rail_top_pos`, `${comp.id}:top_pwr_pos`);
      addDirectEdge(`${comp.id}:rail_top_neg`, `${comp.id}:top_pwr_neg`);
      addDirectEdge(`${comp.id}:rail_bot_pos`, `${comp.id}:bot_pwr_pos`);
      addDirectEdge(`${comp.id}:rail_bot_neg`, `${comp.id}:bot_pwr_neg`);

      // 30 Columns:
      // Top section: rows f, g, h, i, j (plus uppercase and backward-compat)
      // Bottom section: rows a, b, c, d, e (plus uppercase and backward-compat)
      for (let col = 1; col <= 30; col++) {
        const topHub = `${comp.id}:col_${col}_top`;
        (["f", "g", "h", "i", "j", "F", "G", "H", "I", "J"] as const).forEach((row) => {
          addDirectEdge(topHub, `${comp.id}:${row}${col}`);
        });
        const botHub = `${comp.id}:col_${col}_bot`;
        (["a", "b", "c", "d", "e", "A", "B", "C", "D", "E"] as const).forEach((row) => {
          addDirectEdge(botHub, `${comp.id}:${row}${col}`);
        });
      }
    } else if (comp.type === "push-button") {
      // 4-pin tactile switch: Side 1 (pin1a, pin1b, pin1) is internally tied; Side 2 (pin2a, pin2b, pin2) is internally tied
      addDirectEdge(`${comp.id}:pin1a`, `${comp.id}:pin1b`);
      addDirectEdge(`${comp.id}:pin1a`, `${comp.id}:pin1`);
      addDirectEdge(`${comp.id}:pin2a`, `${comp.id}:pin2b`);
      addDirectEdge(`${comp.id}:pin2a`, `${comp.id}:pin2`);

      const isPressed = Boolean(
        buttonStates[comp.id] ||
        comp.properties["isPressed"] ||
        comp.properties["pressed"] ||
        comp.properties["state"] === "pressed" ||
        comp.properties["state"] === "on"
      );
      const contactType = String(comp.properties["contactType"] || "").toLowerCase();
      const normallyOpen = comp.properties["normallyOpen"] !== undefined
        ? Boolean(comp.properties["normallyOpen"])
        : contactType === "nc" ? false : true;
      const isClosed = normallyOpen ? isPressed : !isPressed;
      if (isClosed) {
        addDirectEdge(`${comp.id}:pin1a`, `${comp.id}:pin2a`);
      }
    } else if (comp.type === "slide-switch") {
      // SPDT switch: common connects to terminal1 (left) or terminal2 (right)
      const state = String(comp.properties["state"] || "left").toLowerCase();
      const isLeft = state === "left" || state === "off" || state === "terminal1";
      if (isLeft) {
        addDirectEdge(`${comp.id}:terminal1`, `${comp.id}:common`);
      } else {
        addDirectEdge(`${comp.id}:terminal2`, `${comp.id}:common`);
      }
    } else if (comp.type === "keypad-4x4") {
      // 4x4 Matrix Keypad: pressing a key shorts its Row pin (r1..r4) to its Column pin (c1..c4)
      const pressedKey = ((comp.properties["pressedKey"] as string) || "").toUpperCase();
      const mapping = KEYPAD_MATRIX[pressedKey];
      if (mapping) {
        addDirectEdge(`${comp.id}:${mapping.row}`, `${comp.id}:${mapping.col}`);
      }
    } else if (comp.type === "resistor") {
      // Support legacy terminal-1 / terminal-2 aliases
      addDirectEdge(`${comp.id}:pin1`, `${comp.id}:terminal-1`);
      addDirectEdge(`${comp.id}:pin2`, `${comp.id}:terminal-2`);
      // Resistor conducts in fullCircuitGraph (NOT zero-ohm directConductorsGraph or unresistedGraph)
      addResistiveEdge(`${comp.id}:pin1`, `${comp.id}:pin2`);
    } else if (comp.type === "photoresistor") {
      addDirectEdge(`${comp.id}:pin1`, `${comp.id}:terminal1`);
      addDirectEdge(`${comp.id}:pin2`, `${comp.id}:terminal2`);
      const lightLevel = comp.properties["lightLevel"] !== undefined
        ? Number(comp.properties["lightLevel"])
        : comp.properties["lux"] !== undefined
        ? Math.round((Number(comp.properties["lux"]) / 1000) * 100)
        : 50;
      ldrResistances[comp.id] = getLdrResistance(lightLevel);
      addResistiveEdge(`${comp.id}:terminal1`, `${comp.id}:terminal2`);
    } else if (comp.type === "potentiometer") {
      addResistiveEdge(`${comp.id}:terminal1`, `${comp.id}:terminal2`);
      addResistiveEdge(`${comp.id}:terminal1`, `${comp.id}:wiper`);
      addResistiveEdge(`${comp.id}:wiper`, `${comp.id}:terminal2`);
    }
  });

  // Helper to find reachable pins from start nodes
  const getReachablePins = (startPins: string[], graph: Map<string, Set<string>>): Set<string> => {
    const visited = new Set<string>();
    const queue = [...startPins];
    startPins.forEach((p) => visited.add(p));

    while (queue.length > 0) {
      const curr = queue.shift()!;
      const neighbors = graph.get(curr);
      if (neighbors) {
        neighbors.forEach((next) => {
          if (!visited.has(next)) {
            visited.add(next);
            queue.push(next);
          }
        });
      }
    }
    return visited;
  };

  // Identify primary Power and Ground sources (and their voltage levels)
  const powerPins: string[] = [];
  const groundPins: string[] = [];
  const pinSupplyVoltage = new Map<string, number>();

  components.forEach((comp) => {
    if (comp.type === "astronics-alpha") {
      // 5V rails
      ["5V", "VCC", "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5", "ICSP_5V"].forEach((p) => {
        const key = `${comp.id}:${p}`;
        powerPins.push(key);
        pinSupplyVoltage.set(key, 5.0);
      });
      // 3.3V rails
      ["3V3", "3.3V", "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5"].forEach((p) => {
        const key = `${comp.id}:${p}`;
        powerPins.push(key);
        pinSupplyVoltage.set(key, 3.3);
      });
      // VIN rail
      powerPins.push(`${comp.id}:VIN`);
      pinSupplyVoltage.set(`${comp.id}:VIN`, 5.0);

      const compPins = boardPinStates[comp.id] ?? mcuPinStates;
      const compPwms = boardPwmValues[comp.id] ?? mcuPwmValues;

      // Dynamic MCU-driven GPIO outputs
      Object.entries(compPins).forEach(([pin, isHigh]) => {
        const cleanPin = pin.replace(/^D/i, "");
        const dPinKey = `${comp.id}:D${cleanPin}`;
        const numPinKey = `${comp.id}:${cleanPin}`;
        if (isHigh) {
          powerPins.push(dPinKey, numPinKey);
          pinSupplyVoltage.set(dPinKey, 5.0);
          pinSupplyVoltage.set(numPinKey, 5.0);
        } else {
          // Active LOW output sinks current to Ground!
          groundPins.push(dPinKey, numPinKey);
        }
      });

      // Dynamic MCU PWM outputs (e.g. analogWrite driven motors/LEDs/buzzers)
      Object.entries(compPwms).forEach(([pin, pwm]) => {
        if (pwm > 0) {
          const cleanPin = pin.replace(/^D/i, "");
          const dPinKey = `${comp.id}:D${cleanPin}`;
          const numPinKey = `${comp.id}:${cleanPin}`;
          if (!powerPins.includes(dPinKey)) {
            powerPins.push(dPinKey, numPinKey);
            pinSupplyVoltage.set(dPinKey, (pwm / 255) * 5.0);
            pinSupplyVoltage.set(numPinKey, (pwm / 255) * 5.0);
          }
        }
      });

      [
        "GND",
        "GND_TOP",
        "GND_BOT",
        "PWR_GND_1",
        "PWR_GND_2",
        "PWR_GND_3",
        "PWR_GND_4",
        "PWR_GND_5",
      ].forEach((p) => groundPins.push(`${comp.id}:${p}`));
    } else if (comp.type === "battery-9v") {
      const v = Math.max(1, (comp.properties["voltage"] as number) ?? 9);
      const posKey = `${comp.id}:positive`;
      powerPins.push(posKey);
      pinSupplyVoltage.set(posKey, v);
      groundPins.push(`${comp.id}:negative`);
    }
  });

  // =========================================================
  // MULTI-PASS RELAXATION SOLVER FOR ACTIVE & SEMICONDUCTOR ELEMENTS
  // Propagates conduction through Diodes, NPN Transistors, PIR Sensors,
  // Potentiometer Wipers, LEDs, RGB LEDs, DC Motors, and Buzzers
  // =========================================================
  for (let pass = 0; pass < 6; pass++) {
    const reachPow = getReachablePins(powerPins, fullCircuitGraph);
    const reachGnd = getReachablePins(groundPins, fullCircuitGraph);

    components.forEach((comp) => {
      if (comp.type === "diode") {
        const aKey = `${comp.id}:anode`;
        const cKey = `${comp.id}:cathode`;
        if (reachPow.has(aKey) && reachGnd.has(cKey)) {
          if (isSimulating) activeDiodes.add(comp.id);
          addSemiconductorEdge(aKey, cKey);
        }
      } else if (comp.type === "transistor-npn") {
        const bKey = `${comp.id}:base`;
        const cKey = `${comp.id}:collector`;
        const eKey = `${comp.id}:emitter`;
        // NPN conducts Collector -> Emitter when Base is driven HIGH relative to grounded Emitter
        if (reachPow.has(bKey) && reachGnd.has(eKey)) {
          if (isSimulating) activeTransistors.add(comp.id);
          addSemiconductorEdge(cKey, eKey);
          addEdgeToGraph(directConductorsGraph, cKey, eKey);
        }
      } else if (comp.type === "pir-sensor") {
        // PIR OUT pin only drives HIGH (5V) when PIR sensor itself has VCC & GND connected AND motionDetected is true
        const vccPowered = reachPow.has(`${comp.id}:vcc`);
        const gndConnected = reachGnd.has(`${comp.id}:gnd`);
        const motion = Boolean(comp.properties["motionDetected"] || comp.properties["motion"]);
        const outKey = `${comp.id}:out`;
        if (vccPowered && gndConnected) {
          if (motion && !powerPins.includes(outKey)) {
            powerPins.push(outKey);
            pinSupplyVoltage.set(outKey, 5.0);
          } else if (!motion && !groundPins.includes(outKey)) {
            groundPins.push(outKey);
          }
        }
      } else if (comp.type === "led") {
        const aKey = `${comp.id}:anode`;
        const cKey = `${comp.id}:cathode`;
        if (reachPow.has(aKey) && reachGnd.has(cKey)) {
          addSemiconductorEdge(aKey, cKey);
        }
      } else if (comp.type === "rgb-led") {
        const commonType = String(comp.properties["commonType"] || comp.properties["polarity"] || "cathode").toLowerCase();
        const comKey = `${comp.id}:common`;
        (["red", "green", "blue"] as const).forEach((ch) => {
          const chKey = `${comp.id}:${ch}`;
          if (commonType === "anode") {
            if (reachPow.has(comKey) && reachGnd.has(chKey)) {
              addSemiconductorEdge(comKey, chKey);
            }
          } else {
            if (reachPow.has(chKey) && reachGnd.has(comKey)) {
              addSemiconductorEdge(chKey, comKey);
            }
          }
        });
      } else if (comp.type === "dc-motor" || comp.type === "buzzer") {
        const posKey = `${comp.id}:positive`;
        const negKey = `${comp.id}:negative`;
        if (
          (reachPow.has(posKey) && reachGnd.has(negKey)) ||
          (comp.type === "dc-motor" && reachPow.has(negKey) && reachGnd.has(posKey))
        ) {
          addSemiconductorEdge(posKey, negKey);
        }
      }
    });
  }

  // Evaluate reachability through pure zero-resistance direct conductors for Short Circuit Detection
  const directReachableFromPower = getReachablePins(powerPins, directConductorsGraph);
  const directReachableFromGround = getReachablePins(groundPins, directConductorsGraph);
  groundPins.forEach((gPin) => {
    if (directReachableFromPower.has(gPin)) {
      shortCircuitDetected = true;
    }
  });

  if (shortCircuitDetected) {
    issues.push({
      id: "direct-short-circuit",
      type: "hazard",
      title: "Direct Short Circuit!",
      message:
        "Direct zero-resistance path detected between Power and Ground! Disconnect or add a load immediately to prevent damage.",
    });
  }

  // Final reachability maps
  const fullReachableFromPower = getReachablePins(powerPins, fullCircuitGraph);
  const fullReachableFromGround = getReachablePins(groundPins, fullCircuitGraph);
  const unresistedFromPower = getReachablePins(powerPins, unresistedGraph);
  const unresistedFromGround = getReachablePins(groundPins, unresistedGraph);

  // Helper to estimate supply voltage feeding a component node
  const getNodeSupplyVoltage = (nodeKey: string): number => {
    const reachable = getReachablePins([nodeKey], fullCircuitGraph);
    let maxV = 5.0;
    reachable.forEach((p) => {
      const v = pinSupplyVoltage.get(p);
      if (v !== undefined && v > maxV) {
        maxV = v;
      } else if (v !== undefined && maxV === 5.0 && v === 3.3) {
        maxV = 3.3;
      }
    });
    return maxV;
  };

  // =========================================================
  // 1. EVALUATE POTENTIOMETERS (3-Pin Voltage Divider)
  // =========================================================
  components
    .filter((c) => c.type === "potentiometer")
    .forEach((pot) => {
      const pos = Math.max(0, Math.min(100, Number(pot.properties["position"] ?? pot.properties["wiperPosition"] ?? 50)));
      const t1Key = `${pot.id}:terminal1`;
      const t2Key = `${pot.id}:terminal2`;
      const vSupply = getNodeSupplyVoltage(t1Key);

      if (fullReachableFromPower.has(t1Key) && fullReachableFromGround.has(t2Key)) {
        const vWiper = vSupply * (pos / 100);
        potentiometerWiperVoltages[pot.id] = Math.round(vWiper * 100) / 100;
      } else if (fullReachableFromPower.has(t2Key) && fullReachableFromGround.has(t1Key)) {
        const vWiper = vSupply * ((100 - pos) / 100);
        potentiometerWiperVoltages[pot.id] = Math.round(vWiper * 100) / 100;
      } else if (fullReachableFromPower.has(t1Key) || fullReachableFromPower.has(t2Key)) {
        // Used as a 2-terminal variable resistor (rheostat)
        potentiometerWiperVoltages[pot.id] = vSupply;
      }
    });

  // =========================================================
  // 2. EVALUATE DIODES (Forward vs Reverse Bias)
  // =========================================================
  components
    .filter((c) => c.type === "diode")
    .forEach((diode) => {
      const aKey = `${diode.id}:anode`;
      const cKey = `${diode.id}:cathode`;

      if (
        !activeDiodes.has(diode.id) &&
        unresistedFromPower.has(cKey) &&
        unresistedFromGround.has(aKey)
      ) {
        issues.push({
          id: `diode-reverse-${diode.id}`,
          type: "warning",
          title: `Diode Reverse Biased (${diode.name})`,
          message: `${diode.name} cathode (-) is at positive potential and anode (+) is at ground; diode is blocking current.`,
          componentIds: [diode.id],
        });
      }
    });

  // =========================================================
  // 3. EVALUATE LEDs (With Accurate Branch Series-Resistor Check)
  // =========================================================
  components
    .filter((c) => c.type === "led")
    .forEach((led) => {
      const aKey = `${led.id}:anode`;
      const cKey = `${led.id}:cathode`;

      if (fullReachableFromPower.has(aKey) && fullReachableFromGround.has(cKey)) {
        // An LED is missing a series resistor if its anode reaches Power AND its cathode
        // reaches Ground through the unresistedGraph (meaning a path exists that bypasses all resistors)!
        const bypassedResistors =
          unresistedFromPower.has(aKey) && unresistedFromGround.has(cKey);

        let branchResistance = 0;
        if (!bypassedResistors) {
          const anodeBranch = getReachablePins([aKey], unresistedGraph);
          const cathodeBranch = getReachablePins([cKey], unresistedGraph);
          components
            .filter((c) => c.type === "resistor")
            .forEach((res) => {
              const p1 = `${res.id}:pin1`;
              const p2 = `${res.id}:pin2`;
              if (
                anodeBranch.has(p1) ||
                anodeBranch.has(p2) ||
                cathodeBranch.has(p1) ||
                cathodeBranch.has(p2)
              ) {
                const rVal = (res.properties["resistance"] as number) || 220;
                branchResistance += rVal;
              }
            });
        }

        // User requirement:
        // 1. If resistance is below 220Ω (including 0Ω unresisted): LED bursts! Do not glow normally.
        // 2. If resistance is higher than what it needs (>1000Ω): do NOT glow the LED.
        // 3. If between 220Ω and 1000Ω: normal bright glow!
        if (bypassedResistors || branchResistance < 220) {
          if (isSimulating) {
            burstLeds.add(led.id);
            burstLedReasons[led.id] =
              bypassedResistors || branchResistance === 0
                ? "NO RESISTOR"
                : `${Math.round(branchResistance)}Ω (<220Ω)`;
          }
          issues.push({
            id: `led-burst-${led.id}`,
            type: "hazard",
            title: `LED Burst Hazard (${led.name})!`,
            message: `${led.name} branch series resistance (${branchResistance > 0 ? branchResistance + "Ω" : "0Ω"}) is below the minimum required 220Ω! Without sufficient current limiting, excessive current (>25mA) has caused the LED diode to permanently burst.`,
            componentIds: [led.id],
          });
        } else if (branchResistance > 1000) {
          // Current too weak to illuminate LED - do NOT add to activeLeds
          issues.push({
            id: `led-high-resistance-${led.id}`,
            type: "info",
            title: `Low Current - LED Off (${led.name})`,
            message: `${led.name} series resistance is ${branchResistance}Ω, which is higher than required (recommended: 220Ω–1kΩ). Current is too weak to illuminate the LED diode.`,
            componentIds: [led.id],
          });
        } else {
          // Normal operating range: 220Ω to 1000Ω
          if (isSimulating) {
            activeLeds.add(led.id);
          }
        }
      } else if (unresistedFromPower.has(cKey) && unresistedFromGround.has(aKey)) {
        issues.push({
          id: `led-reverse-${led.id}`,
          type: "warning",
          title: `Reverse Polarity (${led.name})`,
          message: `${led.name} is wired backwards! Connect Anode (+) to positive and Cathode (-) to Ground.`,
          componentIds: [led.id],
        });
      }
    });

  // =========================================================
  // 3.5. EVALUATE PUSH BUTTONS (Dead Short Circuit Detection)
  // =========================================================
  components
    .filter((c) => c.type === "push-button")
    .forEach((btn) => {
      const p1Pow =
        directReachableFromPower.has(`${btn.id}:pin1a`) ||
        directReachableFromPower.has(`${btn.id}:pin1b`) ||
        directReachableFromPower.has(`${btn.id}:pin1`);
      const p2Gnd =
        directReachableFromGround.has(`${btn.id}:pin2a`) ||
        directReachableFromGround.has(`${btn.id}:pin2b`) ||
        directReachableFromGround.has(`${btn.id}:pin2`);
      const p2Pow =
        directReachableFromPower.has(`${btn.id}:pin2a`) ||
        directReachableFromPower.has(`${btn.id}:pin2b`) ||
        directReachableFromPower.has(`${btn.id}:pin2`);
      const p1Gnd =
        directReachableFromGround.has(`${btn.id}:pin1a`) ||
        directReachableFromGround.has(`${btn.id}:pin1b`) ||
        directReachableFromGround.has(`${btn.id}:pin1`);

      if ((p1Pow && p2Gnd) || (p2Pow && p1Gnd)) {
        issues.push({
          id: `button-short-${btn.id}`,
          type: "hazard",
          title: `Push Button Short Circuit Hazard (${btn.name})!`,
          message: `Pressing ${btn.name} shorts +5V directly into Ground with 0Ω resistance! This will cause a dead short circuit, overheating the board's regulator or tripping your USB port. Use a 10kΩ pull-down resistor or place a load (like an LED + resistor) in series.`,
          componentIds: [btn.id],
        });
      }
    });

  // =========================================================
  // 4. EVALUATE RESISTORS (Ohm's Law V = I*R, I = V/R, P = I²*R)
  // =========================================================
  components
    .filter((c) => c.type === "resistor")
    .forEach((res) => {
      const p1Key = `${res.id}:pin1`;
      const p2Key = `${res.id}:pin2`;
      const rVal = Math.max(1, (res.properties["resistance"] as number) || 220);

      const p1Pow = fullReachableFromPower.has(p1Key);
      const p2Gnd = fullReachableFromGround.has(p2Key);
      const p2Pow = fullReachableFromPower.has(p2Key);
      const p1Gnd = fullReachableFromGround.has(p1Key);

      if ((p1Pow && p2Gnd) || (p2Pow && p1Gnd)) {
        const vSupply = getNodeSupplyVoltage(p1Key);
        // Check if an LED or Diode is in series on this branch to subtract forward voltage drop
        const branchNodes = getReachablePins([p1Key], unresistedGraph);
        const branchNodes2 = getReachablePins([p2Key], unresistedGraph);
        let vDrop = 0;
        components.forEach((c) => {
          if (c.type === "led" && activeLeds.has(c.id)) {
            if (
              branchNodes.has(`${c.id}:anode`) ||
              branchNodes.has(`${c.id}:cathode`) ||
              branchNodes2.has(`${c.id}:anode`) ||
              branchNodes2.has(`${c.id}:cathode`)
            ) {
              vDrop = Math.max(vDrop, 2.0); // Standard 2.0V LED Vf
            }
          } else if (c.type === "diode" && activeDiodes.has(c.id)) {
            if (
              branchNodes.has(`${c.id}:anode`) ||
              branchNodes.has(`${c.id}:cathode`) ||
              branchNodes2.has(`${c.id}:anode`) ||
              branchNodes2.has(`${c.id}:cathode`)
            ) {
              vDrop += 0.7;
            }
          }
        });

        const voltage = Math.max(0.1, vSupply - vDrop);
        const current = voltage / rVal; // I = V / R (Amperes)
        const power = current * current * rVal; // P = I² * R (Watts)

        resistorCalculations[res.id] = { voltage, current, power };

        if (power > 0.25) {
          issues.push({
            id: `resistor-wattage-overload-${res.id}`,
            type: "hazard",
            title: `Wattage Exceeded (${res.name})`,
            message: `${res.name} is dissipating ${(power * 1000).toFixed(0)} mW, exceeding its 250 mW (1/4 Watt) rating! The resistor will rapidly overheat and smoke. Increase resistance or use a power resistor.`,
            componentIds: [res.id],
          });
        }

        if (rVal < 10 && vDrop === 0) {
          issues.push({
            id: `resistor-low-${res.id}`,
            type: "warning",
            title: `High Current Draw (${res.name})`,
            message: `Resistance (${rVal}Ω) is very low; current draw is ${(current * 1000).toFixed(1)} mA (${power.toFixed(2)} W).`,
            componentIds: [res.id],
          });
        }
      }
    });

  // =========================================================
  // 5. EVALUATE RGB LEDs (Common Cathode & Common Anode)
  // =========================================================
  components
    .filter((c) => c.type === "rgb-led")
    .forEach((rgb) => {
      const commonType = String(rgb.properties["commonType"] || rgb.properties["polarity"] || "cathode").toLowerCase();
      const comKey = `${rgb.id}:common`;
      const rKey = `${rgb.id}:red`;
      const gKey = `${rgb.id}:green`;
      const bKey = `${rgb.id}:blue`;

      if (commonType === "anode") {
        const comPowered = fullReachableFromPower.has(comKey);
        const rOn = comPowered && fullReachableFromGround.has(rKey);
        const gOn = comPowered && fullReachableFromGround.has(gKey);
        const bOn = comPowered && fullReachableFromGround.has(bKey);
        rgbLedChannels[rgb.id] = { red: rOn, green: gOn, blue: bOn };
      } else {
        const comGrounded = fullReachableFromGround.has(comKey);
        const rOn = comGrounded && fullReachableFromPower.has(rKey);
        const gOn = comGrounded && fullReachableFromPower.has(gKey);
        const bOn = comGrounded && fullReachableFromPower.has(bKey);
        rgbLedChannels[rgb.id] = { red: rOn, green: gOn, blue: bOn };
      }

      // Check series resistance for any actively powered channels
      const activeState = rgbLedChannels[rgb.id];
      if (activeState && (activeState.red || activeState.green || activeState.blue)) {
        const channelsToCheck = [
          { name: "red", active: activeState.red, pinKey: rKey },
          { name: "green", active: activeState.green, pinKey: gKey },
          { name: "blue", active: activeState.blue, pinKey: bKey },
        ];

        for (const ch of channelsToCheck) {
          if (!ch.active) continue;

          let bypassed = false;
          let branchResistance = 0;

          if (commonType === "anode") {
            bypassed = unresistedFromPower.has(comKey) && unresistedFromGround.has(ch.pinKey);
            if (!bypassed) {
              const comBranch = getReachablePins([comKey], unresistedGraph);
              const chBranch = getReachablePins([ch.pinKey], unresistedGraph);
              components
                .filter((c) => c.type === "resistor")
                .forEach((res) => {
                  const p1 = `${res.id}:pin1`;
                  const p2 = `${res.id}:pin2`;
                  if (comBranch.has(p1) || comBranch.has(p2) || chBranch.has(p1) || chBranch.has(p2)) {
                    branchResistance += (res.properties["resistance"] as number) || 220;
                  }
                });
            }
          } else {
            bypassed = unresistedFromPower.has(ch.pinKey) && unresistedFromGround.has(comKey);
            if (!bypassed) {
              const chBranch = getReachablePins([ch.pinKey], unresistedGraph);
              const comBranch = getReachablePins([comKey], unresistedGraph);
              components
                .filter((c) => c.type === "resistor")
                .forEach((res) => {
                  const p1 = `${res.id}:pin1`;
                  const p2 = `${res.id}:pin2`;
                  if (chBranch.has(p1) || chBranch.has(p2) || comBranch.has(p1) || comBranch.has(p2)) {
                    branchResistance += (res.properties["resistance"] as number) || 220;
                  }
                });
            }
          }

          if (bypassed || branchResistance < 220) {
            if (isSimulating) {
              burstLeds.add(rgb.id);
              burstLedReasons[rgb.id] =
                bypassed || branchResistance === 0
                  ? "NO RESISTOR"
                  : `${Math.round(branchResistance)}Ω (<220Ω)`;
            }
            issues.push({
              id: `rgb-burst-${rgb.id}-${ch.name}`,
              type: "hazard",
              title: `RGB LED Burst Hazard (${rgb.name} - ${ch.name.toUpperCase()})!`,
              message: `${rgb.name} ${ch.name} channel series resistance (${branchResistance > 0 ? branchResistance + "Ω" : "0Ω"}) is below the minimum required 220Ω! Without sufficient current limiting, excessive forward current has permanently damaged the internal diode junction.`,
              componentIds: [rgb.id],
            });
            break;
          }
        }
      }

      if (!isSimulating || burstLeds.has(rgb.id)) {
        rgbLedChannels[rgb.id] = { red: false, green: false, blue: false };
      }
    });

  // =========================================================
  // 6. EVALUATE DC MOTORS (Supports Forward/Reverse & NPN Switching)
  // =========================================================
  components
    .filter((c) => c.type === "dc-motor")
    .forEach((motor) => {
      const posKey = `${motor.id}:positive`;
      const negKey = `${motor.id}:negative`;

      const forwardRun = fullReachableFromPower.has(posKey) && fullReachableFromGround.has(negKey);
      const reverseRun = fullReachableFromPower.has(negKey) && fullReachableFromGround.has(posKey);

      if (forwardRun || reverseRun) {
        if (isSimulating) activeMotors.add(motor.id);

        // Check if directly connected to MCU GPIO pin without a transistor driver
        connections.forEach((conn) => {
          if (
            conn.from.componentId === motor.id ||
            conn.to.componentId === motor.id
          ) {
            const other = conn.from.componentId === motor.id ? conn.to : conn.from;
            const otherComp = components.find((c) => c.id === other.componentId);
            if (otherComp?.type === "astronics-alpha" && /^D?\d+$/.test(other.pinId)) {
              issues.push({
                id: `motor-gpio-${motor.id}`,
                type: "warning",
                title: `Inductive Load on GPIO (${motor.name})`,
                message: `${motor.name} is driven directly by pin ${other.pinId}. Use an NPN transistor driver and flyback diode for high-current loads.`,
                componentIds: [motor.id],
              });
            }
          }
        });
      }
    });

  // =========================================================
  // 7. EVALUATE SERVO MOTORS (Requires VCC + GND + Signal Pin!)
  // =========================================================
  components
    .filter((c) => c.type === "servo")
    .forEach((servo) => {
      const vccKey = `${servo.id}:vcc`;
      const gndKey = `${servo.id}:gnd`;
      const sigKey = `${servo.id}:signal`;

      const hasVccPower = fullReachableFromPower.has(vccKey);
      const hasGnd = fullReachableFromGround.has(gndKey);
      const hasPower = hasVccPower && hasGnd;
      const sigReachable = getReachablePins([sigKey], fullCircuitGraph);

      // Check if signal pin is connected to an MCU pin or active signal
      let connectedMcuPin: string | null = null;
      let connectedBoardId: string | null = null;
      components
        .filter((c) => c.type === "astronics-alpha")
        .forEach((board) => {
          for (let i = 0; i <= 13; i++) {
            if (sigReachable.has(`${board.id}:D${i}`) || sigReachable.has(`${board.id}:${i}`)) {
              connectedMcuPin = `${i}`;
              connectedBoardId = board.id;
            }
          }
        });

      const vSupply = getNodeSupplyVoltage(vccKey);

      // 1. Overvoltage check (e.g. 9V battery directly powering SG90 rated for 4.8-6.0V)
      if (hasVccPower && vSupply > 6.0) {
        issues.push({
          id: `servo-overvoltage-${servo.id}`,
          type: "hazard",
          title: `Overvoltage Hazard on Servo (${servo.name})!`,
          message: `${servo.name} is connected to ${vSupply.toFixed(1)}V! SG90 micro servos are rated for 4.8V–6.0V maximum. Supplying 9V will burn out the internal motor driver chip. Connect to the Astronics Alpha 5V rail instead.`,
          componentIds: [servo.id],
        });
      }

      // 2. Missing VCC or GND diagnoses
      if (!hasVccPower) {
        issues.push({
          id: `servo-no-vcc-${servo.id}`,
          type: "warning",
          title: `Servo Missing VCC Power (${servo.name})`,
          message: `${servo.name} middle red wire (VCC) is not connected to +5V! An SG90 servo motor requires continuous +5V power to move.`,
          componentIds: [servo.id],
        });
      }

      if (!hasGnd) {
        issues.push({
          id: `servo-no-gnd-${servo.id}`,
          type: "warning",
          title: `Servo Missing Ground (${servo.name})`,
          message: `${servo.name} brown wire (GND) is not connected to Ground (GND)! The motor requires a ground return path to operate.`,
          componentIds: [servo.id],
        });
      }

      // 3. Movement and active state evaluation
      if (hasPower) {
        const boardPwms = (connectedBoardId && boardPwmValues[connectedBoardId]) || mcuPwmValues;
        const pwmAngle =
          connectedMcuPin !== null
            ? boardPwms[connectedMcuPin] ?? boardPwms[`D${connectedMcuPin}`]
            : undefined;

        // Check if signal pin is directly reachable from a potentiometer wiper
        let potAngle: number | undefined = undefined;
        components
          .filter((c) => c.type === "potentiometer")
          .forEach((pot) => {
            const wiperKey = `${pot.id}:wiper`;
            if (sigReachable.has(wiperKey)) {
              const pos = typeof pot.properties["position"] === "number"
                ? pot.properties["position"]
                : typeof pot.properties["wiperPosition"] === "number"
                ? pot.properties["wiperPosition"]
                : 50;
              potAngle = Math.round((pos / 100) * 180);
            }
          });

        const userAngle = typeof servo.properties["angle"] === "number" ? servo.properties["angle"] : undefined;

        if (connectedMcuPin !== null) {
          // Connected to MCU GPIO/PWM pin: only active when MCU is actively generating a PWM signal!
          if (pwmAngle !== undefined && pwmAngle >= 0 && !isNaN(pwmAngle)) {
            if (isSimulating) activeServos.add(servo.id);
            servoAngles[servo.id] = Math.max(0, Math.min(180, pwmAngle));
          }
        } else if (potAngle !== undefined) {
          if (isSimulating) activeServos.add(servo.id);
          servoAngles[servo.id] = potAngle;
        } else if (sigReachable.size > 1 && userAngle !== undefined) {
          if (isSimulating) activeServos.add(servo.id);
          servoAngles[servo.id] = Math.max(0, Math.min(180, userAngle));
        } else if (fullReachableFromPower.has(sigKey)) {
          if (isSimulating) activeServos.add(servo.id);
          servoAngles[servo.id] = 180;
        }
      }
    });

  // =========================================================
  // 8. EVALUATE BUZZERS
  // =========================================================
  components
    .filter((c) => c.type === "buzzer")
    .forEach((buzzer) => {
      if (
        fullReachableFromPower.has(`${buzzer.id}:positive`) &&
        fullReachableFromGround.has(`${buzzer.id}:negative`)
      ) {
        if (isSimulating) activeBuzzers.add(buzzer.id);
      }
    });

  // =========================================================
  // 9. EVALUATE ULTRASONIC (HC-SR04), PIR, DHT11, AND PHOTORESISTOR SENSORS
  // =========================================================
  components
    .filter((c) => c.type === "ultrasonic" || c.type === "pir-sensor" || c.type === "dht11")
    .forEach((sensor) => {
      const hasPower =
        fullReachableFromPower.has(`${sensor.id}:vcc`) &&
        fullReachableFromGround.has(`${sensor.id}:gnd`);
      if (hasPower) {
        if (isSimulating) activeSensors.add(sensor.id);
      }
    });

  components
    .filter((c) => c.type === "photoresistor")
    .forEach((sensor) => {
      const t1 = `${sensor.id}:terminal1`;
      const t2 = `${sensor.id}:terminal2`;
      const connected =
        (fullReachableFromPower.has(t1) || fullReachableFromGround.has(t1)) &&
        (fullReachableFromPower.has(t2) || fullReachableFromGround.has(t2));
      if (connected) {
        if (isSimulating) activeSensors.add(sensor.id);
      }
    });

  // =========================================================
  // 10. EVALUATE 16x2 LCD DISPLAYS (Power, Backlight & Sketch Text)
  // =========================================================
  components
    .filter((c) => c.type === "lcd-16x2")
    .forEach((lcd) => {
      const hasLogicPower =
        fullReachableFromPower.has(`${lcd.id}:vcc`) &&
        fullReachableFromGround.has(`${lcd.id}:gnd`);
      const hasBacklightPower =
        fullReachableFromPower.has(`${lcd.id}:led_anode`) &&
        fullReachableFromGround.has(`${lcd.id}:led_cathode`);

      if (hasLogicPower || hasBacklightPower) {
        if (isSimulating) activeLcds.add(lcd.id);
        if (mcuLcdText) {
          lcdOutputs[lcd.id] = mcuLcdText;
        } else if (lcd.properties["textRow1"] || lcd.properties["textRow2"]) {
          lcdOutputs[lcd.id] = {
            row1: String(lcd.properties["textRow1"] || ""),
            row2: String(lcd.properties["textRow2"] || ""),
          };
        }
      }
    });

  // =========================================================
  // 10B. EVALUATE I2C OLED DISPLAYS (Power Supply & Text Output)
  // =========================================================
  components
    .filter((c) => c.type === "oled")
    .forEach((oled) => {
      const hasPower =
        fullReachableFromPower.has(`${oled.id}:vcc`) &&
        fullReachableFromGround.has(`${oled.id}:gnd`);

      // OLED requires I2C bus connection (SCL + SDA) to microcontroller
      const sclKey = `${oled.id}:scl`;
      const sdaKey = `${oled.id}:sda`;
      const sclReachable = getReachablePins([sclKey], fullCircuitGraph);
      const sdaReachable = getReachablePins([sdaKey], fullCircuitGraph);
      const sclConnected = Array.from(sclReachable).some((p) => p.endsWith(":SCL") || p.endsWith(":A5"));
      const sdaConnected = Array.from(sdaReachable).some((p) => p.endsWith(":SDA") || p.endsWith(":A4"));
      const hasI2C = sclConnected && sdaConnected;

      // An OLED is an emissive matrix display: it ONLY renders pixels when:
      // 1. Simulation is active with power (isSimulating && hasPower)
      // 2. I2C clock and data lines are connected (hasI2C)
      // 3. Microcontroller code is actively transmitting display output (mcuLcdText)
      // When boards code is reset or USB cable is pulled out, the OLED goes blank and black!
      if (isSimulating && hasPower && hasI2C && mcuLcdText) {
        activeLcds.add(oled.id);
        lcdOutputs[oled.id] = mcuLcdText;
      }
    });

  // =========================================================
  // 10C. EVALUATE TM1637 4-DIGIT 7-SEGMENT CLOCK DISPLAYS
  // =========================================================
  components
    .filter((c) => c.type === "tm1637")
    .forEach((tm) => {
      const vccKey = `${tm.id}:vcc`;
      const gndKey = `${tm.id}:gnd`;
      const clkKey = `${tm.id}:clk`;
      const dioKey = `${tm.id}:dio`;

      const hasReversedPolarity =
        fullReachableFromGround.has(vccKey) && fullReachableFromPower.has(gndKey);
      if (hasReversedPolarity) {
        issues.push({
          id: `tm1637-reverse-${tm.id}`,
          type: "hazard",
          title: `Reversed Power Polarity (${tm.name})`,
          message: `VCC is wired to GND and GND is wired to Power on ${tm.name}. Swap VCC and GND to prevent IC damage.`,
          componentIds: [tm.id],
        });
        return;
      }

      const hasPower =
        fullReachableFromPower.has(vccKey) && fullReachableFromGround.has(gndKey);

      const extractConnectedAlphaPins = (startKey: string) => {
        const reachable = getReachablePins([startKey], fullCircuitGraph);
        const matches: Array<{ boardId: string; pin: string }> = [];
        reachable.forEach((node) => {
          const sep = node.indexOf(":");
          if (sep < 0) return;
          const compId = node.slice(0, sep);
          const pinId = node.slice(sep + 1);
          const owner = components.find((c) => c.id === compId);
          if (owner?.type !== "astronics-alpha") return;
          if (/^D([0-9]|1[0-3])$/.test(pinId) || /^A[0-5]$/.test(pinId)) {
            matches.push({ boardId: compId, pin: pinId });
          }
        });
        return matches;
      };

      const clkTargets = extractConnectedAlphaPins(clkKey);
      const dioTargets = extractConnectedAlphaPins(dioKey);
      const hasClk = clkTargets.length > 0;
      const hasDio = dioTargets.length > 0;

      // Short / collision check: CLK and DIO must never share the same MCU pin or net
      const sameSignalNet = getReachablePins([clkKey], directConductorsGraph).has(dioKey);
      if (sameSignalNet && (hasClk || hasDio)) {
        issues.push({
          id: `tm1637-pin-collision-${tm.id}`,
          type: "warning",
          title: `TM1637 Clock/Data Pin Collision (${tm.name})`,
          message: `CLK and DIO on ${tm.name} are connected to the same signal line. Wire CLK and DIO to two separate GPIO pins.`,
          componentIds: [tm.id],
        });
        return;
      }

      if (isSimulating && (!hasPower || !hasClk || !hasDio)) {
        const missing: string[] = [];
        if (!fullReachableFromPower.has(vccKey)) missing.push("VCC -> 5V");
        if (!fullReachableFromGround.has(gndKey)) missing.push("GND -> GND");
        if (!hasClk) missing.push("CLK -> Digital GPIO");
        if (!hasDio) missing.push("DIO -> Digital GPIO");
        if (missing.length > 0) {
          issues.push({
            id: `tm1637-unwired-${tm.id}`,
            type: "warning",
            title: `Incomplete Wiring (${tm.name})`,
            message: `${tm.name} requires all 4 pins connected: missing ${missing.join(", ")}.`,
            componentIds: [tm.id],
          });
        }
        return;
      }

      if (!isSimulating || !hasPower || !hasClk || !hasDio) {
        return;
      }

      // Match against MCU board firmware TM1637 instance if declared on the connected board
      const connectedBoardId = clkTargets[0]?.boardId ?? dioTargets[0]?.boardId;
      const boardTmOutput =
        (connectedBoardId && boardTm1637Outputs[connectedBoardId] !== undefined
          ? boardTm1637Outputs[connectedBoardId]
          : undefined) ?? mcuTm1637Output ?? null;

      if (boardTmOutput) {
        const clkMatch = clkTargets.some(
          (t) => t.boardId === connectedBoardId && t.pin === boardTmOutput.clkPin
        );
        const dioMatch = dioTargets.some(
          (t) => t.boardId === connectedBoardId && t.pin === boardTmOutput.dioPin
        );
        if (!clkMatch || !dioMatch) {
          issues.push({
            id: `tm1637-pin-mismatch-${tm.id}`,
            type: "warning",
            title: `TM1637 Pin Mismatch (${tm.name})`,
            message: `Firmware expects CLK on ${boardTmOutput.clkPin} and DIO on ${boardTmOutput.dioPin}, but ${tm.name} is wired to CLK=${clkTargets[0]?.pin ?? "?"} and DIO=${dioTargets[0]?.pin ?? "?"}.`,
            componentIds: [tm.id],
          });
          return;
        }
        activeLcds.add(tm.id);
        tm1637Outputs[tm.id] = {
          segments: [...boardTmOutput.segments] as [number, number, number, number],
          colon: boardTmOutput.colon,
          brightness: boardTmOutput.brightness,
          text: boardTmOutput.text,
        };
      } else {
        // Fallback preview when hardware is properly wired (all 4 pins) without TM1637 library calls yet
        const previewText = String(tm.properties["displayText"] ?? "12:00");
        const previewColon = tm.properties["colon"] !== false;
        const previewBrightness =
          typeof tm.properties["brightness"] === "number" ? tm.properties["brightness"] : 7;
        activeLcds.add(tm.id);
        tm1637Outputs[tm.id] = encodeTm1637Text(previewText, previewColon, previewBrightness);
      }
    });

  // =========================================================
  // 11. EVALUATE CAPACITORS (Charge Voltage & Reverse Polarity)
  // =========================================================
  components
    .filter((c) => c.type === "capacitor")
    .forEach((cap) => {
      const aKey = `${cap.id}:anode`;
      const cKey = `${cap.id}:cathode`;
      if (fullReachableFromPower.has(aKey) && fullReachableFromGround.has(cKey)) {
        capacitorVoltages[cap.id] = getNodeSupplyVoltage(aKey);
      } else if (
        cap.properties["polarized"] === true &&
        fullReachableFromPower.has(cKey) &&
        fullReachableFromGround.has(aKey)
      ) {
        issues.push({
          id: `cap-reverse-${cap.id}`,
          type: "hazard",
          title: `Polarized Capacitor Reverse Voltage (${cap.name})`,
          message: `Cathode (-) of ${cap.name} is connected to positive voltage! Electrolytic capacitors will overheat or vent if reversed.`,
          componentIds: [cap.id],
        });
      }
    });

  // =========================================================
  // 12. COMPUTE MCU DIGITAL & ANALOG INPUT READINGS (D0..D13, A0..A5)
  // =========================================================
  components
    .filter((c) => c.type === "astronics-alpha")
    .forEach((board) => {
      // Digital pins D0..D13
      for (let i = 0; i <= 13; i++) {
        const dKey = `${board.id}:D${i}`;
        const isHigh = fullReachableFromPower.has(dKey);
        mcuDigitalInputs[`${i}`] = isHigh;
        mcuDigitalInputs[`D${i}`] = isHigh;
      }

      // Analog pins A0..A5 (0..1023 10-bit ADC)
      for (let a = 0; a <= 5; a++) {
        const aName = `A${a}`;
        const aKey = `${board.id}:${aName}`;
        const aReachable = getReachablePins([aKey], directConductorsGraph);

        let analogVolts: number | null = null;

        // Check if connected to a Potentiometer wiper
        components
          .filter((c) => c.type === "potentiometer")
          .forEach((pot) => {
            if (aReachable.has(`${pot.id}:wiper`)) {
              analogVolts = potentiometerWiperVoltages[pot.id] ?? 0;
            }
          });

        // Check if connected to a Photoresistor (LDR) node
        if (analogVolts === null) {
          components
            .filter((c) => c.type === "photoresistor")
            .forEach((ldr) => {
              const t1 = `${ldr.id}:terminal1`;
              const t2 = `${ldr.id}:terminal2`;
              const p1 = `${ldr.id}:pin1`;
              const p2 = `${ldr.id}:pin2`;
              if (aReachable.has(t1) || aReachable.has(t2) || aReachable.has(p1) || aReachable.has(p2)) {
                const light = ldr.properties["lightLevel"] !== undefined
                  ? Math.max(0, Math.min(100, Number(ldr.properties["lightLevel"])))
                  : ldr.properties["lux"] !== undefined
                  ? Math.max(0, Math.min(100, (Number(ldr.properties["lux"]) / 1000) * 100))
                  : 50;
                analogVolts = 5.0 * (light / 100);
              }
            });
        }

        // Otherwise check digital HIGH/LOW on that analog pin
        if (analogVolts === null) {
          analogVolts = fullReachableFromPower.has(aKey) ? 5.0 : 0.0;
        }

        const adcVal = Math.max(0, Math.min(1023, Math.round((analogVolts / 5.0) * 1023)));
        mcuAnalogInputs[aName] = adcVal;
        mcuDigitalInputs[aName] = analogVolts >= 2.5;
      }
    });

  const totalActive =
    activeLeds.size +
    activeServos.size +
    activeBuzzers.size +
    activeMotors.size +
    activeSensors.size +
    activeLcds.size;

  if (totalActive > 0) {
    issues.unshift({
      id: "circuit-running",
      type: "info",
      title: "Closed Circuit Active",
      message: `Circuit current flowing: ${activeLeds.size} LED(s), ${activeMotors.size} DC Motor(s), ${activeServos.size} Servo(s), ${activeBuzzers.size} Buzzer(s), ${activeSensors.size} Sensor(s).`,
    });
  }

  if (!isSimulating && issues.length === 0 && !shortCircuitDetected) {
    issues.push({
      id: "sim-standby",
      type: "info",
      title: "Simulation Standby",
      message: "All electrical net rules verified. No floating pins or short circuits detected. Click RUN to energize the board.",
    });
  }

  return {
    isSimulating,
    activeLeds,
    burstLeds,
    burstLedReasons,
    activeServos,
    activeBuzzers,
    activeSensors,
    activeMotors,
    activeLcds,
    activeTransistors,
    activeDiodes,
    rgbLedChannels,
    resistorCalculations,
    potentiometerWiperVoltages,
    ldrResistances,
    capacitorVoltages,
    servoAngles,
    lcdOutputs,
    tm1637Outputs,
    mcuDigitalInputs,
    mcuAnalogInputs,
    buttonStates,
    mcuPinStates,
    issues,
    shortCircuitDetected,
  };
}
