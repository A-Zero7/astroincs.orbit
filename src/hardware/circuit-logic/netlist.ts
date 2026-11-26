export interface NetlistNode {
  netId: string;
  pins: Array<{
    componentId: string;
    pinId: string;
  }>;
  isPower: boolean;
  isGround: boolean;
  fixedVoltage?: number | undefined;
}

export interface CircuitNetlist {
  nets: Map<string, NetlistNode>;
  pinToNet: Map<string, string>; // "componentId:pinId" -> netId
}

/**
 * Builds an electrical netlist by grouping all physically wired and breadboard-connected pins
 */
export function buildCircuitNetlist(
  _components: Array<{ id: string; type: string }>,
  connections: Array<{
    from: { componentId: string; pinId: string };
    to: { componentId: string; pinId: string };
  }>
): CircuitNetlist {
  const pinToNet = new Map<string, string>();
  const nets = new Map<string, NetlistNode>();

  let nextNetId = 1;

  // Disjoint Set / Union-Find for electrical connectivity
  const parent = new Map<string, string>();

  function find(pinKey: string): string {
    if (!parent.has(pinKey)) {
      parent.set(pinKey, pinKey);
      return pinKey;
    }
    const p = parent.get(pinKey)!;
    if (p === pinKey) return p;
    const root = find(p);
    parent.set(pinKey, root);
    return root;
  }

  function union(pinA: string, pinB: string) {
    const rootA = find(pinA);
    const rootB = find(pinB);
    if (rootA !== rootB) {
      parent.set(rootA, rootB);
    }
  }

  // 1. Process all direct wire connections
  for (const conn of connections) {
    const k1 = `${conn.from.componentId}:${conn.from.pinId}`;
    const k2 = `${conn.to.componentId}:${conn.to.pinId}`;
    union(k1, k2);
  }

  // 2. Identify and name electrical nets
  const groupMembers = new Map<string, Array<{ componentId: string; pinId: string }>>();

  for (const [pinKey] of parent) {
    const root = find(pinKey);
    const [cId, pId] = pinKey.split(":");
    if (!cId || !pId) continue;

    const list = groupMembers.get(root) || [];
    list.push({ componentId: cId, pinId: pId });
    groupMembers.set(root, list);
  }

  for (const [, pins] of groupMembers) {
    // Determine if this net connects to a power or ground rail
    const hasVcc = pins.some(
      (p) =>
        p.pinId.toUpperCase().includes("5V") ||
        p.pinId.toUpperCase().includes("VIN") ||
        p.pinId.toUpperCase() === "VCC"
    );
    const has3V3 = pins.some((p) => p.pinId.toUpperCase().includes("3V3") || p.pinId.toUpperCase().includes("3.3"));
    const hasGnd = pins.some(
      (p) => p.pinId.toUpperCase().includes("GND") || p.pinId === "-" || p.pinId.toUpperCase().includes("CATHODE")
    );

    let netId = `NET_${nextNetId++}`;
    let fixedVoltage: number | undefined;

    if (hasVcc) {
      netId = "NET_5V0";
      fixedVoltage = 5.0;
    } else if (has3V3) {
      netId = "NET_3V3";
      fixedVoltage = 3.3;
    } else if (hasGnd) {
      netId = "NET_GND";
      fixedVoltage = 0.0;
    }

    const netNode: NetlistNode = {
      netId,
      pins,
      isPower: hasVcc || has3V3,
      isGround: hasGnd,
      fixedVoltage,
    };

    nets.set(netId, netNode);

    for (const p of pins) {
      pinToNet.set(`${p.componentId}:${p.pinId}`, netId);
    }
  }

  return { nets, pinToNet };
}
