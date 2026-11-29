import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

interface HeroBoard3DProps {
  className?: string;
}

function shouldUseStaticFallback(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      return true;
    }
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (nav.connection?.saveData === true) {
      return true;
    }
    const testCanvas = document.createElement("canvas");
    const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
    if (!gl) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => disposeMaterial(m));
    } else if (mat) {
      disposeMaterial(mat);
    }
  });
}

function disposeMaterial(mat: THREE.Material): void {
  const std = mat as THREE.MeshStandardMaterial;
  std.map?.dispose();
  std.normalMap?.dispose();
  std.roughnessMap?.dispose();
  std.metalnessMap?.dispose();
  std.emissiveMap?.dispose();
  std.aoMap?.dispose();
  mat.dispose();
}

const HeroBoardSvgFallback: React.FC<{ isLoading?: boolean }> = ({ isLoading }) => (
  <svg
    viewBox="0 0 640 440"
    className="w-full h-full block"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="Astronics Alpha hardware board schematic view"
  >
    {/* Dark hexagon PCB base rotated so USB-B connector sits on the left side edge */}
    <polygon
      points="178,72 470,72 562,220 470,368 178,368 86,220"
      fill="#0d1420"
      stroke="rgba(255,255,255,0.22)"
      strokeWidth="2"
    />
    <polygon
      points="186,84 462,84 548,220 462,356 186,356 100,220"
      fill="none"
      stroke="rgba(16,185,129,0.28)"
      strokeWidth="1"
    />
    {/* USB-B connector cleanly oriented on the left side edge */}
    <rect x="64" y="158" width="58" height="48" rx="3" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="1.5" />
    <rect x="70" y="168" width="18" height="28" rx="2" fill="#334155" />
    {/* DC Barrel Jack on lower-left side edge */}
    <rect x="68" y="236" width="52" height="36" rx="3" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
    {/* Top female header strip (RST..SCL) */}
    <rect x="214" y="92" width="212" height="20" rx="2" fill="#111827" stroke="#475569" strokeWidth="1.2" />
    {Array.from({ length: 8 }).map((_, i) => (
      <rect key={`top-${i}`} x={224 + i * 24} y="97" width="10" height="10" rx="1" fill="#eab308" />
    ))}
    {/* Bottom female digital header strip (D0..D13) */}
    <rect x="192" y="328" width="276" height="20" rx="2" fill="#111827" stroke="#475569" strokeWidth="1.2" />
    {Array.from({ length: 14 }).map((_, i) => (
      <rect key={`bot-${i}`} x={198 + i * 19} y="333" width="9" height="10" rx="1" fill="#eab308" />
    ))}
    {/* Right diagonal analog header */}
    {Array.from({ length: 6 }).map((_, i) => (
      <rect
        key={`ana-${i}`}
        x={488 + i * 7}
        y={152 + i * 22}
        width="10"
        height="10"
        rx="1"
        fill="#eab308"
      />
    ))}
    {/* ATmega328P MCU Package */}
    <rect x="284" y="182" width="76" height="76" rx="4" fill="#161f2e" stroke="#64748b" strokeWidth="1.5" />
    <text x="322" y="216" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontFamily="monospace" fontWeight="700">
      ASTRONICS
    </text>
    <text x="322" y="230" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
      ATmega328P
    </text>
    {/* Onboard status LEDs */}
    <rect x="380" y="156" width="8" height="5" rx="1" fill="#22c55e" />
    <rect x="380" y="170" width="8" height="5" rx="1" fill="#f59e0b" />
    {/* Silkscreen branding */}
    <text x="218" y="150" fill="#e2e8f0" fontSize="11" fontFamily="monospace" fontWeight="700" letterSpacing="1">
      ASTRONICS ALPHA
    </text>
    {isLoading && (
      <text x="320" y="408" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="monospace">
        Initializing WebGL hardware viewport...
      </text>
    )}
  </svg>
);

