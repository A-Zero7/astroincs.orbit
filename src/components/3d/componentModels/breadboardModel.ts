import * as THREE from "three";

/**
 * High-precision 400-tie-point solderless breadboard using InstancedMesh sockets
 * (30 columns x 10 main terminal rows + 4 x 25-tie power distribution rails = 400 sockets).
 */
export function createInstancedBreadboardMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Breadboard 400 Tie-Point";

  const width = 22;
  const height = 1.6;
  const depth = 14;

  // Off-white molded ABS chassis
  const bodyGeo = new THREE.BoxGeometry(width, height, depth);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.36,
    metalness: 0.03,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = height / 2;
  bodyMesh.receiveShadow = true;
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // Center DIP channel trench
  const trenchGeo = new THREE.BoxGeometry(20.6, 0.16, 0.85);
  const trenchMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.65 });
  const trench = new THREE.Mesh(trenchGeo, trenchMat);
  trench.position.set(0, height - 0.02, 0);
  group.add(trench);

  // Side interlocking dovetail tabs
  const tabGeo = new THREE.BoxGeometry(0.45, 0.78, 1.7);
  const tabMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.4 });
  [-depth * 0.25, depth * 0.25].forEach((tz) => {
    const tabRight = new THREE.Mesh(tabGeo, tabMat);
    tabRight.position.set(width / 2 + 0.22, height * 0.5, tz);
    group.add(tabRight);
  });

  // Silkscreen colored power rails (+ Red, - Blue) along top and bottom borders
  const stripeGeo = new THREE.BoxGeometry(19.6, 0.02, 0.14);
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });

  const railOffsets = [
    { z: -6.28, mat: blueStripeMat },
    { z: -4.45, mat: redStripeMat },
    { z: 4.45, mat: blueStripeMat },
    { z: 6.28, mat: redStripeMat },
  ];
  for (const r of railOffsets) {
    const stripe = new THREE.Mesh(stripeGeo, r.mat);
    stripe.position.set(0, height + 0.01, r.z);
    group.add(stripe);
  }

  // 400 Instanced dark beveled socket housings + metallic spring clip inserts (2 draw calls total!)
  const socketGeo = new THREE.BoxGeometry(0.32, 0.08, 0.32);
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const contactGeo = new THREE.BoxGeometry(0.16, 0.09, 0.16);
  const contactMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.9,
    roughness: 0.25,
  });

  const positions: Array<{ x: number; z: number }> = [];

  // 1) Main matrix: 30 columns x 10 rows (j..f above trench, e..a below trench) = 300 tie points
  const rowZs = [-3.35, -2.63, -1.91, -1.19, -0.58, 0.58, 1.19, 1.91, 2.63, 3.35];
  for (let col = 0; col < 30; col++) {
    const x = (46 + col * 15 - 264) * 0.0424;
    for (const z of rowZs) {
      positions.push({ x, z });
    }
  }

  // 2) Power rails: 4 strips x 25 tie-points (5 groups of 5) = 100 tie points (total 400 tie-points)
  const powerRailZs = [-5.88, -4.85, 4.85, 5.88];
  for (const rz of powerRailZs) {
    for (let groupIdx = 0; groupIdx < 5; groupIdx++) {
      for (let sub = 0; sub < 5; sub++) {
        const colIdx = groupIdx * 6 + sub + 0.5;
        const x = (46 + colIdx * 15 - 264) * 0.0424;
        positions.push({ x, z: rz });
      }
    }
  }

  const socketInstanced = new THREE.InstancedMesh(socketGeo, socketMat, positions.length);
  const contactInstanced = new THREE.InstancedMesh(contactGeo, contactMat, positions.length);
  const dummy = new THREE.Object3D();

  positions.forEach((pt, idx) => {
    dummy.position.set(pt.x, height + 0.015, pt.z);
    dummy.updateMatrix();
    socketInstanced.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(pt.x, height + 0.008, pt.z);
    dummy.updateMatrix();
    contactInstanced.setMatrixAt(idx, dummy.matrix);
  });

  socketInstanced.instanceMatrix.needsUpdate = true;
  contactInstanced.instanceMatrix.needsUpdate = true;
  group.add(socketInstanced);
  group.add(contactInstanced);

  return group;
}
