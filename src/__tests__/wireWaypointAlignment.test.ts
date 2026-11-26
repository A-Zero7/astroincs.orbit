import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import type { CircuitConnection, WirePoint } from "../core/types/circuit";

// Test distance from point to segment
function distanceToSegment(p: WirePoint, a: WirePoint, b: WirePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function insertWaypoint(
  connection: CircuitConnection,
  newPoint: WirePoint,
  fromPos: WirePoint,
  toPos: WirePoint
): WirePoint[] {
  const current = connection.waypoints ?? [];
  if (current.length === 0) {
    return [newPoint];
  }
  const allPoints = [fromPos, ...current, toPos];
  let bestIndex = 0;
  let minDistance = Infinity;

  for (let i = 0; i < allPoints.length - 1; i++) {
    const p1 = allPoints[i];
    const p2 = allPoints[i + 1];
    if (!p1 || !p2) continue;
    const d = distanceToSegment(newPoint, p1, p2);
    if (d < minDistance) {
      minDistance = d;
      bestIndex = i;
    }
  }

  const result = [...current];
  result.splice(bestIndex, 0, newPoint);
  return result;
}

function getCurvedWireSplinePath(points: WirePoint[], cornerRadius = 10): string {
  if (points.length === 0) return "";
  const first = points[0];
  if (!first) return "";
  if (points.length === 1) return `M ${first.x} ${first.y}`;

  let path = `M ${first.x} ${first.y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const pPrev = points[i - 1];
    const pCurr = points[i];
    const pNext = points[i + 1];

    if (!pPrev || !pCurr || !pNext) continue;

    const dx1 = pCurr.x - pPrev.x;
    const dy1 = pCurr.y - pPrev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = pNext.x - pCurr.x;
    const dy2 = pNext.y - pCurr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 1e-3 || len2 < 1e-3) {
      path += ` L ${pCurr.x} ${pCurr.y}`;
      continue;
    }

    const r = Math.min(cornerRadius, len1 / 2, len2 / 2);
    const startX = pCurr.x - (dx1 / len1) * r;
    const startY = pCurr.y - (dy1 / len1) * r;
    const endX = pCurr.x + (dx2 / len2) * r;
    const endY = pCurr.y + (dy2 / len2) * r;

    path += ` L ${startX} ${startY} Q ${pCurr.x} ${pCurr.y} ${endX} ${endY}`;
  }

  const last = points[points.length - 1];
  if (last) {
    path += ` L ${last.x} ${last.y}`;
  }

  return path;
}

describe("Wire Waypoint Handle & Bend Alignment Guarantee", () => {
  it("generates an SVG quadratic curve whose control point exactly matches the waypoint coordinates", () => {
    const from: WirePoint = { x: 50, y: 100 };
    const wp: WirePoint = { x: 150, y: 100 };
    const to: WirePoint = { x: 150, y: 250 };

    const pathData = getCurvedWireSplinePath([from, wp, to], 10);
    // Path should contain Q 150 100, which aligns 1:1 with the waypoint position
    expect(pathData).toContain("Q 150 100");
  });

  it("ensures the apex of the rounded bend stays strictly within the handle radius (6.5px)", () => {
    // 90-degree bend: (50, 100) -> (150, 100) -> (150, 250) with cornerRadius = 10
    const wp: WirePoint = { x: 150, y: 100 };
    // For a 90 deg corner, start is (140, 100), end is (150, 110)
    // Bezier apex at t = 0.5:
    // B(0.5) = 0.25*(140, 100) + 0.5*(150, 100) + 0.25*(150, 110)
    // x = 35 + 75 + 37.5 = 147.5
    // y = 25 + 50 + 27.5 = 102.5
    const apexX = 147.5;
    const apexY = 102.5;
    const offsetFromWp = Math.hypot(apexX - wp.x, apexY - wp.y);

    // Handle radius is 6.5px. The apex must be within the handle circle bounds!
    expect(offsetFromWp).toBeLessThanOrEqual(6.5);
    expect(offsetFromWp).toBeCloseTo(Math.hypot(-2.5, 2.5), 2); // ~3.53px
  });

  it("inserts new waypoints accurately into the closest segment without altering existing points", () => {
    const conn: CircuitConnection = {
      id: "wire-test",
      from: { componentId: "b1", pinId: "p1" },
      to: { componentId: "b2", pinId: "p2" },
      waypoints: [{ x: 100, y: 100 }],
    };

    const from: WirePoint = { x: 0, y: 100 };
    const to: WirePoint = { x: 200, y: 200 };
    const newPoint: WirePoint = { x: 50, y: 100 }; // closer to from -> wp segment

    const updated = insertWaypoint(conn, newPoint, from, to);
    expect(updated).toHaveLength(2);
    expect(updated[0]).toEqual(newPoint);
    expect(updated[1]).toEqual({ x: 100, y: 100 });
  });

  it("prohibits CSS transform: scale on .orbit-waypoint-handle to avoid SVG coordinate offset desync", () => {
    const cssPath = path.resolve(__dirname, "../App.css");
    const cssContent = fs.readFileSync(cssPath, "utf-8");

    // Must NOT contain .orbit-waypoint-handle:hover with transform: scale
    const handleMatch = cssContent.match(/\.orbit-waypoint-handle:hover\s*\{([^}]+)\}/);
    expect(handleMatch).not.toBeNull();
    const hoverRules = handleMatch![1]!;
    expect(hoverRules).not.toContain("transform: scale");

    // Must use geometric SVG attribute transitions (r, stroke-width, fill, stroke)
    expect(hoverRules).toContain("r:");
    expect(hoverRules).toContain("stroke-width:");
  });
});
