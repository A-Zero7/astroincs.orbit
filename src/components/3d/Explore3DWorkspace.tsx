import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { CircuitComponent, CircuitConnection } from "../../core/types/circuit";
import type { CircuitSimulationState } from "../../core/simulation/circuitSimulationEngine";
import { getResistorBands } from "../circuit/ComponentVisuals";
import { astronicsAlpha } from "../../core/components/alpha";
import { renderComponentSymbol } from "../common/ComponentSymbols";
import { useTheme } from "../../core/theme/ThemeContext";
import "./Explore3DWorkspace.css";

const useThemeSafe = () => {
  try {
    return useTheme();
  } catch {
    return { isDark: false };
  }
};

export interface Explore3DWorkspaceProps {
  isDark?: boolean;
  projectName?: string;
  onProjectNameChange?: (name: string) => void;
  onSaveAs?: () => void;
  onSwitchMode: (mode: "design" | "develop" | "explore") => void;
  onGoHome?: () => void;
  components?: CircuitComponent[];
  connections?: CircuitConnection[];
  simulationState?: CircuitSimulationState;
  isSimulating?: boolean;
  mcuPinStates?: Record<string, boolean>;
  mcuPwmValues?: Record<string, number>;
  mcuLcdText?: { row1: string; row2: string } | null;
  isAutoRotate?: boolean;
  onToggleAutoRotate?: () => void;
  buttonStates?: Record<string, boolean>;
  onButtonToggle?: (componentId: string, isPressed: boolean) => void;
  isUploading?: boolean | undefined;
}

/* =========================================================================
   ASTRONIA ALPHA BOARD 3D MODEL LOADER & CACHE (HIGH-RES PHOTOREALISTIC GLB)
========================================================================= */

let cachedAlphaBoardGltf: THREE.Group | null = null;
let gltfLoadPromise: Promise<THREE.Group> | null = null;

export function loadAstronicsAlphaModel(): Promise<THREE.Group> {
  if (cachedAlphaBoardGltf) {
    return Promise.resolve(cachedAlphaBoardGltf.clone(true));
  }
  if (gltfLoadPromise) {
    return gltfLoadPromise.then((group) => group.clone(true));
  }

  const loader = new GLTFLoader();
  gltfLoadPromise = new Promise<THREE.Group>((resolve, reject) => {
    loader.load(
      "/models/astronics-alpha-board.glb",
      (gltf) => {
        const root = gltf.scene;
        root.name = "Astronics Alpha Board (GLB)";

        root.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            // Enhance PBR material for realistic electronics rendering
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial;
              mat.side = THREE.DoubleSide;
              mat.roughness = Math.max(mat.roughness ?? 0.38, 0.3);
              mat.metalness = Math.min(mat.metalness ?? 0.25, 0.5);
              mat.needsUpdate = true;
            }
          }
        });

        cachedAlphaBoardGltf = root;
        resolve(root.clone(true));
      },
      undefined,
      (err) => {
        console.error("Failed to load astronics-alpha-board.glb:", err);
        reject(err);
      }
    );
  });

  return gltfLoadPromise.then((group) => group.clone(true));
}

/* =========================================================================
   OPTICAL GLOW SPRITE GENERATOR (RADIAL GRADIENT BILLBOARD BLOOM)
========================================================================= */

const glowTextureCache = new Map<number, THREE.CanvasTexture>();

function getGlowTexture(colorHex: number): THREE.CanvasTexture {
  if (glowTextureCache.has(colorHex)) {
    return glowTextureCache.get(colorHex)!;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    const c = new THREE.Color(colorHex);
    const r = Math.round(c.r * 255);
    const g = Math.round(c.g * 255);
    const b = Math.round(c.b * 255);
    gradient.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
    gradient.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.95)`);
    gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.35)`);
    gradient.addColorStop(1.0, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  glowTextureCache.set(colorHex, texture);
  return texture;
}

function createGlowSprite(colorHex: number, size = 3.6): THREE.Sprite {
  const texture = getGlowTexture(colorHex);
  const material = new THREE.SpriteMaterial({
    map: texture,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1.0);
  return sprite;
}

/* =========================================================================
   ASTRONIA ALPHA BOARD PHYSICAL ABSTRACTION
   Mathematical, geometric, and coordinate foundation of the board.
   All physical dimensions, pin layout offsets, and boundary definitions
   are strictly based on this abstraction, but never rendered as visible
   low-poly meshes on display.
========================================================================= */

export interface AlphaBoardAbstractionData {
  name: string;
  width: number;
  depth: number;
  height: number;
  center: { x: number; y: number; z: number };
  pinHeaderSurfaceY: number;
  dimensionsMm: { w: number; h: number; d: number };
  hexPolygonSvg: Array<{ x: number; y: number }>;
  scaleSvgToThree: number;
  svgCenter: { cx: number; cy: number };
  analogPins: Array<{ id: string; x: number; z: number }>;
  powerMatrixPins?: Array<{ id: string; x: number; y: number; z: number }>;
  statusLeds: {
    d13: { x: number; y: number; z: number; color: number };
    pwr: { x: number; y: number; z: number; color: number };
    rx: { x: number; y: number; z: number; color: number };
  };
}

/**
 * Exact ground-truth 3D coordinates for the central power matrix male pins (3 rows x 5 columns),
 * extracted directly from the physical GLB mesh under workspace transformations.
 * Fixes previous Y=2.05 floating bug and X/Z offsets.
 */
export const ALPHA_CENTER_POWER_MATRIX_3D: Record<string, { x: number; y: number; z: number }> = {
  // Row 1: 5V
  PWR_5V_1: { x: -3.17, y: 1.56, z: 3.88 },
  PWR_5V_2: { x: -2.47, y: 1.56, z: 3.88 },
  PWR_5V_3: { x: -1.77, y: 1.56, z: 3.88 },
  PWR_5V_4: { x: -1.07, y: 1.56, z: 3.88 },
  PWR_5V_5: { x: -0.37, y: 1.56, z: 3.88 },
  // Row 2: GND
  PWR_GND_1: { x: -3.17, y: 1.56, z: 4.61 },
  PWR_GND_2: { x: -2.47, y: 1.56, z: 4.61 },
  PWR_GND_3: { x: -1.77, y: 1.56, z: 4.61 },
  PWR_GND_4: { x: -1.07, y: 1.56, z: 4.61 },
  PWR_GND_5: { x: -0.37, y: 1.56, z: 4.61 },
  // Row 3: 3.3V
  PWR_3V3_1: { x: -3.17, y: 1.56, z: 5.35 },
  PWR_3V3_2: { x: -2.47, y: 1.56, z: 5.35 },
  PWR_3V3_3: { x: -1.77, y: 1.56, z: 5.35 },
  PWR_3V3_4: { x: -1.07, y: 1.56, z: 5.35 },
  PWR_3V3_5: { x: -0.37, y: 1.56, z: 5.35 },
};

/**
 * Exact ground-truth 3D positions for the board's female perimeter headers and ICSP header,
 * measured with sub-millimeter precision directly from the authentic CAD model.
 */
export const ALPHA_PERIMETER_PINS_3D: Record<string, { x: number; y: number; z: number }> = {
  // Top female header (8 pins, Y=2.05, Z=-8.11)
  RST: { x: -2.43, y: 2.05, z: -8.11 },
  VIN: { x: -1.73, y: 2.05, z: -8.11 },
  VCC: { x: -1.03, y: 2.05, z: -8.11 },
  "5V": { x: -0.34, y: 2.05, z: -8.11 },
  "3V3": { x: 0.36, y: 2.05, z: -8.11 },
  "3.3V": { x: 0.36, y: 2.05, z: -8.11 },
  GND_TOP: { x: 1.06, y: 2.05, z: -8.11 },
  SDA: { x: 1.76, y: 2.05, z: -8.11 },
  SCL: { x: 2.46, y: 2.05, z: -8.11 },

  // Bottom digital female header (16 pins, Y=2.05, Z=8.15)
  D0: { x: -5.26, y: 2.05, z: 8.15 },
  "0": { x: -5.26, y: 2.05, z: 8.15 },
  D1: { x: -4.56, y: 2.05, z: 8.15 },
  "1": { x: -4.56, y: 2.05, z: 8.15 },
  D2: { x: -3.86, y: 2.05, z: 8.15 },
  "2": { x: -3.86, y: 2.05, z: 8.15 },
  D3: { x: -3.16, y: 2.05, z: 8.15 },
  "3": { x: -3.16, y: 2.05, z: 8.15 },
  D4: { x: -2.46, y: 2.05, z: 8.15 },
  "4": { x: -2.46, y: 2.05, z: 8.15 },
  D5: { x: -1.76, y: 2.05, z: 8.15 },
  "5": { x: -1.76, y: 2.05, z: 8.15 },
  D6: { x: -1.06, y: 2.05, z: 8.15 },
  "6": { x: -1.06, y: 2.05, z: 8.15 },
  D7: { x: -0.36, y: 2.05, z: 8.15 },
  "7": { x: -0.36, y: 2.05, z: 8.15 },
  D8: { x: 0.34, y: 2.05, z: 8.15 },
  "8": { x: 0.34, y: 2.05, z: 8.15 },
  D9: { x: 1.04, y: 2.05, z: 8.15 },
  "9": { x: 1.04, y: 2.05, z: 8.15 },
  D10: { x: 1.74, y: 2.05, z: 8.15 },
  "10": { x: 1.74, y: 2.05, z: 8.15 },
  D11: { x: 2.44, y: 2.05, z: 8.15 },
  "11": { x: 2.44, y: 2.05, z: 8.15 },
  D12: { x: 3.14, y: 2.05, z: 8.15 },
  "12": { x: 3.14, y: 2.05, z: 8.15 },
  D13: { x: 3.84, y: 2.05, z: 8.15 },
  "13": { x: 3.84, y: 2.05, z: 8.15 },
  GND_BOT: { x: 4.54, y: 2.05, z: 8.15 },
  AREF: { x: 5.24, y: 2.05, z: 8.15 },

  // Analog female header (6 pins along diagonal edge)
  A5: { x: 7.63, y: 2.05, z: 1.95 },
  A4: { x: 7.28, y: 2.05, z: 2.55 },
  A3: { x: 6.93, y: 2.05, z: 3.16 },
  A2: { x: 6.59, y: 2.05, z: 3.76 },
  A1: { x: 6.24, y: 2.05, z: 4.37 },
  A0: { x: 5.89, y: 2.05, z: 4.98 },

  // ICSP Header (2x3 male pins)
  ICSP_MISO: { x: 4.28, y: 1.56, z: -7.10 },
  ICSP_5V: { x: 5.01, y: 1.56, z: -7.10 },
  ICSP_SCK: { x: 4.28, y: 1.56, z: -6.37 },
  ICSP_MOSI: { x: 5.01, y: 1.56, z: -6.37 },
  ICSP_RST: { x: 4.28, y: 1.56, z: -5.64 },
  ICSP_GND: { x: 5.01, y: 1.56, z: -5.64 },
};

export const ASTRONICS_ALPHA_BOARD_ABSTRACTION: AlphaBoardAbstractionData = {
  name: "Astronics Alpha",
  width: 21.9,
  depth: 19.0,
  height: 1.15,
  center: { x: 0, y: 0.77, z: 0 },
  pinHeaderSurfaceY: 2.05,
  dimensionsMm: { w: 68.6, h: 53.4, d: 17.8 },
  hexPolygonSvg: [
    { x: 150, y: 32 },
    { x: 390, y: 32 },
    { x: 510, y: 240 },
    { x: 390, y: 448 },
    { x: 150, y: 448 },
    { x: 30, y: 240 },
  ],
  scaleSvgToThree: 0.04565,
  svgCenter: { cx: 270, cy: 240 },
  analogPins: [
    { id: "A5", x: 7.63, z: 1.95 },
    { id: "A4", x: 7.28, z: 2.55 },
    { id: "A3", x: 6.93, z: 3.16 },
    { id: "A2", x: 6.59, z: 3.76 },
    { id: "A1", x: 6.24, z: 4.37 },
    { id: "A0", x: 5.89, z: 4.98 },
  ],
  powerMatrixPins: Object.entries(ALPHA_CENTER_POWER_MATRIX_3D).map(([id, pos]) => ({
    id,
    x: pos.x,
    y: pos.y,
    z: pos.z,
  })),
  statusLeds: {
    d13: { x: 2.05, y: 0.85, z: -4.27, color: 0xf59e0b },
    pwr: { x: 2.05, y: 0.85, z: -3.25, color: 0x22c55e },
    rx: { x: 2.05, y: 0.85, z: -2.23, color: 0x38bdf8 },
  },
};

/**
 * Creates the invisible geometric abstraction anchor object.
 * Strictly never visible on display — provides the coordinate spatial hierarchy,
 * bounding volume, and anchor points for wires, raycasting, and simulation.
 */
export function createAlphaBoardAbstractionObject(): THREE.Object3D {
  const abstraction = new THREE.Object3D();
  abstraction.name = "alpha-board-abstraction-anchor";
  abstraction.visible = false; // Strictly invisible on display

  ASTRONICS_ALPHA_BOARD_ABSTRACTION.analogPins.forEach((ap) => {
    const pinAnchor = new THREE.Object3D();
    pinAnchor.name = "alpha-pin-anchor-" + ap.id;
    pinAnchor.position.set(
      ap.x,
      ASTRONICS_ALPHA_BOARD_ABSTRACTION.pinHeaderSurfaceY,
      ap.z
    );
    abstraction.add(pinAnchor);
  });

  ASTRONICS_ALPHA_BOARD_ABSTRACTION.powerMatrixPins?.forEach((pmPin) => {
    const pinAnchor = new THREE.Object3D();
    pinAnchor.name = "alpha-pin-anchor-" + pmPin.id;
    pinAnchor.position.set(pmPin.x, pmPin.y, pmPin.z);
    abstraction.add(pinAnchor);
  });

  return abstraction;
}

export function createAlphaBoardMesh(options?: {
  isSimulating?: boolean;
  isPin13High?: boolean;
  isUploading?: boolean;
}): THREE.Group {
  const isPin13Active = Boolean(options?.isPin13High);
  const boardGroup = new THREE.Group();
  boardGroup.name = "Astronics Alpha Board";

  // 1. Invisible Geometric Abstraction (Spatial anchor, zero display meshes)
  const abstractionAnchor = createAlphaBoardAbstractionObject();
  boardGroup.add(abstractionAnchor);

  // 2. Attach Photorealistic 3D Model
  // The ONLY board geometry ever displayed on screen
  if (cachedAlphaBoardGltf) {
    boardGroup.add(cachedAlphaBoardGltf.clone(true));
  } else {
    loadAstronicsAlphaModel()
      .then((clonedModel) => {
        if (!boardGroup.getObjectByName("Astronics Alpha Board (GLB)")) {
          boardGroup.add(clonedModel);
        }
      })
      .catch((err) => {
        console.error("Failed to attach Astronics Alpha 3D model:", err);
      });
  }

  // 3. SMD 0805 Status LEDs matching real board layout
  const smdLedGeo = new THREE.BoxGeometry(0.24, 0.12, 0.36);

  // LED 1: Amber / Pin 13 Status LED
  const led1Mat = new THREE.MeshPhysicalMaterial({
    color: isPin13Active ? 0xf59e0b : 0x78350f,
    emissive: isPin13Active ? 0xf59e0b : 0x000000,
    emissiveIntensity: isPin13Active ? 3.5 : 0.05,
    roughness: 0.15,
    metalness: 0.1,
    transmission: 0.7,
    transparent: true,
  });
  const led1Mesh = new THREE.Mesh(smdLedGeo, led1Mat);
  led1Mesh.name = "alpha-d13-led";
  led1Mesh.position.set(2.05, 0.80, -4.27);
  boardGroup.add(led1Mesh);

  const led1Light = new THREE.PointLight(0xf59e0b, isPin13Active ? 1.8 : 0, 5);
  led1Light.name = "alpha-d13-light";
  led1Light.position.set(2.05, 0.95, -4.27);
  boardGroup.add(led1Light);

  const led1Sprite = createGlowSprite(0xf59e0b, 1.6);
  led1Sprite.name = "alpha-d13-sprite";
  led1Sprite.position.set(2.05, 0.95, -4.27);
  led1Sprite.visible = isPin13Active;
  boardGroup.add(led1Sprite);

  // LED 2: Green / Power Status LED
  const led2Mat = new THREE.MeshPhysicalMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 3.2,
    roughness: 0.15,
    metalness: 0.1,
    transmission: 0.7,
    transparent: true,
  });
  const led2Mesh = new THREE.Mesh(smdLedGeo, led2Mat);
  led2Mesh.name = "alpha-pwr-led";
  led2Mesh.position.set(2.05, 0.80, -3.25);
  boardGroup.add(led2Mesh);

  const led2Light = new THREE.PointLight(0x22c55e, 1.6, 5);
  led2Light.name = "alpha-pwr-light";
  led2Light.position.set(2.05, 0.95, -3.25);
  boardGroup.add(led2Light);

  const led2Sprite = createGlowSprite(0x22c55e, 1.6);
  led2Sprite.name = "alpha-pwr-sprite";
  led2Sprite.position.set(2.05, 0.95, -3.25);
  led2Sprite.visible = true;
  boardGroup.add(led2Sprite);

  // LED 3: Sky Blue / Activity / RX / TX Status LED
  const isActActive = Boolean(options?.isSimulating || options?.isUploading);
  const led3Mat = new THREE.MeshPhysicalMaterial({
    color: isActActive ? 0x38bdf8 : 0x075985,
    emissive: isActActive ? 0x38bdf8 : 0x000000,
    emissiveIntensity: isActActive ? 3.0 : 0.05,
    roughness: 0.15,
    metalness: 0.1,
    transmission: 0.7,
    transparent: true,
  });
  const led3Mesh = new THREE.Mesh(smdLedGeo, led3Mat);
  led3Mesh.name = "alpha-rx-led";
  led3Mesh.position.set(2.05, 0.80, -2.23);
  boardGroup.add(led3Mesh);

  const led3Light = new THREE.PointLight(0x38bdf8, isActActive ? 1.8 : 0, 5);
  led3Light.name = "alpha-rx-light";
  led3Light.position.set(2.05, 0.95, -2.23);
  boardGroup.add(led3Light);

  const led3Sprite = createGlowSprite(0x38bdf8, 1.6);
  led3Sprite.name = "alpha-rx-sprite";
  led3Sprite.position.set(2.05, 0.95, -2.23);
  led3Sprite.visible = isActActive;
  boardGroup.add(led3Sprite);

  // 4. Photorealistic Astronia Orbital Logo & "ASTRONICS" Silkscreen Branding (2x Enlarged & Centered)
  const silkscreenGeo = new THREE.PlaneGeometry(5.80, 4.35);
  const silkscreenMat = new THREE.MeshStandardMaterial({
    map: getAstronicsBoardLogoTexture(),
    transparent: true,
    roughness: 0.35,
    metalness: 0.05,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const silkscreenMesh = new THREE.Mesh(silkscreenGeo, silkscreenMat);
  silkscreenMesh.name = "alpha-silkscreen-branding";
  silkscreenMesh.rotation.x = -Math.PI / 2;
  silkscreenMesh.position.set(-2.32, 0.706, -1.65);
  boardGroup.add(silkscreenMesh);

  return boardGroup;
}

/* =========================================================================
   MODULAR 3D COMPONENT GENERATORS (Digital Twin Elements)
========================================================================= */

/* =========================================================================
   DEEP THREE.JS RESOURCE DISPOSAL HELPER (PREVENTS GPU VRAM LEAKS)
========================================================================= */

let cachedBreadboardTexture: THREE.CanvasTexture | null = null;
let cachedBoardLogoTexture: THREE.Texture | null = null;

function getAstronicsBoardLogoTexture(): THREE.Texture {
  if (!cachedBoardLogoTexture) {
    const loader = new THREE.TextureLoader();
    cachedBoardLogoTexture = loader.load("/textures/astronics-board-logo.png");
    cachedBoardLogoTexture.anisotropy = 8;
  }
  return cachedBoardLogoTexture;
}

function disposeHierarchy(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.Line).isLine || (child as THREE.Sprite).isSprite) {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) {
        mesh.geometry.dispose();
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((mat) => {
            if ((mat as any).map && (mat as any).map !== cachedBreadboardTexture && (mat as any).map !== cachedBoardLogoTexture) {
              (mat as any).map.dispose();
            }
            mat.dispose();
          });
        } else {
          if ((mesh.material as any).map && (mesh.material as any).map !== cachedBreadboardTexture && (mesh.material as any).map !== cachedBoardLogoTexture) {
            (mesh.material as any).map.dispose();
          }
          mesh.material.dispose();
        }
      }
    }
  });
}

function createComponentLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.beginPath();
    ctx.roundRect?.(4, 4, 248, 56, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(24, 32, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    // Fit the full name inside the pill: shrink the font first, then ellipsize
    const maxTextWidth = 204;
    let fontSize = 24;
    ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    while (fontSize > 15 && ctx.measureText(text).width > maxTextWidth) {
      fontSize -= 1;
      ctx.font = `bold ${fontSize}px system-ui, -apple-system, sans-serif`;
    }
    let displayText = text;
    while (displayText.length > 1 && ctx.measureText(displayText).width > maxTextWidth) {
      displayText = displayText.slice(0, -1);
      if (ctx.measureText(`${displayText}…`).width <= maxTextWidth) {
        displayText = `${displayText}…`;
        break;
      }
    }
    ctx.fillText(displayText, 40, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  // depthTest off + high renderOrder: wires and parts can never draw over a label
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.2, 1.05, 1.0);
  sprite.center.set(0.5, 0); // anchor the label's bottom edge so it sits above the part, not on it
  sprite.renderOrder = 999;
  sprite.name = "component-label";
  return sprite;
}

function getBreadboardTexture(): THREE.CanvasTexture {
  if (cachedBreadboardTexture) return cachedBreadboardTexture;

  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    // Off-white surface
    ctx.fillStyle = "#fafafa";
    ctx.fillRect(0, 0, 2048, 1024);

    // Subtle edge borders
    ctx.strokeStyle = "#e4e4e7";
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 16, 2016, 992);

    // Center divider trench shadow
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(40, 488, 1968, 48);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(40, 504, 1968, 16);

    // Power Bus Rail Stripes
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(110, 50);
    ctx.lineTo(1940, 50);
    ctx.stroke();

    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(110, 150);
    ctx.lineTo(1940, 150);
    ctx.stroke();

    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(110, 874);
    ctx.lineTo(1940, 874);
    ctx.stroke();

    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(110, 974);
    ctx.lineTo(1940, 974);
    ctx.stroke();

    // +/- Polarities at both ends
    ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#2563eb";
    ctx.fillText("-", 70, 50);
    ctx.fillText("-", 1978, 50);
    ctx.fillText("-", 70, 874);
    ctx.fillText("-", 1978, 874);

    ctx.fillStyle = "#dc2626";
    ctx.fillText("+", 70, 150);
    ctx.fillText("+", 1978, 150);
    ctx.fillText("+", 70, 974);
    ctx.fillText("+", 1978, 974);

    // Row letters
    const topRowLetters = ["j", "i", "h", "g", "f"];
    const topRowYs = [256, 308, 360, 412, 464];

    const botRowLetters = ["e", "d", "c", "b", "a"];
    const botRowYs = [560, 612, 664, 716, 768];

    ctx.font = "bold 22px monospace";
    ctx.fillStyle = "#64748b";

    topRowLetters.forEach((letter, idx) => {
      const y = topRowYs[idx]!;
      ctx.fillText(letter, 85, y);
      ctx.fillText(letter, 1963, y);
    });

    botRowLetters.forEach((letter, idx) => {
      const y = botRowYs[idx]!;
      ctx.fillText(letter, 85, y);
      ctx.fillText(letter, 1963, y);
    });

    // 30 Columns of Tie-Point Sockets
    const colStartX = 180;
    const colSpacing = 58;

    // Column numbers (1, 5, 10, 15, 20, 25, 30)
    ctx.font = "bold 18px monospace";
    for (let c = 1; c <= 30; c++) {
      const cx = colStartX + (c - 1) * colSpacing;
      if (c === 1 || c % 5 === 0) {
        ctx.fillText(c.toString(), cx, 215);
        ctx.fillText(c.toString(), cx, 810);
      }
    }

    // Draw all tie-point socket holes with metallic leaf contact highlights
    const drawTieSocket = (x: number, y: number) => {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(x - 12, y - 12, 24, 24);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 12, y - 12, 24, 24);

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x - 8, y - 8, 16, 16);

      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(x - 5, y - 7, 3, 14);
      ctx.fillRect(x + 2, y - 7, 3, 14);
    };

    for (let c = 1; c <= 30; c++) {
      const cx = colStartX + (c - 1) * colSpacing;

      // Power rail sockets
      drawTieSocket(cx, 50);
      drawTieSocket(cx, 150);
      drawTieSocket(cx, 874);
      drawTieSocket(cx, 974);

      // Top terminal rows (j..f)
      topRowYs.forEach((ry) => drawTieSocket(cx, ry));

      // Bottom terminal rows (e..a)
      botRowYs.forEach((ry) => drawTieSocket(cx, ry));
    }
  }

  cachedBreadboardTexture = new THREE.CanvasTexture(canvas);
  cachedBreadboardTexture.anisotropy = 8;
  return cachedBreadboardTexture;
}

// 1. Breadboard (High-Resolution 400 Tie-Point Solderless Breadboard)
function createBreadboard3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Breadboard 400 Tie-Point";

  const width = 22;
  const height = 1.6;
  const depth = 14;

  // Off-white clean ABS plastic chassis
  const bbGeo = new THREE.BoxGeometry(width, height, depth);
  const bbMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f7,
    roughness: 0.35,
    metalness: 0.03,
  });
  const bbMesh = new THREE.Mesh(bbGeo, bbMat);
  bbMesh.position.y = height / 2;
  bbMesh.receiveShadow = true;
  bbMesh.castShadow = true;
  group.add(bbMesh);

  // Center divider trench (recessed slot)
  const trenchGeo = new THREE.BoxGeometry(21.2, 0.15, 0.75);
  const trenchMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.6,
  });
  const trench = new THREE.Mesh(trenchGeo, trenchMat);
  trench.position.set(0, height + 0.01, 0);
  group.add(trench);

  // Side Interlocking Tabs (dovetail connectors on outer edges)
  const tabGeo = new THREE.BoxGeometry(0.5, 0.8, 1.8);
  const tabMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.4 });
  [-depth / 4, depth / 4].forEach((tz) => {
    const tabRight = new THREE.Mesh(tabGeo, tabMat);
    tabRight.position.set(width / 2 + 0.25, height / 2, tz);
    group.add(tabRight);
  });

  const texture = getBreadboardTexture();
  const topFaceGeo = new THREE.PlaneGeometry(width - 0.2, depth - 0.2);
  topFaceGeo.rotateX(-Math.PI / 2);
  const topFaceMat = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.45,
    metalness: 0.04,
  });
  const topFaceMesh = new THREE.Mesh(topFaceGeo, topFaceMat);
  topFaceMesh.position.set(0, height + 0.015, 0);
  group.add(topFaceMesh);

  return group;
}

// 2. LED (5mm Translucent Bulb with Anvil/Post Leadframe & Luminous Bloom Aura)
function createLed3DMesh(color = "red", isGlowing = false): THREE.Group {
  const group = new THREE.Group();
  group.name = "5mm LED";

  const colorHexMap: Record<string, number> = {
    red: 0xef4444,
    green: 0x22c55e,
    blue: 0x38bdf8,
    yellow: 0xeab308,
    white: 0xf8fafc,
    orange: 0xf97316,
    purple: 0xa855f7,
    cyan: 0x06b6d4,
    amber: 0xf59e0b,
  };
  const hex = colorHexMap[color.toLowerCase()] ?? 0xef4444;

  const ledMat = new THREE.MeshPhysicalMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: isGlowing ? 3.5 : 0.08,
    roughness: 0.06,
    metalness: 0.05,
    transmission: 0.85,
    thickness: 1.1,
    ior: 1.54,
  });

  // Epoxy Dome (Hemisphere with smooth bevel)
  const domeGeo = new THREE.SphereGeometry(0.72, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, ledMat);
  dome.position.y = 2.3;
  dome.castShadow = true;
  group.add(dome);

  // Cylinder body
  const bodyGeo = new THREE.CylinderGeometry(0.72, 0.74, 1.1, 32);
  const body = new THREE.Mesh(bodyGeo, ledMat);
  body.position.y = 1.75;
  body.castShadow = true;
  group.add(body);

  // Base Rim Flange (with flat cathode notch)
  const rimGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.22, 32);
  const rim = new THREE.Mesh(rimGeo, ledMat);
  rim.position.y = 1.2;
  group.add(rim);

  // Internal Leadframe (Visible through translucent epoxy dome)
  const leadframeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.95,
    roughness: 0.15,
  });

  // Anvil (wider reflective cup)
  const anvil = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.5, 0.12),
    leadframeMat
  );
  anvil.position.set(-0.16, 1.7, 0);
  group.add(anvil);

  // Post (slender pin)
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.5, 0.12),
    leadframeMat
  );
  post.position.set(0.16, 1.7, 0);
  group.add(post);

  // Whisker Bond Wire
  const wireCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 1.95, 0),
    new THREE.Vector3(0, 2.1, 0),
    new THREE.Vector3(0.16, 1.95, 0),
  ]);
  const bondWire = new THREE.Mesh(
    new THREE.TubeGeometry(wireCurve, 12, 0.02, 6, false),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9 })
  );
  group.add(bondWire);

  // Two Silver Lead Legs (Straight vertical inserting into breadboard)
  const legMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.15,
  });

  // Anode lead (+)
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 12), legMat);
  leg1.position.set(-0.35, 0.6, 0);
  leg1.castShadow = true;
  group.add(leg1);

  // Cathode lead (-)
  const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 12), legMat);
  leg2.position.set(0.35, 0.6, 0);
  leg2.castShadow = true;
  group.add(leg2);

  // Dynamic Point Light when LED is powered
  const light = new THREE.PointLight(hex, isGlowing ? 3.2 : 0, 14, 1.8);
  light.name = "component-light";
  light.position.set(0, 2.4, 0);
  group.add(light);

  // Luminous Bloom / Glow Aura Sprite (Additive Billboard)
  const glowSprite = createGlowSprite(hex, 3.6);
  glowSprite.name = "led-glow-sprite";
  glowSprite.position.set(0, 2.3, 0);
  glowSprite.visible = isGlowing;
  group.add(glowSprite);

  (group as any).pointLight = light;
  (group as any).glowSprite = glowSprite;
  (group as any).ledMat = ledMat;
  (group as any).colorHex = hex;

  return group;
}

// 2b. RGB LED (4-Pin Frosted Milky Bulb with Additive Glow Mixing)
function createRgbLed3DMesh(channels: { red?: boolean; green?: boolean; blue?: boolean } = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = "RGB LED (4-Pin)";

  const isR = Boolean(channels.red);
  const isG = Boolean(channels.green);
  const isB = Boolean(channels.blue);
  const isGlowing = isR || isG || isB;

  let hex = 0xf8fafc; // Default frosted white off state
  if (isGlowing) {
    const rVal = isR ? 1 : 0;
    const gVal = isG ? 1 : 0;
    const bVal = isB ? 1 : 0;
    hex = new THREE.Color(rVal, gVal, bVal).getHex();
  }

  const ledMat = new THREE.MeshPhysicalMaterial({
    color: hex,
    emissive: isGlowing ? hex : 0x000000,
    emissiveIntensity: isGlowing ? 3.6 : 0.05,
    roughness: 0.12,
    metalness: 0.02,
    transmission: 0.75,
    thickness: 1.2,
    ior: 1.5,
  });

  // Diffused milky 5mm dome
  const domeGeo = new THREE.SphereGeometry(0.72, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, ledMat);
  dome.position.y = 2.3;
  group.add(dome);

  const bodyGeo = new THREE.CylinderGeometry(0.72, 0.74, 1.1, 32);
  const body = new THREE.Mesh(bodyGeo, ledMat);
  body.position.y = 1.75;
  group.add(body);

  const rimGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.22, 32);
  const rim = new THREE.Mesh(rimGeo, ledMat);
  rim.position.y = 1.2;
  group.add(rim);

  // 4 Silver Lead Legs (Red, Common Cathode, Green, Blue)
  const legMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.15 });
  const legPositions = [-0.75, -0.25, 0.25, 0.75];
  legPositions.forEach((lx, idx) => {
    // Common cathode (idx 1) is slightly longer
    const legH = idx === 1 ? 1.35 : 1.2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, legH, 10), legMat);
    leg.position.set(lx, legH / 2, 0);
    group.add(leg);
  });

  const light = new THREE.PointLight(hex, isGlowing ? 3.4 : 0, 14, 1.8);
  light.name = "component-light";
  light.position.set(0, 2.4, 0);
  group.add(light);

  const glowSprite = createGlowSprite(hex, 3.8);
  glowSprite.name = "led-glow-sprite";
  glowSprite.position.set(0, 2.3, 0);
  glowSprite.visible = isGlowing;
  group.add(glowSprite);

  (group as any).pointLight = light;
  (group as any).glowSprite = glowSprite;
  (group as any).ledMat = ledMat;
  (group as any).colorHex = hex;

  return group;
}

