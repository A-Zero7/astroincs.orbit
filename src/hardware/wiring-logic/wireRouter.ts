export interface Point2D {
  x: number;
  y: number;
}

export interface WirePathOptions {
  cornerRadius?: number; // Fillet radius in px for rounded orthogonal corners
  preferOrientation?: "horizontal" | "vertical" | "auto";
}

/**
 * Calculates an orthogonal (Manhattan) routing path between two pin coordinates
 */
export function calculateOrthogonalRoute(
  start: Point2D,
  end: Point2D,
  waypoints: Point2D[] = [],
  options: WirePathOptions = {}
): Point2D[] {
  const points: Point2D[] = [{ x: start.x, y: start.y }];

  // If user has placed explicit waypoints, route through them in order
  if (waypoints.length > 0) {
    for (const wp of waypoints) {
      points.push({ x: wp.x, y: wp.y });
    }
    points.push({ x: end.x, y: end.y });
    return points;
  }

  // Automatic Manhattan (orthogonal) intermediate point
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // If points are already strictly aligned on an axis, straight line
  if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
    points.push({ x: end.x, y: end.y });
    return points;
  }

  const orientation =
    options.preferOrientation === "auto" || !options.preferOrientation
      ? Math.abs(dx) >= Math.abs(dy)
        ? "horizontal"
        : "vertical"
      : options.preferOrientation;

  if (orientation === "horizontal") {
    // Horizontal then Vertical: (startX, startY) -> (endX, startY) -> (endX, endY)
    const midX = start.x + dx * 0.5;
    points.push({ x: midX, y: start.y });
    points.push({ x: midX, y: end.y });
  } else {
    // Vertical then Horizontal: (startX, startY) -> (startX, endY) -> (endX, endY)
    const midY = start.y + dy * 0.5;
    points.push({ x: start.x, y: midY });
    points.push({ x: end.x, y: midY });
  }

  points.push({ x: end.x, y: end.y });
  return points;
}

/**
 * Generates an SVG path 'd' string from a series of orthogonal points with rounded corners
 */
export function generateSvgWirePath(points: Point2D[], cornerRadius: number = 8): string {
  if (points.length < 2) return "";
  if (points.length === 2) {
    return `M ${points[0]!.x} ${points[0]!.y} L ${points[1]!.x} ${points[1]!.y}`;
  }

  let d = `M ${points[0]!.x} ${points[0]!.y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const next = points[i + 1]!;

    const d1x = curr.x - prev.x;
    const d1y = curr.y - prev.y;
    const d2x = next.x - curr.x;
    const d2y = next.y - curr.y;

    const len1 = Math.sqrt(d1x * d1x + d1y * d1y);
    const len2 = Math.sqrt(d2x * d2x + d2y * d2y);

    const r = Math.min(cornerRadius, len1 / 2, len2 / 2);

    if (r <= 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const startCurveX = curr.x - (d1x / len1) * r;
    const startCurveY = curr.y - (d1y / len1) * r;
    const endCurveX = curr.x + (d2x / len2) * r;
    const endCurveY = curr.y + (d2y / len2) * r;

    d += ` L ${startCurveX} ${startCurveY}`;
    d += ` Q ${curr.x} ${curr.y} ${endCurveX} ${endCurveY}`;
  }

  const last = points[points.length - 1]!;
  d += ` L ${last.x} ${last.y}`;
  return d;
}
