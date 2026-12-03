import * as THREE from "three";

function paintLcdCanvas(
  canvas: HTMLCanvasElement,
  row1: string,
  row2: string
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0369a1";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle 16x2 character matrix grid
  ctx.fillStyle = "rgba(12, 74, 110, 0.55)";
  for (let col = 0; col < 16; col++) {
    ctx.fillRect(20 + col * 29.5, 16, 24, 42);
    ctx.fillRect(20 + col * 29.5, 68, 24, 42);
  }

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
  row2 = "Online @ 16MHz"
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
  paintLcdCanvas(canvas, row1, row2);

  const texture = new THREE.CanvasTexture(canvas);
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 2.6), screenMat);
  screen.rotateX(-Math.PI / 2);
  screen.position.set(0, 1.22, 0.15);
  screen.name = "lcd-screen-face";
  screen.userData = { canvas, texture };
  group.add(screen);

  const screenLamp = new THREE.PointLight(0x38bdf8, 1.1, 10, 1.8);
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

  if (kind === "lcd") {
    paintLcdCanvas(canvas, row1, row2);
  } else {
    paintOledCanvas(canvas, row1, row2, isActive);
    mesh.visible = isActive;
  }
  texture.needsUpdate = true;
}
