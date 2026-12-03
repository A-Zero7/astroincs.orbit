import type {
  CircuitComponent,
  CircuitConnection,
} from "../types/circuit";

export interface NodeVoltage {
  nodeId: string;
  voltage: number;
  isFixed: boolean;
  sourceDesc?: string;
}

export interface BranchResult {
  componentId: string;
  branchType: string;
  fromPin: string;
  toPin: string;
  voltageDrop: number;
  current: number; // in Amperes
  power: number; // in Watts
  isActive: boolean;
  status: "normal" | "overcurrent" | "reverse-biased" | "unpowered";
}

export interface ElectricalSolverResult {
  success: boolean;
  nodeVoltages: Map<string, number>; // Net ID -> Voltage in Volts
  pinToNetMap: Map<string, string>; // "compId:pinId" -> Net ID
  branchResults: Map<string, BranchResult>; // compId -> BranchResult
  shortCircuitDetected: boolean;
  totalSourceCurrent: number; // in Amperes
  errorMessage?: string;
}

/**
 * Union-Find Disjoint Set Data Structure for Net Identification
 */
class DisjointSet {
  private parent: Map<string, string> = new Map();

  public find(item: string): string {
    if (!this.parent.has(item)) {
      this.parent.set(item, item);
      return item;
    }
    const p = this.parent.get(item)!;
    if (p !== item) {
      const root = this.find(p);
      this.parent.set(item, root);
      return root;
    }
    return p;
  }

  public union(a: string, b: string): void {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA !== rootB) {
      this.parent.set(rootA, rootB);
    }
  }

  public getAllKeys(): string[] {
    return Array.from(this.parent.keys());
  }
}

/**
 * Gaussian Elimination Matrix Solver for Nodal Analysis Equations: G * V = I
 */
function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = A.length;
  if (n === 0) return [];

  // Deep clone to avoid mutating input
  const M: number[][] = A.map((row) => [...row]);
  const y: number[] = [...b];

  // Forward elimination
  for (let i = 0; i < n; i++) {
    // Pivot selection
    let maxRow = i;
    let maxVal = Math.abs(M[i]![i]!);
    for (let k = i + 1; k < n; k++) {
      const val = Math.abs(M[k]![i]!);
      if (val > maxVal) {
        maxVal = val;
        maxRow = k;
      }
    }

    if (maxVal < 1e-12) {
      // Singular matrix or isolated node
      continue;
    }

    // Swap rows
    if (maxRow !== i) {
      const tempRow = M[i]!;
      M[i] = M[maxRow]!;
      M[maxRow] = tempRow;

      const tempVal = y[i]!;
      y[i] = y[maxRow]!;
      y[maxRow] = tempVal;
    }

    // Eliminate column
    for (let k = i + 1; k < n; k++) {
      const factor = M[k]![i]! / M[i]![i]!;
      for (let j = i; j < n; j++) {
        M[k]![j]! -= factor * M[i]![j]!;
      }
      y[k]! -= factor * y[i]!;
    }
  }

  // Back substitution
  const x: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = y[i]!;
    for (let j = i + 1; j < n; j++) {
      sum -= M[i]![j]! * x[j]!;
    }
    const diag = M[i]![i]!;
    if (Math.abs(diag) > 1e-12) {
      x[i] = sum / diag;
    } else {
      x[i] = 0;
    }
  }

  return x;
}

/**
 * Real Electrical Solver (Nodal Analysis / Kirchhoff's Laws)
 */
