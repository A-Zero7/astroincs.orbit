import * as THREE from "three";
import {
  TM1637_SEGMENT_POLYGONS,
  type Tm1637DisplayData,
} from "../../../core/simulation/tm1637Font";

function paintLcdCanvas(
  canvas: HTMLCanvasElement,
  row1: string,
  row2: string,
  isActive: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = isActive ? "#0369a1" : "#0b2234";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle 16x2 character matrix grid
  ctx.fillStyle = isActive ? "rgba(12, 74, 110, 0.55)" : "rgba(8, 24, 38, 0.72)";
  for (let col = 0; col < 16; col++) {
    ctx.fillRect(20 + col * 29.5, 16, 24, 42);
    ctx.fillRect(20 + col * 29.5, 68, 24, 42);
  }

  if (!isActive) return;

  ctx.font = "bold 32px monospace";
  ctx.fillStyle = "#f0f9ff";
  ctx.fillText((row1 || "").slice(0, 16), 22, 48);
  ctx.fillText((row2 || "").slice(0, 16), 22, 100);
}

function paintOledCanvas(
  canvas: HTMLCanvasElement,
  row1: string,
  row2: string,
  isActive: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#020617";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!isActive) return;

  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(0, 0, canvas.width, 28);
  ctx.font = "bold 18px monospace";
  ctx.fillStyle = "#020617";
  ctx.fillText("SSD1306 128x64", 12, 20);

  ctx.font = "bold 22px monospace";
  ctx.fillStyle = "#38bdf8";
  ctx.fillText((row1 || "ORBIT READY").slice(0, 18), 14, 68);
  ctx.fillStyle = "#bae6fd";
  ctx.fillText((row2 || "").slice(0, 18), 14, 102);
}

export function createLcd16x2Model(
  row1 = "Astronics Alpha",
  row2 = "Online @ 16MHz",
  isActive = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = "LCD 16x2 Display";

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 0.4, 4.8),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 })
  );
  pcb.position.y = 0.6;
  pcb.castShadow = true;
  group.add(pcb);

  // 16 gold solder header pins at top edge
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
  for (let p = 0; p < 16; p++) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.12), pinMat);
    pin.position.set(-4.2 + p * 0.48, 0.82, -2.05);
    pin.name = "pin-header";
    group.add(pin);
  }

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.6, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
  );
  bezel.position.set(0, 0.9, 0.15);
  group.add(bezel);

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  paintLcdCanvas(canvas, row1, row2, isActive);

  const texture = new THREE.CanvasTexture(canvas);
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(isActive ? 0xffffff : 0x000000),
    emissiveIntensity: isActive ? 1.45 : 0,
    roughness: 0.25,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.6), screenMat);
  screen.rotateX(-Math.PI / 2);
  screen.position.set(0, 1.22, 0.15);
  screen.name = "lcd-screen-face";
  screen.userData = { canvas, texture };
  group.add(screen);

  const screenLamp = new THREE.PointLight(0x38bdf8, isActive ? 1.1 : 0, 10, 1.8);
  screenLamp.name = "component-light";
  screenLamp.position.set(0, 2.2, 0.15);
  group.add(screenLamp);
  (group as any).screenLamp = screenLamp;
  (group as any).screenMat = screenMat;

  return group;
}

export function createOledDisplayModel(
  isActive = false,
  row1 = "ORBIT OLED",
  row2 = "128x64 I2C"
): THREE.Group {
  const group = new THREE.Group();
  group.name = "OLED 0.96 Display";

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.25, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  pcb.position.y = 0.6;
  pcb.castShadow = true;
  group.add(pcb);

  const pinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
  [-0.75, -0.25, 0.25, 0.75].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), pinMat);
    pin.position.set(px, 0.9, -1.8);
    pin.name = "pin-header";
    group.add(pin);
  });

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.14, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.08, metalness: 0.3 })
  );
  glass.position.set(0, 0.75, 0.4);
  group.add(glass);

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  paintOledCanvas(canvas, row1, row2, isActive);

  const texture = new THREE.CanvasTexture(canvas);
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: isActive ? 1.65 : 0.0,
    roughness: 0.2,
    metalness: 0.05,
  });
  const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), screenMat);
  screenFace.rotateX(-Math.PI / 2);
  screenFace.position.set(0, 0.83, 0.4);
  screenFace.name = "oled-screen-face";
  screenFace.visible = isActive;
  screenFace.userData = { canvas, texture };
  group.add(screenFace);

  const screenLamp = new THREE.PointLight(0x38bdf8, isActive ? 1.15 : 0, 9, 1.8);
  screenLamp.name = "component-light";
  screenLamp.position.set(0, 1.65, 0.4);
  group.add(screenLamp);
  (group as any).screenLamp = screenLamp;
  (group as any).screenMat = screenMat;

  return group;
}

