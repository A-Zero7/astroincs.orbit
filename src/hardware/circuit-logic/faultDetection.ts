import type { CircuitNetlist } from "./netlist";

export interface CircuitFault {
  type: "DEAD_SHORT" | "LED_UNPROTECTED" | "OVERCURRENT_RAIL" | "REVERSE_POLARITY";
  severity: "critical" | "warning";
  affectedComponents: string[];
  message: string;
}

/**
 * Scans an active circuit netlist and component graph for physical & electrical hazards
 */
export function analyzeCircuitFaults(
  netlist: CircuitNetlist,
  components: Array<{ id: string; type: string; properties?: Record<string, any> }>,
  branchCurrents: Map<string, number> = new Map()
): CircuitFault[] {
  const faults: CircuitFault[] = [];

  // 1. Detect Direct Dead Short (NET_5V0 and NET_GND merged together)
  const vccNet = netlist.nets.get("NET_5V0");
  if (vccNet && vccNet.isGround) {
    faults.push({
      type: "DEAD_SHORT",
      severity: "critical",
      affectedComponents: vccNet.pins.map((p) => p.componentId),
      message: "CRITICAL: Direct Dead Short detected between +5.0V VCC rail and Ground return (0.0V). Power supply tripped.",
    });
  }

  // 2. Detect Unprotected LED (LED connected directly to 5V rail without series resistor)
  for (const comp of components) {
    if (comp.type === "led") {
      const netAnode = netlist.pinToNet.get(`${comp.id}:anode`);
      const netCathode = netlist.pinToNet.get(`${comp.id}:cathode`);

      if (netAnode === "NET_5V0" && netCathode === "NET_GND") {
        faults.push({
          type: "LED_UNPROTECTED",
          severity: "critical",
          affectedComponents: [comp.id],
          message: `CRITICAL: LED '${comp.id}' is connected directly across 5V and GND without a current-limiting resistor. LED will burn out immediately.`,
        });
      }
    }
  }

  // 3. Total Rail Current Draw Check (Max 500mA USB / 200mA MCU package limit)
  let totalCurrentAmps = 0;
  for (const [, amps] of branchCurrents) {
    totalCurrentAmps += amps;
  }

  if (totalCurrentAmps > 0.5) {
    faults.push({
      type: "OVERCURRENT_RAIL",
      severity: "warning",
      affectedComponents: [],
      message: `WARNING: Total circuit current draw (${(totalCurrentAmps * 1000).toFixed(0)}mA) exceeds standard 500mA USB bus power budget.`,
    });
  }

  return faults;
}

