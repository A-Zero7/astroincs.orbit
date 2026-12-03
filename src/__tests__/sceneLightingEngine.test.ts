import { describe, it, expect } from "vitest";
import * as THREE from "three";
import {
  applyGlobalEnvironmentLighting,
  COMPONENT_LIGHTING_PROFILES,
  GLOBAL_LIGHTING_PRESETS,
  sampleLuxFieldAtPosition,
  stepComponentLightingEntry,
  type ComponentLightRuntimeEntry,
  type GlobalEnvironmentRig,
} from "../core/3d/sceneLightingEngine";

describe("Explore 3D CRUMB Scene Lighting Engine", () => {
  it("switches Global Environment Lighting between Studio and Dim modes without altering component state", () => {
    const scene = new THREE.Scene();
    const hemiLight = new THREE.HemisphereLight(0xdce6f5, 0x1c222b, 0.72);
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.16);
    const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.15);
    const fillLight = new THREE.DirectionalLight(0xcbd8eb, 0.55);
    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.35);

    const rig: GlobalEnvironmentRig = {
      scene,
      hemiLight,
      ambientLight,
      keyLight,
      fillLight,
      rimLight,
    };

    const studio = applyGlobalEnvironmentLighting(rig, "studio", false);
    expect(studio.roomAmbientLux).toBe(GLOBAL_LIGHTING_PRESETS.studio.roomAmbientLux);
    expect(keyLight.intensity).toBeGreaterThan(1.5);
    expect(hemiLight.intensity).toBeGreaterThan(0.5);

    const dimmed = applyGlobalEnvironmentLighting(rig, "dim", true);
    expect(dimmed.roomAmbientLux).toBe(GLOBAL_LIGHTING_PRESETS.dim.roomAmbientLux);
    expect(keyLight.intensity).toBeLessThan(0.5);
    expect(ambientLight.intensity).toBeLessThan(0.06);
    expect(scene.environmentIntensity).toBeLessThan(0.2);
  });

  it("drives emissive mesh glow, real 3D PointLight, and physical Lux field from circuit current", () => {
    const profile = COMPONENT_LIGHTING_PROFILES.led;
    const bulbMat = new THREE.MeshPhysicalMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0,
    });
    const sceneLamp = new THREE.PointLight(0xef4444, 0, 14, 1.8);

    const entry: ComponentLightRuntimeEntry = {
      id: "led-1",
      sceneLamp,
      bulbMeshMat: bulbMat,
      profile,
      isActive: true,
      currentAmps: 0.02, // 20mA rated drive
      targetBrightness: 1,
      displayAverageBrightness: 0,
      baseSpriteScale: 3.6,
      colorHex: 0xef4444,
      compId: "led-1",
      luxField: {
        id: "led-1-lux",
        fieldName: "Lux",
        worldPosition: { x: 0, y: 2.4, z: 0 },
        intensity: 0,
        colorHex: 0xef4444,
        enabled: false,
      },
    };

    // First small delta: visual brightness ramps smoothly via EMA while Lux responds instantaneously
    stepComponentLightingEntry(entry, 0.016, 0);
    expect(entry.displayAverageBrightness).toBeGreaterThan(0.2);
    expect(entry.displayAverageBrightness).toBeLessThan(0.6);
    expect(sceneLamp.visible).toBe(true);
    expect(sceneLamp.intensity).toBeGreaterThan(0.5);
    expect(bulbMat.emissiveIntensity).toBeGreaterThan(0.5);
    expect(entry.luxField.enabled).toBe(true);
    expect(entry.luxField.intensity).toBeCloseTo(profile.luxPerAmpAt100mm * 0.02, 4);

    // After sustained ticks, visual brightness reaches ~1.0 (full HDR bloom range > 1.0)
    for (let i = 0; i < 30; i++) {
      stepComponentLightingEntry(entry, 0.05, i * 0.05);
    }
    expect(entry.displayAverageBrightness).toBeGreaterThan(0.98);
    expect(bulbMat.emissiveIntensity).toBeGreaterThan(3.0);
    expect(sceneLamp.intensity).toBeGreaterThan(3.0);

    // Burst state zeros all three outputs cleanly
    entry.isBurst = true;
    stepComponentLightingEntry(entry, 0.1, 2.0);
    expect(bulbMat.emissiveIntensity).toBe(0);
    expect(sceneLamp.intensity).toBe(0);
    expect(entry.luxField.enabled).toBe(false);
    expect(entry.luxField.intensity).toBe(0);
  });

  it("samples combined physical Lux field at Photoresistor positions with inverse-square falloff", () => {
    const emitter = {
      id: "led-emitter",
      fieldName: "Lux" as const,
      worldPosition: { x: 0, y: 2.0, z: 0 },
      intensity: 480,
      colorHex: 0xef4444,
      enabled: true,
    };

    const nearLux = sampleLuxFieldAtPosition(
      { x: 0, y: 2.0, z: 1.0 },
      [emitter],
      GLOBAL_LIGHTING_PRESETS.dim.roomAmbientLux
    );
    const farLux = sampleLuxFieldAtPosition(
      { x: 10, y: 2.0, z: 0 },
      [emitter],
      GLOBAL_LIGHTING_PRESETS.dim.roomAmbientLux
    );
    const darkRoomOnlyLux = sampleLuxFieldAtPosition(
      { x: 0, y: 2.0, z: 1.0 },
      [],
      GLOBAL_LIGHTING_PRESETS.dim.roomAmbientLux
    );

    expect(nearLux).toBeGreaterThan(350);
    expect(farLux).toBeLessThan(80);
    expect(nearLux).toBeGreaterThan(farLux);
    expect(darkRoomOnlyLux).toBe(GLOBAL_LIGHTING_PRESETS.dim.roomAmbientLux);
  });
});
