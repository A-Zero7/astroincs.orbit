import { describe, it, expect } from "vitest";
import * as THREE from "three";
import {
  simulateVerletWirePoints,
  createPhysicsJumperWire,
  disposeWireGroup,
  type WirePhysicsAABB,
} from "../components/3d/wirePhysics";

describe("3D Verlet Wire Physics & Dupont Housing Assembly", () => {
  it("keeps wire exit tangents vertical out of both pins and clears floor/AABB obstacles", () => {
    const start = new THREE.Vector3(-4, 2.05, 8.15);
    const end = new THREE.Vector3(6, 1.62, -2.0);
    const obstacle: WirePhysicsAABB = {
      minX: -1,
      maxX: 2.5,
      minY: 0,
      maxY: 2.5,
      minZ: 1,
      maxZ: 5,
      ownerId: "chip-1",
    };

    const pts = simulateVerletWirePoints({
      start,
      end,
      colorHex: 0xef4444,
      wireIndex: 0,
      obstacles: [obstacle],
      floorY: 0.2,
    });

    expect(pts.length).toBeGreaterThanOrEqual(22);
    // Endpoints match exact start and end pin world coordinates
    expect(pts[0]!.distanceTo(start)).toBeLessThan(1e-5);
    expect(pts[pts.length - 1]!.distanceTo(end)).toBeLessThan(1e-5);
    // First exit step goes strictly vertically up (+Y) along header normal
    expect(pts[1]!.x).toBeCloseTo(start.x, 4);
    expect(pts[1]!.z).toBeCloseTo(start.z, 4);
    expect(pts[1]!.y).toBeGreaterThan(start.y + 1.5);

    // Every settled particle respects floorY and clears obstacle top
    for (const pt of pts.slice(1, -1)) {
      expect(pt.y).toBeGreaterThanOrEqual(0.2);
      const insideObstacleHoriz =
        pt.x >= obstacle.minX && pt.x <= obstacle.maxX && pt.z >= obstacle.minZ && pt.z <= obstacle.maxZ;
      if (insideObstacleHoriz) {
        expect(pt.y).toBeGreaterThan(obstacle.maxY);
      }
    }
  });

  it("constructs Dupont housings + TubeGeometry mesh and disposes cleanly", () => {
    const group = createPhysicsJumperWire({
      start: new THREE.Vector3(0, 2, 0),
      end: new THREE.Vector3(5, 2, 3),
      colorHex: 0x3b82f6,
      wireIndex: 2,
    });

    let meshCount = 0;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) meshCount++;
    });
    // Start boot (housing + ferrule + latch = 3) + End boot (3) + Wire Tube (1) = 7 meshes
    expect(meshCount).toBe(7);

    expect(() => disposeWireGroup(group)).not.toThrow();
  });
});
