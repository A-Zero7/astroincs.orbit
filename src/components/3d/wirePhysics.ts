import * as THREE from "three";

export interface WirePhysicsAABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  ownerId?: string | undefined;
}

export interface VerletWireOptions {
  start: THREE.Vector3;
  end: THREE.Vector3;
  colorHex: number;
  wireIndex?: number | undefined;
  obstacles?: WirePhysicsAABB[] | undefined;
  excludeIds?: string[] | undefined;
  floorY?: number | undefined;
  lightweight?: boolean | undefined;
}

const DUPONT_WIDTH = 0.44; // scaled 2.54mm housing pitch
const DUPONT_HEIGHT = 1.15; // scaled 11mm tall crimp boot
const EXIT_STUB_HEIGHT = 0.72; // straight exit above Dupont sleeve (~8-10mm visual clearance)
const NUM_PARTICLES = 22; // within 20-24 range
const CONSTRAINT_ITERATIONS = 42; // within 35-50 range
const GRAVITY_STEP = -0.018;

/**
 * Resolves settled 3D spline points for a jumper wire using Verlet particle integration
 * with vertical normal exits and floor + component AABB collision push-out.
 */
export function simulateVerletWirePoints(options: VerletWireOptions): THREE.Vector3[] {
  const {
    start,
    end,
    wireIndex = 0,
    obstacles = [],
    excludeIds = [],
    floorY = 0.16,
    lightweight = false,
  } = options;

  const pStart = start.clone();
  const pExitStart = start.clone().add(new THREE.Vector3(0, DUPONT_HEIGHT + EXIT_STUB_HEIGHT, 0));
  const pExitEnd = end.clone().add(new THREE.Vector3(0, DUPONT_HEIGHT + EXIT_STUB_HEIGHT, 0));
  const pEnd = end.clone();

  const chordDist = pExitStart.distanceTo(pExitEnd);

  if (lightweight || chordDist < 0.25) {
    const mid = new THREE.Vector3().addVectors(pExitStart, pExitEnd).multiplyScalar(0.5);
    mid.y += Math.max(0.6, chordDist * 0.28);
    return [pStart, pExitStart, mid, pExitEnd, pEnd];
  }

  const excluded = new Set(excludeIds);
  const activeObstacles = obstacles.filter((obs) => !obs.ownerId || !excluded.has(obs.ownerId));

  // Total cable rest length adds gentle natural arch & slack over straight-line distance
  const slack = Math.min(2.8, Math.max(0.65, chordDist * 0.14));
  const totalLength = chordDist + slack;
  const segLen = totalLength / (NUM_PARTICLES - 1);

  const dir = new THREE.Vector3().subVectors(pExitEnd, pExitStart);
  const horiz = new THREE.Vector3(dir.x, 0, dir.z);
  const perp = new THREE.Vector3(-horiz.z, 0, horiz.x);
  if (perp.lengthSq() > 1e-6) {
    perp.normalize();
  } else {
    perp.set(1, 0, 0);
  }
  const laneSpread = ((wireIndex % 5) - 2) * 0.28;
  const archBoost = Math.min(5.2, Math.max(1.8, chordDist * 0.24));

  const pos: THREE.Vector3[] = [];
  const prev: THREE.Vector3[] = [];

  for (let i = 0; i < NUM_PARTICLES; i++) {
    const t = i / (NUM_PARTICLES - 1);
    const p = new THREE.Vector3().lerpVectors(pExitStart, pExitEnd, t);
    const sinArc = Math.sin(Math.PI * t);
    p.y += sinArc * archBoost;
    p.addScaledVector(perp, sinArc * laneSpread);
    pos.push(p);
    prev.push(p.clone());
  }

  // First 2 and last 2 particles are pinned/guided to preserve clean vertical exit tangents
  const exitNextA = pExitStart.clone().add(new THREE.Vector3(0, 0.35, 0));
  const exitPrevB = pExitEnd.clone().add(new THREE.Vector3(0, 0.35, 0));

  for (let iter = 0; iter < CONSTRAINT_ITERATIONS; iter++) {
    // 1. Verlet velocity + mild gravity integration on free particles
    for (let i = 2; i < NUM_PARTICLES - 2; i++) {
      const cur = pos[i]!;
      const old = prev[i]!;
      const vx = (cur.x - old.x) * 0.96;
      const vy = (cur.y - old.y) * 0.96;
      const vz = (cur.z - old.z) * 0.96;
      old.copy(cur);
      cur.x += vx;
      cur.y += vy + GRAVITY_STEP * 0.15;
      cur.z += vz;
    }

    // Re-enforce pinned boundaries + vertical tangent guides
    pos[0]!.copy(pExitStart);
    pos[1]!.lerp(exitNextA, 0.65);
    pos[NUM_PARTICLES - 2]!.lerp(exitPrevB, 0.65);
    pos[NUM_PARTICLES - 1]!.copy(pExitEnd);

    // 2. Distance constraints + collision resolution
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < NUM_PARTICLES - 1; i++) {
        const a = pos[i]!;
        const b = pos[i + 1]!;
        const delta = new THREE.Vector3().subVectors(b, a);
        const dist = delta.length();
        if (dist < 1e-6) continue;
        const diff = (dist - segLen) / dist;

        const pinA = i === 0;
        const pinB = i + 1 === NUM_PARTICLES - 1;
        if (pinA && !pinB) {
          b.addScaledVector(delta, -diff);
        } else if (!pinA && pinB) {
          a.addScaledVector(delta, diff);
        } else if (!pinA && !pinB) {
          a.addScaledVector(delta, diff * 0.5);
          b.addScaledVector(delta, -diff * 0.5);
        }
      }

      // 3. Floor & unrelated component AABB collision push-out
      for (let i = 1; i < NUM_PARTICLES - 1; i++) {
        const pt = pos[i]!;
        if (pt.y < floorY) {
          pt.y = floorY;
        }
        for (const box of activeObstacles) {
          if (
            pt.x >= box.minX &&
            pt.x <= box.maxX &&
            pt.z >= box.minZ &&
            pt.z <= box.maxZ &&
            pt.y >= box.minY &&
            pt.y <= box.maxY + 0.25
          ) {
            pt.y = box.maxY + 0.35;
          }
        }
      }
    }
  }

  return [pStart, pExitStart, ...pos.slice(1, -1), pExitEnd, pEnd];
}

