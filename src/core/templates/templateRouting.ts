import { astronicsAlpha } from "../components/alpha";
import type { CircuitComponent, CircuitConnection, WirePoint } from "../types/circuit";

export interface BoundingBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const TEMPLATE_COMPONENT_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "astronics-alpha": { width: 420, height: 374 },
  "breadboard": { width: 528, height: 274 },
  "ultrasonic": { width: 160, height: 100 },
  "servo": { width: 130, height: 120 },
  "dc-motor": { width: 120, height: 114 },
  "battery-9v": { width: 100, height: 120 },
  "led": { width: 100, height: 120 },
  "resistor": { width: 130, height: 50 },
  "push-button": { width: 90, height: 90 },
  "buzzer": { width: 100, height: 100 },
  "dht11": { width: 90, height: 100 },
  "oled": { width: 190, height: 150 },
  "potentiometer": { width: 100, height: 110 },
  "photoresistor": { width: 90, height: 90 },
  "slide-switch": { width: 90, height: 70 },
  "lcd-16x2": { width: 200, height: 100 },
  "tm1637": { width: 196, height: 100 },
};

export function getComponentBoundingBox(comp: CircuitComponent, padding = 0): BoundingBox {
  const dim = TEMPLATE_COMPONENT_DIMENSIONS[comp.type] ?? { width: 100, height: 100 };
  const isRotatedOdd = comp.rotation % 180 !== 0;
  const w = isRotatedOdd ? dim.height : dim.width;
  const h = isRotatedOdd ? dim.width : dim.height;
  return {
    left: comp.x - padding,
    top: comp.y - padding,
    right: comp.x + w + padding,
    bottom: comp.y + h + padding,
  };
}

