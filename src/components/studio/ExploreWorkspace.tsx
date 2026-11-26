import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  Activity,
  Cpu,
  Eye,
  Camera,
  Compass,
} from "lucide-react";

interface ExploreWorkspaceProps {
  pinStates: Record<string, boolean>;
  pwmValues: Record<string, number>;
  isSimulating: boolean;
}

export const ExploreWorkspace: React.FC<ExploreWorkspaceProps> = ({
  pinStates,
  pwmValues,
  isSimulating,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const d13LightRef = useRef<THREE.PointLight | null>(null);
  const d13MeshRef = useRef<THREE.Mesh | null>(null);

  const [cameraMode, setCameraMode] = useState<"iso" | "top" | "front">("iso");

  // Three.js Scene Setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b111b);
    scene.fog = new THREE.FogExp2(0x0b111b, 0.026);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(12, 14, 16);
    cameraRef.current = camera;

    // 2. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 3. Orbit Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 + 0.05; // Prevent viewing fully underneath
    controls.minDistance = 5;
    controls.maxDistance = 50;
    controlsRef.current = controls;

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 2.0);
    mainLight.position.set(10, 20, 15);
    mainLight.castShadow = true;
    scene.add(mainLight);

    // Cyber Cyan Edge Rim Light
    const cyanRim = new THREE.DirectionalLight(0x06b6d4, 1.8);
    cyanRim.position.set(-15, 8, -10);
    scene.add(cyanRim);

    // 5. Floor Grid
    const grid = new THREE.GridHelper(60, 60, 0x0e5f73, 0x172131);
    const gridMat = grid.material as THREE.LineBasicMaterial;
    gridMat.transparent = true;
    gridMat.opacity = 0.35;
    grid.position.y = -0.05;
    scene.add(grid);

    // 6. Build High-Precision 3D PCB Board (Astronics Alpha)
    const pcbGroup = new THREE.Group();

    // PCB Substrate (Deep Obsidian / Matte Black)
    const pcbGeo = new THREE.BoxGeometry(10.5, 0.35, 7.2);
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x0a0f18,
      roughness: 0.35,
      metalness: 0.2,
    });
    const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
    pcbMesh.position.y = 0.175;
    pcbMesh.receiveShadow = true;
    pcbMesh.castShadow = true;
    pcbGroup.add(pcbMesh);

    // Gold Plated Edge Trim / Silkscreen Accent
    const edgeGeo = new THREE.BoxGeometry(10.55, 0.05, 7.25);
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.8,
    });
    const edgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
    edgeMesh.position.y = 0.36;
    pcbGroup.add(edgeMesh);

    // ATmega328P DIP-28 Microcontroller IC
    const icGeo = new THREE.BoxGeometry(4.2, 0.45, 1.2);
    const icMat = new THREE.MeshStandardMaterial({
      color: 0x141416,
      roughness: 0.6,
      metalness: 0.1,
    });
    const icMesh = new THREE.Mesh(icGeo, icMat);
    icMesh.position.set(0.5, 0.55, 0);
    icMesh.castShadow = true;
    pcbGroup.add(icMesh);

    // DIP Socket
    const socketGeo = new THREE.BoxGeometry(4.4, 0.2, 1.4);
    const socketMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.8 });
    const socketMesh = new THREE.Mesh(socketGeo, socketMat);
    socketMesh.position.set(0.5, 0.38, 0);
    pcbGroup.add(socketMesh);

    // 16MHz Crystal Oscillator (Silver Quartz Can)
    const crystalGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.9, 16);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      metalness: 0.9,
      roughness: 0.15,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.rotation.z = Math.PI / 2;
    crystal.position.set(0.5, 0.45, 1.3);
    pcbGroup.add(crystal);

    // USB-C Receptacle
    const usbGeo = new THREE.BoxGeometry(1.2, 0.5, 1.4);
    const usbMat = new THREE.MeshStandardMaterial({
      color: 0x71717a,
      metalness: 0.85,
      roughness: 0.2,
    });
    const usb = new THREE.Mesh(usbGeo, usbMat);
    usb.position.set(-4.9, 0.5, 1.8);
    pcbGroup.add(usb);

    // Tactile Reset Button
    const btnBaseGeo = new THREE.BoxGeometry(0.8, 0.35, 0.8);
    const btnBaseMat = new THREE.MeshStandardMaterial({ color: 0x27272a });
    const btnBase = new THREE.Mesh(btnBaseGeo, btnBaseMat);
    btnBase.position.set(-4.2, 0.45, -2.4);
    pcbGroup.add(btnBase);

    const btnActuatorGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.25, 16);
    const btnActuatorMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4 });
    const btnActuator = new THREE.Mesh(btnActuatorGeo, btnActuatorMat);
    btnActuator.position.set(-4.2, 0.65, -2.4);
    pcbGroup.add(btnActuator);

    // Female Pin Headers: Top Strip (Digital Pins)
    const headerGeo = new THREE.BoxGeometry(6.4, 0.65, 0.45);
    const headerMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.7,
    });
    const topHeader = new THREE.Mesh(headerGeo, headerMat);
    topHeader.position.set(1.4, 0.65, -3.0);
    pcbGroup.add(topHeader);

    // Female Pin Headers: Bottom Strip (Analog & Power Pins)
    const bottomHeader = new THREE.Mesh(headerGeo, headerMat);
    bottomHeader.position.set(1.4, 0.65, 3.0);
    pcbGroup.add(bottomHeader);

    // Gold Pin Holes
    const pinHoleMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.95,
      roughness: 0.2,
    });
    for (let i = -6; i <= 6; i++) {
      const pinHole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.18), pinHoleMat);
      pinHole.position.set(1.4 + i * 0.48, 0.98, -3.0);
      pcbGroup.add(pinHole);

      const pinHoleBottom = pinHole.clone();
      pinHoleBottom.position.z = 3.0;
      pcbGroup.add(pinHoleBottom);
    }

    // Power Indicator LED (Always On Cyan)
    const pwrLedGeo = new THREE.BoxGeometry(0.25, 0.18, 0.25);
    const pwrLedMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.2,
    });
    const pwrLed = new THREE.Mesh(pwrLedGeo, pwrLedMat);
    pwrLed.position.set(-3.2, 0.42, 2.4);
    pcbGroup.add(pwrLed);

    const pwrLight = new THREE.PointLight(0x06b6d4, 1.2, 3);
    pwrLight.position.set(-3.2, 0.7, 2.4);
    pcbGroup.add(pwrLight);

    // D13 Status LED (Dynamic Mesh & Light)
    const d13LedGeo = new THREE.BoxGeometry(0.25, 0.18, 0.25);
    const d13LedMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.0,
    });
    const d13Led = new THREE.Mesh(d13LedGeo, d13LedMat);
    d13Led.position.set(-2.4, 0.42, -1.8);
    pcbGroup.add(d13Led);
    d13MeshRef.current = d13Led;

    const d13Light = new THREE.PointLight(0x10b981, 0, 4);
    d13Light.position.set(-2.4, 0.7, -1.8);
    pcbGroup.add(d13Light);
    d13LightRef.current = d13Light;

    scene.add(pcbGroup);

    // 7. Animation Loop
    let animId: number;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    };

    animate();

    // 8. Resize Handler
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync D13 Status LED to Live Simulation Pin State
  useEffect(() => {
    const isD13High = Boolean(pinStates["D13"] || pinStates["13"]);
    const active = isD13High && isSimulating;

    if (d13LightRef.current) {
      d13LightRef.current.intensity = active ? 2.5 : 0;
    }
    if (d13MeshRef.current) {
      const mat = d13MeshRef.current.material as THREE.MeshStandardMaterial;
      if (mat) {
        mat.emissiveIntensity = active ? 2.0 : 0.1;
      }
    }
  }, [pinStates, isSimulating]);

  // Camera Presets
  const setCameraPreset = (mode: "iso" | "top" | "front") => {
    setCameraMode(mode);
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    if (mode === "iso") {
      camera.position.set(12, 14, 16);
      controls.target.set(0, 0, 0);
    } else if (mode === "top") {
      camera.position.set(0, 22, 0.01);
      controls.target.set(0, 0, 0);
    } else if (mode === "front") {
      camera.position.set(0, 3, 16);
      controls.target.set(0, 0, 0);
    }
    controls.update();
  };

  return (
    <div className="flex-1 w-full h-[calc(100vh-48px)] relative bg-zinc-950 overflow-hidden select-none">
      {/* 3D WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* FLOATING TOP-LEFT: Board Hardware Telemetry HUD */}
      <div className="absolute top-4 left-4 p-4 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-white/10 shadow-2xl pointer-events-auto space-y-3 w-80 text-xs">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-2.5">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span className="font-semibold text-zinc-100 tracking-tight">
              ASTRONICS ALPHA
            </span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-800/40 font-semibold">
            DIGITAL TWIN
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
          <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
            <span className="text-zinc-400 text-[10px] block">OPERATING VCC</span>
            <span className="text-cyan-400 font-semibold">5.018 V</span>
          </div>
          <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
            <span className="text-zinc-400 text-[10px] block">CURRENT DRAW</span>
            <span className="text-zinc-200 font-semibold">38.4 mA</span>
          </div>
          <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
            <span className="text-zinc-400 text-[10px] block">CORE CLOCK</span>
            <span className="text-zinc-200 font-semibold">16.000 MHz</span>
          </div>
          <div className="p-2 rounded bg-zinc-900/80 border border-white/5">
            <span className="text-zinc-400 text-[10px] block">SILICON TEMP</span>
            <span className="text-zinc-200 font-semibold">28.4 °C</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 pt-1">
          <span>Target Architecture</span>
          <span className="text-zinc-200">ATmega328P (DIP-28)</span>
        </div>
      </div>

      {/* FLOATING TOP-RIGHT: Pin Routing HUD */}
      <div className="absolute top-4 right-4 p-4 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-white/10 shadow-2xl pointer-events-auto space-y-2.5 w-72 text-xs">
        <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
          <div className="flex items-center gap-1.5 text-zinc-300 font-medium">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>PIN ROUTING TELEMETRY</span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400">LIVE</span>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto font-mono text-[11px] scrollbar-thin">
          {[
            { pin: "D13", mode: "OUTPUT", state: pinStates["D13"] ? "HIGH [5V]" : "LOW [0V]", active: !!pinStates["D13"] },
            { pin: "D12", mode: "INPUT", state: pinStates["D12"] ? "HIGH" : "LOW", active: !!pinStates["D12"] },
            { pin: "D11", mode: "PWM", state: `${pwmValues["D11"] ?? 0}/255`, active: (pwmValues["D11"] ?? 0) > 0 },
            { pin: "D9", mode: "PWM", state: `${pwmValues["D9"] ?? 128}/255`, active: (pwmValues["D9"] ?? 128) > 0 },
            { pin: "D2", mode: "INT0", state: pinStates["D2"] ? "TRIGGER" : "IDLE", active: false },
            { pin: "A0", mode: "ADC", state: "512 (2.50V)", active: true },
            { pin: "VCC", mode: "POWER", state: "+5.00V", active: true },
            { pin: "GND", mode: "GROUND", state: "0.00V", active: false },
          ].map((item) => (
            <div
              key={item.pin}
              className="flex items-center justify-between p-1.5 rounded bg-zinc-900/60 border border-white/5"
            >
              <div className="flex items-center gap-2">
                <span
                  title={item.active ? "Active" : "Inactive"}
                  className={`w-1.5 h-1.5 rounded-full ${
                    item.active
                      ? "bg-emerald-400 shadow-[0_0_6px_#10b981]"
                      : "bg-zinc-600"
                  }`}
                />
                <span className="text-zinc-200 font-semibold">{item.pin}</span>
                <span className="text-zinc-400 text-[10px]">{item.mode}</span>
              </div>
              <span
                className={`text-[10px] ${
                  item.active ? "text-cyan-300 font-semibold" : "text-zinc-400"
                }`}
              >
                {item.state}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* FLOATING BOTTOM-CENTER: Camera Perspective Presets */}
      <div role="radiogroup" aria-label="Camera view" className="absolute bottom-6 left-1/2 -translate-x-1/2 p-1 bg-zinc-950/85 backdrop-blur-md rounded-lg border border-white/10 flex items-center gap-1 shadow-2xl z-20">
        <button
          role="radio"
          aria-checked={cameraMode === "iso"}
          title="Isometric 45° view"
          onClick={() => setCameraPreset("iso")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${
            cameraMode === "iso"
              ? "bg-zinc-800 text-cyan-300 font-semibold"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>Isometric 45°</span>
        </button>

        <button
          role="radio"
          aria-checked={cameraMode === "top"}
          title="Top-down planar view"
          onClick={() => setCameraPreset("top")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${
            cameraMode === "top"
              ? "bg-zinc-800 text-cyan-300 font-semibold"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Top-Down (Planar)</span>
        </button>

        <button
          role="radio"
          aria-checked={cameraMode === "front"}
          title="Front elevation view"
          onClick={() => setCameraPreset("front")}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition ${
            cameraMode === "front"
              ? "bg-zinc-800 text-cyan-300 font-semibold"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Front Elevation</span>
        </button>
      </div>
    </div>
  );
};

export default ExploreWorkspace;
