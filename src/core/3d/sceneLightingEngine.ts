import * as THREE from "three";

/**
 * Engine-managed global lighting presets matching CRUMB's separation between
 * World Environment / Directional Light UI controls and component-level lights.
 */
export type EnvironmentLightingMode = "studio" | "dim";

export interface GlobalLightingPreset {
  mode: EnvironmentLightingMode;
  bgHex: string;
  fogDensity: number;
  groundHex: number;
  gridCenterHex: number;
  gridLineHex: number;
  hemiIntensity: number;
  ambientIntensity: number;
  keyIntensity: number;
  fillIntensity: number;
  rimIntensity: number;
  environmentIntensity: number;
  roomAmbientLux: number;
}

export const GLOBAL_LIGHTING_PRESETS: Record<EnvironmentLightingMode, GlobalLightingPreset> = {
  studio: {
    mode: "studio",
    bgHex: "#1e242d",
    fogDensity: 0.0072,
    groundHex: 0x28303c,
    gridCenterHex: 0x455061,
    gridLineHex: 0x38414f,
    hemiIntensity: 0.72,
    ambientIntensity: 0.16,
    keyIntensity: 2.15,
    fillIntensity: 0.55,
    rimIntensity: 0.35,
    environmentIntensity: 0.65,
    roomAmbientLux: 260,
  },
  dim: {
    mode: "dim",
    bgHex: "#080b10",
    fogDensity: 0.0085,
    groundHex: 0x131821,
    gridCenterHex: 0x263140,
    gridLineHex: 0x1b2330,
    hemiIntensity: 0.16,
    ambientIntensity: 0.04,
    keyIntensity: 0.36,
    fillIntensity: 0.12,
    rimIntensity: 0.14,
    environmentIntensity: 0.14,
    roomAmbientLux: 14,
  },
};

export interface GlobalEnvironmentRig {
  scene: THREE.Scene;
  hemiLight: THREE.HemisphereLight;
  ambientLight: THREE.AmbientLight;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
}

/**
 * Applies engine-level Global Environment Lighting (sky/hemi bounce, directional lights,
 * room reflections, and background/fog).
 */
export function applyGlobalEnvironmentLighting(
  rig: GlobalEnvironmentRig,
  mode: EnvironmentLightingMode,
  isUiDark: boolean
): GlobalLightingPreset {
  const basePreset = GLOBAL_LIGHTING_PRESETS[mode];
  const preset: GlobalLightingPreset =
    mode === "studio" && isUiDark
      ? {
          ...basePreset,
          bgHex: "#191e26",
          groundHex: 0x232933,
          gridCenterHex: 0x3b4452,
          gridLineHex: 0x303743,
        }
      : basePreset;

  const { scene, hemiLight, ambientLight, keyLight, fillLight, rimLight } = rig;

  scene.background = new THREE.Color(preset.bgHex);
  scene.fog = new THREE.FogExp2(preset.bgHex, preset.fogDensity);
  if ("environmentIntensity" in scene) {
    scene.environmentIntensity = preset.environmentIntensity;
  }

  hemiLight.intensity = preset.hemiIntensity;
  ambientLight.intensity = preset.ambientIntensity;
  keyLight.intensity = preset.keyIntensity;
  fillLight.intensity = preset.fillIntensity;
  rimLight.intensity = preset.rimIntensity;

  return preset;
}

export interface ComponentLightingProfile {
  ratedAmps: number;
  maxGlow: number;
  maxLightEnergy: number;
  luxPerAmpAt100mm: number;
}

export const COMPONENT_LIGHTING_PROFILES: Record<
  "led" | "rgb-led" | "board-status" | "oled" | "lcd" | "tm1637",
  ComponentLightingProfile
> = {
  led: {
    ratedAmps: 0.02,
    maxGlow: 3.6,
    maxLightEnergy: 3.4,
    luxPerAmpAt100mm: 24000,
  },
  "rgb-led": {
    ratedAmps: 0.02,
    maxGlow: 3.8,
    maxLightEnergy: 3.6,
    luxPerAmpAt100mm: 28000,
  },
  "board-status": {
    ratedAmps: 0.015,
    maxGlow: 3.2,
    maxLightEnergy: 1.75,
    luxPerAmpAt100mm: 12000,
  },
  oled: {
    ratedAmps: 0.02,
    maxGlow: 1.65,
    maxLightEnergy: 1.15,
    luxPerAmpAt100mm: 6500,
  },
  lcd: {
    ratedAmps: 0.02,
    maxGlow: 1.45,
    maxLightEnergy: 1.1,
    luxPerAmpAt100mm: 6000,
  },
  tm1637: {
    ratedAmps: 0.04,
    maxGlow: 1.85,
    maxLightEnergy: 1.35,
    luxPerAmpAt100mm: 8500,
  },
};

export interface LuxFieldEmitter {
  id: string;
  fieldName: "Lux";
  worldPosition: { x: number; y: number; z: number };
  intensity: number;
  colorHex: number;
  enabled: boolean;
}