// 3. Resistor (Dumbbell Body with 4-Band EIA Bands & 90° Bent Leads)
function createResistor3DMesh(ohms = 220): THREE.Group {
  const group = new THREE.Group();
  group.name = "Resistor";

  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.95;

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xdfc49e, // Warm glossy ceramic beige
    roughness: 0.28,
    metalness: 0.04,
  });

  // Center cylinder
  const centerGeo = new THREE.CylinderGeometry(0.36, 0.36, 1.2, 24);
  centerGeo.rotateZ(Math.PI / 2);
  const centerMesh = new THREE.Mesh(centerGeo, ceramicMat);
  centerMesh.castShadow = true;
  bodyGroup.add(centerMesh);

  // Left & right bulbous rounded shoulders
  const shoulderGeo = new THREE.SphereGeometry(0.42, 20, 16);
  const leftShoulder = new THREE.Mesh(shoulderGeo, ceramicMat);
  leftShoulder.position.x = -0.6;
  bodyGroup.add(leftShoulder);

  const rightShoulder = new THREE.Mesh(shoulderGeo, ceramicMat);
  rightShoulder.position.x = 0.6;
  bodyGroup.add(rightShoulder);

  // Outer cap bevels
  const capGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.3, 24);
  capGeo.rotateZ(Math.PI / 2);
  const leftCap = new THREE.Mesh(capGeo, ceramicMat);
  leftCap.position.x = -0.75;
  bodyGroup.add(leftCap);

  const rightCap = new THREE.Mesh(capGeo, ceramicMat);
  rightCap.position.x = 0.75;
  bodyGroup.add(rightCap);

  // 4 EIA Color Bands (Glossy lacquer finish)
  const bands = getResistorBands(ohms);
  const bandGeo = new THREE.CylinderGeometry(0.43, 0.43, 0.16, 24);
  bandGeo.rotateZ(Math.PI / 2);
  const bandPositions = [-0.68, -0.28, 0.15, 0.68];

  bands.forEach((color, i) => {
    const bMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.2,
      metalness: 0.1,
    });
    const bMesh = new THREE.Mesh(bandGeo, bMat);
    bMesh.position.x = bandPositions[i] ?? 0;
    bodyGroup.add(bMesh);
  });

  group.add(bodyGroup);

  // 90° Bent Silver Leads:
  const leadMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.95,
    roughness: 0.15,
  });

  const createBentLead = (startX: number, endX: number) => {
    const p0 = new THREE.Vector3(startX, 0.95, 0);
    const p1 = new THREE.Vector3(endX, 0.95, 0);
    const p2 = new THREE.Vector3(endX, 0.7, 0);
    const p3 = new THREE.Vector3(endX, 0, 0);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, "catmullrom", 0.2);
    const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.05, 10, false);
    const leadMesh = new THREE.Mesh(tubeGeo, leadMat);
    leadMesh.castShadow = true;
    return leadMesh;
  };

  group.add(createBentLead(-0.9, -1.8));
  group.add(createBentLead(0.9, 1.8));

  return group;
}

// 4. Tactile Push Button (with Animated Plunger)
function createPushButton3DMesh(isPressed = false) {
  const group = new THREE.Group();
  group.name = "Push Button";

  // Metal Base Housing Plate
  const baseGeo = new THREE.BoxGeometry(1.8, 0.5, 1.8);
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xa1a1aa,
    metalness: 0.88,
    roughness: 0.2,
  });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.25;
  base.castShadow = true;
  group.add(base);

  // 4 Corner Metal Rivets
  const rivetMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9 });
  [-0.7, 0.7].forEach((rx) => {
    [-0.7, 0.7].forEach((rz) => {
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), rivetMat);
      rivet.position.set(rx, 0.52, rz);
      group.add(rivet);
    });
  });

  // Corner solder legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 });
  [-0.8, 0.8].forEach((lx) => {
    [-0.8, 0.8].forEach((lz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, 0.2), legMat);
      leg.position.set(lx, 0.1, lz);
      group.add(leg);
    });
  });

  // Center button tactile plunger (Depresses dynamically when pressed)
  const plungerHeight = isPressed ? 0.24 : 0.5;
  const plungerY = isPressed ? 0.61 : 0.74;
  const btnGeo = new THREE.CylinderGeometry(0.55, 0.55, plungerHeight, 20);
  const btnMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.4,
  });
  const btn = new THREE.Mesh(btnGeo, btnMat);
  btn.name = "button-actuator";
  btn.position.y = plungerY;
  group.add(btn);

  return group;
}

// 5. SG90 Micro Servo (Interactive Arm with Precision Linkage Holes)
function createServo3DMesh(angle = 90) {
  const group = new THREE.Group();
  group.name = "SG90 Micro Servo";

  // Translucent classic SG90 blue casing
  const bodyGeo = new THREE.BoxGeometry(3.6, 3.8, 1.8);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0284c7,
    roughness: 0.28,
    transmission: 0.45,
    thickness: 0.7,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.9;
  body.castShadow = true;
  group.add(body);

  // Mounting ears with brass eyelets
  const earMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
  const eyeletMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });

  [-2.2, 2.2].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 1.8), earMat);
    ear.position.set(ex, 2.4, 0);
    group.add(ear);

    const eyelet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.35, 12), eyeletMat);
    eyelet.position.set(ex, 2.4, 0);
    group.add(eyelet);
  });

  // Top output gear spline
  const spline = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  spline.position.set(-0.6, 4.0, 0);
  group.add(spline);

  // Rotating White Servo Horn Group
  const hornGroup = new THREE.Group();
  hornGroup.name = "servo-horn";
  hornGroup.position.set(-0.6, 4.25, 0);

  const hornMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

  // Center boss hub
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.22, 20), hornMat);
  hornGroup.add(hub);

  // Central metallic Phillips screw
  const screw = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.15 })
  );
  screw.position.y = 0.02;
  hornGroup.add(screw);

  // Symmetrical dual-arm horn with precision linkage holes
  const armGeo = new THREE.BoxGeometry(3.2, 0.2, 0.45);
  const arm = new THREE.Mesh(armGeo, hornMat);
  hornGroup.add(arm);

  // 4 linkage holes on each arm
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  [-1.3, -0.9, 0.9, 1.3].forEach((hx) => {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 8), holeMat);
    hole.position.set(hx, 0.01, 0);
    hornGroup.add(hole);
  });

  hornGroup.rotation.y = THREE.MathUtils.degToRad(angle - 90);
  group.add(hornGroup);

  // 3-wire ribbon cable (Brown GND, Red 5V, Orange PWM Signal) leading out from bottom rear
  const cableGroup = new THREE.Group();
  const wireColors = [0x78350f, 0xef4444, 0xf97316];
  wireColors.forEach((wc, i) => {
    const wireMat = new THREE.MeshStandardMaterial({ color: wc, roughness: 0.5 });
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8), wireMat);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(1.4, 0.4, 0.9 + i * 0.12);
    cableGroup.add(wire);
  });
  group.add(cableGroup);

  return group;
}

// 6. DC Motor with Spinning Fan Blade & Aerodynamic Contrast Tips (Supports Horizontal & Vertical Drone Rotor)
function createDcMotor3DMesh(isVertical = false) {
  const group = new THREE.Group();
  group.name = "DC Motor";

  const canMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    metalness: 0.88,
    roughness: 0.18,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });
  const tabMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });

  if (isVertical) {
    // =========================================================
    // VERTICAL UPWARD DRONE ROTOR CONFIGURATION
    // Motor standing upright: Base at Y=0.2, Can Y=0.4..4.2, Shaft/Propeller pointing UP (+Y)
    // =========================================================
    // Base plastic mounting cap
    const capGeo = new THREE.CylinderGeometry(1.58, 1.58, 0.4, 24);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(0, 0.2, 0);
    group.add(cap);

    // Cylindrical metallic can (upright along Y axis)
    const canGeo = new THREE.CylinderGeometry(1.6, 1.6, 3.8, 24);
    const can = new THREE.Mesh(canGeo, canMat);
    can.name = "motor-can";
    can.position.set(0, 2.3, 0);
    can.castShadow = true;
    group.add(can);

    // Solder terminal tabs near base (Positive: -X, Negative: +X)
    const tab1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.1), tabMat);
    tab1.position.set(-0.6, 0.35, 0);
    group.add(tab1);

    const tab2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.1), tabMat);
    tab2.position.set(0.6, 0.35, 0);
    group.add(tab2);

    // Top bearing collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8, roughness: 0.3 })
    );
    collar.position.set(0, 4.3, 0);
    group.add(collar);

    // Spinning vertical shaft & horizontal drone rotor
    const shaftGroup = new THREE.Group();
    shaftGroup.name = "motor-shaft";
    shaftGroup.position.set(0, 4.5, 0);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 1.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 })
    );
    shaft.position.y = 0.6;
    shaftGroup.add(shaft);

    // Aerodynamic nose cone spinner pointing straight UP (+Y)
    const spinnerGeo = new THREE.ConeGeometry(0.48, 0.9, 16);
    const spinner = new THREE.Mesh(
      spinnerGeo,
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
    );
    spinner.position.y = 1.35;
    shaftGroup.add(spinner);

    // 3-blade Drone Propeller spinning in the horizontal X-Z plane
    for (let i = 0; i < 3; i++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.y = (i * Math.PI * 2) / 3;

      const bladeGeo = new THREE.BoxGeometry(1.4, 0.08, 0.38);
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      blade.position.set(0.7, 1.15, 0);
      blade.rotation.x = 0.22; // Aerodynamic lift pitch angle
      bladePivot.add(blade);

      const tipGeo = new THREE.BoxGeometry(0.35, 0.09, 0.39);
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(1.45, 1.15, 0);
      tip.rotation.x = 0.22;
      bladePivot.add(tip);

      shaftGroup.add(bladePivot);
    }

    // Semi-transparent spinning motion blur disc (horizontal in X-Z plane)
    const blurGeo = new THREE.RingGeometry(0.35, 1.75, 32);
    blurGeo.rotateX(Math.PI / 2);
    const blurMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const blurDisc = new THREE.Mesh(blurGeo, blurMat);
    blurDisc.name = "propeller-blur";
    blurDisc.position.y = 1.15;
    blurDisc.visible = false;
    shaftGroup.add(blurDisc);

    group.add(shaftGroup);
    return group;
  }

  // =========================================================
  // STANDARD HORIZONTAL CAN CONFIGURATION
  // =========================================================
  // Cylindrical metallic can
  const canGeo = new THREE.CylinderGeometry(1.6, 1.6, 3.8, 24);
  canGeo.rotateZ(Math.PI / 2);
  const can = new THREE.Mesh(canGeo, canMat);
  can.name = "motor-can";
  can.position.y = 1.6;
  can.castShadow = true;
  group.add(can);

  // Rear endbell plastic cap (black)
  const capGeo = new THREE.CylinderGeometry(1.58, 1.58, 0.4, 24);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.set(-2.0, 1.6, 0);
  group.add(cap);

  // Solder terminal tabs (copper/brass)
  const tab1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.5), tabMat);
  tab1.position.set(-2.3, 1.6, -0.6);
  group.add(tab1);

  const tab2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.5), tabMat);
  tab2.position.set(-2.3, 1.6, 0.6);
  group.add(tab2);

  // Front bearing collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.8, roughness: 0.3 })
  );
  collar.rotation.z = Math.PI / 2;
  collar.position.set(2.0, 1.6, 0);
  group.add(collar);

  // Central Spinning Shaft & Propeller
  const shaftGroup = new THREE.Group();
  shaftGroup.name = "motor-shaft";
  shaftGroup.position.set(2.3, 1.6, 0);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 1.4, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.1 })
  );
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.6;
  shaftGroup.add(shaft);

  // Aerodynamic nose cone spinner
  const spinnerGeo = new THREE.ConeGeometry(0.48, 0.9, 16);
  spinnerGeo.rotateZ(-Math.PI / 2);
  const spinner = new THREE.Mesh(
    spinnerGeo,
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 })
  );
  spinner.position.x = 1.35;
  shaftGroup.add(spinner);

  // 3-blade Propeller with Aerodynamic Pitch & White Contrast Tips
  for (let i = 0; i < 3; i++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.x = (i * Math.PI * 2) / 3;

    // Aerodynamic twisted blade body
    const bladeGeo = new THREE.BoxGeometry(0.08, 1.4, 0.38);
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(1.15, 0.7, 0);
    blade.rotation.y = 0.22; // Aerodynamic pitch angle
    bladePivot.add(blade);

    // High-contrast tip stripe (makes rotation crystal clear at any speed!)
    const tipGeo = new THREE.BoxGeometry(0.09, 0.35, 0.39);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(1.15, 1.45, 0);
    tip.rotation.y = 0.22;
    bladePivot.add(tip);

    shaftGroup.add(bladePivot);
  }

  // Semi-transparent spinning motion blur disc
  const blurGeo = new THREE.RingGeometry(0.35, 1.75, 32);
  blurGeo.rotateY(Math.PI / 2);
  const blurMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.25,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const blurDisc = new THREE.Mesh(blurGeo, blurMat);
  blurDisc.name = "propeller-blur";
  blurDisc.position.x = 1.15;
  blurDisc.visible = false;
  shaftGroup.add(blurDisc);

  group.add(shaftGroup);
  return group;
}

// 7. Ultrasonic Distance Sensor (HC-SR04 with Animated Acoustic Ripples as Singles)
function createUltrasonic3DMesh() {
  const group = new THREE.Group();
  group.name = "HC-SR04 Ultrasonic Sensor";

  // Blue PCB
  const pcbGeo = new THREE.BoxGeometry(6.4, 2.8, 0.35);
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
  const pcb = new THREE.Mesh(pcbGeo, pcbMat);
  pcb.position.y = 1.6;
  pcb.castShadow = true;
  group.add(pcb);

  // Silkscreen "HC-SR04" Label
  const pcbCanvas = document.createElement("canvas");
  pcbCanvas.width = 256;
  pcbCanvas.height = 64;
  const pcbCtx = pcbCanvas.getContext("2d");
  if (pcbCtx) {
    pcbCtx.fillStyle = "#0284c7";
    pcbCtx.fillRect(0, 0, 256, 64);
    pcbCtx.fillStyle = "#ffffff";
    pcbCtx.font = "bold 28px monospace";
    pcbCtx.textAlign = "center";
    pcbCtx.fillText("HC-SR04", 128, 42);
  }
  const pcbTex = new THREE.CanvasTexture(pcbCanvas);
  const pcbBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.6),
    new THREE.MeshBasicMaterial({ map: pcbTex })
  );
  pcbBadge.position.set(0, 2.7, 0.19);
  group.add(pcbBadge);

  // Central 4.0 MHz Crystal Oscillator
  const osc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9, roughness: 0.15 })
  );
  osc.rotation.z = Math.PI / 2;
  osc.position.set(0, 1.6, 0.35);
  group.add(osc);

  // Dual Aluminum Transducer Cylinders (T and R)
  const canGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.5, 24);
  canGeo.rotateX(Math.PI / 2);
  const canMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
  });

  const leftCan = new THREE.Mesh(canGeo, canMat);
  leftCan.position.set(-1.8, 1.6, 0.9);
  group.add(leftCan);

  const rightCan = new THREE.Mesh(canGeo, canMat);
  rightCan.position.set(1.8, 1.6, 0.9);
  group.add(rightCan);

  // Transducer front grilles with metallic mesh texture
  const grilleMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const g1 = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), grilleMat);
  g1.position.set(-1.8, 1.6, 1.66);
  group.add(g1);

  const g2 = new THREE.Mesh(new THREE.CircleGeometry(0.75, 24), grilleMat);
  g2.position.set(1.8, 1.6, 1.66);
  group.add(g2);

  // Silkscreen "T" (Transmitter) and "R" (Receiver) markers
  const tMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const tMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), tMat);
  tMesh.position.set(-1.8, 0.45, 0.19);
  group.add(tMesh);

  // 4 Male Header Solder Pins (VCC, TRIG, ECHO, GND)
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.9 });
  const pinSpacing = 0.6;
  for (let i = 0; i < 4; i++) {
    const px = -0.9 + i * pinSpacing;
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.2, 10), pinMat);
    pin.position.set(px, 0.4, 0.35);
    group.add(pin);
  }

  // 4 Single Acoustic Ripple Wavefronts expanding forward along +Z from Transmitter "T"
  const rippleContainer = new THREE.Group();
  rippleContainer.name = "ultrasonic-ripple-container";
  rippleContainer.position.set(-1.8, 1.6, 1.68); // Face of "T"

  const ripples: {
    group: THREE.Group;
    ringMat: THREE.MeshBasicMaterial;
    innerMat: THREE.MeshBasicMaterial;
    phaseOffset: number;
  }[] = [];

  for (let i = 0; i < 4; i++) {
    const packet = new THREE.Group();
    packet.name = `ripple-packet-${i}`;
    const phaseOffset = i * 0.25;

    // Outer sharp acoustic wavefront ring
    const ringGeo = new THREE.RingGeometry(0.92, 1.0, 36);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    packet.add(ring);

    // Inner soft harmonic wavefront disc
    const innerGeo = new THREE.RingGeometry(0.55, 0.78, 28);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    packet.add(inner);

    rippleContainer.add(packet);
    ripples.push({ group: packet, ringMat, innerMat, phaseOffset });
  }

  group.add(rippleContainer);
  (group as any).ripples = ripples;

  return group;
}

