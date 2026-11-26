export interface ConnectionEndpoint {
  componentId: string;
  pinId: string;
}

export interface WireValidationResult {
  valid: boolean;
  isWarning: boolean;
  code?: "SELF_CONNECTION" | "DUPLICATE_WIRE" | "DEAD_SHORT_RISK" | "INVALID_PIN";
  message?: string;
}

/**
 * Validates a proposed connection between two pin endpoints before committing to netlist
 */
export function validateConnection(
  from: ConnectionEndpoint,
  to: ConnectionEndpoint,
  existingConnections: Array<{ from: ConnectionEndpoint; to: ConnectionEndpoint }>
): WireValidationResult {
  // 1. Cannot connect a pin to itself
  if (from.componentId === to.componentId && from.pinId === to.pinId) {
    return {
      valid: false,
      isWarning: false,
      code: "SELF_CONNECTION",
      message: `Cannot connect pin '${from.pinId}' to itself.`,
    };
  }

  // 2. Cannot duplicate an identical existing wire
  const isDuplicate = existingConnections.some(
    (conn) =>
      (conn.from.componentId === from.componentId &&
        conn.from.pinId === from.pinId &&
        conn.to.componentId === to.componentId &&
        conn.to.pinId === to.pinId) ||
      (conn.from.componentId === to.componentId &&
        conn.from.pinId === to.pinId &&
        conn.to.componentId === from.componentId &&
        conn.to.pinId === from.pinId)
  );

  if (isDuplicate) {
    return {
      valid: false,
      isWarning: false,
      code: "DUPLICATE_WIRE",
      message: `A connection already exists between ${from.componentId}:${from.pinId} and ${to.componentId}:${to.pinId}.`,
    };
  }

  // 3. Pre-flight check for direct power-to-ground dead shorts
  const p1 = from.pinId.toUpperCase();
  const p2 = toPinIdUpper(to.pinId);

  const isP1Power = p1.includes("5V") || p1.includes("VIN") || p1 === "VCC";
  const isP2Gnd = p2.includes("GND");

  const isP2Power = p2.includes("5V") || p2.includes("VIN") || p2 === "VCC";
  const isP1Gnd = p1.includes("GND");

  if ((isP1Power && isP2Gnd) || (isP2Power && isP1Gnd)) {
    return {
      valid: true,
      isWarning: true,
      code: "DEAD_SHORT_RISK",
      message: `Warning: Connecting power rail (${from.pinId}) directly to ground (${to.pinId}) creates a short circuit.`,
    };
  }

  return { valid: true, isWarning: false };
}

function toPinIdUpper(pin: string): string {
  return pin.toUpperCase();
}