/**
 * 3-layer Component Lighting state combining:
 * 1. Emissive mesh shader energy (Emission / emissiveIntensity -> HDR bloom)
 * 2. Real 3D scene light (PointLight always enabled cleanly for smooth dimming)
 * 3. Physical "Lux" Field Emitter for scene photoresistor sampling
 */
export interface ComponentLightRuntimeEntry {
  id: string;
  sceneLamp: THREE.PointLight;
  glowSprite?: THREE.Sprite | undefined;
  bulbMeshMat?: (THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial) | undefined;
  profile: ComponentLightingProfile;
  isActive: boolean;
  isBurst?: boolean | undefined;
  currentAmps: number;
  targetBrightness: number;
  displayAverageBrightness: number;
  baseSpriteScale: number;
  colorHex: number;
  compId?: string | undefined;
  boardId?: string | undefined;
  luxField: LuxFieldEmitter;
}

/**
 * Computes normalized visual brightness [0..1] and updates all 3 layers:
 * Mesh emissive energy, real 3D PointLight energy, and instant "Lux" field intensity.
 */
export function stepComponentLightingEntry(
  entry: ComponentLightRuntimeEntry,
  deltaSeconds: number,
  timeSeconds: number
): void {
  const safeDelta = Math.max(0.001, Math.min(0.1, deltaSeconds));
  const rawTarget = entry.isBurst
    ? 0
    : entry.isActive
      ? Math.max(0.05, Math.min(1, entry.targetBrightness))
      : 0;

  // Exponential moving average emulating Circuit.GetDisplayAverage() smoothing;
  // immediate cutoff if the diode physically bursts.
  if (entry.isBurst) {
    entry.displayAverageBrightness = 0;
  } else {
    const smoothingFactor = 1 - Math.exp(-safeDelta * 20);
    entry.displayAverageBrightness +=
      (rawTarget - entry.displayAverageBrightness) * smoothingFactor;

    if (rawTarget === 0 && entry.displayAverageBrightness < 0.003) {
      entry.displayAverageBrightness = 0;
    }
  }

  const visualBrightness = Math.max(0, Math.min(1, entry.displayAverageBrightness));
  const subtleBreathing =
    visualBrightness > 0.05 ? 1 + 0.04 * Math.sin(timeSeconds * 8.2) : 1;

  // 1. Emissive surface glow on the 3D mesh (bloom-ready via emissiveIntensity > 1)
  if (entry.bulbMeshMat) {
    if (entry.isBurst) {
      entry.bulbMeshMat.emissiveIntensity = 0;
    } else {
      entry.bulbMeshMat.emissiveIntensity =
        visualBrightness > 0.01
          ? visualBrightness * entry.profile.maxGlow * subtleBreathing
          : 0.06;
    }
  }

  // 2. Real 3D scene light illuminating nearby objects cleanly without popping
  entry.sceneLamp.visible = true;
  entry.sceneLamp.intensity =
    visualBrightness * entry.profile.maxLightEnergy * subtleBreathing;

  // Optional soft Fresnel additive sprite matching HDR glow
  if (entry.glowSprite) {
    const showSprite = visualBrightness > 0.02 && !entry.isBurst;
    entry.glowSprite.visible = showSprite;
    if (showSprite) {
      const spriteScale =
        entry.baseSpriteScale * (0.65 + 0.35 * visualBrightness) * subtleBreathing;
      entry.glowSprite.scale.set(spriteScale, spriteScale, 1);
      if (entry.glowSprite.material instanceof THREE.SpriteMaterial) {
        entry.glowSprite.material.opacity = Math.min(
          0.92,
          visualBrightness * (0.72 + 0.14 * Math.sin(timeSeconds * 8.2))
        );
      }
    }
  }

  // 3. Instant physical "Lux" field emitted into the scene for LDRs / light sensors
  const instantAmps = entry.isBurst
    ? 0
    : entry.isActive
      ? Math.max(0, entry.currentAmps)
      : 0;
  entry.luxField.enabled = instantAmps > 0;
  entry.luxField.intensity = entry.profile.luxPerAmpAt100mm * instantAmps;
}

/**
 * Samples the combined physical "Lux" field at a 3D receiver position
 * (e.g. a Photoresistor / LDR), summing global ambient lux + all active emitters
 * with inverse-square physical falloff.
 */
export function sampleLuxFieldAtPosition(
  targetPosition: { x: number; y: number; z: number },
  emitters: ReadonlyArray<LuxFieldEmitter>,
  globalRoomLux: number
): number {
  let totalLux = Math.max(0, globalRoomLux);
  // 100mm calibrated to ~2.6 scene units in Explore's 0.052 scale factor
  const refDistance = 2.6;

  for (const emitter of emitters) {
    if (!emitter.enabled || emitter.intensity <= 0) continue;
    const dx = targetPosition.x - emitter.worldPosition.x;
    const dy = targetPosition.y - emitter.worldPosition.y;
    const dz = targetPosition.z - emitter.worldPosition.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    const attenuation = 1 / (1 + distSq / (refDistance * refDistance));
    totalLux += emitter.intensity * attenuation;
  }

  return Math.round(totalLux * 10) / 10;
}