// 8. DHT11 Temperature & Humidity Sensor
function createDht113DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "DHT11 Sensor";

  // Sky-blue ABS plastic housing
  const bodyGeo = new THREE.BoxGeometry(2.8, 3.6, 1.6);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9, // Bright sky-blue
    roughness: 0.35,
    metalness: 0.04,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 2.4;
  body.castShadow = true;
  group.add(body);

  // Front Louver Ventilation Grille
  const grilleBacking = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.0, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 })
  );
  grilleBacking.position.set(0, 2.7, 0.81);
  group.add(grilleBacking);

  // 4 Horizontal Louver Slats
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.2, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 })
    );
    slat.position.set(0, 2.1 + i * 0.4, 0.84);
    group.add(slat);
  }

  // DHT11 Silkscreen Label Badge
  const badgeCanvas = document.createElement("canvas");
  badgeCanvas.width = 256;
  badgeCanvas.height = 128;
  const bCtx = badgeCanvas.getContext("2d");
  if (bCtx) {
    bCtx.fillStyle = "#0ea5e9";
    bCtx.fillRect(0, 0, 256, 128);
    bCtx.fillStyle = "#ffffff";
    bCtx.font = "bold 44px system-ui, sans-serif";
    bCtx.textAlign = "center";
    bCtx.fillText("DHT11", 128, 55);
    bCtx.font = "600 24px monospace";
    bCtx.fillStyle = "#e0f2fe";
    bCtx.fillText("SENSOR", 128, 95);
  }
  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  const badgeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 0.9),
    new THREE.MeshBasicMaterial({ map: badgeTex })
  );
  badgeMesh.position.set(0, 1.45, 0.82);
  group.add(badgeMesh);

  // 4 Metallic Solder Pins (Straight vertical legs inserting into breadboard)
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.92,
    roughness: 0.15,
  });

  const pinSpacing = 0.55;
  for (let i = 0; i < 4; i++) {
    const px = -0.825 + i * pinSpacing;
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1.2, 10),
      pinMat
    );
    pin.position.set(px, 0.6, 0.35);
    pin.castShadow = true;
    group.add(pin);
  }

  return group;
}

// 9. Potentiometer (with Rotating Shaft & Notch)
function createPotentiometer3DMesh(wiperAngle = 0) {
  const group = new THREE.Group();
  group.name = "Potentiometer";

  // Blue base box
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.4, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 })
  );
  base.position.y = 0.7;
  group.add(base);

  // Threaded brass collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 0.4, 20),
    new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.3 })
  );
  collar.position.y = 1.5;
  group.add(collar);

  // Metallic knurled shaft
  const shaftGroup = new THREE.Group();
  shaftGroup.name = "pot-shaft";
  shaftGroup.position.set(0, 1.4, 0);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.6, 20),
    new THREE.MeshStandardMaterial({ color: 0xa1a1aa, metalness: 0.85, roughness: 0.25 })
  );
  shaft.position.y = 0.8;
  shaftGroup.add(shaft);

  // Indicator notch
  const notch = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.2, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  notch.position.set(0, 1.61, 0.28);
  shaftGroup.add(notch);

  shaftGroup.rotation.y = THREE.MathUtils.degToRad(wiperAngle);
  group.add(shaftGroup);

  // 3 Silver Solder Pins underneath
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 });
  [-0.8, 0, 0.8].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), pinMat);
    pin.position.set(px, 0.2, 0.8);
    group.add(pin);
  });

  return group;
}

// 10. LCD 16x2 Display with Dynamic Text & Glowing Backlight
function createLcd16x23DMesh(row1 = "Astronics Alpha", row2 = "Online @ 16MHz") {
  const group = new THREE.Group();
  group.name = "LCD 16x2 Display";

  // Green/Blue PCB
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 0.4, 4.8),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 })
  );
  pcb.position.y = 0.6;
  group.add(pcb);

  // Black display bezel frame
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.6, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
  );
  bezel.position.y = 0.9;
  group.add(bezel);

  // Screen canvas texture
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0284c7"; // Blue/cyan backlight
    ctx.fillRect(0, 0, 512, 128);

    ctx.font = "bold 34px monospace";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(row1.slice(0, 16), 24, 52);
    ctx.fillText(row2.slice(0, 16), 24, 102);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 2.6),
    new THREE.MeshBasicMaterial({ map: texture })
  );
  screen.rotateX(-Math.PI / 2);
  screen.position.set(0, 1.22, 0);
  group.add(screen);

  return group;
}

// 11. Piezo Buzzer (with Acoustic Shockwave Animation)
function createBuzzer3DMesh(_isActive = false): THREE.Group {
  const group = new THREE.Group();
  group.name = "Piezo Buzzer";

  // Black cylindrical housing
  const bodyGeo = new THREE.CylinderGeometry(2.0, 2.0, 1.8, 28);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.9;
  body.castShadow = true;
  group.add(body);

  // Top sound aperture hole
  const holeGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.1, 20);
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const hole = new THREE.Mesh(holeGeo, holeMat);
  hole.position.y = 1.81;
  group.add(hole);

  // Golden brass piezo element inside hole
  const diskGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.05, 20);
  const diskMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 });
  const disk = new THREE.Mesh(diskGeo, diskMat);
  disk.position.y = 1.76;
  group.add(disk);

  // Printed "+" polarity marker on top
  const plusGeo = new THREE.BoxGeometry(0.4, 0.02, 0.1);
  const plusMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const p1 = new THREE.Mesh(plusGeo, plusMat);
  p1.position.set(-1.1, 1.81, 0);
  group.add(p1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.4), plusMat);
  p2.position.set(-1.1, 1.81, 0);
  group.add(p2);

  // 2 metallic pins underneath
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 });
  [-0.8, 0.8].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 10), pinMat);
    pin.position.set(px, 0.1, 0);
    group.add(pin);
  });

  // Acoustic sound wave ripples emitting from center hole when buzzing
  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }[] = [];
  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.RingGeometry(0.6, 0.75, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.y = 1.85;
    group.add(ring);
    rings.push({ mesh: ring, mat, phaseOffset: i * 0.33 });
  }

  (group as any).rings = rings;
  return group;
}

// 12. Photoresistor (LDR)
function createPhotoresistor3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Photoresistor (LDR)";

  // Ceramic base disc
  const discGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.22, 24);
  const discMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = 1.6;
  group.add(disc);

  // Serpentine Cadmium Sulfide track (copper red)
  const trackGeo = new THREE.TorusGeometry(0.42, 0.08, 8, 20, Math.PI * 1.5);
  trackGeo.rotateX(Math.PI / 2);
  const trackMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3 });
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.position.y = 1.72;
  group.add(track);

  // Clear epoxy coating dome
  const coatGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.08, 24);
  const coatMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.9, roughness: 0.1 });
  const coat = new THREE.Mesh(coatGeo, coatMat);
  coat.position.y = 1.75;
  group.add(coat);

  // 2 silver legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92 });
  [-0.35, 0.35].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.4, 10), legMat);
    leg.position.set(lx, 0.7, 0);
    group.add(leg);
  });

  return group;
}

// 13. Electrolytic Capacitor
function createCapacitor3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Electrolytic Capacitor";

  // Blue / black aluminum can cylinder
  const canGeo = new THREE.CylinderGeometry(0.8, 0.8, 2.2, 24);
  const canMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.3 });
  const can = new THREE.Mesh(canGeo, canMat);
  can.position.y = 1.8;
  can.castShadow = true;
  group.add(can);

  // Silver top scored vent
  const topGeo = new THREE.CylinderGeometry(0.78, 0.78, 0.08, 24);
  const topMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85 });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = 2.92;
  group.add(topMesh);

  // White negative polarity stripe
  const stripeGeo = new THREE.BoxGeometry(0.2, 2.0, 0.05);
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const stripe = new THREE.Mesh(stripeGeo, stripeMat);
  stripe.position.set(0, 1.8, 0.78);
  group.add(stripe);

  // 2 silver legs (Anode + longer, Cathode - shorter)
  const legMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92 });
  const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 10), legMat);
  leg1.position.set(-0.35, 0.65, 0);
  group.add(leg1);

  const leg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 10), legMat);
  leg2.position.set(0.35, 0.55, 0);
  group.add(leg2);

  return group;
}

// 14. 9V Battery
function createBattery9V3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "9V Battery";

  // Metallic rectangular block
  const bodyGeo = new THREE.BoxGeometry(3.6, 5.8, 2.4);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 2.9;
  body.castShadow = true;
  group.add(body);

  // Gold / copper accent band
  const bandGeo = new THREE.BoxGeometry(3.62, 1.2, 2.42);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.8, roughness: 0.25 });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.y = 5.0;
  group.add(band);

  // Terminals: Male circular stud (+) and female octagonal socket (-)
  const termMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.95 });
  const maleTerm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 16), termMat);
  maleTerm.position.set(-0.9, 6.0, 0);
  group.add(maleTerm);

  const femaleTerm = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 8), termMat);
  femaleTerm.position.set(0.9, 6.0, 0);
  group.add(femaleTerm);

  return group;
}

// 15. Diode (1N4007 / 1N4148 Rectifier)
function createDiode3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Diode";

  // Black / dark cylindrical epoxy body
  const bodyGeo = new THREE.CylinderGeometry(0.35, 0.35, 1.6, 16);
  bodyGeo.rotateZ(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.8;
  body.castShadow = true;
  group.add(body);

  // Silver cathode stripe band
  const bandGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 16);
  bandGeo.rotateZ(Math.PI / 2);
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
  const band = new THREE.Mesh(bandGeo, bandMat);
  band.position.set(0.55, 0.8, 0);
  group.add(band);

  // Axial tinned leads (Anode left, Cathode right)
  const leadMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.95 });
  const leftLead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 10), leadMat);
  leftLead.position.set(-0.9, 0.5, 0);
  group.add(leftLead);

  const rightLead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 10), leadMat);
  rightLead.position.set(0.9, 0.5, 0);
  group.add(rightLead);

  return group;
}

// 16. Slide Switch (SPDT)
function createSlideSwitch3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Slide Switch";

  // Brushed steel chassis
  const chassisGeo = new THREE.BoxGeometry(2.4, 0.9, 1.2);
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.88, roughness: 0.28 });
  const chassis = new THREE.Mesh(chassisGeo, chassisMat);
  chassis.position.y = 0.7;
  chassis.castShadow = true;
  group.add(chassis);

  // Black plastic sliding knob actuator
  const knobGeo = new THREE.BoxGeometry(0.5, 0.8, 0.6);
  const knobMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
  const knob = new THREE.Mesh(knobGeo, knobMat);
  knob.position.set(-0.4, 1.4, 0);
  group.add(knob);

  // 3 solder lug pins extending downward
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92 });
  [-0.6, 0, 0.6].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 8), pinMat);
    pin.position.set(px, 0.25, 0);
    pin.name = "pin-header";
    group.add(pin);
  });

  return group;
}

// 17. NPN Transistor (TO-92 Package)
function createTransistorNpn3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "NPN Transistor";

  // TO-92 half-cylinder body
  const bodyGeo = new THREE.CylinderGeometry(0.65, 0.65, 1.4, 16, 1, false, 0, Math.PI);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.3;
  body.castShadow = true;
  group.add(body);

  const flatFace = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 1.4, 0.15),
    bodyMat
  );
  flatFace.position.set(0, 1.3, 0);
  group.add(flatFace);

  // 3 silver leads (Collector, Base, Emitter)
  const leadMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92 });
  [-0.4, 0, 0.4].forEach((lx) => {
    const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 10), leadMat);
    lead.position.set(lx, 0.45, 0);
    lead.name = "pin-header";
    group.add(lead);
  });

  return group;
}

// 18. 0.96" I2C OLED Display (SSD1306)
function createOled3DMesh(isActive = false): THREE.Group {
  const group = new THREE.Group();
  group.name = "OLED 0.96 Display";

  // Deep blue PCB board substrate
  const pcbGeo = new THREE.BoxGeometry(4.2, 0.25, 4.4);
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
  const pcb = new THREE.Mesh(pcbGeo, pcbMat);
  pcb.position.y = 0.6;
  pcb.castShadow = true;
  group.add(pcb);

  // 4-pin male gold/silver header (VCC, GND, SCL, SDA)
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85 });
  [-0.75, -0.25, 0.25, 0.75].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), pinMat);
    pin.position.set(px, 0.9, -1.8);
    pin.name = "pin-header";
    group.add(pin);
  });

  // Raised glossy black display glass module
  const glassGeo = new THREE.BoxGeometry(3.6, 0.14, 2.6);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    roughness: 0.08,
    metalness: 0.3,
  });
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.set(0, 0.75, 0.4);
  group.add(glass);

  // Active cyan glowing display frame & text representation (visible only when powered & simulating)
  const screenFaceGeo = new THREE.PlaneGeometry(3.2, 2.2);
  screenFaceGeo.rotateX(-Math.PI / 2);
  const screenFaceMat = new THREE.MeshBasicMaterial({
    color: isActive ? 0x0284c7 : 0x000000,
    visible: isActive,
  });
  const screenFace = new THREE.Mesh(screenFaceGeo, screenFaceMat);
  screenFace.position.set(0, 0.83, 0.4);
  screenFace.name = "oled-screen-face";
  group.add(screenFace);

  return group;
}

// 19. PIR Motion Sensor (HC-SR501)
function createPirSensor3DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "PIR Motion Sensor";

  // Green PCB substrate
  const pcbGeo = new THREE.BoxGeometry(4.6, 0.25, 3.6);
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 });
  const pcb = new THREE.Mesh(pcbGeo, pcbMat);
  pcb.position.y = 0.5;
  pcb.castShadow = true;
  group.add(pcb);

  // White translucent faceted Fresnel dome lens
  const domeGeo = new THREE.SphereGeometry(1.4, 18, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    opacity: 0.88,
    transparent: true,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  dome.position.set(0, 0.6, 0);
  dome.castShadow = true;
  group.add(dome);

  // 3 Header pins (GND, OUT, VCC)
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 });
  [-0.5, 0, 0.5].forEach((px) => {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), pinMat);
    pin.position.set(px, 0.75, 1.6);
    pin.name = "pin-header";
    group.add(pin);
  });

  return group;
}

// 20. 4x4 Membrane Matrix Keypad
function createKeypad4x43DMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = "4x4 Matrix Keypad";

  // Flat flexible black membrane
  const baseGeo = new THREE.BoxGeometry(4.8, 0.12, 5.4);
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.4;
  base.castShadow = true;
  group.add(base);

  // 16 raised tactile key buttons in 4x4 grid
  const keyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const redKeyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const blueKeyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const kx = -1.5 + c * 1.0;
      const kz = -1.8 + r * 1.0;
      const isCmd = c === 3;
      const isSpecial = r === 3 && (c === 0 || c === 2);
      const mat = isCmd ? redKeyMat : isSpecial ? blueKeyMat : keyMat;
      const keyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.16, 0.72), mat);
      keyMesh.position.set(kx, 0.52, kz);
      group.add(keyMesh);
    }
  }

  // 8-pin flexible ribbon connector strip at bottom
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8 });
  for (let p = 0; p < 8; p++) {
    const rPin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.6), ribbonMat);
    rPin.position.set(-1.4 + p * 0.4, 0.38, 2.7);
    rPin.name = "pin-header";
    group.add(rPin);
  }

  return group;
}