export const HeroBoard3D: React.FC<HeroBoard3DProps> = ({ className = "" }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState<boolean>(() => shouldUseStaticFallback());
  const [modelReady, setModelReady] = useState<boolean>(false);

  useEffect(() => {
    if (fallbackMode) return;
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let isVisible = true;
    let rafId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 300);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 200);
    // Positioned in front (+Z) looking slightly down at the hex board so the USB-B port on -X sits cleanly on the left side edge.
    camera.position.set(0.4, 15.2, 22.8);
    camera.lookAt(0, 0.5, 0);

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(12, 24, 16);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.8);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.55);
    fillLight.position.set(-8, 6, 18);
    scene.add(fillLight);

    const pivotGroup = new THREE.Group();
    // Base neutral pose: USB-B port on left side edge (-X), slight ergonomic presentation tilt
    const BASE_ROT_X = 0.08;
    const BASE_ROT_Y = -0.14;
    pivotGroup.rotation.set(BASE_ROT_X, BASE_ROT_Y, 0);
    scene.add(pivotGroup);

    let loadedBoard: THREE.Group | null = null;
    const loader = new GLTFLoader();

    loader.load(
      "/models/astronics-alpha-board.glb",
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const modelRoot = gltf.scene;
        const box = new THREE.Box3().setFromObject(modelRoot);
        const center = box.getCenter(new THREE.Vector3());
        modelRoot.position.sub(center);

        modelRoot.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            if (mesh.material) {
              const mat = mesh.material as THREE.MeshStandardMaterial;
              mat.side = THREE.DoubleSide;
              mat.roughness = Math.max(mat.roughness ?? 0.36, 0.28);
              mat.metalness = Math.min(mat.metalness ?? 0.25, 0.55);
              mat.needsUpdate = true;
            }
          }
        });

        loadedBoard = modelRoot;
        pivotGroup.add(modelRoot);
        setModelReady(true);
      },
      undefined,
      () => {
        if (!disposed) {
          setFallbackMode(true);
        }
      }
    );

    // Clamped pointer parallax (max +/- 20 deg yaw, +/- 12 deg pitch)
    const MAX_YAW_RAD = THREE.MathUtils.degToRad(20);
    const MAX_PITCH_RAD = THREE.MathUtils.degToRad(12);
    let targetPointerYaw = 0;
    let targetPointerPitch = 0;
    let pointerActive = false;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      const ny = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      targetPointerYaw = nx * MAX_YAW_RAD;
      targetPointerPitch = ny * MAX_PITCH_RAD;
      pointerActive = true;
    };

    const onPointerLeave = () => {
      targetPointerYaw = 0;
      targetPointerPitch = 0;
      pointerActive = false;
    };

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.round(entry.contentRect.width), 1);
        const h = Math.max(Math.round(entry.contentRect.height), 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        isVisible = visible;
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(container);

    const onVisibilityChange = () => {
      if (document.hidden) {
        isVisible = false;
      } else {
        isVisible = true;
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    let elapsed = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (!isVisible || document.hidden) return;

      elapsed += dt;
      const idleYaw = pointerActive ? 0 : Math.sin(elapsed * 0.65) * 0.08;
      const idlePitch = pointerActive ? 0 : Math.cos(elapsed * 0.45) * 0.03;

      const desiredYaw = THREE.MathUtils.clamp(BASE_ROT_Y + targetPointerYaw + idleYaw, BASE_ROT_Y - MAX_YAW_RAD, BASE_ROT_Y + MAX_YAW_RAD);
      const desiredPitch = THREE.MathUtils.clamp(BASE_ROT_X + targetPointerPitch + idlePitch, BASE_ROT_X - MAX_PITCH_RAD, BASE_ROT_X + MAX_PITCH_RAD);

      pivotGroup.rotation.y += (desiredYaw - pivotGroup.rotation.y) * 0.08;
      pivotGroup.rotation.x += (desiredPitch - pivotGroup.rotation.x) * 0.08;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();

      if (loadedBoard) {
        disposeObject3D(loadedBoard);
        loadedBoard = null;
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [fallbackMode]);

  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#070d12",
        backgroundImage:
          "linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
        border: "1px solid rgba(255, 255, 255, 0.10)",
        borderRadius: "6px",
        overflow: "hidden",
        minHeight: "360px",
        height: "100%",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "10px 14px",
          backgroundColor: "#0f1626",
          borderBottom: "1px solid rgba(255, 255, 255, 0.10)",
          fontSize: "11px",
          fontFamily: "'JetBrains Mono', monospace",
          color: "#cbd5e1",
          letterSpacing: "0.04em",
        }}
      >
        <span style={{ fontWeight: 600, color: "#f8fafc" }}>ASTRONICS ALPHA • REV A</span>
        <span style={{ color: "#94a3b8", fontVariantNumeric: "tabular-nums" }}>
          {fallbackMode ? "SCHEMATIC VIEW" : modelReady ? "LIVE WEBGL TWIN" : "LOADING MODEL..."}
        </span>
      </div>

      <div
        ref={hostRef}
        style={{
          position: "relative",
          flex: "1 1 auto",
          minHeight: "300px",
          width: "100%",
          cursor: fallbackMode ? "default" : "grab",
        }}
      >
        {(fallbackMode || !modelReady) && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
              pointerEvents: "none",
            }}
          >
            <HeroBoardSvgFallback isLoading={!fallbackMode && !modelReady} />
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px 16px",
          padding: "9px 14px",
          backgroundColor: "#0f1626",
          borderTop: "1px solid rgba(255, 255, 255, 0.10)",
          fontSize: "11px",
          fontFamily: "'JetBrains Mono', monospace",
          color: "#94a3b8",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        <span>ATmega328P @ 16 MHz</span>
        <span>14 Digital · 6 Analog I/O</span>
        <span>5.0V Logic</span>
      </div>
    </div>
  );
};

export default HeroBoard3D;