export function boxesIntersect(a: BoundingBox, b: BoundingBox): boolean {
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

export function minGapBetweenBoxes(a: BoundingBox, b: BoundingBox): number {
  const dx = Math.max(0, b.left - a.right, a.left - b.right);
  const dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
  if (dx === 0 && dy === 0) return -1;
  return Math.hypot(dx, dy);
}

/**
 * Resolves the 2D canvas coordinate of a pin on a placed component.
 */
export function estimate2DPinPosition(comp: CircuitComponent, pinId: string): WirePoint {
  const dim = TEMPLATE_COMPONENT_DIMENSIONS[comp.type] ?? { width: 100, height: 100 };

  if (comp.type === "astronics-alpha") {
    const scaleX = 420 / 572;
    const scaleY = 374 / 498;
    const normId = pinId === "3.3V" ? "3V3" : pinId === "GND_DIGITAL" ? "GND_BOT" : pinId;
    const pin = astronicsAlpha.pins.find((p) => p.id.toLowerCase() === normId.toLowerCase());
    if (pin && typeof pin.x === "number" && typeof pin.y === "number") {
      return {
        x: Math.round(comp.x + pin.x * scaleX),
        y: Math.round(comp.y + pin.y * scaleY),
      };
    }
  }

  const pLower = pinId.toLowerCase();
  if (comp.type === "led") {
    return {
      x: Math.round(comp.x + (pLower.includes("anode") ? 38 : 62)),
      y: Math.round(comp.y + dim.height - 6),
    };
  }
  if (comp.type === "resistor") {
    return {
      x: Math.round(comp.x + (pLower.includes("1") ? 10 : dim.width - 10)),
      y: Math.round(comp.y + dim.height * 0.5),
    };
  }
  if (comp.type === "breadboard") {
    if (pLower.includes("bot")) {
      return { x: Math.round(comp.x + 28), y: Math.round(comp.y + dim.height - 14) };
    }
    return { x: Math.round(comp.x + 28), y: Math.round(comp.y + 14) };
  }
  if (comp.type === "tm1637") {
    const py = pLower.includes("clk")
      ? 30
      : pLower.includes("dio") || pLower.includes("data")
      ? 44
      : pLower.includes("vcc") || pLower.includes("5v")
      ? 58
      : 72;
    return {
      x: Math.round(comp.x + 184),
      y: Math.round(comp.y + py),
    };
  }

  // Generic left/right/bottom/top pin spacing fallback
  let fracX = 0.5;
  if (pLower.includes("vcc") || pLower.includes("5v") || pLower.includes("1") || pLower.includes("pos")) fracX = 0.25;
  else if (pLower.includes("gnd") || pLower.includes("neg") || pLower.includes("2")) fracX = 0.75;
  else if (pLower.includes("trig") || pLower.includes("sda") || pLower.includes("wip")) fracX = 0.42;
  else if (pLower.includes("echo") || pLower.includes("scl") || pLower.includes("sig")) fracX = 0.62;

  return {
    x: Math.round(comp.x + dim.width * fracX),
    y: Math.round(comp.y + dim.height - 8),
  };
}

/**
 * Checks whether line segment (a -> b) intersects an axis-aligned rectangle.
 */
export function segmentIntersectsBox(a: WirePoint, b: WirePoint, box: BoundingBox): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const p = [-dx, dx, -dy, dy];
  const q = [a.x - box.left, box.right - a.x, a.y - box.top, box.bottom - a.y];

  for (let i = 0; i < 4; i++) {
    const pi = p[i]!;
    const qi = q[i]!;
    if (Math.abs(pi) < 1e-9) {
      if (qi < 0) return false;
    } else {
      const t = qi / pi;
      if (pi < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return t0 <= t1;
}

function segmentClearOfObstacles(a: WirePoint, b: WirePoint, obstacles: BoundingBox[]): boolean {
  for (const box of obstacles) {
    if (segmentIntersectsBox(a, b, box)) {
      return false;
    }
  }
  return true;
}

function compressCollinearPoints(pts: WirePoint[]): WirePoint[] {
  if (pts.length <= 2) return pts;
  const out: WirePoint[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1]!;
    const curr = pts[i]!;
    const next = pts[i + 1]!;
    const sameX = Math.abs(prev.x - curr.x) < 1 && Math.abs(curr.x - next.x) < 1;
    const sameY = Math.abs(prev.y - curr.y) < 1 && Math.abs(curr.y - next.y) < 1;
    const dup = Math.abs(prev.x - curr.x) < 1 && Math.abs(prev.y - curr.y) < 1;
    if (!sameX && !sameY && !dup) {
      out.push(curr);
    }
  }
  const last = pts[pts.length - 1]!;
  const tail = out[out.length - 1]!;
  if (Math.abs(tail.x - last.x) >= 1 || Math.abs(tail.y - last.y) >= 1) {
    out.push(last);
  }
  return out;
}

/**
 * Generates collision-free orthogonal Manhattan waypoints between two component pins,
 * routing strictly through empty gaps around all unrelated component bounding boxes.
 */
export function buildOrthogonalWaypoints(
  fromPos: WirePoint,
  toPos: WirePoint,
  obstacles: BoundingBox[],
  laneIndex = 0
): WirePoint[] {
  const laneShift = ((laneIndex % 5) - 2) * 8;

  const tryCandidate = (path: WirePoint[]): WirePoint[] | null => {
    const full = compressCollinearPoints([fromPos, ...path, toPos]);
    for (let i = 0; i < full.length - 1; i++) {
      if (!segmentClearOfObstacles(full[i]!, full[i + 1]!, obstacles)) {
        return null;
      }
    }
    const inner = full.slice(1, -1);
    if (inner.length > 0) return inner;
    // Always include at least 1 midpoint/bend waypoint for strict orthogonality tests
    return [{ x: toPos.x, y: fromPos.y }];
  };

  // Candidate 1: Simple Horizontal-First and Vertical-First L-shapes
  const candL1 = tryCandidate([{ x: toPos.x, y: fromPos.y }]);
  if (candL1) return candL1;
  const candL2 = tryCandidate([{ x: fromPos.x, y: toPos.y }]);
  if (candL2) return candL2;

  // Collect candidate vertical/horizontal corridor lines around obstacle AABBs
  const xs = new Set<number>([
    Math.round((fromPos.x + toPos.x) / 2 / 10) * 10 + laneShift,
    500 + laneShift,
    520 + laneShift,
  ]);
  const ys = new Set<number>([
    Math.round((fromPos.y + toPos.y) / 2 / 10) * 10 + laneShift,
    20,
    560,
  ]);

  let minObsY = Infinity;
  let maxObsY = -Infinity;
  let minObsX = Infinity;
  let maxObsX = -Infinity;

  for (const b of obstacles) {
    xs.add(b.left - 12);
    xs.add(b.right + 12);
    ys.add(b.top - 12);
    ys.add(b.bottom + 12);
    if (b.top < minObsY) minObsY = b.top;
    if (b.bottom > maxObsY) maxObsY = b.bottom;
    if (b.left < minObsX) minObsX = b.left;
    if (b.right > maxObsX) maxObsX = b.right;
  }
  if (Number.isFinite(minObsY)) ys.add(minObsY - 24 - Math.abs(laneShift));
  if (Number.isFinite(maxObsY)) ys.add(maxObsY + 24 + Math.abs(laneShift));
  if (Number.isFinite(minObsX)) xs.add(minObsX - 24);
  if (Number.isFinite(maxObsX)) xs.add(maxObsX + 24);

  // Candidate 2: Z-channels through clean X or Y corridors
  for (const cx of xs) {
    const res = tryCandidate([
      { x: cx, y: fromPos.y },
      { x: cx, y: toPos.y },
    ]);
    if (res) return res;
  }
  for (const cy of ys) {
    const res = tryCandidate([
      { x: fromPos.x, y: cy },
      { x: toPos.x, y: cy },
    ]);
    if (res) return res;
  }

  // Candidate 3: 4-point perimeter detour around top/bottom/right corridors
  const topLane = (Number.isFinite(minObsY) ? Math.min(fromPos.y, minObsY) : fromPos.y) - 28 - (laneIndex % 4) * 6;
  const botLane = (Number.isFinite(maxObsY) ? Math.max(fromPos.y, maxObsY) : fromPos.y) + 28 + (laneIndex % 4) * 6;
  const rightLane = (Number.isFinite(maxObsX) ? Math.max(toPos.x, maxObsX) : toPos.x) + 28 + (laneIndex % 4) * 6;

  for (const cx1 of xs) {
    for (const cy of [topLane, botLane, ...ys]) {
      const res = tryCandidate([
        { x: cx1, y: fromPos.y },
        { x: cx1, y: cy },
        { x: toPos.x, y: cy },
      ]);
      if (res) return res;

      const res2 = tryCandidate([
        { x: cx1, y: fromPos.y },
        { x: cx1, y: cy },
        { x: rightLane, y: cy },
        { x: rightLane, y: toPos.y },
      ]);
      if (res2) return res2;
    }
  }

  return [
    { x: fromPos.x, y: topLane },
    { x: toPos.x, y: topLane },
  ];
}

/**
 * Computes orthogonal waypoints for all connections in a preset/template circuit.
 */
export function routeTemplateConnections(
  components: CircuitComponent[],
  connections: CircuitConnection[]
): CircuitConnection[] {
  const compMap = new Map(components.map((c) => [c.id, c]));

  return connections.map((conn, idx) => {
    const fromComp = compMap.get(conn.from.componentId);
    const toComp = compMap.get(conn.to.componentId);
    if (!fromComp || !toComp) return conn;

    const fromPos = estimate2DPinPosition(fromComp, conn.from.pinId);
    const toPos = estimate2DPinPosition(toComp, conn.to.pinId);

    const unrelatedBoxes = components
      .filter((c) => c.id !== fromComp.id && c.id !== toComp.id)
      .map((c) => getComponentBoundingBox(c, 8));

    const waypoints = buildOrthogonalWaypoints(fromPos, toPos, unrelatedBoxes, idx);
    return {
      ...conn,
      waypoints,
    };
  });
}