export function solveCircuitElectrically(
  components: CircuitComponent[],
  connections: CircuitConnection[],
  mcuPinStates: Record<string, boolean> = {},
  buttonStates: Record<string, boolean> = {},
  mcuPwmValues: Record<string, number> = {},
  boardPinStates: Record<string, Record<string, boolean>> = {},
  boardPwmValues: Record<string, Record<string, number>> = {}
): ElectricalSolverResult {
  const ds = new DisjointSet();
  const pinKey = (compId: string, pinId: string) => `${compId}:${pinId}`;

  // Pre-tie internal board rails and pin aliases
  components.forEach((comp) => {
    if (comp.type === "astronics-alpha") {
      // Connect all ground pins internally via board ground plane
      const gnds = ["GND", "GND_TOP", "GND_BOT", "PWR_GND_1", "PWR_GND_2", "PWR_GND_3", "PWR_GND_4", "PWR_GND_5", "ICSP_GND"];
      for (let i = 0; i < gnds.length - 1; i++) {
        ds.union(pinKey(comp.id, gnds[i]!), pinKey(comp.id, gnds[i + 1]!));
      }
      // Connect all 5V power pins internally via board 5V bus
      const p5vs = ["5V", "VCC", "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5", "ICSP_5V"];
      for (let i = 0; i < p5vs.length - 1; i++) {
        ds.union(pinKey(comp.id, p5vs[i]!), pinKey(comp.id, p5vs[i + 1]!));
      }
      // Connect all 3.3V power pins
      const p3v3s = ["3V3", "3.3V", "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5"];
      for (let i = 0; i < p3v3s.length - 1; i++) {
        ds.union(pinKey(comp.id, p3v3s[i]!), pinKey(comp.id, p3v3s[i + 1]!));
      }
      // Connect ICSP aliases directly to MCU pins
      ds.union(pinKey(comp.id, "ICSP_MISO"), pinKey(comp.id, "D12"));
      ds.union(pinKey(comp.id, "ICSP_MOSI"), pinKey(comp.id, "D11"));
      ds.union(pinKey(comp.id, "ICSP_SCK"), pinKey(comp.id, "D13"));
      ds.union(pinKey(comp.id, "ICSP_RST"), pinKey(comp.id, "RST"));
      // Digital pin aliases D0..D13 <-> 0..13
      for (let d = 0; d <= 13; d++) {
        ds.union(pinKey(comp.id, `D${d}`), pinKey(comp.id, String(d)));
      }
      // Analog pin aliases A0..A5 <-> 14..19 and I2C SDA/SCL
      for (let a = 0; a <= 5; a++) {
        ds.union(pinKey(comp.id, `A${a}`), pinKey(comp.id, String(14 + a)));
      }
      ds.union(pinKey(comp.id, "SDA"), pinKey(comp.id, "A4"));
      ds.union(pinKey(comp.id, "SCL"), pinKey(comp.id, "A5"));
    } else if (comp.type === "resistor") {
      // Alias pin1 <-> terminal1 and pin2 <-> terminal2
      ds.union(pinKey(comp.id, "pin1"), pinKey(comp.id, "terminal1"));
      ds.union(pinKey(comp.id, "pin2"), pinKey(comp.id, "terminal2"));
    }
  });

  // 1. Map wires to zero-resistance conductor unions
  connections.forEach((conn) => {
    const k1 = pinKey(conn.from.componentId, conn.from.pinId);
    const k2 = pinKey(conn.to.componentId, conn.to.pinId);
    ds.union(k1, k2);
  });

  // 2. Map internal zero-resistance components (switches, breadboard tracks, push-buttons)
  components.forEach((comp) => {
    if (comp.type === "breadboard") {
      // Tie row pins across the breadboard
      // Columns 1..30 have holes a-e tied together and f-j tied together
      for (let col = 1; col <= 30; col++) {
        const topHoles = ["a", "b", "c", "d", "e"];
        const botHoles = ["f", "g", "h", "i", "j"];
        for (let i = 0; i < topHoles.length - 1; i++) {
          ds.union(pinKey(comp.id, `${topHoles[i]!}${col}`), pinKey(comp.id, `${topHoles[i + 1]!}${col}`));
        }
        for (let i = 0; i < botHoles.length - 1; i++) {
          ds.union(pinKey(comp.id, `${botHoles[i]!}${col}`), pinKey(comp.id, `${botHoles[i + 1]!}${col}`));
        }
        // Uppercase hole aliases (A1..J30)
        for (const h of [...topHoles, ...botHoles]) {
          ds.union(pinKey(comp.id, `${h}${col}`), pinKey(comp.id, `${h.toUpperCase()}${col}`));
        }
      }
      // Power rails (+ / -) run horizontally
      const isSplitRails = comp.properties["rails"] === "split";
      for (let col = 1; col <= 30; col++) {
        ds.union(pinKey(comp.id, `p1_${col}`), pinKey(comp.id, `top_pos_${col}`));
        ds.union(pinKey(comp.id, `n1_${col}`), pinKey(comp.id, `top_neg_${col}`));
        ds.union(pinKey(comp.id, `p2_${col}`), pinKey(comp.id, `bot_pos_${col}`));
        ds.union(pinKey(comp.id, `n2_${col}`), pinKey(comp.id, `bot_neg_${col}`));
      }
      for (let col = 1; col < 30; col++) {
        if (isSplitRails && col === 15) continue; // Split midpoint isolation
        ds.union(pinKey(comp.id, `p1_${col}`), pinKey(comp.id, `p1_${col + 1}`));
        ds.union(pinKey(comp.id, `n1_${col}`), pinKey(comp.id, `n1_${col + 1}`));
        ds.union(pinKey(comp.id, `p2_${col}`), pinKey(comp.id, `p2_${col + 1}`));
        ds.union(pinKey(comp.id, `n2_${col}`), pinKey(comp.id, `n2_${col + 1}`));
      }
    } else if (comp.type === "push-button") {
      // Pin pairs 1a-1b and 2a-2b are internally connected
      ds.union(pinKey(comp.id, "pin1a"), pinKey(comp.id, "pin1b"));
      ds.union(pinKey(comp.id, "pin1a"), pinKey(comp.id, "pin1"));
      ds.union(pinKey(comp.id, "pin2a"), pinKey(comp.id, "pin2b"));
      ds.union(pinKey(comp.id, "pin2a"), pinKey(comp.id, "pin2"));
      // When closed, connects 1 to 2
      const isPressed = Boolean(
        buttonStates[comp.id] ||
        comp.properties["isPressed"] ||
        comp.properties["pressed"] ||
        comp.properties["state"] === "pressed" ||
        comp.properties["state"] === "on"
      );
      const normallyOpen = comp.properties["normallyOpen"] !== undefined ? Boolean(comp.properties["normallyOpen"]) : comp.properties["contactType"] !== "nc";
      const isClosed = normallyOpen ? isPressed : !isPressed;
      if (isClosed) {
        ds.union(pinKey(comp.id, "pin1a"), pinKey(comp.id, "pin2a"));
      }
    } else if (comp.type === "slide-switch") {
      const state = (comp.properties["state"] as string) || "left";
      if (state === "left" || state === "off" || state === "terminal1") {
        ds.union(pinKey(comp.id, "common"), pinKey(comp.id, "terminal1"));
      } else {
        ds.union(pinKey(comp.id, "common"), pinKey(comp.id, "terminal2"));
      }
    }
  });

  // 3. Identify Net IDs for all pins
  const pinToNetMap = new Map<string, string>();
  components.forEach((comp) => {
    // Generate keys for standard component pins
    if (comp.type === "resistor") {
      const p1 = pinKey(comp.id, "pin1");
      const p2 = pinKey(comp.id, "pin2");
      pinToNetMap.set(p1, ds.find(p1));
      pinToNetMap.set(p2, ds.find(p2));
    } else if (comp.type === "led") {
      const an = pinKey(comp.id, "anode");
      const cat = pinKey(comp.id, "cathode");
      pinToNetMap.set(an, ds.find(an));
      pinToNetMap.set(cat, ds.find(cat));
    } else if (comp.type === "diode") {
      const an = pinKey(comp.id, "anode");
      const cat = pinKey(comp.id, "cathode");
      pinToNetMap.set(an, ds.find(an));
      pinToNetMap.set(cat, ds.find(cat));
    } else if (comp.type === "potentiometer") {
      const t1 = pinKey(comp.id, "terminal1");
      const wp = pinKey(comp.id, "wiper");
      const t2 = pinKey(comp.id, "terminal2");
      pinToNetMap.set(t1, ds.find(t1));
      pinToNetMap.set(wp, ds.find(wp));
      pinToNetMap.set(t2, ds.find(t2));
    } else if (comp.type === "photoresistor") {
      ds.union(pinKey(comp.id, "pin1"), pinKey(comp.id, "terminal1"));
      ds.union(pinKey(comp.id, "pin2"), pinKey(comp.id, "terminal2"));
      const t1 = pinKey(comp.id, "terminal1");
      const t2 = pinKey(comp.id, "terminal2");
      pinToNetMap.set(t1, ds.find(t1));
      pinToNetMap.set(t2, ds.find(t2));
      pinToNetMap.set(pinKey(comp.id, "pin1"), ds.find(t1));
      pinToNetMap.set(pinKey(comp.id, "pin2"), ds.find(t2));
    } else if (comp.type === "astronics-alpha") {
      const pinIds = [
        "5V", "3V3", "VIN", "VCC", "GND_TOP", "GND_BOT", "RST", "AREF",
        "A0", "A1", "A2", "A3", "A4", "A5",
        "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12", "D13",
        "PWR_5V_1", "PWR_5V_2", "PWR_5V_3", "PWR_5V_4", "PWR_5V_5",
        "PWR_GND_1", "PWR_GND_2", "PWR_GND_3", "PWR_GND_4", "PWR_GND_5",
        "PWR_3V3_1", "PWR_3V3_2", "PWR_3V3_3", "PWR_3V3_4", "PWR_3V3_5",
        "ICSP_MISO", "ICSP_MOSI", "ICSP_SCK", "ICSP_RST", "ICSP_5V", "ICSP_GND",
      ];
      pinIds.forEach((pid) => {
        const pk = pinKey(comp.id, pid);
        pinToNetMap.set(pk, ds.find(pk));
      });
    } else if (comp.type === "battery-9v") {
      const pos = pinKey(comp.id, "positive");
      const neg = pinKey(comp.id, "negative");
      pinToNetMap.set(pos, ds.find(pos));
      pinToNetMap.set(neg, ds.find(neg));
    } else if (comp.type === "dc-motor" || comp.type === "buzzer") {
      const pos = pinKey(comp.id, "positive");
      const neg = pinKey(comp.id, "negative");
      pinToNetMap.set(pos, ds.find(pos));
      pinToNetMap.set(neg, ds.find(neg));
    } else if (comp.type === "tm1637") {
      ["clk", "dio", "vcc", "gnd"].forEach((pid) => {
        const pk = pinKey(comp.id, pid);
        pinToNetMap.set(pk, ds.find(pk));
      });
    }
  });

  // 4. Identify Fixed Voltage Sources and Reference GND
  // 4. Identify Fixed Voltage Sources and Reference GND
  const fixedNets = new Map<string, number>();
  let gndNet: string | null = null;
  let shortCircuitDetected = false;

  const setFixed = (net: string, v: number) => {
    if (fixedNets.has(net)) {
      const existing = fixedNets.get(net)!;
      if (Math.abs(existing - v) > 0.5) {
        shortCircuitDetected = true;
      }
    }
    fixedNets.set(net, v);
  };

  // Search for ground nets
  components.forEach((comp) => {
    if (comp.type === "astronics-alpha") {
      const g1 = ds.find(pinKey(comp.id, "GND"));
      gndNet = g1;
      setFixed(g1, 0.0);

      // 5V power rails
      const p5v = ds.find(pinKey(comp.id, "5V"));
      setFixed(p5v, 5.0);

      // 3.3V power rails
      const p3v3 = ds.find(pinKey(comp.id, "3V3"));
      setFixed(p3v3, 3.3);

      // Driven MCU Output Pins (digital D0..D13 + analog-as-digital A0..A5)
      const activePins = boardPinStates[comp.id] ?? mcuPinStates;
      const activePwms = boardPwmValues[comp.id] ?? mcuPwmValues;
      for (let pinNum = 0; pinNum <= 13; pinNum++) {
        const pinNameD = `D${pinNum}`;
        const pinNet = ds.find(pinKey(comp.id, pinNameD));
        if (activePins[pinNameD] !== undefined || activePins[String(pinNum)] !== undefined) {
          const isHigh = Boolean(activePins[pinNameD] ?? activePins[String(pinNum)]);
          setFixed(pinNet, isHigh ? 5.0 : 0.0);
        } else if (activePwms[pinNameD] !== undefined || activePwms[String(pinNum)] !== undefined) {
          const pwm = activePwms[pinNameD] ?? activePwms[String(pinNum)] ?? 0;
          const avgV = (pwm / 255) * 5.0;
          setFixed(pinNet, avgV);
        }
      }
      for (let a = 0; a <= 5; a++) {
        const aName = `A${a}`;
        const aNum = String(14 + a);
        const aNet = ds.find(pinKey(comp.id, aName));
        if (activePins[aName] !== undefined || activePins[aNum] !== undefined) {
          const isHigh = Boolean(activePins[aName] ?? activePins[aNum]);
          setFixed(aNet, isHigh ? 5.0 : 0.0);
        }
      }
    } else if (comp.type === "battery-9v") {
      const negNet = ds.find(pinKey(comp.id, "negative"));
      const posNet = ds.find(pinKey(comp.id, "positive"));
      if (!gndNet) gndNet = negNet;
      const nominalV = Number(comp.properties["voltage"]) || 9.0;
      setFixed(negNet, 0.0);
      setFixed(posNet, nominalV);
    }
  });

  // 4b. Forward-bias semiconductor propagation (LEDs Vf=2.0V, Diodes Vf=0.7V)
  components.forEach((comp) => {
    if (comp.type === "led" || comp.type === "diode") {
      const aNet = ds.find(pinKey(comp.id, "anode"));
      const cNet = ds.find(pinKey(comp.id, "cathode"));
      let vf = 0.7;
      if (comp.type === "led") {
        if (comp.properties["vf"]) {
          vf = Number(comp.properties["vf"]);
        } else if (comp.properties["color"]) {
          const color = String(comp.properties["color"]).toLowerCase();
          if (color === "blue" || color === "white") vf = 3.2;
          else if (color === "green") vf = 2.2;
          else if (color === "yellow") vf = 2.1;
          else vf = 2.0;
        } else {
          vf = 2.0;
        }
      } else {
        const dropStr = String(comp.properties["drop"] || "0.7V");
        vf = parseFloat(dropStr) || 0.7;
      }

      if (fixedNets.has(aNet) && !fixedNets.has(cNet)) {
        const va = fixedNets.get(aNet)!;
        if (va >= vf) {
          setFixed(cNet, va - vf);
        }
      } else if (fixedNets.has(cNet) && !fixedNets.has(aNet)) {
        setFixed(aNet, fixedNets.get(cNet)! + vf);
      }
    }
  });

  // 5. Build Nodal Admittance Matrix (Nodal Analysis G * V = I)
  // Collect all unique nets that are part of components
  const allNets = new Set<string>();
  pinToNetMap.forEach((netId) => allNets.add(netId));

  const nodeVoltages = new Map<string, number>();

  // Initialize with fixed voltages
  fixedNets.forEach((v, netId) => {
    nodeVoltages.set(netId, v);
  });

  // Collect passive resistive elements
  interface ResistorElement {
    id: string;
    netA: string;
    netB: string;
    resistance: number;
  }

  const resistors: ResistorElement[] = [];

  components.forEach((comp) => {
    if (comp.type === "resistor") {
      const netA = ds.find(pinKey(comp.id, "pin1"));
      const netB = ds.find(pinKey(comp.id, "pin2"));
      const r = Math.max(1, (comp.properties["resistance"] as number) || 220);
      resistors.push({ id: comp.id, netA, netB, resistance: r });
    } else if (comp.type === "potentiometer") {
      const pos = Math.max(0, Math.min(100, Number(comp.properties["position"] ?? comp.properties["wiperPosition"] ?? 50)));
      const rawR = String(comp.properties["totalResistance"] || "10k").toLowerCase();
      let totalR = 10_000;
      if (rawR.includes("100k")) totalR = 100_000;
      else if (rawR.includes("50k")) totalR = 50_000;
      else if (rawR.includes("10k")) totalR = 10_000;
      else if (Number(comp.properties["totalResistance"])) totalR = Number(comp.properties["totalResistance"]);
      const r1 = Math.max(1, totalR * (pos / 100));
      const r2 = Math.max(1, totalR * ((100 - pos) / 100));
      const t1 = ds.find(pinKey(comp.id, "terminal1"));
      const wp = ds.find(pinKey(comp.id, "wiper"));
      const t2 = ds.find(pinKey(comp.id, "terminal2"));
      resistors.push({ id: `${comp.id}_r1`, netA: t1, netB: wp, resistance: r1 });
      resistors.push({ id: `${comp.id}_r2`, netA: wp, netB: t2, resistance: r2 });
    } else if (comp.type === "photoresistor") {
      const light = comp.properties["lightLevel"] !== undefined
        ? Math.max(0, Math.min(100, Number(comp.properties["lightLevel"])))
        : comp.properties["lux"] !== undefined
        ? Math.max(0, Math.min(100, (Number(comp.properties["lux"]) / 1000) * 100))
        : 50;
      const r = Math.round(100_000 / (1 + (light / 100) * 199));
      const t1 = ds.find(pinKey(comp.id, "terminal1"));
      const t2 = ds.find(pinKey(comp.id, "terminal2"));
      resistors.push({ id: comp.id, netA: t1, netB: t2, resistance: r });
    } else if (comp.type === "tm1637") {
      const vccNet = ds.find(pinKey(comp.id, "vcc"));
      const gndNet = ds.find(pinKey(comp.id, "gnd"));
      resistors.push({ id: `${comp.id}_pwr`, netA: vccNet, netB: gndNet, resistance: 120 });
    }
  });

  // Identify unknown nodes (nets that don't have a fixed voltage source)
  const unknownNets = Array.from(allNets).filter((netId) => !fixedNets.has(netId));
  const unknownIndex = new Map<string, number>();
  unknownNets.forEach((netId, idx) => unknownIndex.set(netId, idx));

  const numUnknown = unknownNets.length;
  if (numUnknown > 0) {
    const G: number[][] = Array.from({ length: numUnknown }, () => new Array(numUnknown).fill(0));
    const I: number[] = new Array(numUnknown).fill(0);

    resistors.forEach((res) => {
      const g = 1 / res.resistance;
      const idxA = unknownIndex.get(res.netA);
      const idxB = unknownIndex.get(res.netB);

      if (idxA !== undefined && idxB !== undefined) {
        G[idxA]![idxA]! += g;
        G[idxB]![idxB]! += g;
        G[idxA]![idxB]! -= g;
        G[idxB]![idxA]! -= g;
      } else if (idxA !== undefined && idxB === undefined) {
        // netB is fixed
        const vFixed = fixedNets.get(res.netB) ?? 0;
        G[idxA]![idxA]! += g;
        I[idxA]! += g * vFixed;
      } else if (idxA === undefined && idxB !== undefined) {
        // netA is fixed
        const vFixed = fixedNets.get(res.netA) ?? 0;
        G[idxB]![idxB]! += g;
        I[idxB]! += g * vFixed;
      }
    });

    const solvedVoltages = solveLinearSystem(G, I);
    if (solvedVoltages) {
      unknownNets.forEach((netId, idx) => {
        const v = solvedVoltages[idx];
        nodeVoltages.set(netId, v !== undefined && !isNaN(v) ? Math.round(v * 1000) / 1000 : 0);
      });
    }
  }

  // 6. Calculate Branch Results for all Components
  const branchResults = new Map<string, BranchResult>();
  let totalSourceCurrent = 0;

  // A. Resistors
  components
    .filter((c) => c.type === "resistor")
    .forEach((res) => {
      const netA = ds.find(pinKey(res.id, "pin1"));
      const netB = ds.find(pinKey(res.id, "pin2"));
      const vA = nodeVoltages.get(netA) ?? 0;
      const vB = nodeVoltages.get(netB) ?? 0;
      const r = Math.max(1, (res.properties["resistance"] as number) || 220);

      const vDrop = Math.abs(vA - vB);
      const current = vDrop / r; // I = V / R (Amperes)
      const power = vDrop * current; // P = V * I (Watts)

      totalSourceCurrent += current;

      branchResults.set(res.id, {
        componentId: res.id,
        branchType: "resistor",
        fromPin: "pin1",
        toPin: "pin2",
        voltageDrop: Math.round(vDrop * 1000) / 1000,
        current,
        power,
        isActive: current > 1e-6,
        status: power > 0.25 ? "overcurrent" : "normal",
      });
    });

  // B. LEDs (Forward-bias threshold ~2.0V)
  components
    .filter((c) => c.type === "led")
    .forEach((led) => {
      const aNet = ds.find(pinKey(led.id, "anode"));
      const cNet = ds.find(pinKey(led.id, "cathode"));
      const vAnode = nodeVoltages.get(aNet) ?? 0;
      const vCathode = nodeVoltages.get(cNet) ?? 0;
      const vDiff = vAnode - vCathode;
      let forwardDrop = 2.0;
      if (led.properties["vf"]) {
        forwardDrop = Number(led.properties["vf"]);
      } else if (led.properties["color"]) {
        const color = String(led.properties["color"]).toLowerCase();
        if (color === "blue" || color === "white") forwardDrop = 3.2;
        else if (color === "green") forwardDrop = 2.2;
        else if (color === "yellow") forwardDrop = 2.1;
        else forwardDrop = 2.0;
      }

      let current = 0;
      let status: BranchResult["status"] = "unpowered";
      let isActive = false;

      if (vDiff >= forwardDrop - 0.1) {
        // Conducting forward bias
        isActive = true;
        // Check if there is a series resistor in branch
        const connectedResistor = Array.from(branchResults.values()).find(
          (b) => b.branchType === "resistor" && (b.fromPin.includes(aNet) || b.toPin.includes(cNet) || b.isActive)
        );
        const seriesR = connectedResistor ? (components.find((c) => c.id === connectedResistor.componentId)?.properties["resistance"] as number) ?? 220 : 0;

        if (seriesR > 0) {
          current = Math.max(0, (vDiff - forwardDrop) / seriesR);
          status = current > 0.03 ? "overcurrent" : "normal";
        } else {
          // Dangerous direct connection without series resistor!
          current = 0.15; // Unbounded diode current
          status = "overcurrent";
        }
      } else if (vDiff < -0.5) {
        status = "reverse-biased";
      }

      branchResults.set(led.id, {
        componentId: led.id,
        branchType: "led",
        fromPin: "anode",
        toPin: "cathode",
        voltageDrop: Math.max(0, vDiff),
        current,
        power: vDiff * current,
        isActive,
        status,
      });
    });

  // C. Diodes (1N4007 forward drop ~0.7V)
  components
    .filter((c) => c.type === "diode")
    .forEach((diode) => {
      const aNet = ds.find(pinKey(diode.id, "anode"));
      const cNet = ds.find(pinKey(diode.id, "cathode"));
      const vAnode = nodeVoltages.get(aNet) ?? 0;
      const vCathode = nodeVoltages.get(cNet) ?? 0;
      const vDiff = vAnode - vCathode;
      const dropStr = String(diode.properties["drop"] || "0.7V");
      const forwardDrop = parseFloat(dropStr) || 0.7;

      const isActive = vDiff >= forwardDrop;
      const status: BranchResult["status"] = vDiff < -0.5 ? "reverse-biased" : isActive ? "normal" : "unpowered";

      branchResults.set(diode.id, {
        componentId: diode.id,
        branchType: "diode",
        fromPin: "anode",
        toPin: "cathode",
        voltageDrop: Math.max(0, vDiff),
        current: isActive ? 0.02 : 0,
        power: isActive ? vDiff * 0.02 : 0,
        isActive,
        status,
      });
    });

  return {
    success: true,
    nodeVoltages,
    pinToNetMap,
    branchResults,
    shortCircuitDetected,
    totalSourceCurrent,
  };
}