export function updateDynamicDisplayMesh(
  mesh: THREE.Mesh,
  kind: "lcd" | "oled",
  row1: string,
  row2: string,
  isActive = true
): void {
  const canvas = mesh.userData?.canvas as HTMLCanvasElement | undefined;
  const texture = mesh.userData?.texture as THREE.CanvasTexture | undefined;
  if (!canvas || !texture) return;

  const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
  if (kind === "lcd") {
    paintLcdCanvas(canvas, row1, row2, isActive);
    if (mat) {
      mat.emissive.setHex(isActive ? 0xffffff : 0x000000);
      mat.emissiveIntensity = isActive ? 1.45 : 0;
    }
  } else {
    paintOledCanvas(canvas, row1, row2, isActive);
    mesh.visible = isActive;
    if (mat) {
      mat.emissive.setHex(isActive ? 0xffffff : 0x000000);
      mat.emissiveIntensity = isActive ? 1.65 : 0;
    }
  }
  texture.needsUpdate = true;
}

function paintTm1637FaceCanvas(
  canvas: HTMLCanvasElement,
  data: Tm1637DisplayData,
  isActive: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#1c1d21";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const digitXs = [28, 134, 272, 378];
  const digitY = 30;
  const digitScale = 2.48;
  const brightnessAlpha = isActive ? Math.max(0.35, Math.min(1, (data.brightness + 1) / 8)) : 1;

  for (let d = 0; d < 4; d++) {
    const mask = isActive ? data.segments[d] ?? 0 : 0;
    ctx.save();
    ctx.translate(digitXs[d]!, digitY);
    // ~8.5 deg forward italic slant matching real 3642BH 7-segment digits
    ctx.transform(1, 0, -0.145, 1, 0, 0);
    ctx.scale(digitScale, digitScale);

    for (const seg of TM1637_SEGMENT_POLYGONS) {
      const lit = isActive && (mask & seg.bit) !== 0;
      ctx.beginPath();
      seg.points.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      if (lit) {
        ctx.fillStyle = `rgba(255, 40, 40, ${brightnessAlpha})`;
        ctx.fill();
        ctx.strokeStyle = "#ff8a8a";
        ctx.lineWidth = 0.7;
        ctx.stroke();
      } else {
        ctx.fillStyle = "#a5a9b0";
        ctx.fill();
        ctx.strokeStyle = "#2b2d33";
        ctx.lineWidth = 0.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Center clock colon (:) two dots
  const colonLit = isActive && data.colon;
  const colonCenters: Array<[number, number]> = [
    [244, 88],
    [237, 146],
  ];
  for (const [cx, cy] of colonCenters) {
    ctx.beginPath();
    ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = colonLit ? `rgba(255, 40, 40, ${brightnessAlpha})` : "#a5a9b0";
    ctx.fill();
    ctx.strokeStyle = colonLit ? "#ff8a8a" : "#2b2d33";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

export function createTm1637Model(
  isActive: boolean,
  data: Tm1637DisplayData
): THREE.Group {
  const group = new THREE.Group();
  group.name = "TM1637 4-Digit 7-Segment Display";

  // 1. Royal Blue PCB Body (7.8 x 0.26 x 4.4)
  const pcbGeo = new THREE.BoxGeometry(7.8, 0.26, 4.4);
  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0x0b5ca8,
    roughness: 0.34,
    metalness: 0.08,
  });
  const pcb = new THREE.Mesh(pcbGeo, pcbMat);
  pcb.position.y = 0.38;
  pcb.castShadow = true;
  pcb.receiveShadow = true;
  group.add(pcb);

  // PCB Top Silkscreen CanvasTexture ("4-Digit Display v1.0", "U1", "J1", pin labels)
  const silkCanvas = document.createElement("canvas");
  silkCanvas.width = 512;
  silkCanvas.height = 288;
  const sCtx = silkCanvas.getContext("2d");
  if (sCtx) {
    sCtx.fillStyle = "#0b5ca8";
    sCtx.fillRect(0, 0, 512, 288);

    // Subtle PCB copper trace artwork
    sCtx.strokeStyle = "#126ec4";
    sCtx.lineWidth = 3;
    sCtx.strokeRect(10, 10, 492, 268);

    sCtx.fillStyle = "#f1f5f9";
    sCtx.font = "bold 20px monospace";
    sCtx.textAlign = "center";
    sCtx.fillText("4-Digit Display   v1.0", 235, 272);
    sCtx.font = "bold 16px monospace";
    sCtx.fillText("U1", 235, 34);
    sCtx.fillText("J1", 468, 56);
    sCtx.font = "bold 14px monospace";
    sCtx.textAlign = "right";
    sCtx.fillText("CLK", 442, 82);
    sCtx.fillText("DIO", 442, 128);
    sCtx.fillText("VCC", 442, 174);
    sCtx.fillText("GND", 442, 220);
  }
  const silkTex = new THREE.CanvasTexture(silkCanvas);
  const silkPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(7.76, 4.36),
    new THREE.MeshStandardMaterial({ map: silkTex, roughness: 0.36, metalness: 0.06 })
  );
  silkPlane.rotateX(-Math.PI / 2);
  silkPlane.position.y = 0.515;
  group.add(silkPlane);

  // 4 Corner Plated Mounting Holes
  const ringGeo = new THREE.RingGeometry(0.16, 0.27, 20);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });
  const holeGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.28, 16);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
  [
    [-3.52, -1.84],
    [3.52, -1.84],
    [-3.52, 1.84],
    [3.52, 1.84],
  ].forEach(([hx, hz]) => {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(hx!, 0.52, hz!);
    group.add(ring);
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.position.set(hx!, 0.38, hz!);
    group.add(hole);
  });

  // 2. White-Walled 3642BH Display Block
  const housingGeo = new THREE.BoxGeometry(5.5, 0.92, 2.7);
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f2,
    roughness: 0.42,
    metalness: 0.02,
  });
  const housing = new THREE.Mesh(housingGeo, housingMat);
  housing.position.set(-0.48, 0.97, 0);
  housing.castShadow = true;
  group.add(housing);

  // "3642BH" stamp on front white side wall
  const sideCanvas = document.createElement("canvas");
  sideCanvas.width = 256;
  sideCanvas.height = 48;
  const sideCtx = sideCanvas.getContext("2d");
  if (sideCtx) {
    sideCtx.fillStyle = "#f4f4f2";
    sideCtx.fillRect(0, 0, 256, 48);
    sideCtx.fillStyle = "#334155";
    sideCtx.font = "bold 24px monospace";
    sideCtx.textAlign = "center";
    sideCtx.fillText("3642BH", 128, 33);
  }
  const sideTex = new THREE.CanvasTexture(sideCanvas);
  const sideBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 0.55),
    new THREE.MeshBasicMaterial({ map: sideTex })
  );
  sideBadge.position.set(-0.48, 0.96, 1.355);
  group.add(sideBadge);

  // 3. Dark 7-Segment Display Face with Dynamic CanvasTexture
  const faceCanvas = document.createElement("canvas");
  faceCanvas.width = 512;
  faceCanvas.height = 236;
  paintTm1637FaceCanvas(faceCanvas, data, isActive);

  const faceTexture = new THREE.CanvasTexture(faceCanvas);
  const screenMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    emissiveMap: faceTexture,
    emissive: new THREE.Color(isActive ? 0xff4040 : 0x000000),
    emissiveIntensity: isActive ? 1.55 * Math.max(0.3, (data.brightness + 1) / 8) : 0,
    roughness: 0.22,
    metalness: 0.05,
  });
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(5.36, 2.54), screenMat);
  facePlane.rotateX(-Math.PI / 2);
  facePlane.position.set(-0.48, 1.436, 0);
  facePlane.name = "tm1637-screen-face";
  facePlane.userData = { canvas: faceCanvas, texture: faceTexture };
  group.add(facePlane);

  // 4. Right-Side 4-Pin Right-Angle Header (J1: CLK, DIO, VCC, GND)
  const shroudMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
  const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 2.85), shroudMat);
  shroud.position.set(3.52, 0.68, 0);
  shroud.castShadow = true;
  group.add(shroud);

  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.18 });
  const pinZs = [-1.05, -0.35, 0.35, 1.05];
  pinZs.forEach((pz) => {
    // Horizontal outward male header pin
    const horizPin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.09), pinMat);
    horizPin.position.set(4.12, 0.68, pz);
    horizPin.name = "pin-header";
    group.add(horizPin);

    // Vertical bend down into PCB solder pad
    const vertPin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.09), pinMat);
    vertPin.position.set(3.52, 0.51, pz);
    vertPin.name = "pin-header";
    group.add(vertPin);
  });

  // 5. Real 3D Component Point Light (emits red LED light onto workbench in Explore / Dim Room)
  const screenLamp = new THREE.PointLight(0xff2a2a, isActive ? 1.35 : 0, 10, 1.8);
  screenLamp.name = "component-light";
  screenLamp.position.set(-0.48, 2.2, 0);
  group.add(screenLamp);
  (group as any).screenLamp = screenLamp;
  (group as any).screenMat = screenMat;

  return group;
}

export function updateTm1637DisplayMesh(
  mesh: THREE.Mesh,
  data: Tm1637DisplayData,
  isActive: boolean
): void {
  const canvas = mesh.userData?.canvas as HTMLCanvasElement | undefined;
  const texture = mesh.userData?.texture as THREE.CanvasTexture | undefined;
  if (!canvas || !texture) return;

  paintTm1637FaceCanvas(canvas, data, isActive);
  texture.needsUpdate = true;

  const mat = mesh.material as THREE.MeshStandardMaterial;
  mat.emissive.setHex(isActive ? 0xff4040 : 0x000000);
  mat.emissiveIntensity = isActive ? 1.55 * Math.max(0.3, (data.brightness + 1) / 8) : 0;
}