function createDupontHousing(anchor: THREE.Vector3): THREE.Group {
  const boot = new THREE.Group();
  boot.position.copy(anchor);

  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.48,
    metalness: 0.08,
  });
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(DUPONT_WIDTH, DUPONT_HEIGHT, DUPONT_WIDTH),
    sleeveMat
  );
  housing.position.y = DUPONT_HEIGHT * 0.5;
  housing.castShadow = true;
  boot.add(housing);

  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.2,
  });
  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.36, 8),
    pinMat
  );
  ferrule.position.y = 0.16;
  boot.add(ferrule);

  const latch = new THREE.Mesh(
    new THREE.BoxGeometry(DUPONT_WIDTH + 0.02, 0.28, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.7 })
  );
  latch.position.set(0, DUPONT_HEIGHT * 0.58, 0);
  boot.add(latch);

  return boot;
}

/**
 * Builds a complete 3D DuPont jumper wire assembly with Verlet physics routing
 * and matte 2.54x2.54x11mm-proportioned end housings.
 */
export function createPhysicsJumperWire(options: VerletWireOptions): THREE.Group {
  const group = new THREE.Group();
  group.add(createDupontHousing(options.start));
  group.add(createDupontHousing(options.end));

  const splinePoints = simulateVerletWirePoints(options);
  // Cable starts cleanly from top of start Dupont housing and terminates at top of end Dupont housing
  const cableStart = options.start.clone().add(new THREE.Vector3(0, DUPONT_HEIGHT, 0));
  const cableEnd = options.end.clone().add(new THREE.Vector3(0, DUPONT_HEIGHT, 0));
  const innerPoints = splinePoints.slice(1, -1);

  const curve = new THREE.CatmullRomCurve3(
    [cableStart, ...innerPoints, cableEnd],
    false,
    "centripetal"
  );

  const tubularSegments = options.lightweight ? 20 : 52;
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, 0.118, 10, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: options.colorHex,
    roughness: 0.34,
    metalness: 0.06,
  });

  const wireMesh = new THREE.Mesh(tubeGeo, tubeMat);
  wireMesh.castShadow = true;
  group.add(wireMesh);

  return group;
}

/**
 * Disposes all GPU geometries & materials inside a generated wire group.
 */
export function disposeWireGroup(group: THREE.Object3D): void {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}