// Generic / Fallback Component Box
function createGeneric3DMesh(name: string, color = 0x38bdf8) {
  const group = new THREE.Group();
  group.name = name;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 1.4, 2.4),
    new THREE.MeshStandardMaterial({ color, roughness: 0.4 })
  );
  box.position.y = 0.7;
  group.add(box);
  return group;
}

/* =========================================================================
   EXACT 2D-TO-3D PIN COORDINATE RESOLVER
========================================================================= */

function getComponentPin3DPosition(
  comp: CircuitComponent,
  pinId: string,
  comp3DPos: THREE.Vector3,
  rotRad: number
): THREE.Vector3 {
  let localX = 0;
  let localY = 0.25;
  let localZ = 0;

  switch (comp.type) {
    case "astronics-alpha": {
      // 1. Direct ground-truth resolution for the Center Power Distribution Matrix (5V, GND, 3.3V)
      const normPinId = pinId.trim();
      let powerMatrixPos = ALPHA_CENTER_POWER_MATRIX_3D[normPinId];

      if (!powerMatrixPos) {
        // Case-insensitive lookup (e.g. pwr_5v_1 -> PWR_5V_1)
        const upper = normPinId.toUpperCase();
        for (const [key, pos] of Object.entries(ALPHA_CENTER_POWER_MATRIX_3D)) {
          if (key.toUpperCase() === upper) {
            powerMatrixPos = pos;
            break;
          }
        }
      }

      // Check central alias mappings (e.g. "PWR_5V", "5V_MID", "5V_CENTER", "GND_MID", "PWR_GND", "PWR_3V3", etc.)
      if (!powerMatrixPos) {
        const u = normPinId.toUpperCase();
        if (u === "PWR_5V" || u === "5V_CENTER" || u === "5V_MID") {
          powerMatrixPos = ALPHA_CENTER_POWER_MATRIX_3D["PWR_5V_3"];
        } else if (u === "PWR_GND" || u === "GND_CENTER" || u === "GND_MID") {
          powerMatrixPos = ALPHA_CENTER_POWER_MATRIX_3D["PWR_GND_3"];
        } else if (u === "PWR_3V3" || u === "3V3_CENTER" || u === "3.3V_CENTER" || u === "3V3_MID" || u === "3.3V_MID") {
          powerMatrixPos = ALPHA_CENTER_POWER_MATRIX_3D["PWR_3V3_3"];
        }
      }

      if (powerMatrixPos) {
        localX = powerMatrixPos.x;
        localY = powerMatrixPos.y;
        localZ = powerMatrixPos.z;
        break;
      }

      // 2. Direct lookup for perimeter headers (digital D0-D13, analog A0-A5, top power/I2C, ICSP)
      let perimPos = ALPHA_PERIMETER_PINS_3D[normPinId];
      if (!perimPos) {
        const u = normPinId.toUpperCase();
        perimPos = ALPHA_PERIMETER_PINS_3D[u];
      }
      if (!perimPos && normPinId.startsWith("D")) {
        perimPos = ALPHA_PERIMETER_PINS_3D[normPinId.slice(1)];
      }
      if (!perimPos && /^\d+$/.test(normPinId)) {
        perimPos = ALPHA_PERIMETER_PINS_3D[`D${normPinId}`];
      }
      if (perimPos) {
        localX = perimPos.x;
        localY = perimPos.y;
        localZ = perimPos.z;
        break;
      }

      // 3. Perimeter headers fallback (Find matching pin from astronicsAlpha board definition)
      const targetPin = astronicsAlpha.pins.find((p) => {
        if (p.id === pinId || p.label === pinId) return true;
        if (p.id.toLowerCase() === pinId.toLowerCase()) return true;
        if (pinId.toUpperCase().startsWith("D") && p.id === pinId.toUpperCase()) return true;
        if (pinId.toUpperCase().startsWith("A") && p.id === pinId.toUpperCase()) return true;
        if (pinId === "GND" && (p.id === "GND_BOT" || p.id === "GND_TOP")) return true;
        return false;
      });

      if (targetPin && targetPin.headerGroup === "powerMatrix") {
        const matched = ALPHA_CENTER_POWER_MATRIX_3D[targetPin.id];
        if (matched) {
          localX = matched.x;
          localY = matched.y;
          localZ = matched.z;
          break;
        }
      }

      if (targetPin && targetPin.x !== undefined && targetPin.y !== undefined) {
        // SVG viewBox: 540x480, centered at (270, 240), scale s = 0.04565
        localX = (targetPin.x - 286) * (0.04565 * 540 / 572);
        localZ = (targetPin.y - 249) * (0.04565 * 480 / 498);
        localY = 2.05; // Top surface of perimeter female pin header sockets
      } else {
        // Fallback default to digital header strip
        localX = 0;
        localZ = 8.4;
        localY = 2.05;
      }
      break;
    }

    case "breadboard": {
      // SVG size: 528x274, centered at (264, 137). Scale: X=0.0424, Z=0.0515
      localY = 1.62; // Breadboard top surface
      const idLower = pinId.toLowerCase();

      if (idLower.includes("top_pos") || idLower.includes("top-pos") || idLower.includes("tp")) {
        const colMatch = idLower.match(/\d+/);
        const col = colMatch ? Math.max(1, Math.min(30, parseInt(colMatch[0]))) : 15;
        localX = (46 + (col - 1) * 15 - 264) * 0.0424;
        localZ = (41 - 137) * 0.0515; // Red 5V rail
      } else if (idLower.includes("top_neg") || idLower.includes("top-neg") || idLower.includes("tn")) {
        const colMatch = idLower.match(/\d+/);
        const col = colMatch ? Math.max(1, Math.min(30, parseInt(colMatch[0]))) : 15;
        localX = (46 + (col - 1) * 15 - 264) * 0.0424;
        localZ = (13 - 137) * 0.0515; // Blue GND rail
      } else if (idLower.includes("bot_pos") || idLower.includes("bot-pos") || idLower.includes("bp")) {
        const colMatch = idLower.match(/\d+/);
        const col = colMatch ? Math.max(1, Math.min(30, parseInt(colMatch[0]))) : 15;
        localX = (46 + (col - 1) * 15 - 264) * 0.0424;
        localZ = (261 - 137) * 0.0515; // Red 5V rail
      } else if (idLower.includes("bot_neg") || idLower.includes("bot-neg") || idLower.includes("bn")) {
        const colMatch = idLower.match(/\d+/);
        const col = colMatch ? Math.max(1, Math.min(30, parseInt(colMatch[0]))) : 15;
        localX = (46 + (col - 1) * 15 - 264) * 0.0424;
        localZ = (233 - 137) * 0.0515; // Blue GND rail
      } else {
        // Row-column tie point: e.g. "a_1", "j_25", "e10", "f_15"
        const rowMatch = idLower.match(/([a-j])/);
        const colMatch = idLower.match(/\d+/);
        const rowKey = rowMatch && rowMatch[1] ? rowMatch[1] : "e";
        const colVal = colMatch && colMatch[0] ? Math.max(1, Math.min(30, parseInt(colMatch[0], 10))) : 15;

        const rowYMap: Record<string, number> = {
          j: 70, i: 84, h: 98, g: 112, f: 126,
          e: 152, d: 168, c: 182, b: 196, a: 210,
        };
        const rowY = rowYMap[rowKey] ?? 152;
        localX = (46 + (colVal - 1) * 15 - 264) * 0.0424;
        localZ = (rowY - 137) * 0.0515;
      }
      break;
    }

    case "led": {
      // Anode (+) is left, Cathode (-) is right with flat notch
      localY = 0.25;
      if (pinId.toLowerCase().includes("anode") || pinId === "1" || pinId === "+") {
        localX = -0.35;
        localZ = 0;
      } else {
        localX = 0.35;
        localZ = 0;
      }
      break;
    }

    case "rgb-led": {
      // 4 pins: red, common cathode, green, blue
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("red") || p === "1" || p === "r") {
        localX = -0.75;
      } else if (p.includes("com") || p.includes("cat") || p.includes("gnd") || p === "2") {
        localX = -0.25;
      } else if (p.includes("gree") || p === "3" || p === "g") {
        localX = 0.25;
      } else {
        localX = 0.75;
      }
      break;
    }

    case "buzzer": {
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("pos") || p === "1" || p === "+") {
        localX = -0.8;
      } else {
        localX = 0.8;
      }
      break;
    }

    case "dc-motor": {
      const isVertical =
        comp.properties?.orientation === "vertical" ||
        comp.properties?.facing === "up" ||
        comp.properties?.vertical === true;

      if (isVertical) {
        localY = 0.35; // Near base mounting tabs
        localZ = 0;
        const p = pinId.toLowerCase();
        if (p.includes("pos") || p === "1" || p === "+") {
          localX = -0.6;
        } else {
          localX = 0.6;
        }
      } else {
        localY = 1.0;
        localZ = -1.8;
        const p = pinId.toLowerCase();
        if (p.includes("pos") || p === "1" || p === "+") {
          localX = -0.5;
        } else {
          localX = 0.5;
        }
      }
      break;
    }

    case "photoresistor": {
      localY = 0.25;
      localZ = 0;
      localX = pinId.includes("1") ? -0.35 : 0.35;
      break;
    }

    case "capacitor": {
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("anode") || p.includes("pos") || p === "1" || p === "+") {
        localX = -0.35;
      } else {
        localX = 0.35;
      }
      break;
    }

    case "battery-9v": {
      localY = 6.0;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("pos") || p === "1" || p === "+") {
        localX = -0.9;
      } else {
        localX = 0.9;
      }
      break;
    }

    case "resistor": {
      // 90° Bent leads inserting into breadboard at left and right
      localY = 0.25;
      if (pinId.toLowerCase().includes("1")) {
        localX = -1.8;
        localZ = 0;
      } else {
        localX = 1.8;
        localZ = 0;
      }
      break;
    }

    case "dht11": {
      // 4 pins: VCC, DATA, NC, GND
      localY = 0.25;
      localZ = 0.35;
      if (pinId.toLowerCase().includes("vcc")) {
        localX = -0.75;
      } else if (pinId.toLowerCase().includes("dat") || pinId.toLowerCase().includes("sig")) {
        localX = -0.25;
      } else if (pinId.toLowerCase().includes("gnd")) {
        localX = 0.75;
      } else {
        localX = 0.25;
      }
      break;
    }

    case "push-button": {
      localY = 0.25;
      if (pinId.includes("1a") || pinId === "pin1") {
        localX = -0.8;
        localZ = -0.8;
      } else if (pinId.includes("1b")) {
        localX = -0.8;
        localZ = 0.8;
      } else if (pinId.includes("2a") || pinId === "pin2") {
        localX = 0.8;
        localZ = -0.8;
      } else {
        localX = 0.8;
        localZ = 0.8;
      }
      break;
    }

    case "potentiometer": {
      localY = 0.25;
      localZ = 0.8;
      if (pinId.includes("1")) {
        localX = -0.8;
      } else if (pinId.toLowerCase().includes("wip")) {
        localX = 0;
      } else {
        localX = 0.8;
      }
      break;
    }

    case "ultrasonic": {
      localY = 0.25;
      localZ = 0.35;
      if (pinId.toLowerCase().includes("vcc")) localX = -0.9;
      else if (pinId.toLowerCase().includes("trig")) localX = -0.3;
      else if (pinId.toLowerCase().includes("echo")) localX = 0.3;
      else localX = 0.9;
      break;
    }

    case "servo": {
      localY = 0.25;
      if (pinId.toLowerCase().includes("gnd")) localX = -0.4;
      else if (pinId.toLowerCase().includes("vcc")) localX = 0;
      else localX = 0.4;
      break;
    }

    case "diode": {
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("anode") || p === "1" || p === "+") {
        localX = -0.9;
      } else {
        localX = 0.9;
      }
      break;
    }

    case "slide-switch": {
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("1") || p === "left") {
        localX = -0.6;
      } else if (p.includes("com") || p.includes("2") || p === "mid") {
        localX = 0;
      } else {
        localX = 0.6;
      }
      break;
    }

    case "transistor-npn": {
      localY = 0.25;
      localZ = 0;
      const p = pinId.toLowerCase();
      if (p.includes("col") || p === "c" || p === "1") {
        localX = -0.4;
      } else if (p.includes("base") || p === "b" || p === "2") {
        localX = 0;
      } else {
        localX = 0.4;
      }
      break;
    }

    case "oled": {
      localY = 0.85;
      localZ = -1.8;
      const p = pinId.toLowerCase();
      if (p.includes("vcc") || p === "1") {
        localX = -0.75;
      } else if (p.includes("gnd") || p === "2") {
        localX = -0.25;
      } else if (p.includes("scl") || p.includes("clk") || p === "3") {
        localX = 0.25;
      } else {
        localX = 0.75;
      }
      break;
    }

    case "pir-sensor": {
      localY = 0.75;
      localZ = 1.6;
      const p = pinId.toLowerCase();
      if (p.includes("gnd") || p === "1") {
        localX = -0.5;
      } else if (p.includes("out") || p.includes("sig") || p === "2") {
        localX = 0;
      } else {
        localX = 0.5;
      }
      break;
    }

    case "keypad-4x4": {
      localY = 0.4;
      localZ = 2.7;
      const idMatch = pinId.match(/\d+/);
      const idx = idMatch ? Math.max(1, Math.min(8, parseInt(idMatch[0]))) - 1 : 0;
      localX = -1.4 + idx * 0.4;
      break;
    }

    default:
      localX = 0;
      localY = 0.25;
      localZ = 0;
      break;
  }

  // Apply component Y-axis rotation to local pin offset
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const rotatedX = localX * cosR - localZ * sinR;
  const rotatedZ = localX * sinR + localZ * cosR;

  return new THREE.Vector3(
    comp3DPos.x + rotatedX,
    comp3DPos.y + localY,
    comp3DPos.z + rotatedZ
  );
}

/* =========================================================
   REALISTIC DUPONT JUMPER WIRE GENERATOR (WITH BLACK BOOTS)
========================================================= */

function create3DJumperWire(
  start: THREE.Vector3,
  end: THREE.Vector3,
  colorHex = 0xef4444,
  wireIndex = 0
): THREE.Group {
  const group = new THREE.Group();

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x18181b, // Matte dark black DuPont plastic housing
    roughness: 0.55,
    metalness: 0.08,
  });

  const pinMetalMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.95,
    roughness: 0.18,
  });

  // DuPont Connector Housing Builder
  const createDuPontBoot = (pos: THREE.Vector3) => {
    const bootGroup = new THREE.Group();
    bootGroup.position.set(pos.x, pos.y, pos.z);

    // Main rectangular black housing (approx 2.54mm pitch: 0.42 x 1.35 x 0.42 units)
    const housing = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 1.35, 0.42),
      bootMat
    );
    housing.position.y = 0.675;
    housing.castShadow = true;
    bootGroup.add(housing);

    // Inner pin contact (silver terminal inside socket bottom)
    const pin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8),
      pinMetalMat
    );
    pin.position.y = 0.2;
    bootGroup.add(pin);

    // Crimp latch window recess on side
    const latchWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.35, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x0a0a0c })
    );
    latchWindow.position.set(0, 0.75, 0);
    bootGroup.add(latchWindow);

    return bootGroup;
  };

  // Add start & end DuPont boots
  group.add(createDuPontBoot(start));
  group.add(createDuPontBoot(end));

  // Flexible insulated wire cable (emerges vertically from top of DuPont boot)
  const p0 = start.clone().add(new THREE.Vector3(0, 1.35, 0));
  const p1 = p0.clone().add(new THREE.Vector3(0, 0.75, 0));

  const endTop = end.clone().add(new THREE.Vector3(0, 1.35, 0));
  const p3 = endTop.clone().add(new THREE.Vector3(0, 0.75, 0));
  const p4 = endTop.clone();

  const dist = p0.distanceTo(endTop);
  // Realistic catenary parabolic arch: higher for longer spans, minimum 3.2
  const archHeight = Math.max(3.2, Math.min(8.5, dist * 0.42));

  const mid = new THREE.Vector3().addVectors(p0, endTop).multiplyScalar(0.5);
  mid.y += archHeight;

  // Stagger parallel wires gracefully so they don't clip through each other
  const dir = new THREE.Vector3().subVectors(endTop, p0).normalize();
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);
  if (perp.lengthSq() > 0.001) {
    perp.normalize().multiplyScalar(((wireIndex % 5) - 2) * 0.35);
    mid.add(perp);
  }

  const curve = new THREE.CatmullRomCurve3([p0, p1, mid, p3, p4], false, "centripetal");
  const tubeGeo = new THREE.TubeGeometry(curve, 52, 0.125, 10, false);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.3,
    metalness: 0.08,
  });

  const wireMesh = new THREE.Mesh(tubeGeo, tubeMat);
  wireMesh.castShadow = true;
  group.add(wireMesh);

  return group;
}

/* =========================================================================
   EXPLORE 3D WORKSPACE MAIN COMPONENT
========================================================================= */

export function Explore3DWorkspace({
  isDark: isDarkProp,
  projectName: _projectName = "Astronics Alpha Digital Twin",
  onProjectNameChange: _onProjectNameChange,
  onSaveAs: _onSaveAs,
  onSwitchMode: _onSwitchMode,
  onGoHome: _onGoHome,
  components = [],
  connections = [],
  simulationState,
  isSimulating = true,
  mcuPinStates = {},
  mcuPwmValues: _mcuPwmValues = {},
  mcuLcdText,
  isAutoRotate: isAutoRotateProp,
  onToggleAutoRotate: onToggleAutoRotateProp,
  buttonStates = {},
  onButtonToggle,
}: Explore3DWorkspaceProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeCtx = useThemeSafe();
  const isDark = isDarkProp !== undefined ? isDarkProp : themeCtx.isDark;

  // Inspector & Selection State
  const [selectedObjectId, setSelectedObjectId] = useState<string>("alpha");
  const [cameraMode, setCameraMode] = useState<"orbit" | "pan" | "zoom">("orbit");
  const [activeCameraPreset, setActiveCameraPreset] = useState<"iso" | "top" | "front" | "side">("iso");
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showPins] = useState(true);
  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;
  const showPinsRef = useRef(showPins);
  showPinsRef.current = showPins;
  const [internalAutoRotate, setInternalAutoRotate] = useState(false);
  const isAutoRotate = isAutoRotateProp !== undefined ? isAutoRotateProp : internalAutoRotate;
  const toggleAutoRotate = useCallback(() => {
    if (onToggleAutoRotateProp) {
      onToggleAutoRotateProp();
    } else {
      setInternalAutoRotate((prev) => !prev);
    }
  }, [onToggleAutoRotateProp]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [isAlphaModelReady, setIsAlphaModelReady] = useState(() => cachedAlphaBoardGltf !== null);

  const handleSidebarResizeStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.min(520, Math.max(180, startWidth + deltaX));
      setSidebarWidth(newWidth);
    };

    const handlePointerUp = () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  }, [sidebarWidth]);

  // Preload and cache photorealistic Astronics Alpha 3D model
  useEffect(() => {
    let mounted = true;
    if (!cachedAlphaBoardGltf) {
      loadAstronicsAlphaModel()
        .then(() => {
          if (mounted) {
            setIsAlphaModelReady(true);
          }
        })
        .catch((err) => {
          console.warn("Could not preload GLTF model, using procedural fallback", err);
        });
    }
    return () => {
      mounted = false;
    };
  }, []);

  // Three.js References
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);
  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerDownTimeRef = useRef<number>(0);

  // Ground Grid Helper builder & updater (Stable, anti-aliased, non-glitching)
  const createOrUpdateGrid = useCallback(
    (scene: THREE.Scene, oldGrid: THREE.GridHelper | null, themeDark: boolean, visible: boolean): THREE.GridHelper => {
      const centerColor = themeDark ? 0x3b424c : 0x4a5568;
      const gridColor = themeDark ? 0x232a33 : 0x2a313c;

      if (oldGrid) {
        if (oldGrid.userData && oldGrid.userData.isDark === themeDark) {
          oldGrid.visible = visible;
          return oldGrid;
        }
        scene.remove(oldGrid);
        oldGrid.geometry.dispose();
        if (Array.isArray(oldGrid.material)) {
          oldGrid.material.forEach((m) => m.dispose());
        } else {
          oldGrid.material.dispose();
        }
      }

      const newGrid = new THREE.GridHelper(80, 50, centerColor, gridColor);
      newGrid.position.y = -0.05;
      newGrid.visible = visible;
      newGrid.userData = { isDark: themeDark };

      const mat = newGrid.material as THREE.LineBasicMaterial;
      mat.color.set(0xffffff); // Keep diffuse 1.0 so vertex colors are not crushed
      mat.depthWrite = false; // Prevent z-buffer flickering and shadow conflicts
      mat.toneMapped = false; // Prevent ACESFilmicToneMapping black toe from crushing lines
      mat.transparent = true;
      mat.opacity = themeDark ? 0.55 : 0.6;

      scene.add(newGrid);
      return newGrid;
    },
    []
  );

  // Three.js background and grid initialization with dark palette matching Develop & Design workspaces
  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.background = new THREE.Color(isDark ? "#07090d" : "#151a23");
      gridHelperRef.current = createOrUpdateGrid(
        sceneRef.current,
        gridHelperRef.current,
        isDark,
        showGrid
      );
    }
  }, [isDark, showGrid, createOrUpdateGrid]);

  // Animated elements references
  interface AnimatedMotorItem {
    shaftGroup: THREE.Group;
    blurDisc?: THREE.Mesh;
    housing?: THREE.Mesh;
    basePosY: number;
    compId: string;
    isVertical?: boolean;
  }

  interface AnimatedServoItem {
    group: THREE.Group;
    hornGroup: THREE.Group;
    currentAngle: number;
    targetAngle: number;
    compId: string;
  }

  interface AnimatedLedItem {
    light: THREE.PointLight;
    glowSprite?: THREE.Sprite;
    ledMat?: THREE.MeshPhysicalMaterial;
    isActive: boolean;
    baseSpriteScale: number;
    colorHex: number;
    compId?: string;
  }

  interface AnimatedUltrasonicItem {
    group: THREE.Group;
    ripples: {
      group: THREE.Group;
      ringMat: THREE.MeshBasicMaterial;
      innerMat: THREE.MeshBasicMaterial;
      phaseOffset: number;
    }[];
    compId: string;
  }

  interface AnimatedBuzzerItem {
    group: THREE.Group;
    rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phaseOffset: number }[];
    isActive: boolean;
    compId?: string;
  }

  const animatedMotorsRef = useRef<AnimatedMotorItem[]>([]);
  const animatedServosRef = useRef<AnimatedServoItem[]>([]);
  const dynamicLedsRef = useRef<AnimatedLedItem[]>([]);
  const animatedUltrasonicsRef = useRef<AnimatedUltrasonicItem[]>([]);
  const animatedBuzzersRef = useRef<AnimatedBuzzerItem[]>([]);

  // Orbit / Interaction State
  const isInteractingRef = useRef(false);
  const prevPointerRef = useRef({ x: 0, y: 0 });
  const sphericalRef = useRef({ radius: 46, theta: Math.PI / 4, phi: Math.PI / 3.2 });
  const targetRef = useRef(new THREE.Vector3(0, 2, 0));

  // 3D XYZ Axis Orientation Gizmo Refs & Projection Math
  const gizmoSvgRef = useRef<SVGSVGElement | null>(null);
  const gizmoGXRef = useRef<SVGGElement | null>(null);
  const gizmoGYRef = useRef<SVGGElement | null>(null);
  const gizmoGZRef = useRef<SVGGElement | null>(null);
  const gizmoLineXRef = useRef<SVGLineElement | null>(null);
  const gizmoLineYRef = useRef<SVGLineElement | null>(null);
  const gizmoLineZRef = useRef<SVGLineElement | null>(null);
  const gizmoTextXRef = useRef<SVGTextElement | null>(null);
  const gizmoTextYRef = useRef<SVGTextElement | null>(null);
  const gizmoTextZRef = useRef<SVGTextElement | null>(null);
  const gizmoCenterDotRef = useRef<SVGCircleElement | null>(null);

  const gizmoVecX = useMemo(() => new THREE.Vector3(), []);
  const gizmoVecY = useMemo(() => new THREE.Vector3(), []);
  const gizmoVecZ = useMemo(() => new THREE.Vector3(), []);

  const updateGizmoOrientation = useCallback(() => {
    const camera = cameraRef.current;
    if (!camera) return;

    camera.updateMatrixWorld();

    gizmoVecX.set(1, 0, 0).transformDirection(camera.matrixWorldInverse);
    gizmoVecY.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    gizmoVecZ.set(0, 0, 1).transformDirection(camera.matrixWorldInverse);

    const cx = 32;
    const cy = 32;
    const length = 18;
    const labelOffset = 25;

    const updateAxis = (
      v: THREE.Vector3,
      line: SVGLineElement | null,
      text: SVGTextElement | null,
      group: SVGGElement | null
    ) => {
      if (!line || !text) return;
      const x2 = cx + v.x * length;
      const y2 = cy - v.y * length;
      line.setAttribute("x2", x2.toFixed(1));
      line.setAttribute("y2", y2.toFixed(1));

      const tx = cx + v.x * labelOffset;
      const ty = cy - v.y * labelOffset;
      text.setAttribute("x", tx.toFixed(1));
      text.setAttribute("y", ty.toFixed(1));

      if (group) {
        const opacity = v.z < 0 ? (0.42 + 0.58 * ((v.z + 1) / 2)).toFixed(2) : "1";
        group.setAttribute("opacity", opacity);
      }
    };

    updateAxis(gizmoVecX, gizmoLineXRef.current, gizmoTextXRef.current, gizmoGXRef.current);
    updateAxis(gizmoVecY, gizmoLineYRef.current, gizmoTextYRef.current, gizmoGYRef.current);
    updateAxis(gizmoVecZ, gizmoLineZRef.current, gizmoTextZRef.current, gizmoGZRef.current);

    const svg = gizmoSvgRef.current;
    const dot = gizmoCenterDotRef.current;
    if (svg && dot) {
      const axes = [
        { group: gizmoGXRef.current, z: gizmoVecX.z },
        { group: gizmoGYRef.current, z: gizmoVecY.z },
        { group: gizmoGZRef.current, z: gizmoVecZ.z },
      ];
      axes.sort((a, b) => a.z - b.z);
      axes.forEach((axis) => {
        if (axis.group) {
          svg.insertBefore(axis.group, dot);
        }
      });
    }
  }, [gizmoVecX, gizmoVecY, gizmoVecZ]);

  // Update Camera from spherical coordinates
  const updateCameraPosition = useCallback(() => {
    if (!cameraRef.current) return;
    const { radius, theta, phi } = sphericalRef.current;
    const x = radius * Math.sin(phi) * Math.sin(theta);
    const y = radius * Math.cos(phi);
    const z = radius * Math.sin(phi) * Math.cos(theta);

    cameraRef.current.position.set(
      targetRef.current.x + x,
      targetRef.current.y + y,
      targetRef.current.z + z
    );
    cameraRef.current.lookAt(targetRef.current);
    updateGizmoOrientation();
  }, [updateGizmoOrientation]);

  // Compute 2D-to-3D Center and Scale Factor
  const coordinateTransform = useMemo(() => {
    if (components.length === 0) {
      return { centerX: 0, centerY: 0, scale: 0.052, isEmpty: true };
    }
    const minX = Math.min(...components.map((c) => c.x));
    const maxX = Math.max(
      ...components.map((c) => c.x + (c.type === "astronics-alpha" ? 420 : 120))
    );
    const minY = Math.min(...components.map((c) => c.y));
    const maxY = Math.max(
      ...components.map((c) => c.y + (c.type === "astronics-alpha" ? 366 : 120))
    );

    return {
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      scale: 0.052,
      isEmpty: false,
    };
  }, [components]);

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? "#07090d" : "#151a23");
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    cameraRef.current = camera;
    updateCameraPosition();

    // WebGL Renderer (Optimized for smooth, lag-free 60FPS rendering)
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    rendererRef.current = renderer;
    container.appendChild(renderer.domElement);

    // Dynamic Group for 2D Digital Twin Components
    const dynamicGroup = new THREE.Group();
    dynamicGroup.name = "digital-twin-group";
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Lighting (Warm Key + Ambient + Cool Cyber Rim)
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.35);
    dirLight1.position.set(25, 45, 25);
    dirLight1.castShadow = true;
    dirLight1.shadow.mapSize.width = 512;
    dirLight1.shadow.mapSize.height = 512;
    dirLight1.shadow.bias = -0.0005;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x38bdf8, 0.6);
    dirLight2.position.set(-25, 25, -25);
    scene.add(dirLight2);

    // Ground Grid Helper
    gridHelperRef.current = createOrUpdateGrid(
      scene,
      null,
      isDark,
      showGrid
    );

    // Resize Handler
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth;
      const newH = container.clientHeight;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
    };
    window.addEventListener("resize", handleResize);

    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    resizeObserver.observe(container);

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [updateCameraPosition]);

  // Rebuild 3D Digital Twin scene whenever components or connections change
  useEffect(() => {
    const dynamicGroup = dynamicGroupRef.current;
    if (!dynamicGroup) return;

    // Clear old 3D digital twin meshes with deep disposal to prevent VRAM memory leak
    while (dynamicGroup.children.length > 0) {
      const child = dynamicGroup.children[0];
      if (child) {
        disposeHierarchy(child);
        dynamicGroup.remove(child);
      }
    }
    animatedMotorsRef.current = [];
    animatedServosRef.current = [];
    dynamicLedsRef.current = [];
    animatedUltrasonicsRef.current = [];
    animatedBuzzersRef.current = [];

    const isPin13High = Boolean(mcuPinStates["13"] ?? mcuPinStates["D13"]);

    // Helper to register onboard board LEDs for glow and illumination
    const registerBoardLeds = (boardMesh: THREE.Group) => {
      // LED 1: User / Pin 13 Status LED (Amber)
      const led1Light = (boardMesh.getObjectByName("alpha-led1-light") || boardMesh.getObjectByName("alpha-d13-light")) as THREE.PointLight;
      const led1Sprite = (boardMesh.getObjectByName("alpha-led1-sprite") || boardMesh.getObjectByName("alpha-d13-sprite")) as THREE.Sprite;
      const led1Mesh = (boardMesh.getObjectByName("alpha-led1-led") || boardMesh.getObjectByName("alpha-d13-led")) as THREE.Mesh;
      if (led1Light) {
        dynamicLedsRef.current.push({
          light: led1Light,
          glowSprite: led1Sprite,
          ledMat: led1Mesh?.material as THREE.MeshPhysicalMaterial,
          isActive: isPin13High,
          baseSpriteScale: 1.6,
          colorHex: 0xf59e0b,
        });
      }

      // LED 2: System Power Status LED (Green - always on when powered)
      const led2Light = (boardMesh.getObjectByName("alpha-led2-light") || boardMesh.getObjectByName("alpha-pwr-light")) as THREE.PointLight;
      const led2Sprite = (boardMesh.getObjectByName("alpha-led2-sprite") || boardMesh.getObjectByName("alpha-pwr-sprite")) as THREE.Sprite;
      const led2Mesh = (boardMesh.getObjectByName("alpha-led2-led") || boardMesh.getObjectByName("alpha-pwr-led")) as THREE.Mesh;
      if (led2Light) {
        dynamicLedsRef.current.push({
          light: led2Light,
          glowSprite: led2Sprite,
          ledMat: led2Mesh?.material as THREE.MeshPhysicalMaterial,
          isActive: true,
          baseSpriteScale: 1.6,
          colorHex: 0x22c55e,
        });
      }

      // LED 3: Activity / RX / TX Status LED (Sky Blue)
      const led3Light = boardMesh.getObjectByName("alpha-led3-light") as THREE.PointLight;
      const led3Sprite = boardMesh.getObjectByName("alpha-led3-sprite") as THREE.Sprite;
      const led3Mesh = boardMesh.getObjectByName("alpha-led3-led") as THREE.Mesh;
      if (led3Light) {
        dynamicLedsRef.current.push({
          light: led3Light,
          glowSprite: led3Sprite,
          ledMat: led3Mesh?.material as THREE.MeshPhysicalMaterial,
          isActive: Boolean(isSimulating || (simulationState?.activeLeds?.size ?? 0) > 0),
          baseSpriteScale: 1.6,
          colorHex: 0x38bdf8,
        });
      }
    };

    // SCENARIO A: 2D Canvas is empty => Render centerpiece standalone Astronics Alpha
    if (components.length === 0) {
      const standaloneAlpha = createAlphaBoardMesh({
        isSimulating,
        isPin13High,
      });
      standaloneAlpha.position.set(0, 0, 0);
      dynamicGroup.add(standaloneAlpha);
      registerBoardLeds(standaloneAlpha);
      return;
    }

    // SCENARIO B: Real-Time Digital Twin of 2D Simulator
    const { centerX, centerY, scale } = coordinateTransform;
    const componentPositionMap: Record<string, THREE.Vector3> = {};

    components.forEach((comp) => {
      const compW =
        comp.type === "astronics-alpha" ? 420 : comp.type === "breadboard" ? 380 : 100;
      const compH =
        comp.type === "astronics-alpha" ? 366 : comp.type === "breadboard" ? 240 : 100;

      const posX = (comp.x + compW / 2 - centerX) * scale;
      const posZ = (comp.y + compH / 2 - centerY) * scale;
      const rotY = -((comp.rotation || 0) * Math.PI) / 180;

      // Check if component is placed on top of a breadboard in 2D
      const isOverBreadboard = components.some((bb) => {
        if (bb.type !== "breadboard") return false;
        return (
          comp.x >= bb.x - 30 &&
          comp.x <= bb.x + 420 &&
          comp.y >= bb.y - 30 &&
          comp.y <= bb.y + 280
        );
      });
      const elevationY =
        isOverBreadboard && comp.type !== "breadboard" && comp.type !== "astronics-alpha"
          ? 1.6
          : 0;

      const comp3DPos = new THREE.Vector3(posX, elevationY, posZ);
      componentPositionMap[comp.id] = comp3DPos;

      let meshGroup: THREE.Group;

      switch (comp.type) {
        case "astronics-alpha":
          meshGroup = createAlphaBoardMesh({
            isSimulating,
            isPin13High,
          });
          registerBoardLeds(meshGroup);
          break;

        case "breadboard":
          meshGroup = createBreadboard3DMesh();
          break;

        case "led": {
          const color = (comp.properties["color"] as string) || "red";
          const isGlowing = Boolean(
            simulationState?.activeLeds?.has(comp.id) ||
            (isPin13High && comp.id.includes("13"))
          );
          meshGroup = createLed3DMesh(color, isGlowing);

          const ptLight = (meshGroup as any).pointLight || (meshGroup.getObjectByName("component-light") as THREE.PointLight);
          const glowSprite = (meshGroup as any).glowSprite || (meshGroup.getObjectByName("led-glow-sprite") as THREE.Sprite);
          const ledMat = (meshGroup as any).ledMat;

          if (ptLight) {
            dynamicLedsRef.current.push({
              light: ptLight,
              glowSprite,
              ledMat,
              isActive: isGlowing,
              baseSpriteScale: 3.6,
              colorHex: (meshGroup as any).colorHex ?? 0xef4444,
              compId: comp.id,
            });
          }
          break;
        }

        case "rgb-led": {
          const channels = simulationState?.rgbLedChannels?.[comp.id] || { red: false, green: false, blue: false };
          meshGroup = createRgbLed3DMesh(channels);
          const ptLight = (meshGroup as any).pointLight;
          const glowSprite = (meshGroup as any).glowSprite;
          const ledMat = (meshGroup as any).ledMat;
          const isGlowing = Boolean(channels.red || channels.green || channels.blue);

          if (ptLight) {
            dynamicLedsRef.current.push({
              light: ptLight,
              glowSprite,
              ledMat,
              isActive: isGlowing,
              baseSpriteScale: 3.8,
              colorHex: (meshGroup as any).colorHex ?? 0xffffff,
              compId: comp.id,
            });
          }
          break;
        }

        case "resistor": {
          const ohms = Number(comp.properties["resistance"]) || 220;
          meshGroup = createResistor3DMesh(ohms);
          break;
        }

        case "push-button": {
          const isPressed = Boolean(
            simulationState?.buttonStates?.[comp.id] ||
            comp.properties["isPressed"] ||
            comp.properties["pressed"] ||
            comp.properties["state"] === "pressed" ||
            comp.properties["state"] === "on"
          );
          meshGroup = createPushButton3DMesh(isPressed);
          break;
        }

        case "servo": {
          const angle = simulationState?.servoAngles?.[comp.id] ?? 90;
          meshGroup = createServo3DMesh(angle);
          const horn = meshGroup.getObjectByName("servo-horn") as THREE.Group;
          if (horn) {
            animatedServosRef.current.push({
              group: meshGroup,
              hornGroup: horn,
              currentAngle: angle,
              targetAngle: angle,
              compId: comp.id,
            });
          }
          break;
        }

        case "dc-motor": {
          const isVertical =
            comp.properties?.orientation === "vertical" ||
            comp.properties?.facing === "up" ||
            comp.properties?.vertical === true;
          meshGroup = createDcMotor3DMesh(isVertical);
          const shaft = meshGroup.getObjectByName("motor-shaft") as THREE.Group;
          const blur = meshGroup.getObjectByName("propeller-blur") as THREE.Mesh;
          const can = meshGroup.getObjectByName("motor-can") as THREE.Mesh;
          if (shaft) {
            animatedMotorsRef.current.push({
              shaftGroup: shaft,
              blurDisc: blur,
              housing: can,
              basePosY: elevationY + (isVertical ? 2.3 : 1.6),
              compId: comp.id,
              isVertical,
            });
          }
          break;
        }

        case "ultrasonic": {
          meshGroup = createUltrasonic3DMesh();
          const ripples = (meshGroup as any).ripples;
          if (ripples) {
            animatedUltrasonicsRef.current.push({
              group: meshGroup,
              ripples,
              compId: comp.id,
            });
          }
          break;
        }

        case "buzzer": {
          const isActive = Boolean(simulationState?.activeBuzzers?.has(comp.id));
          meshGroup = createBuzzer3DMesh(isActive);
          const rings = (meshGroup as any).rings;
          if (rings) {
            animatedBuzzersRef.current.push({
              group: meshGroup,
              rings,
              isActive,
              compId: comp.id,
            });
          }
          break;
        }

        case "dht11":
          meshGroup = createDht113DMesh();
          break;

        case "potentiometer": {
          const pos = Number(comp.properties["position"]) || 0;
          meshGroup = createPotentiometer3DMesh(pos);
          break;
        }

        case "lcd-16x2": {
          const row1 =
            mcuLcdText?.row1 ||
            simulationState?.lcdOutputs?.[comp.id]?.row1 ||
            "Astronics Alpha";
          const row2 =
            mcuLcdText?.row2 ||
            simulationState?.lcdOutputs?.[comp.id]?.row2 ||
            "Digital Twin";
          meshGroup = createLcd16x23DMesh(row1, row2);
          break;
        }

        case "photoresistor":
          meshGroup = createPhotoresistor3DMesh();
          break;

        case "capacitor":
          meshGroup = createCapacitor3DMesh();
          break;

        case "battery-9v":
          meshGroup = createBattery9V3DMesh();
          break;

        case "diode":
          meshGroup = createDiode3DMesh();
          break;

        case "slide-switch":
          meshGroup = createSlideSwitch3DMesh();
          break;

        case "transistor-npn":
          meshGroup = createTransistorNpn3DMesh();
          break;

        case "oled": {
          const isOledActive = Boolean(simulationState?.activeLcds?.has(comp.id));
          meshGroup = createOled3DMesh(isOledActive);
          break;
        }

        case "pir-sensor":
          meshGroup = createPirSensor3DMesh();
          break;

        case "keypad-4x4":
          meshGroup = createKeypad4x43DMesh();
          break;

        default:
          meshGroup = createGeneric3DMesh(comp.name);
          break;
      }

      meshGroup.position.copy(comp3DPos);
      meshGroup.rotation.y = rotY;
      meshGroup.name = comp.id;

      // Attach component label sprite if not alpha board or breadboard
      if (comp.type !== "astronics-alpha" && comp.type !== "breadboard") {
        const label = createComponentLabelSprite(comp.name);
        label.position.set(0, 3.2, 0);
        label.visible = showLabelsRef.current;
        meshGroup.add(label);
      }

      dynamicGroup.add(meshGroup);
    });

    // Render Realistic 3D DuPont Jumper Wires connecting exact pins
    connections.forEach((conn, wireIdx) => {
      const fromComp = components.find((c) => c.id === conn.from.componentId);
      const toComp = components.find((c) => c.id === conn.to.componentId);
      const fromCompPos = componentPositionMap[conn.from.componentId];
      const toCompPos = componentPositionMap[conn.to.componentId];

      if (fromComp && toComp && fromCompPos && toCompPos) {
        const fromRot = -((fromComp.rotation || 0) * Math.PI) / 180;
        const toRot = -((toComp.rotation || 0) * Math.PI) / 180;

        const startPin3D = getComponentPin3DPosition(
          fromComp,
          conn.from.pinId,
          fromCompPos,
          fromRot
        );
        const endPin3D = getComponentPin3DPosition(
          toComp,
          conn.to.pinId,
          toCompPos,
          toRot
        );

        const colorHex = conn.color
          ? parseInt(conn.color.replace("#", "0x"), 16)
          : 0xef4444;

        const jumperGroup = create3DJumperWire(
          startPin3D,
          endPin3D,
          colorHex,
          wireIdx
        );
        jumperGroup.name = `wire-${conn.id}`;
        dynamicGroup.add(jumperGroup);
      }
    });
  }, [
    components,
    connections,
    coordinateTransform,
    isAlphaModelReady,
  ]);

  // Lightweight effect: Sync MCU pin states and simulation outputs with 3D models in place without rebuilding scene
  useEffect(() => {
    const isPin13High = Boolean(mcuPinStates["13"] ?? mcuPinStates["D13"]);

    dynamicLedsRef.current.forEach((led) => {
      const isBurst = Boolean(led.compId && simulationState?.burstLeds?.has(led.compId));
      if (isBurst) {
        led.isActive = false;
        led.light.intensity = 0;
        if (led.glowSprite) led.glowSprite.visible = false;
        if (led.ledMat) {
          led.ledMat.color.setHex(0x18181b);
          led.ledMat.emissive.setHex(0x000000);
          led.ledMat.emissiveIntensity = 0;
          led.ledMat.roughness = 0.95;
        }
      } else if (led.light.name.includes("d13") || (led.compId && led.compId.includes("13"))) {
        led.isActive = isPin13High;
      } else if (led.compId) {
        led.isActive = Boolean(simulationState?.activeLeds?.has(led.compId));
      }
    });

    animatedBuzzersRef.current.forEach((bz) => {
      if (bz.compId) {
        bz.isActive = Boolean(simulationState?.activeBuzzers?.has(bz.compId));
      } else {
        bz.isActive = Boolean(simulationState?.activeBuzzers && simulationState.activeBuzzers.size > 0);
      }
    });

    animatedServosRef.current.forEach((servo) => {
      const angle = simulationState?.servoAngles?.[servo.compId];
      if (typeof angle === "number") {
        servo.targetAngle = angle;
      }
    });

    const dynamicGroup = dynamicGroupRef.current;
    if (dynamicGroup) {
      dynamicGroup.traverse((child) => {
        if (child.name === "oled-screen-face") {
          const parentCompId = child.parent?.name;
          const isOledActive = Boolean(
            parentCompId && simulationState?.activeLcds?.has(parentCompId)
          );
          child.visible = isOledActive;
        }
      });
    }
  }, [mcuPinStates, simulationState, isSimulating]);

  // Real-time toggle of component labels and pin headers without tearing down 3D scene
  useEffect(() => {
    const dynamicGroup = dynamicGroupRef.current;
    if (!dynamicGroup) return;
    dynamicGroup.traverse((child) => {
      if (child.name === "component-label") {
        child.visible = showLabels;
      }
      if (child.name === "pin-header" || child.name.includes("pin-marker")) {
        child.visible = showPins;
      }
    });
  }, [showLabels, showPins]);

  // Animation and Simulation Loop
  useEffect(() => {
    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Auto-Rotate / Turntable (Rotating left-to-right)
      if (isAutoRotate) {
        sphericalRef.current.theta -= 0.005;
        updateCameraPosition();
      }

      const time = performance.now() * 0.001;

      // 1. DC Motors: Rapid spinning fan & propeller blur (motor housing stays stationary)
      animatedMotorsRef.current.forEach((motor) => {
        const isMotorRunning =
          isSimulating &&
          (!simulationState?.activeMotors ||
            simulationState.activeMotors.size === 0 ||
            (motor.compId ? simulationState.activeMotors.has(motor.compId) : true));
        if (isMotorRunning) {
          if (motor.isVertical) {
            motor.shaftGroup.rotation.y += 0.38;
          } else {
            motor.shaftGroup.rotation.x += 0.38;
          }
          if (motor.blurDisc) {
            motor.blurDisc.visible = true;
          }
          if (motor.housing) {
            motor.housing.position.y = motor.basePosY;
          }
        } else {
          if (motor.blurDisc) motor.blurDisc.visible = false;
          if (motor.housing) motor.housing.position.y = motor.basePosY;
        }
      });

      // 2. Servo Motors: Smooth arm rotation and sweeping
      animatedServosRef.current.forEach((servo) => {
        if (isSimulating) {
          // If simulation provides a commanded angle, track it; otherwise sweep smoothly 25° - 155°
          const commanded = simulationState?.servoAngles?.[servo.compId];
          const target = typeof commanded === "number" ? commanded : 90 + Math.sin(time * 2.2) * 65;
          servo.targetAngle = target;
          servo.currentAngle += (servo.targetAngle - servo.currentAngle) * 0.12;
        } else {
          servo.currentAngle += (servo.targetAngle - servo.currentAngle) * 0.15;
        }
        servo.hornGroup.rotation.y = THREE.MathUtils.degToRad(servo.currentAngle - 90);
      });

      // 3. Ultrasonic Sensors: Single acoustic ripple wavefronts propagating forward
      animatedUltrasonicsRef.current.forEach((us) => {
        us.ripples.forEach((rip) => {
          // Continuous single ripple cycle
          const p = (time * 0.75 + rip.phaseOffset) % 1.0;
          // Travel forward along +Z from transducer face (z = 0.3 to 14.5)
          rip.group.position.z = 0.3 + p * 14.2;
          // Expand radius
          const scale = 0.8 + p * 4.2;
          rip.group.scale.set(scale, scale, 1);
          // Opacity fade-out curve (peaks at p~0.15, fades to 0 as it leaves)
          const op = Math.sin(p * Math.PI) * 0.85;
          rip.ringMat.opacity = Math.max(0, op);
          rip.innerMat.opacity = Math.max(0, op * 0.35);
        });
      });

      // 4. Buzzers: Acoustic sound vibrations
      animatedBuzzersRef.current.forEach((bz) => {
        if (bz.isActive || isSimulating) {
          bz.rings.forEach((ring) => {
            const p = (time * 1.5 + ring.phaseOffset) % 1.0;
            ring.mesh.position.y = 1.85 + p * 4.0;
            const s = 0.5 + p * 2.5;
            ring.mesh.scale.set(s, s, 1);
            ring.mat.opacity = Math.sin(p * Math.PI) * 0.65;
          });
        } else {
          bz.rings.forEach((ring) => {
            ring.mat.opacity = 0;
          });
        }
      });

      // 5. LEDs: Luminous breathing glow aura and dynamic point lights
      dynamicLedsRef.current.forEach((led) => {
        if (led.isActive) {
          // Subtle organic luminous breathing pulse
          const pulse = 1.0 + 0.06 * Math.sin(time * 8.5);
          led.light.intensity = 3.2 * pulse;
          if (led.glowSprite) {
            led.glowSprite.visible = true;
            const s = led.baseSpriteScale * pulse;
            led.glowSprite.scale.set(s, s, 1);
            if (led.glowSprite.material instanceof THREE.SpriteMaterial) {
              led.glowSprite.material.opacity = Math.min(1, 0.85 + 0.15 * Math.sin(time * 8.5));
            }
          }
          if (led.ledMat) {
            led.ledMat.emissiveIntensity = 3.5 * pulse;
          }
        } else {
          led.light.intensity = 0;
          if (led.glowSprite) led.glowSprite.visible = false;
          if (led.ledMat) led.ledMat.emissiveIntensity = 0.08;
        }
      });

      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const renderer = rendererRef.current;
      if (scene && camera && renderer) {
        renderer.render(scene, camera);
        updateGizmoOrientation();
      }
    };
    animate();

    return () => cancelAnimationFrame(animId);
  }, [isAutoRotate, isSimulating, updateCameraPosition, simulationState, updateGizmoOrientation]);

  // Pointer Controls for 3D Camera Manipulation & Interactive Raycast Selection
  const handlePointerDown = (e: React.PointerEvent) => {
    isInteractingRef.current = true;
    prevPointerRef.current = { x: e.clientX, y: e.clientY };
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    pointerDownTimeRef.current = performance.now();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isInteractingRef.current) return;
    const deltaX = e.clientX - prevPointerRef.current.x;
    const deltaY = e.clientY - prevPointerRef.current.y;
    prevPointerRef.current = { x: e.clientX, y: e.clientY };

    if (e.buttons === 2 || e.buttons === 4 || e.shiftKey || cameraMode === "pan") {
      // Pan camera target
      const panSpeed = 0.045;
      targetRef.current.x -= deltaX * panSpeed;
      targetRef.current.z -= deltaY * panSpeed;
    } else if (cameraMode === "zoom") {
      // Zoom
      const zoomSpeed = 0.08;
      sphericalRef.current.radius = Math.max(
        10,
        Math.min(90, sphericalRef.current.radius + deltaY * zoomSpeed)
      );
    } else {
      // Orbit
      const rotateSpeed = 0.007;
      sphericalRef.current.theta -= deltaX * rotateSpeed;
      sphericalRef.current.phi = Math.max(
        0.05,
        Math.min(Math.PI / 2 - 0.02, sphericalRef.current.phi - deltaY * rotateSpeed)
      );
    }
    updateCameraPosition();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isInteractingRef.current = false;
    const dist = Math.hypot(
      e.clientX - pointerDownPosRef.current.x,
      e.clientY - pointerDownPosRef.current.y
    );
    const duration = performance.now() - pointerDownTimeRef.current;

    // Raycast object selection on clean click without dragging
    if (
      dist < 6 &&
      duration < 400 &&
      mountRef.current &&
      cameraRef.current &&
      dynamicGroupRef.current
    ) {
      const rect = mountRef.current.getBoundingClientRect();
      const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(mouse, cameraRef.current);
      const intersects = raycaster.intersectObjects(
        dynamicGroupRef.current.children,
        true
      );

      if (intersects.length > 0) {
        let curr: THREE.Object3D | null = intersects[0]?.object ?? null;
        let matchedId: string | null = null;
        while (curr && curr !== dynamicGroupRef.current) {
          const currentName = curr.name;
          if (
            currentName &&
            (currentName === "alpha" || components.some((c) => c.id === currentName))
          ) {
            matchedId = currentName;
            break;
          }
          if (curr.userData && curr.userData.componentId) {
            matchedId = curr.userData.componentId;
            break;
          }
          curr = curr.parent;
        }

        if (matchedId) {
          setSelectedObjectId(matchedId);
          const found = components.find((c) => c.id === matchedId);
          if (found && found.type === "push-button") {
            const currentPressed = Boolean(buttonStates[found.id]);
            onButtonToggle?.(found.id, !currentPressed);
          }
        }
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomSpeed = 0.04;
    sphericalRef.current.radius = Math.max(
      10,
      Math.min(90, sphericalRef.current.radius + e.deltaY * zoomSpeed)
    );
    updateCameraPosition();
  };

  // Camera Presets
  const setCameraPreset = (preset: "iso" | "top" | "front" | "side") => {
    setActiveCameraPreset(preset);
    if (isAutoRotate) {
      toggleAutoRotate();
    }
    switch (preset) {
      case "iso":
        sphericalRef.current = { radius: 46, theta: Math.PI / 4, phi: Math.PI / 3.2 };
        break;
      case "top":
        sphericalRef.current = { radius: 52, theta: 0, phi: 0.05 };
        break;
      case "front":
        sphericalRef.current = { radius: 44, theta: 0, phi: Math.PI / 2.1 };
        break;
      case "side":
        sphericalRef.current = { radius: 44, theta: Math.PI / 2, phi: Math.PI / 2.1 };
        break;
    }
    targetRef.current.set(0, 2, 0);
    updateCameraPosition();
  };

  // Toggle Grid
  const handleToggleGrid = () => {
    setShowGrid((prev) => {
      const next = !prev;
      if (gridHelperRef.current) {
        gridHelperRef.current.visible = next;
      }
      return next;
    });
  };

  // Objects list dynamically gathered from real 2D Canvas Components
  const sceneObjects = useMemo(() => {
    if (components.length === 0) {
      return [
        {
          id: "alpha",
          name: "Astronics Alpha",
          type: "ASTRONICS-ALPHA",
          status: "Hero Model (Empty 2D Canvas)",
        },
      ];
    }

    const items = components.map((c) => {
      let displayName = c.name || c.type;
      if (c.type === "alpha" || c.type === "astronics-alpha" || displayName === "Astronia Alpha" || displayName === "Astronics Alpha" || displayName.toLowerCase().includes("alpha")) {
        displayName = "Astronics Alpha";
      }
      return {
        id: c.id,
        name: displayName,
        type: (c.type === "alpha" || c.type === "astronics-alpha") ? "ASTRONICS-ALPHA" : c.type.toUpperCase(),
        status: "Synced with 2D Simulator",
        x: c.x,
        y: c.y,
      };
    });

    if (connections.length > 0) {
      items.push({
        id: "wires",
        name: `Curved Jump Wires (${connections.length})`,
        type: "WIRING",
        status: "Active Circuit Connections",
        x: 0,
        y: 0,
      });
    }

    return items;
  }, [components, connections]);

  const filteredObjects = sceneObjects.filter((obj) =>
    obj.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className={`astronia-explore-root ${isDark ? "dark" : ""}`} data-theme={isDark ? "dark" : "light"}>
      <div className="astronia-explore-body">
        {/* Left Objects & Camera Sidebar */}
        <aside
          data-tour="explore-objects"
          className="astronia-explore-left-sidebar"
          style={{
            width: `${sidebarWidth}px`,
            minWidth: `${sidebarWidth}px`,
            maxWidth: `${sidebarWidth}px`,
            padding: 0,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Workspace Title Header matching Develop */}
          <div
            style={{
              height: 42,
              flex: "0 0 42px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 12px",
              borderBottom: isDark ? "1px solid #262626" : "1px solid #DDD6C6",
            }}
          >
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: ".06em",
                color: isDark ? "#e5e5e5" : "#1C1917",
                fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
              }}
            >
              EXPLORE
            </span>
          </div>

          {/* Circuit Objects Panel (lowered down below EXPLORE header) */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: "14px 12px",
              overflowY: "auto",
              minHeight: 0,
              boxSizing: "border-box",
            }}
          >
            <div className="astronia-explore-panel-title">
              <span>CIRCUIT OBJECTS ({sceneObjects.length})</span>
            </div>

            <div className="astronia-explore-search-box" data-tour="explore-search">
              <input
                type="text"
                placeholder="Search circuit objects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="astronia-explore-search-input"
              />
            </div>

            {/* Objects Tree */}
            <div className="astronia-explore-objects-tree">
              {filteredObjects.map((obj) => (
                <div
                  key={obj.id}
                  className={`astronia-explore-tree-node ${selectedObjectId === obj.id ? "selected" : ""
                    }`}
                  onClick={() => {
                    setSelectedObjectId(obj.id);
                  }}
                >
                  <div className="astronia-explore-obj-left">
                    <div className="astronia-explore-obj-thumb">
                      {obj.id === "alpha" || obj.type.toLowerCase().includes("alpha") || obj.name.toLowerCase().includes("alpha") ? (
                        renderComponentSymbol("alpha", isDark, "w-full h-full p-0.5")
                      ) : (
                        renderComponentSymbol(obj.type.toLowerCase(), isDark, "w-full h-full p-0.5")
                      )}
                    </div>
                    <div className="astronia-explore-obj-meta">
                      <span className="astronia-explore-tree-label">{obj.name}</span>
                      <span className="astronia-explore-tree-sublabel">{obj.type}</span>
                    </div>
                  </div>
                  <div className="astronia-explore-obj-status">
                    <span className="astronia-explore-status-dot tan" />
                    <span className="astronia-explore-status-dot green" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Draggable Divider for Circuit Objects Panel (Slide Sideways) */}
        <div
          onPointerDown={handleSidebarResizeStart}
          className={`w-1.5 h-full cursor-col-resize transition-colors relative z-40 flex-shrink-0 select-none flex items-center justify-center group ${isDark
            ? "bg-[#181818] border-r border-[#262626] hover:bg-[#383838] active:bg-[#4a4a4a]"
            : "bg-[#dfcebc] border-r border-[#cfbea9] hover:bg-[#c9b7a4] active:bg-[#967d67]"
            }`}
          aria-label="Drag sideways to resize circuit objects panel"
        >
          <div
            className={`w-0.5 h-7 rounded-full transition-all ${isDark
              ? "bg-[#262626] group-hover:bg-[#4a4a4a] group-hover:h-12"
              : "bg-[#baa692] group-hover:bg-[#705642] group-hover:h-12"
              }`}
          />
        </div>

        {/* Center 3D Interactive Viewport */}
        <div
          ref={mountRef}
          data-tour="explore-canvas"
          className="astronia-explore-canvas-container"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleWheel}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* Top-Left 3D XYZ Axis Gizmo (Dynamic 60FPS Camera Rotation Synchronized) */}
          <div className="astronia-explore-axis-gizmo" title="World Coordinate Orientation (X, Y, Z)">
            <svg ref={gizmoSvgRef} width="64" height="64" viewBox="0 0 64 64" style={{ overflow: "visible" }}>
              <g ref={gizmoGXRef}>
                <line
                  ref={gizmoLineXRef}
                  x1="32"
                  y1="32"
                  x2="50"
                  y2="32"
                  stroke="#ef4444"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <text
                  ref={gizmoTextXRef}
                  x="57"
                  y="32"
                  fill="#ef4444"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily='Inter, "Segoe UI", Arial, sans-serif'
                >
                  X
                </text>
              </g>

              <g ref={gizmoGYRef}>
                <line
                  ref={gizmoLineYRef}
                  x1="32"
                  y1="32"
                  x2="32"
                  y2="14"
                  stroke="#22c55e"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <text
                  ref={gizmoTextYRef}
                  x="32"
                  y="7"
                  fill="#22c55e"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily='Inter, "Segoe UI", Arial, sans-serif'
                >
                  Y
                </text>
              </g>

              <g ref={gizmoGZRef}>
                <line
                  ref={gizmoLineZRef}
                  x1="32"
                  y1="32"
                  x2="19"
                  y2="45"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <text
                  ref={gizmoTextZRef}
                  x="14"
                  y="50"
                  fill="#38bdf8"
                  fontSize="11"
                  fontWeight="bold"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontFamily='Inter, "Segoe UI", Arial, sans-serif'
                >
                  Z
                </text>
              </g>

              <circle ref={gizmoCenterDotRef} cx="32" cy="32" r="3" fill="#ffffff" />
            </svg>
          </div>

          {/* Top Floating Viewport Toolbar */}
          <div className="astronia-explore-floating-toolbar" role="group" aria-label="Camera view presets and zoom">
            <button
              type="button"
              data-tour="explore-views"
              className={`astronia-explore-toolbar-btn ${activeCameraPreset === "iso" ? "active" : ""}`}
              onClick={() => setCameraPreset("iso")}
              aria-label="Isometric View"
              aria-pressed={activeCameraPreset === "iso"}
              title="Isometric View"
            >
              Iso
            </button>
            <button
              type="button"
              data-tour="explore-views"
              className={`astronia-explore-toolbar-btn ${activeCameraPreset === "top" ? "active" : ""}`}
              onClick={() => setCameraPreset("top")}
              aria-label="Top View (2D Match)"
              aria-pressed={activeCameraPreset === "top"}
              title="Top View (2D Match)"
            >
              Top
            </button>
            <button
              type="button"
              data-tour="explore-views"
              className={`astronia-explore-toolbar-btn ${activeCameraPreset === "front" ? "active" : ""}`}
              onClick={() => setCameraPreset("front")}
              aria-label="Front View"
              aria-pressed={activeCameraPreset === "front"}
              title="Front View"
            >
              Front
            </button>
            <button
              type="button"
              data-tour="explore-views"
              className={`astronia-explore-toolbar-btn ${activeCameraPreset === "side" ? "active" : ""}`}
              onClick={() => setCameraPreset("side")}
              aria-label="Side View"
              aria-pressed={activeCameraPreset === "side"}
              title="Side View"
            >
              Side
            </button>
            <div className="astronia-explore-toolbar-sep" />
            <button
              type="button"
              data-tour="explore-zoom"
              className="astronia-explore-toolbar-btn"
              onClick={() => {
                sphericalRef.current.radius = Math.min(90, sphericalRef.current.radius + 6);
                updateCameraPosition();
              }}
              aria-label="Zoom out"
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              data-tour="explore-zoom"
              className="astronia-explore-toolbar-btn"
              onClick={() => {
                sphericalRef.current.radius = Math.max(10, sphericalRef.current.radius - 6);
                updateCameraPosition();
              }}
              aria-label="Zoom in"
              title="Zoom in"
            >
              ＋
            </button>
          </div>

          {/* Top Centered Status Banner (Geometric Rectangular Box) */}
          <div className="astronia-explore-status-banner" data-tour="explore-sync">
            <span className="astronia-explore-status-bullet" />
            <span className="astronia-explore-status-text">
              {components.length === 0
                ? "Previewing Astronics Alpha in 3D"
                : `Synced with 2D Simulator (${components.length} components, ${connections.length} wires)`}
            </span>
            {components.length === 0 && (
              <button
                type="button"
                className="astronia-explore-status-action"
                style={{ marginLeft: 10, background: "none", border: "none", padding: 0, color: "inherit", textDecoration: "underline", cursor: "pointer", font: "inherit" }}
                onClick={() => _onSwitchMode("design")}
                title="Switch to Design mode to build a circuit"
              >
                Open Design
              </button>
            )}
          </div>

          {/* Bottom Floating Control Dock */}
          <div className="astronia-explore-bottom-dock" role="toolbar" aria-label="Viewport controls">
            <button
              type="button"
              data-tour="explore-nav-modes"
              className={`astronia-explore-dock-btn mode ${cameraMode === "orbit" ? "active" : ""}`}
              onClick={() => setCameraMode("orbit")}
              aria-pressed={cameraMode === "orbit"}
              aria-label="Orbit around circuit (Left Mouse Drag)"
              title="Orbit around circuit (Left Mouse Drag)"
            >
              <span>Orbit</span>
            </button>

            <button
              type="button"
              data-tour="explore-nav-modes"
              className={`astronia-explore-dock-btn mode ${cameraMode === "pan" ? "active" : ""}`}
              onClick={() => setCameraMode("pan")}
              aria-pressed={cameraMode === "pan"}
              aria-label="Pan camera plane (Right Mouse Drag or Middle Drag)"
              title="Pan camera plane (Right Mouse Drag or Middle Drag)"
            >
              <span>Pan</span>
            </button>

            <button
              type="button"
              data-tour="explore-nav-modes"
              className={`astronia-explore-dock-btn mode ${cameraMode === "zoom" ? "active" : ""}`}
              onClick={() => setCameraMode("zoom")}
              aria-pressed={cameraMode === "zoom"}
              aria-label="Zoom in and out (Mouse Scroll)"
              title="Zoom in and out (Mouse Scroll)"
            >
              <span>Zoom</span>
            </button>

            <div className="astronia-explore-dock-sep" />

            <button
              type="button"
              data-tour="explore-turntable"
              className={`astronia-explore-dock-btn toggle ${isAutoRotate ? "active" : ""}`}
              onClick={toggleAutoRotate}
              aria-pressed={Boolean(isAutoRotate)}
              aria-label="Smooth 360° Cinematic Turntable"
              title="Turntable: auto-rotate the view"
            >
              <span>Turntable</span>
            </button>

            <button
              type="button"
              data-tour="explore-toggles"
              className={`astronia-explore-dock-btn toggle ${showGrid ? "active" : ""}`}
              onClick={handleToggleGrid}
              aria-pressed={showGrid}
              aria-label="Toggle Ground Grid"
              title="Show or hide the ground grid"
            >
              <span>Grid</span>
            </button>

            <button
              type="button"
              data-tour="explore-toggles"
              className={`astronia-explore-dock-btn toggle ${showLabels ? "active" : ""}`}
              onClick={() => setShowLabels(!showLabels)}
              aria-pressed={showLabels}
              aria-label="Toggle Component Labels"
              title={components.length === 0 ? "Labels appear once components are added to the canvas" : "Show or hide component labels"}
            >
              <span>Labels</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Explore3DWorkspace;
