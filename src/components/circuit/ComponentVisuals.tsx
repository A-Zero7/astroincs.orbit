import React from "react";
import type { CircuitComponent } from "../../core/types/circuit";
import { cinematicAudio } from "../../core/audio/cinematicLaunchAudio";
import {
  encodeTm1637Text,
  TM1637_SEGMENT_POLYGONS,
  type Tm1637DisplayData,
} from "../../core/simulation/tm1637Font";

export interface ComponentVisualProps {
  component: CircuitComponent;
  selectedPinId?: string | null | undefined;
  onPinClick: (event: React.MouseEvent, componentId: string, pinId: string) => void;
  registerPinRef?: ((key: string, el: HTMLElement | null) => void) | undefined;
  isGlowing?: boolean | undefined;
  isBurst?: boolean | undefined;
  burstReason?: string | undefined;
  isActive?: boolean | undefined;
  isPressed?: boolean | undefined;
  onButtonToggle?: ((componentId: string, pressed: boolean) => void) | undefined;
  onPropertyChange?: ((componentId: string, key: string, value: string | number | boolean) => void) | undefined;
  activeChannels?: { red?: boolean; green?: boolean; blue?: boolean } | undefined;
  servoAngle?: number | undefined;
  lcdText?: { row1?: string; row2?: string } | undefined;
  tm1637Output?: Tm1637DisplayData | undefined;
  highlightPowerRails?: boolean | undefined;
  showPinLabels?: boolean | undefined;
}

/* =========================================================
   RESISTOR HELPERS (EIA 4-BAND COLOR CODES)
========================================================= */
const COLOR_CODES: Record<number, string> = {
  0: "#0f172a", // Black
  1: "#78350f", // Brown
  2: "#dc2626", // Red
  3: "#ea580c", // Orange
  4: "#ca8a04", // Yellow
  5: "#16a34a", // Green
  6: "#2563eb", // Blue
  7: "#9333ea", // Violet
  8: "#64748b", // Gray
  9: "#f8fafc", // White
};

export function formatResistance(ohms: number): string {
  if (ohms >= 1_000_000) {
    const val = ohms / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)} MΩ`;
  }
  if (ohms >= 1_000) {
    const val = ohms / 1_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1)} kΩ`;
  }
  return `${Math.round(ohms)} Ω`;
}

export function getResistorBands(ohms: number): [string, string, string, string] {
  const clamped = Math.max(1, Math.min(1_000_000, Math.round(ohms)));
  const s = clamped.toString();
  const d1 = parseInt(s[0] ?? "2", 10);
  const d2 = s.length > 1 ? parseInt(s[1] ?? "2", 10) : 0;
  const multiplier = Math.max(0, s.length - 2);
  const band1 = COLOR_CODES[d1] ?? "#dc2626";
  const band2 = COLOR_CODES[d2] ?? "#dc2626";
  const band3 = COLOR_CODES[multiplier] ?? "#78350f";
  const band4 = "#ca8a04"; // Gold 5% tolerance
  return [band1, band2, band3, band4];
}

/* =========================================================
   1. LED COMPONENT (5mm Classic Through-Hole Bulb)
========================================================= */
export function LedVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isGlowing: propIsGlowing = false,
  isBurst = false,
  burstReason,
}: ComponentVisualProps) {
  const isGlowing = propIsGlowing && !isBurst;
  const color = (component.properties["color"] as string) || "red";

  // Trigger semiconductor blowout pop sound on burst edge
  const prevBurstRef = React.useRef(false);
  React.useEffect(() => {
    if (isBurst && !prevBurstRef.current) {
      cinematicAudio.playLedBurstPop();
    }
    prevBurstRef.current = Boolean(isBurst);
  }, [isBurst]);

  const colorMap: Record<string, { off: string; on: string; glow: string }> = {
    red: { off: "#7f1d1d", on: "#ef4444", glow: "rgba(239, 68, 68, 0.9)" },
    green: { off: "#14532d", on: "#22c55e", glow: "rgba(34, 197, 94, 0.9)" },
    blue: { off: "#1e3a8a", on: "#3b82f6", glow: "rgba(59, 130, 246, 0.9)" },
    yellow: { off: "#713f12", on: "#eab308", glow: "rgba(234, 179, 8, 0.9)" },
    white: { off: "#475569", on: "#f8fafc", glow: "rgba(248, 250, 252, 0.9)" },
  };

  const currentTheme = colorMap[color] ?? colorMap["red"]!;
  const displayReason = burstReason || "NO RESISTOR";

  return (
    <div className="orbit-custom-component orbit-led-component">
      <svg viewBox="0 0 100 120" width="100" height="120" style={{ overflow: "visible" }}>
        <defs>
          <filter id={`led-glow-${component.id}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="8" result="blur1" />
            <feGaussianBlur stdDeviation="3" result="blur2" />
            <feMerge>
              <feMergeNode in="blur1" />
              <feMergeNode in="blur2" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Charred Soot Dome Gradient when Burst */}
          <radialGradient id={`soot-grad-${component.id}`} cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#2e2e33" />
            <stop offset="40%" stopColor="#1c1917" />
            <stop offset="80%" stopColor="#0a0a0a" />
            <stop offset="100%" stopColor="#040404" />
          </radialGradient>

          {/* Blown Semiconductor Die / Incandescent Ember Core */}
          <radialGradient id={`ember-core-${component.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#fef08a" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Outer Glow Halo when powered & not burst */}
        {isGlowing && (
          <circle
            cx="50"
            cy="36"
            r="30"
            fill={currentTheme.glow}
            opacity="0.45"
            style={{ filter: "blur(12px)" }}
          />
        )}

        {/* LED Wire Leads (Silver) */}
        <path
          d="M 42,66 L 42,80 L 36,86 L 36,108"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M 58,66 L 58,108"
          fill="none"
          stroke="#94a3b8"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Anode Pin Ring Terminal */}
        <g
          transform="translate(36, 108)"
          onClick={(e) => onPinClick(e, component.id, "anode")}
          style={{ cursor: "crosshair" }}
          aria-label="Anode (+) Long Lead"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "anode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:anode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Cathode Pin Ring Terminal */}
        <g
          transform="translate(58, 108)"
          onClick={(e) => onPinClick(e, component.id, "cathode")}
          style={{ cursor: "crosshair" }}
          aria-label="Cathode (-) Flat Edge"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "cathode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:cathode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* LED Plastic Rim Base (Charred if burst) */}
        <rect
          x="30"
          y="58"
          width="40"
          height="8"
          rx="2"
          fill={isBurst ? "#0f0f11" : isGlowing ? currentTheme.on : currentTheme.off}
          stroke={isBurst ? "#050505" : "#0f172a"}
          strokeWidth="1.2"
        />

        {/* Main LED Dome (Curved top, flat cathode notch on right; Charred soot gradient if burst) */}
        <path
          d="M 32,58 L 32,36 A 18,18 0 0,1 68,36 L 68,58 Z"
          fill={isBurst ? `url(#soot-grad-${component.id})` : isGlowing ? currentTheme.on : currentTheme.off}
          stroke={isBurst ? "#050505" : "#1e293b"}
          strokeWidth="1.5"
          filter={isGlowing ? `url(#led-glow-${component.id})` : undefined}
        />

        {/* Internal Anvil & Post details (hidden when burst) */}
        {!isBurst && (
          <>
            <path d="M 42,56 L 42,42 L 48,36" stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.4" />
            <path d="M 58,56 L 58,40 L 52,36" stroke="#ffffff" strokeWidth="1.8" fill="none" opacity="0.6" />
          </>
        )}

        {/* Specular Highlight on Dome */}
        <ellipse
          cx="43"
          cy="28"
          rx="5"
          ry="10"
          fill="#ffffff"
          opacity={isBurst ? 0.04 : isGlowing ? 0.85 : 0.35}
          transform="rotate(-15, 43, 28)"
        />

        {/* =========================================================
            BURST ANIMATION: Expanding Shockwaves, Fractures, Sparks & Smoke
        ========================================================= */}
        {isBurst && (
          <g>
            {/* Blown Semiconductor Die / Incandescent Molten Core */}
            <circle cx="48" cy="42" r="7" fill={`url(#ember-core-${component.id})`}>
              <animate attributeName="r" values="5;8;5" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.95;0.6;0.95" dur="0.5s" repeatCount="indefinite" />
            </circle>

            {/* Jagged Thermal Stress Fractures */}
            <path
              d="M 44,28 L 48,36 L 43,44 L 51,48 L 47,56 L 53,58 M 48,36 L 57,39 L 61,35 M 43,44 L 37,48"
              fill="none"
              stroke="#dc2626"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 44,28 L 48,36 L 43,44 L 51,48 L 47,56 M 48,36 L 57,39"
              fill="none"
              stroke="#fef08a"
              strokeWidth="0.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <animate attributeName="opacity" values="1;0.3;0.9;0.2;1" dur="0.28s" repeatCount="indefinite" />
            </path>

            {/* Dual Expanding Shockwaves */}
            <circle cx="50" cy="42" r="12" fill="none" stroke="#f97316">
              <animate attributeName="r" values="8;44" dur="0.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="0.8s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.6;0.3" dur="0.8s" repeatCount="indefinite" />
            </circle>
            <circle cx="50" cy="42" r="10" fill="none" stroke="#ef4444">
              <animate attributeName="r" values="6;50" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.75;0" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2;0.2" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
            </circle>

            {/* 8-Directional Radiating Sparks */}
            <line x1="50" y1="24" x2="50" y2="10" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round">
              <animate attributeName="y2" values="22;8;22" dur="0.35s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0.2;1" dur="0.35s" repeatCount="indefinite" />
            </line>
            <line x1="58" y1="28" x2="72" y2="16" stroke="#f97316" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.3s" repeatCount="indefinite" />
            </line>
            <line x1="64" y1="42" x2="78" y2="42" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.26s" repeatCount="indefinite" />
            </line>
            <line x1="58" y1="52" x2="72" y2="64" stroke="#f97316" strokeWidth="1.4" strokeLinecap="round">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.34s" repeatCount="indefinite" />
            </line>
            <line x1="40" y1="52" x2="26" y2="64" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.2;1" dur="0.29s" repeatCount="indefinite" />
            </line>
            <line x1="34" y1="42" x2="20" y2="42" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="0.25s" repeatCount="indefinite" />
            </line>
            <line x1="42" y1="28" x2="28" y2="16" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.1;1" dur="0.32s" repeatCount="indefinite" />
            </line>

            {/* Flying Shrapnel Particles */}
            <circle cx="34" cy="22" r="1.5" fill="#fef08a">
              <animate attributeName="cx" values="46;22" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="cy" values="36;12" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0" dur="0.5s" repeatCount="indefinite" />
            </circle>
            <circle cx="62" cy="22" r="1.5" fill="#f97316">
              <animate attributeName="cx" values="52;74" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
              <animate attributeName="cy" values="36;14" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
            </circle>

            {/* Billowing Multi-Plume Rising Smoke Clouds */}
            <circle cx="47" cy="28" r="4" fill="#64748b">
              <animate attributeName="cy" values="30;0" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="cx" values="47;40" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="r" values="3.5;11" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0" dur="1.3s" repeatCount="indefinite" />
            </circle>
            <circle cx="53" cy="28" r="3.5" fill="#475569">
              <animate attributeName="cy" values="32;2" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="cx" values="53;60" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="r" values="3;10" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.75;0" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
            </circle>
            <circle cx="50" cy="30" r="3" fill="#334155">
              <animate attributeName="cy" values="33;6" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="cx" values="50;48" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="r" values="2.5;8" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.7;0" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
            </circle>

            {/* Industrial Diagnostic Hazard Badge */}
            <g transform="translate(50, -4)">
              <rect x="-44" y="-8" width="88" height="15" rx="3" fill="#0b101b" stroke="#ef4444" strokeWidth="1" />
              <circle cx="-35" cy="-0.5" r="2.2" fill="#ef4444">
                <animate attributeName="opacity" values="1;0.2;1" dur="0.8s" repeatCount="indefinite" />
              </circle>
              <text x="-29" y="3" fill="#ef4444" fontSize="6.5" fontWeight="bold" fontFamily="monospace">BURST</text>
              <text x="-2" y="3" fill="#94a3b8" fontSize="5.5" fontWeight="bold" fontFamily="monospace">· {displayReason}</text>
            </g>
          </g>
        )}

        {/* Polarity Labels */}
        <text x="36" y="118" fill="#94a3b8" fontSize="7" fontFamily="sans-serif" textAnchor="middle">+</text>
        <text x="58" y="118" fill="#94a3b8" fontSize="7" fontFamily="sans-serif" textAnchor="middle">-</text>
      </svg>
    </div>
  );
}

/* =========================================================
   2. RESISTOR COMPONENT (Improved with Dynamic EIA Bands)
========================================================= */
export function ResistorVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const rawResistance = component.properties["resistance"];
  let resistance = 220;
  if (typeof rawResistance === "number") {
    resistance = rawResistance;
  } else if (typeof rawResistance === "string") {
    const s = rawResistance.toLowerCase().trim();
    if (s.endsWith("m") || s.endsWith("mω") || s.endsWith("meg")) resistance = parseFloat(s) * 1_000_000;
    else if (s.endsWith("k") || s.endsWith("kω")) resistance = parseFloat(s) * 1_000;
    else resistance = parseFloat(s) || 220;
  }
  const [band1, band2, band3, band4] = getResistorBands(resistance);

  return (
    <div className="orbit-custom-component orbit-resistor-component">
      <svg viewBox="0 0 130 50" width="130" height="50">
        {/* Active Current Flow Aura */}
        {isActive && (
          <path
            d="M 33,14 C 42,14 43,18 48,18 L 82,18 C 87,18 88,14 97,14 L 97,36 C 88,36 87,32 82,32 L 48,32 C 43,32 42,36 33,36 Z"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
            opacity="0.45"
            style={{ filter: "blur(4px)" }}
          >
            <animate attributeName="opacity" values="0.25;0.65;0.25" dur="1s" repeatCount="indefinite" />
          </path>
        )}

        {/* Metal Wire Leads */}
        <line x1="10" y1="25" x2="35" y2="25" stroke={isActive ? "#cbd5e1" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />
        <line x1="95" y1="25" x2="120" y2="25" stroke={isActive ? "#cbd5e1" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />

        {/* Pin 1 Terminal */}
        <g
          transform="translate(10, 25)"
          onClick={(e) => onPinClick(e, component.id, "pin1")}
          style={{ cursor: "crosshair" }}
          aria-label="Resistor Pin 1"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "pin1" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:pin1`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Pin 2 Terminal */}
        <g
          transform="translate(120, 25)"
          onClick={(e) => onPinClick(e, component.id, "pin2")}
          style={{ cursor: "crosshair" }}
          aria-label="Resistor Pin 2"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "pin2" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:pin2`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Ceramic Resistor Body (Dumbbell shape) */}
        <path
          d="M 35,16 C 42,16 43,19 48,19 L 82,19 C 87,19 88,16 95,16 L 95,34 C 88,34 87,31 82,31 L 48,31 C 43,31 42,34 35,34 Z"
          fill="#d4b996"
          stroke="#a38259"
          strokeWidth="1.2"
        />

        {/* 4 Dynamic Color Code Bands */}
        <rect x="42" y="16.5" width="4" height="17" fill={band1} />
        <rect x="52" y="19" width="4" height="12" fill={band2} />
        <rect x="62" y="19" width="4" height="12" fill={band3} />
        <rect x="85" y="16.5" width="4" height="17" fill={band4} />
      </svg>
    </div>
  );
}

/* =========================================================
   3. PUSH BUTTON COMPONENT (4-Terminal Tactile Switch: 1a, 1b, 2a, 2b)
========================================================= */
export function PushButtonVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isPressed = false,
  onButtonToggle,
}: ComponentVisualProps) {
  const terminals = [
    { id: "pin1a", legacyId: "pin1", label: "Terminal 1a (Top-Left)", x: 10, y: 30 },
    { id: "pin1b", label: "Terminal 1b (Bottom-Left)", x: 10, y: 60 },
    { id: "pin2a", legacyId: "pin2", label: "Terminal 2a (Top-Right)", x: 80, y: 30 },
    { id: "pin2b", label: "Terminal 2b (Bottom-Right)", x: 80, y: 60 },
  ];

  return (
    <div className="orbit-custom-component orbit-button-component">
      <svg viewBox="0 0 90 90" width="90" height="90">
        {/* Silver Terminal Legs */}
        <line x1="10" y1="30" x2="22" y2="30" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
        <line x1="10" y1="60" x2="22" y2="60" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
        <line x1="68" y1="30" x2="80" y2="30" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
        <line x1="68" y1="60" x2="80" y2="60" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />

        {/* 4 Corner Terminals: 1a, 1b (internally tied), 2a, 2b (internally tied) */}
        {terminals.map((term) => {
          const isSelected = selectedPinId === term.id || (term.legacyId && selectedPinId === term.legacyId);
          return (
            <g
              key={term.id}
              transform={`translate(${term.x}, ${term.y})`}
              onClick={(e) => onPinClick(e, component.id, term.id)}
              style={{ cursor: "crosshair" }}
              aria-label={term.label}
            >
              <circle cx="0" cy="0" r="8" fill="transparent" />
              <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="2" fill="#0f172a" />
              {isSelected && (
                <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
              )}
              <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
                <div
                  ref={(el) => {
                    registerPinRef?.(`${component.id}:${term.id}`, el);
                    if (term.legacyId) {
                      registerPinRef?.(`${component.id}:${term.legacyId}`, el);
                    }
                  }}
                  style={{ width: 10, height: 10 }}
                />
              </foreignObject>
            </g>
          );
        })}

        {/* Metal Plate Base */}
        <rect x="20" y="20" width="50" height="50" rx="4" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
        <rect x="23" y="23" width="44" height="44" rx="3" fill="#cbd5e1" />
        {/* 4 Corner Rivets */}
        <circle cx="26" cy="26" r="2" fill="#64748b" />
        <circle cx="64" cy="26" r="2" fill="#64748b" />
        <circle cx="26" cy="64" r="2" fill="#64748b" />
        <circle cx="64" cy="64" r="2" fill="#64748b" />

        {/* Interactive Center Black Actuator Button */}
        <g
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            onButtonToggle?.(component.id, !isPressed);
          }}
        >
          <circle
            cx="45"
            cy="45"
            r={isPressed ? "13" : "15"}
            fill={isPressed ? "#0f172a" : "#181e26"}
            stroke={isPressed ? "#38bdf8" : "#0f172a"}
            strokeWidth={isPressed ? "2" : "1.5"}
            style={{ transition: "all 0.1s ease" }}
          />
          <circle
            cx="45"
            cy="45"
            r={isPressed ? "8.5" : "10"}
            fill={isPressed ? "#1e293b" : "#242e3d"}
            style={{ transition: "all 0.1s ease" }}
          />
        </g>
      </svg>
    </div>
  );
}

/* =========================================================
   4. ULTRASONIC SENSOR COMPONENT (HC-SR04)
========================================================= */
export function UltrasonicVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
  onPropertyChange,
}: ComponentVisualProps) {
  const distance = (component.properties["distance"] as number) ?? 50;

  return (
    <div className="orbit-custom-component orbit-ultrasonic-component">
      <svg viewBox="0 0 160 100" width="160" height="100">
        {/* Animated Directional Ultrasonic Chirp & Echo Waves */}
        {isActive && (
          <g stroke="#38bdf8" fill="none">
            {/* Outgoing Pulses from Transmitter (T) at (48, 45) */}
            <circle cx="48" cy="45" r="22">
              <animate attributeName="r" values="16;44" dur="1.0s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.95;0" dur="1.0s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.2;0.5" dur="1.0s" repeatCount="indefinite" />
            </circle>
            <circle cx="48" cy="45" r="30">
              <animate attributeName="r" values="16;44" dur="1.0s" begin="0.33s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.95;0" dur="1.0s" begin="0.33s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.2;0.5" dur="1.0s" begin="0.33s" repeatCount="indefinite" />
            </circle>
            {/* Returning Echo Ripples toward Receiver (R) at (112, 45) */}
            <circle cx="112" cy="45" r="24">
              <animate attributeName="r" values="44;16" dur="1.0s" begin="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0;0.8" dur="1.0s" begin="0.5s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="0.5;2.0" dur="1.0s" begin="0.5s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {/* HC-SR04 Blue PCB Body */}
        <rect x="15" y="15" width="130" height="60" rx="4" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />
        <circle cx="22" cy="22" r="3" fill="#080b10" />
        <circle cx="138" cy="22" r="3" fill="#080b10" />
        <circle cx="22" cy="68" r="3" fill="#080b10" />
        <circle cx="138" cy="68" r="3" fill="#080b10" />

        {/* Dual Aluminum Transducer Cans (T and R) - Clickable to adjust target distance */}
        <g
          style={{ cursor: "pointer" }}
          aria-label={`Target Distance: ${distance} cm (Click to adjust target distance)`}
          onClick={(e) => {
            e.stopPropagation();
            const presets = [15, 32, 50, 100, 200, 350];
            const idx = presets.findIndex((p) => p > distance);
            const next = idx >= 0 ? presets[idx]! : presets[0]!;
            onPropertyChange?.(component.id, "distance", next);
          }}
        >
          <g transform="translate(48, 45)">
            <circle cx="0" cy="0" r="22" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="18" fill="#1e293b" />
            <circle cx="0" cy="0" r="16" fill="none" stroke="#475569" strokeWidth="0.8" strokeDasharray="2 2" />
            <text x="0" y="3" fill="#94a3b8" fontSize="10" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">
              T
            </text>
          </g>

          <g transform="translate(112, 45)">
            <circle cx="0" cy="0" r="22" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
            <circle cx="0" cy="0" r="18" fill="#1e293b" />
            <circle cx="0" cy="0" r="16" fill="none" stroke="#475569" strokeWidth="0.8" strokeDasharray="2 2" />
            <text x="0" y="3" fill="#94a3b8" fontSize="10" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">
              R
            </text>
          </g>
        </g>

        <text x="80" y="28" fill="#e0f2fe" fontSize="7" fontFamily="sans-serif" fontWeight="700" textAnchor="middle">
          HC-SR04
        </text>
        <text x="80" y="58" fill="#fef08a" fontSize="6.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
          {distance}cm
        </text>

        {/* 4 Gold Header Pins: VCC, TRIG, ECHO, GND */}
        {[
          { id: "vcc", label: "VCC", x: 62 },
          { id: "trig", label: "TRIG", x: 74 },
          { id: "echo", label: "ECHO", x: 86 },
          { id: "gnd", label: "GND", x: 98 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 75)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.label} Pin`}
          >
            <rect x="-2" y="0" width="4" height="12" fill="#eab308" stroke="#a16207" strokeWidth="0.8" rx="0.5" />
            <circle cx="0" cy="12" r="3.5" fill="#ca8a04" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="12" r="6.5" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <text x="0" y="-3" fill="#ffffff" fontSize="5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {pin.label}
            </text>
            <foreignObject x="-5" y="7" width="10" height="10" pointerEvents="none">
              <div
                ref={(el) => {
                  registerPinRef?.(`${component.id}:${pin.id}`, el);
                  if (pin.id === "trig") {
                    registerPinRef?.(`${component.id}:trigger`, el);
                  }
                }}
                style={{ width: 10, height: 10 }}
              />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   5. SERVO MOTOR COMPONENT (SG90 Micro Servo)
========================================================= */
export function ServoVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
  servoAngle,
}: ComponentVisualProps) {
  const propAngle = (component.properties["angle"] as number) ?? 90;
  const currentAngle = servoAngle !== undefined ? servoAngle : propAngle;
  // Map 0..180 deg to -90..+90 deg SVG horn rotation
  const hornRotation = Math.max(-90, Math.min(90, currentAngle - 90));
  const isFreeSweeping = isActive && servoAngle === undefined;

  return (
    <div className="orbit-custom-component orbit-servo-component">
      <svg viewBox="0 0 130 120" width="130" height="120">
        <rect x="25" y="30" width="80" height="55" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
        <rect x="15" y="42" width="100" height="12" rx="2" fill="#1d4ed8" stroke="#1e40af" strokeWidth="1" />
        <circle cx="20" cy="48" r="3" fill="#0f172a" />
        <circle cx="110" cy="48" r="3" fill="#0f172a" />

        <rect x="35" y="20" width="30" height="12" rx="2" fill="#1d4ed8" />
        <circle cx="50" cy="24" r="10" fill="#ffffff" stroke="#94a3b8" strokeWidth="1" />

        {/* Axle Anchor at (50, 24) — Horn rotates around axle */}
        <g transform="translate(50, 24)">
          <g
            style={{
              transformOrigin: "0px 0px",
              ...(isFreeSweeping
                ? {}
                : {
                    transform: `rotate(${hornRotation}deg)`,
                    transition: "transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)",
                  }),
            }}
          >
            {isFreeSweeping && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="-65 0 0; 65 0 0; -65 0 0"
                dur="1.8s"
                repeatCount="indefinite"
              />
            )}
            <path
              d="M -26,-3 L -26,3 L -8,5.5 L -8,8 A 8,8 0 0,0 8,8 L 8,5.5 L 26,3 L 26,-3 L 8,-5.5 L 8,-8 A 8,8 0 0,0 -8,-8 L -8,-5.5 Z"
              fill="#f8fafc"
              stroke="#cbd5e1"
              strokeWidth="1.2"
            />
            <circle cx="0" cy="0" r="8" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
            <circle cx="0" cy="0" r="5" fill="#3b82f6" />
            <circle cx="0" cy="0" r="2.2" fill="#0f172a" stroke="#cbd5e1" strokeWidth="0.8" />
            <circle cx="-20" cy="0" r="1.5" fill="#64748b" />
            <circle cx="-13" cy="0" r="1.5" fill="#64748b" />
            <circle cx="13" cy="0" r="1.5" fill="#64748b" />
            <circle cx="20" cy="0" r="1.5" fill="#64748b" />
          </g>
        </g>

        <text x="65" y="62" fill="#ffffff" fontSize="8" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">
          SG90 Micro Servo
        </text>
        <text x="65" y="74" fill="#bfdbfe" fontSize="6.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
          {isFreeSweeping ? "SWEEP" : `${Math.round(currentAngle)}°`}
        </text>

        {[
          { id: "gnd", label: "GND", color: "#78350f", x: 45 },
          { id: "vcc", label: "VCC", color: "#dc2626", x: 65 },
          { id: "signal", label: "SIG", color: "#f97316", x: 85 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 90)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.label} Wire`}
          >
            <rect x="-3" y="-5" width="6" height="15" fill={pin.color} rx="1" />
            <circle cx="0" cy="15" r="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
            <circle cx="0" cy="15" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="15" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <text x="0" y="27" fill="#94a3b8" fontSize="6.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {pin.label}
            </text>
            <foreignObject x="-5" y="10" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   6. BUZZER COMPONENT (Piezo Audio Sounder)
========================================================= */
export function BuzzerVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  return (
    <div className="orbit-custom-component orbit-buzzer-component">
      <svg viewBox="0 0 100 100" width="100" height="100">
        {/* Concentric Expanding Acoustic Sound Waves */}
        {isActive && (
          <g stroke="#38bdf8" fill="none">
            <circle cx="50" cy="45" r="16">
              <animate attributeName="r" values="14;48" dur="0.9s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="0.9s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.4;0.4" dur="0.9s" repeatCount="indefinite" />
            </circle>
            <circle cx="50" cy="45" r="24">
              <animate attributeName="r" values="14;48" dur="0.9s" begin="0.3s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="0.9s" begin="0.3s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.4;0.4" dur="0.9s" begin="0.3s" repeatCount="indefinite" />
            </circle>
            <circle cx="50" cy="45" r="32">
              <animate attributeName="r" values="14;48" dur="0.9s" begin="0.6s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="0.9s" begin="0.6s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.4;0.4" dur="0.9s" begin="0.6s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        <circle cx="50" cy="45" r="32" fill="#181f2a" stroke="#2d3748" strokeWidth="2" />
        <circle cx="50" cy="45" r="28" fill="#111827" stroke="#1f2937" strokeWidth="1" />
        <circle cx="50" cy="45" r="8" fill="#080b10" stroke="#374151" strokeWidth="1" />

        {/* High-frequency acoustic diaphragm pulsation */}
        {isActive && (
          <circle cx="50" cy="45" r="5" fill="#38bdf8" opacity="0.8">
            <animate attributeName="r" values="3;6;3" dur="0.12s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.3;0.9;0.3" dur="0.12s" repeatCount="indefinite" />
          </circle>
        )}

        <text x="32" y="36" fill="#ef4444" fontSize="13" fontFamily="sans-serif" fontWeight="800">
          +
        </text>

        {[
          { id: "positive", label: "+", x: 38 },
          { id: "negative", label: "-", x: 62 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 78)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={pin.label === "+" ? "Positive (+)" : "Negative (-)"}
          >
            <line x1="0" y1="-8" x2="0" y2="8" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="0" cy="8" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="8" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="8" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="3" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   7. BREADBOARD COMPONENT (Half-Size 30-Column Solderless Breadboard)
========================================================= */
export function BreadboardVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  highlightPowerRails = true,
  showPinLabels = true,
}: ComponentVisualProps) {
  const isSplit = component.properties["rails"] === "split";
  const cols = Array.from({ length: 30 }, (_, i) => i + 1);
  const topRows: Array<{ row: string; y: number }> = [
    { row: "j", y: 70 },
    { row: "i", y: 84 },
    { row: "h", y: 98 },
    { row: "g", y: 112 },
    { row: "f", y: 126 },
  ];
  const botRows: Array<{ row: string; y: number }> = [
    { row: "e", y: 152 },
    { row: "d", y: 168 },
    { row: "c", y: 182 },
    { row: "b", y: 196 },
    { row: "a", y: 210 },
  ];

  // Helper to render an individual circular tie-point / rail hole
  const renderSocket = (
    hx: number,
    hy: number,
    pinId: string,
    aliases: string[],
    tooltip: string
  ) => {
    const isSelected =
      selectedPinId === pinId ||
      aliases.some((a) => selectedPinId === a);

    return (
      <g
        key={pinId}
        transform={`translate(${hx}, ${hy})`}
        onClick={(e) => onPinClick(e, component.id, pinId)}
        style={{ cursor: "crosshair" }}
        aria-label={tooltip}
      >
        {/* Invisible hit area for effortless clicking without misclicking */}
        <circle cx="0" cy="0" r="6" fill="transparent" />

        {/* Outer socket bezel ring */}
        <circle
          cx="0"
          cy="0"
          r="2.6"
          fill="#cbd5e1"
          stroke="#94a3b8"
          strokeWidth="0.5"
        />

        {/* Inner socket hole core */}
        <circle
          cx="0"
          cy="0"
          r="1.6"
          fill={isSelected ? "#38bdf8" : "#1e293b"}
        />

        {/* Selected cyan focus ring */}
        {isSelected && (
          <circle
            cx="0"
            cy="0"
            r="4.2"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.6"
            className="orbit-pin-selected-glow"
          />
        )}

        {/* Hidden registration node for wire endpoints */}
        <foreignObject x="-3" y="-3" width="6" height="6" pointerEvents="none">
          <div
            ref={(el) => {
              registerPinRef?.(`${component.id}:${pinId}`, el);
              aliases.forEach((alias) => {
                registerPinRef?.(`${component.id}:${alias}`, el);
              });
            }}
            style={{ width: 6, height: 6 }}
          />
        </foreignObject>
      </g>
    );
  };

  return (
    <div
      className="orbit-custom-component orbit-breadboard-component"
      style={{ userSelect: "none" }}
    >
      <svg viewBox="0 0 528 274" width="528" height="274">
        {/* Breadboard Outer Chassis */}
        <rect
          x="4"
          y="4"
          width="520"
          height="266"
          rx="6"
          fill="#e5e7eb"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />
        <rect
          x="7"
          y="7"
          width="514"
          height="260"
          rx="5"
          fill="#f1f3f5"
          stroke="#e2e8f0"
          strokeWidth="0.8"
        />

        {/* Central Divider Trough separating Row f and Row e */}
        <rect
          x="16"
          y="134"
          width="496"
          height="11"
          rx="2"
          fill="#d1d5db"
          stroke="#cbd5e1"
          strokeWidth="0.8"
        />

        {/* Luminous Power Rail Highlighting */}
        {highlightPowerRails && (
          <g className="orbit-power-rail-glow">
            <rect x="26" y="8" width="476" height="10" rx="3" fill="#3b82f6" fillOpacity="0.25" />
            <rect x="26" y="36" width="476" height="10" rx="3" fill="#ef4444" fillOpacity="0.25" />
            <rect x="26" y="228" width="476" height="10" rx="3" fill="#3b82f6" fillOpacity="0.25" />
            <rect x="26" y="256" width="476" height="10" rx="3" fill="#ef4444" fillOpacity="0.25" />
          </g>
        )}

        {/* Top Power Rail Lines: Ground (-) and 5V (+) */}
        {isSplit ? (
          <>
            <line x1="28" y1="13" x2="254" y2="13" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="274" y1="13" x2="500" y2="13" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="28" y1="41" x2="254" y2="41" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
            <line x1="274" y1="41" x2="500" y2="41" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
            <line x1="264" y1="9" x2="264" y2="45" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
          </>
        ) : (
          <>
            <line x1="28" y1="13" x2="500" y2="13" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="28" y1="41" x2="500" y2="41" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
          </>
        )}

        {/* Top Rail Labels (- and + on both left and right edges) */}
        <text x="18" y="23" fill="#3b82f6" fontSize="12" fontWeight="800" textAnchor="middle">-</text>
        <text x="18" y="38" fill="#ef4444" fontSize="11" fontWeight="800" textAnchor="middle">+</text>
        <text x="510" y="23" fill="#3b82f6" fontSize="12" fontWeight="800" textAnchor="middle">-</text>
        <text x="510" y="38" fill="#ef4444" fontSize="11" fontWeight="800" textAnchor="middle">+</text>

        {/* Bottom Power Rail Lines: Ground (-) and 5V (+) */}
        {isSplit ? (
          <>
            <line x1="28" y1="233" x2="254" y2="233" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="274" y1="233" x2="500" y2="233" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="28" y1="261" x2="254" y2="261" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
            <line x1="274" y1="261" x2="500" y2="261" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
            <line x1="264" y1="229" x2="264" y2="265" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 2" />
          </>
        ) : (
          <>
            <line x1="28" y1="233" x2="500" y2="233" stroke="#3b82f6" strokeWidth="1.2" opacity="0.85" />
            <line x1="28" y1="261" x2="500" y2="261" stroke="#ef4444" strokeWidth="1.2" opacity="0.85" />
          </>
        )}

        {/* Bottom Rail Labels (- and + on both left and right edges) */}
        <text x="18" y="243" fill="#3b82f6" fontSize="12" fontWeight="800" textAnchor="middle">-</text>
        <text x="18" y="258" fill="#ef4444" fontSize="11" fontWeight="800" textAnchor="middle">+</text>
        <text x="510" y="243" fill="#3b82f6" fontSize="12" fontWeight="800" textAnchor="middle">-</text>
        <text x="510" y="258" fill="#ef4444" fontSize="11" fontWeight="800" textAnchor="middle">+</text>

        {/* Row Letter Labels on Left & Right Margins (j, i, h, g, f and e, d, c, b, a) */}
        {showPinLabels && topRows.map(({ row, y }) => (
          <g key={`lbl-top-${row}`}>
            <text x="24" y={y + 3} fill="#64748b" fontSize="7.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {row}
            </text>
            <text x="504" y={y + 3} fill="#64748b" fontSize="7.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {row}
            </text>
          </g>
        ))}
        {showPinLabels && botRows.map(({ row, y }) => (
          <g key={`lbl-bot-${row}`}>
            <text x="24" y={y + 3} fill="#64748b" fontSize="7.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {row}
            </text>
            <text x="504" y={y + 3} fill="#64748b" fontSize="7.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {row}
            </text>
          </g>
        ))}

        {/* 30 Columns of Holes and Numbers */}
        {cols.map((col) => {
          const colX = 46 + (col - 1) * 15;
          const topPosId = `top_pos_${col}`;
          const topNegId = `top_neg_${col}`;
          const botPosId = `bot_pos_${col}`;
          const botNegId = `bot_neg_${col}`;

          const topPosAliases = col === 1 ? ["top_pwr_pos", "rail_top_pos"] : [];
          const topNegAliases = col === 1 ? ["top_pwr_neg", "rail_top_neg"] : [];
          const botPosAliases = col === 1 ? ["bot_pwr_pos", "rail_bot_pos"] : [];
          const botNegAliases = col === 1 ? ["bot_pwr_neg", "rail_bot_neg"] : [];

          return (
            <g key={`col-${col}`}>
              {/* Column Index Number Above Row J */}
              {showPinLabels && (
                <text
                  x={colX}
                  y="56"
                  fill="#64748b"
                  fontSize="6"
                  fontFamily="monospace"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {col}
                </text>
              )}

              {/* Column Index Number Below Row A */}
              {showPinLabels && (
                <text
                  x={colX}
                  y="222"
                  fill="#64748b"
                  fontSize="6"
                  fontFamily="monospace"
                  fontWeight="600"
                  textAnchor="middle"
                >
                  {col}
                </text>
              )}

              {/* Top Rail Negative (-) Hole */}
              {renderSocket(
                colX,
                19,
                topNegId,
                topNegAliases,
                `Top Ground Rail (-) Hole ${col}`
              )}

              {/* Top Rail Positive (+) Hole */}
              {renderSocket(
                colX,
                35,
                topPosId,
                topPosAliases,
                `Top Power Rail (+) Hole ${col}`
              )}

              {/* Middle Top Terminal Section: Rows j, i, h, g, f */}
              {topRows.map(({ row, y }) => {
                const holeId = `${row}${col}`;
                const upperHoleId = `${row.toUpperCase()}${col}`;
                const aliases = [upperHoleId];
                if (row === "h") {
                  aliases.push(`col_${col}_top`);
                }
                return renderSocket(
                  colX,
                  y,
                  holeId,
                  aliases,
                  `Tie-Point ${row.toUpperCase()}${col} (Connected along column ${col})`
                );
              })}

              {/* Middle Bottom Terminal Section: Rows e, d, c, b, a */}
              {botRows.map(({ row, y }) => {
                const holeId = `${row}${col}`;
                const upperHoleId = `${row.toUpperCase()}${col}`;
                const aliases = [upperHoleId];
                if (row === "c") {
                  aliases.push(`col_${col}_bot`);
                }
                return renderSocket(
                  colX,
                  y,
                  holeId,
                  aliases,
                  `Tie-Point ${row.toUpperCase()}${col} (Connected along column ${col})`
                );
              })}

              {/* Bottom Rail Negative (-) Hole */}
              {renderSocket(
                colX,
                239,
                botNegId,
                botNegAliases,
                `Bottom Ground Rail (-) Hole ${col}`
              )}

              {/* Bottom Rail Positive (+) Hole */}
              {renderSocket(
                colX,
                255,
                botPosId,
                botPosAliases,
                `Bottom Power Rail (+) Hole ${col}`
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* =========================================================
   8. POTENTIOMETER COMPONENT (10kΩ Rotary)
========================================================= */
export function PotentiometerVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  onPropertyChange,
}: ComponentVisualProps) {
  const position = typeof component.properties["position"] === "number"
    ? component.properties["position"]
    : typeof component.properties["wiperPosition"] === "number"
    ? component.properties["wiperPosition"]
    : 50;
  // Rotation from -135deg (0%) to +135deg (100%)
  const angle = -135 + (position / 100) * 270;

  return (
    <div className="orbit-custom-component orbit-potentiometer-component">
      <svg viewBox="0 0 100 110" width="100" height="110">
        {/* Metal Mounting Plate */}
        <circle cx="50" cy="42" r="34" fill="#0284c7" stroke="#0369a1" strokeWidth="2" />
        <circle cx="50" cy="42" r="30" fill="#0f172a" stroke="#1e293b" strokeWidth="1" />

        {/* Rotary Dial Knob with Smooth Mechanical Rotation */}
        <g
          transform={`translate(50, 42) rotate(${angle})`}
          style={{ cursor: "pointer", transition: "transform 0.24s cubic-bezier(0.4, 0, 0.2, 1)" }}
          onClick={(e) => {
            e.stopPropagation();
            const next = position >= 100 ? 0 : Math.min(100, position + 25);
            onPropertyChange?.(component.id, "position", next);
            onPropertyChange?.(component.id, "wiperPosition", next);
          }}
        >
          <circle cx="0" cy="0" r="24" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="18" fill="#334155" />
          {/* Indicator Notch */}
          <line x1="0" y1="-8" x2="0" y2="-22" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
        </g>

        {/* 3 Terminals: Terminal 1, Wiper, Terminal 2 */}
        {[
          { id: "terminal1", label: "T1", x: 26 },
          { id: "wiper", label: "WIP", x: 50 },
          { id: "terminal2", label: "T2", x: 74 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 92)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={pin.label === "WIP" ? "Wiper Output" : pin.label}
          >
            <line x1="0" y1="-14" x2="0" y2="4" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="0" cy="4" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="4" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="4" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <text x="0" y="14" fill="#94a3b8" fontSize="6.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {pin.label}
            </text>
            <foreignObject x="-5" y="-1" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   9. CAPACITOR COMPONENT (Electrolytic / Polarized)
========================================================= */
export function CapacitorVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const capacitance = (component.properties["capacitance"] as number) ?? 100;
  const unit = (component.properties["unit"] as string) || "μF";

  return (
    <div className="orbit-custom-component orbit-capacitor-component">
      <svg viewBox="0 0 90 90" width="90" height="90">
        {/* Active Electrostatic Charge Aura */}
        {isActive && (
          <ellipse
            cx="45"
            cy="14"
            rx="27"
            ry="6"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
            opacity="0.8"
          >
            <animate attributeName="opacity" values="0.3;0.85;0.3" dur="1.2s" repeatCount="indefinite" />
            <animate attributeName="stroke-width" values="1;2.5;1" dur="1.2s" repeatCount="indefinite" />
          </ellipse>
        )}

        {/* Metal Leads */}
        <line x1="32" y1="52" x2="32" y2="80" stroke={isActive ? "#cbd5e1" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />
        <line x1="58" y1="52" x2="58" y2="80" stroke={isActive ? "#cbd5e1" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />

        {/* Anode (+) Pin */}
        <g
          transform="translate(32, 80)"
          onClick={(e) => onPinClick(e, component.id, "anode")}
          style={{ cursor: "crosshair" }}
          aria-label="Anode (+) Long Lead"
        >
          <circle cx="0" cy="0" r="7" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "anode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:anode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Cathode (-) Pin */}
        <g
          transform="translate(58, 80)"
          onClick={(e) => onPinClick(e, component.id, "cathode")}
          style={{ cursor: "crosshair" }}
          aria-label="Cathode (-) Negative Stripe"
        >
          <circle cx="0" cy="0" r="7" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "cathode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:cathode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Cylindrical Aluminum Body */}
        <rect x="20" y="14" width="50" height="42" rx="4" fill="#0f172a" stroke="#1e293b" strokeWidth="1.5" />
        {/* Negative Stripe on Cathode Side */}
        <rect x="52" y="14" width="18" height="42" fill="#e2e8f0" rx="2" />
        <text x="61" y="38" fill="#0f172a" fontSize="12" fontWeight="900" textAnchor="middle">-</text>
        {/* Top Vent Indent */}
        <ellipse cx="45" cy="14" rx="25" ry="4" fill="#334155" stroke="#475569" strokeWidth="1" />
        <text x="35" y="38" fill="#38bdf8" fontSize="8" fontFamily="monospace" fontWeight="700">{capacitance}{unit}</text>
      </svg>
    </div>
  );
}

/* =========================================================
   10. DIODE COMPONENT (1N4007 Rectifier)
========================================================= */
export function DiodeVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const model = (component.properties["model"] as string) || (component.properties["partModel"] as string) || "1N4007";
  return (
    <div className="orbit-custom-component orbit-diode-component">
      <svg viewBox="0 0 120 44" width="120" height="44">
        {/* Active Forward Conduction Glow */}
        {isActive && (
          <g>
            <rect
              x="33"
              y="10"
              width="54"
              height="24"
              rx="4"
              fill="#22c55e"
              opacity="0.25"
              style={{ filter: "blur(4px)" }}
            />
          </g>
        )}

        {/* Metal Leads */}
        <line x1="10" y1="22" x2="35" y2="22" stroke={isActive ? "#86efac" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />
        <line x1="85" y1="22" x2="110" y2="22" stroke={isActive ? "#86efac" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />

        {/* Anode (+) Terminal */}
        <g
          transform="translate(10, 22)"
          onClick={(e) => onPinClick(e, component.id, "anode")}
          style={{ cursor: "crosshair" }}
          aria-label="Anode (+)"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "anode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:anode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Cathode (-) Terminal */}
        <g
          transform="translate(110, 22)"
          onClick={(e) => onPinClick(e, component.id, "cathode")}
          style={{ cursor: "crosshair" }}
          aria-label="Cathode (-) Banded Edge"
        >
          <circle cx="0" cy="0" r="8" fill="transparent" />
          <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="2" fill="#0f172a" />
          {selectedPinId === "cathode" && (
            <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:cathode`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Black Epoxy Body */}
        <rect x="35" y="12" width="50" height="20" rx="3" fill="#0f172a" stroke={isActive ? "#22c55e" : "#1e293b"} strokeWidth="1.5" />
        {/* Silver Cathode Band */}
        <rect x="74" y="12" width="8" height="20" fill={isActive ? "#bbf7d0" : "#cbd5e1"} rx="1" />
        <text x="54" y="25" fill={isActive ? "#86efac" : "#94a3b8"} fontSize="6.5" fontFamily="monospace" fontWeight="700">{model.toUpperCase()}</text>

        {/* Forward conduction animated pulse */}
        {isActive && (
          <path d="M 44,22 L 50,18 L 50,26 Z M 56,22 L 62,18 L 62,26 Z" fill="#22c55e" opacity="0.9">
            <animate attributeName="opacity" values="0.35;1;0.35" dur="0.8s" repeatCount="indefinite" />
          </path>
        )}
      </svg>
    </div>
  );
}

/* =========================================================
   11. RGB LED COMPONENT
========================================================= */
export function RgbLedVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  activeChannels,
  isBurst = false,
  burstReason,
}: ComponentVisualProps) {
  // Trigger semiconductor blowout pop sound on burst edge
  const prevBurstRef = React.useRef(false);
  React.useEffect(() => {
    if (isBurst && !prevBurstRef.current) {
      cinematicAudio.playLedBurstPop();
    }
    prevBurstRef.current = Boolean(isBurst);
  }, [isBurst]);

  const userR = typeof component.properties["r"] === "number" ? component.properties["r"] : undefined;
  const userG = typeof component.properties["g"] === "number" ? component.properties["g"] : undefined;
  const userB = typeof component.properties["b"] === "number" ? component.properties["b"] : undefined;
  const hasUserRgb = userR !== undefined || userG !== undefined || userB !== undefined;

  const redActive = (activeChannels?.red ?? (hasUserRgb && (userR ?? 0) > 0)) && !isBurst;
  const greenActive = (activeChannels?.green ?? (hasUserRgb && (userG ?? 0) > 0)) && !isBurst;
  const blueActive = (activeChannels?.blue ?? (hasUserRgb && (userB ?? 0) > 0)) && !isBurst;
  const anyActive = (redActive || greenActive || blueActive) && !isBurst;

  // Composite RGB Color
  const rVal = redActive ? (userR !== undefined ? userR : 255) : 30;
  const gVal = greenActive ? (userG !== undefined ? userG : 255) : 30;
  const bVal = blueActive ? (userB !== undefined ? userB : 255) : 30;
  const compositeColor = `rgb(${rVal}, ${gVal}, ${bVal})`;
  const displayReason = burstReason || "NO RESISTOR";

  return (
    <div className="orbit-custom-component orbit-rgb-led-component">
      <svg viewBox="0 0 110 120" width="110" height="120" style={{ overflow: "visible" }}>
        <defs>
          {/* Charred Soot Dome Gradient when Burst */}
          <radialGradient id={`rgb-soot-grad-${component.id}`} cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#2e2e33" />
            <stop offset="40%" stopColor="#1c1917" />
            <stop offset="80%" stopColor="#0a0a0a" />
            <stop offset="100%" stopColor="#040404" />
          </radialGradient>

          {/* Blown Semiconductor Die / Incandescent Ember Core */}
          <radialGradient id={`rgb-ember-core-${component.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#fef08a" stopOpacity="0.95" />
            <stop offset="60%" stopColor="#f97316" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
          </radialGradient>
        </defs>

        {anyActive && (
          <circle
            cx="55"
            cy="36"
            r="32"
            fill={compositeColor}
            opacity="0.5"
            style={{ filter: "blur(12px)" }}
          />
        )}

        {/* 4 Leads: Red, Common, Green, Blue */}
        <line x1="30" y1="64" x2="30" y2="108" stroke="#94a3b8" strokeWidth="2.5" />
        <line x1="46" y1="64" x2="46" y2="114" stroke="#cbd5e1" strokeWidth="3" />
        <line x1="64" y1="64" x2="64" y2="108" stroke="#94a3b8" strokeWidth="2.5" />
        <line x1="80" y1="64" x2="80" y2="108" stroke="#94a3b8" strokeWidth="2.5" />

        {[
          { id: "red", label: "R", x: 30, y: 108 },
          { id: "common", label: "COM", x: 46, y: 114 },
          { id: "green", label: "G", x: 64, y: 108 },
          { id: "blue", label: "B", x: 80, y: 108 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, ${pin.y})`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.label} Pin`}
          >
            <circle cx="0" cy="0" r="7" fill="transparent" />
            <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}

        {/* Clear Plastic Bulb Dome (Charred if burst) */}
        <rect
          x="36"
          y="58"
          width="38"
          height="8"
          rx="2"
          fill={isBurst ? "#0f0f11" : anyActive ? compositeColor : "#334155"}
          stroke={isBurst ? "#050505" : "#1e293b"}
        />
        <path
          d="M 38,58 L 38,36 A 17,17 0 0,1 72,36 L 72,58 Z"
          fill={isBurst ? `url(#rgb-soot-grad-${component.id})` : anyActive ? compositeColor : "#1e293b"}
          stroke={isBurst ? "#050505" : "#334155"}
          strokeWidth="1.5"
          opacity={isBurst ? 1 : anyActive ? 0.95 : 0.6}
        />
        <ellipse cx="48" cy="28" rx="4" ry="8" fill="#ffffff" opacity={isBurst ? 0.04 : 0.4} transform="rotate(-15, 48, 28)" />

        {/* =========================================================
            BURST ANIMATION: Expanding Shockwaves, Fractures, Sparks & Smoke
        ========================================================= */}
        {isBurst && (
          <g>
            {/* Blown Semiconductor Die / Incandescent Molten Core */}
            <circle cx="55" cy="42" r="7" fill={`url(#rgb-ember-core-${component.id})`}>
              <animate attributeName="r" values="5;8;5" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.95;0.6;0.95" dur="0.5s" repeatCount="indefinite" />
            </circle>

            {/* Jagged Thermal Stress Fractures */}
            <path
              d="M 50,28 L 55,36 L 49,44 L 58,48 L 53,56 M 55,36 L 64,39 L 68,34 M 49,44 L 43,48"
              fill="none"
              stroke="#dc2626"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 50,28 L 55,36 L 49,44 L 58,48 L 53,56 M 55,36 L 64,39"
              fill="none"
              stroke="#fef08a"
              strokeWidth="0.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <animate attributeName="opacity" values="1;0.3;0.9;0.2;1" dur="0.28s" repeatCount="indefinite" />
            </path>

            {/* Dual Expanding Shockwaves */}
            <circle cx="55" cy="42" r="12" fill="none" stroke="#f97316">
              <animate attributeName="r" values="8;46" dur="0.8s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="0.8s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2.6;0.3" dur="0.8s" repeatCount="indefinite" />
            </circle>
            <circle cx="55" cy="42" r="10" fill="none" stroke="#ef4444">
              <animate attributeName="r" values="6;52" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.75;0" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2;0.2" dur="0.8s" begin="0.18s" repeatCount="indefinite" />
            </circle>

            {/* Radiating Sparks */}
            <line x1="55" y1="24" x2="55" y2="10" stroke="#fef08a" strokeWidth="1.8" strokeLinecap="round">
              <animate attributeName="y2" values="22;8;22" dur="0.35s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0.2;1" dur="0.35s" repeatCount="indefinite" />
            </line>
            <line x1="63" y1="28" x2="77" y2="16" stroke="#f97316" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.3s" repeatCount="indefinite" />
            </line>
            <line x1="69" y1="42" x2="83" y2="42" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.26s" repeatCount="indefinite" />
            </line>
            <line x1="63" y1="52" x2="77" y2="64" stroke="#f97316" strokeWidth="1.4" strokeLinecap="round">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.34s" repeatCount="indefinite" />
            </line>
            <line x1="47" y1="52" x2="33" y2="64" stroke="#ef4444" strokeWidth="1.4" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.2;1" dur="0.29s" repeatCount="indefinite" />
            </line>
            <line x1="41" y1="42" x2="27" y2="42" stroke="#fbbf24" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="0.25s" repeatCount="indefinite" />
            </line>
            <line x1="47" y1="28" x2="33" y2="16" stroke="#fef08a" strokeWidth="1.6" strokeLinecap="round">
              <animate attributeName="opacity" values="1;0.1;1" dur="0.32s" repeatCount="indefinite" />
            </line>

            {/* Flying Shrapnel Particles */}
            <circle cx="39" cy="22" r="1.5" fill="#fef08a">
              <animate attributeName="cx" values="51;27" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="cy" values="36;12" dur="0.5s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0" dur="0.5s" repeatCount="indefinite" />
            </circle>
            <circle cx="67" cy="22" r="1.5" fill="#f97316">
              <animate attributeName="cx" values="57;79" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
              <animate attributeName="cy" values="36;14" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0" dur="0.55s" begin="0.1s" repeatCount="indefinite" />
            </circle>

            {/* Billowing Multi-Plume Rising Smoke Clouds */}
            <circle cx="52" cy="28" r="4" fill="#64748b">
              <animate attributeName="cy" values="30;0" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="cx" values="52;45" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="r" values="3.5;11" dur="1.3s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.8;0" dur="1.3s" repeatCount="indefinite" />
            </circle>
            <circle cx="58" cy="28" r="3.5" fill="#475569">
              <animate attributeName="cy" values="32;2" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="cx" values="58;65" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="r" values="3;10" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.75;0" dur="1.5s" begin="0.35s" repeatCount="indefinite" />
            </circle>
            <circle cx="55" cy="30" r="3" fill="#334155">
              <animate attributeName="cy" values="33;6" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="cx" values="55;53" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="r" values="2.5;8" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.7;0" dur="1.2s" begin="0.7s" repeatCount="indefinite" />
            </circle>

            {/* Industrial Diagnostic Hazard Badge */}
            <g transform="translate(55, -4)">
              <rect x="-44" y="-8" width="88" height="15" rx="3" fill="#0b101b" stroke="#ef4444" strokeWidth="1" />
              <circle cx="-35" cy="-0.5" r="2.2" fill="#ef4444">
                <animate attributeName="opacity" values="1;0.2;1" dur="0.8s" repeatCount="indefinite" />
              </circle>
              <text x="-29" y="3" fill="#ef4444" fontSize="6.5" fontWeight="bold" fontFamily="monospace">BURST</text>
              <text x="-2" y="3" fill="#94a3b8" fontSize="5.5" fontWeight="bold" fontFamily="monospace">· {displayReason}</text>
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

/* =========================================================
   12. SLIDE SWITCH COMPONENT (SPDT)
========================================================= */
export function SlideSwitchVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  onPropertyChange,
}: ComponentVisualProps) {
  const state = String(component.properties["state"] || "left").toLowerCase();
  const isRight = state === "right" || state === "on" || state === "terminal2";

  return (
    <div className="orbit-custom-component orbit-switch-component">
      <svg viewBox="0 0 90 70" width="90" height="70">
        {/* Metal Body */}
        <rect x="15" y="15" width="60" height="26" rx="3" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.5" />
        <rect x="20" y="20" width="50" height="16" rx="2" fill="#94a3b8" />

        {/* Interactive Slider Knob with Smooth Mechanical Slide Animation */}
        <g
          transform={`translate(${isRight ? 26 : 0}, 0)`}
          style={{ cursor: "pointer", transition: "transform 0.18s cubic-bezier(0.4, 0, 0.2, 1)" }}
          onClick={(e) => {
            e.stopPropagation();
            onPropertyChange?.(component.id, "state", isRight ? "left" : "right");
          }}
        >
          <rect
            x="22"
            y="10"
            width="20"
            height="34"
            rx="3"
            fill="#0f172a"
            stroke="#38bdf8"
            strokeWidth="1.2"
          />
          {/* Ribbed grip lines */}
          <line x1="28" y1="18" x2="28" y2="36" stroke="#475569" strokeWidth="1" />
          <line x1="32" y1="18" x2="32" y2="36" stroke="#475569" strokeWidth="1" />
          <line x1="36" y1="18" x2="36" y2="36" stroke="#475569" strokeWidth="1" />
        </g>

        {/* 3 Terminals: T1, COM, T2 */}
        {[
          { id: "terminal1", label: "1", x: 26 },
          { id: "common", label: "COM", x: 45 },
          { id: "terminal2", label: "2", x: 64 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 56)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={pin.label === "COM" ? "Common Pin" : `Terminal ${pin.label}`}
          >
            <line x1="0" y1="-15" x2="0" y2="4" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="0" cy="4" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="4" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="4" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="-1" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   13. PHOTORESISTOR (LDR) COMPONENT
========================================================= */
export function PhotoresistorVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  onPropertyChange,
  isActive = false,
}: ComponentVisualProps) {
  const light = (component.properties["lightLevel"] as number) ?? 50;

  return (
    <div className="orbit-custom-component orbit-ldr-component">
      <svg viewBox="0 0 90 90" width="90" height="90">
        {/* Active Ambient Sensing Waves */}
        {isActive && (
          <g stroke="#f59e0b" strokeWidth="1.5" strokeLinecap="round" opacity="0.85">
            <line x1="22" y1="12" x2="30" y2="20">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="1.2s" repeatCount="indefinite" />
            </line>
            <line x1="45" y1="6" x2="45" y2="16">
              <animate attributeName="opacity" values="0.8;0.3;0.8" dur="1.2s" repeatCount="indefinite" />
            </line>
            <line x1="68" y1="12" x2="60" y2="20">
              <animate attributeName="opacity" values="0.4;0.9;0.4" dur="1.2s" repeatCount="indefinite" />
            </line>
          </g>
        )}

        {/* Flexible Leads */}
        <line x1="32" y1="50" x2="32" y2="80" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
        <line x1="58" y1="50" x2="58" y2="80" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />

        {[
          { id: "terminal1", x: 32 },
          { id: "terminal2", x: 58 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 80)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`LDR ${pin.id === "terminal1" ? "Terminal 1" : "Terminal 2"}`}
          >
            <circle cx="0" cy="0" r="7" fill="transparent" />
            <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}

        {/* Ceramic Disc Sensor Face (Click to cycle ambient light intensity) */}
        <g
          style={{ cursor: "pointer" }}
          aria-label={`Ambient Light: ${light}% (Click to cycle light level)`}
          onClick={(e) => {
            e.stopPropagation();
            const next = light >= 100 ? 0 : Math.min(100, light + 25);
            onPropertyChange?.(component.id, "lightLevel", next);
          }}
        >
          <circle cx="45" cy="35" r="22" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
          <circle cx="45" cy="35" r="19" fill="#fde68a" opacity={0.45 + (light / 100) * 0.55} />
          {/* Serpentine Cadmium Sulfide Track */}
          <path
            d="M 32,26 Q 45,24 58,26 Q 58,32 45,32 Q 32,32 32,38 Q 45,38 58,38 Q 58,44 45,44 Q 32,44 32,46"
            fill="none"
            stroke="#b91c1c"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
}

/* =========================================================
   14. NPN TRANSISTOR COMPONENT (TO-92)
========================================================= */
export function TransistorNpnVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const model = (component.properties["model"] as string) || (component.properties["partModel"] as string) || "2N2222";
  return (
    <div className="orbit-custom-component orbit-transistor-component">
      <svg viewBox="0 0 100 90" width="100" height="90">
        {/* Active Transistor Switching Glow */}
        {isActive && (
          <path
            d="M 22,42 A 28,28 0 0,1 78,42 L 78,46 L 22,46 Z"
            fill="#38bdf8"
            opacity="0.3"
            style={{ filter: "blur(5px)" }}
          />
        )}

        {/* 3 Leads: Collector, Base, Emitter */}
        <line x1="28" y1="46" x2="28" y2="78" stroke={isActive ? "#38bdf8" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />
        <line x1="50" y1="46" x2="50" y2="78" stroke={isActive ? "#f59e0b" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />
        <line x1="72" y1="46" x2="72" y2="78" stroke={isActive ? "#38bdf8" : "#94a3b8"} strokeWidth="3" strokeLinecap="round" />

        {[
          { id: "collector", label: "C", x: 28 },
          { id: "base", label: "B", x: 50 },
          { id: "emitter", label: "E", x: 72 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 78)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={pin.label === "C" ? "Collector (C)" : pin.label === "B" ? "Base (B)" : "Emitter (E)"}
          >
            <circle cx="0" cy="0" r="7" fill="transparent" />
            <circle cx="0" cy="0" r="4.5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="0" r="2" fill="#0f172a" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="0" r="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <text x="0" y="10" fill="#94a3b8" fontSize="6.5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {pin.label}
            </text>
            <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}

        {/* TO-92 Semi-Cylindrical Black Body */}
        <path
          d="M 22,42 A 28,28 0 0,1 78,42 L 78,46 L 22,46 Z"
          fill="#0f172a"
          stroke={isActive ? "#38bdf8" : "#1e293b"}
          strokeWidth="1.5"
        />
        <text x="50" y="38" fill={isActive ? "#38bdf8" : "#94a3b8"} fontSize="7" fontFamily="sans-serif" fontWeight="700" textAnchor="middle">
          {model}
        </text>

        {/* Active Collector-to-Emitter conduction pulse */}
        {isActive && (
          <circle cx="50" cy="38" r="14" fill="none" stroke="#38bdf8" strokeWidth="1.2">
            <animate attributeName="opacity" values="0.2;0.8;0.2" dur="0.9s" repeatCount="indefinite" />
            <animate attributeName="r" values="10;17;10" dur="0.9s" repeatCount="indefinite" />
          </circle>
        )}
      </svg>
    </div>
  );
}

/* =========================================================
   15. DC MOTOR COMPONENT (Hobby 130 Motor)
========================================================= */
export function DcMotorVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const motorV = typeof component.properties["voltage"] === "number"
    ? component.properties["voltage"]
    : parseFloat(String(component.properties["voltage"] || "5")) || 5;
  const motorLoad = String(component.properties["load"] || "none").toLowerCase();
  const spinDur = Math.max(0.08, Math.min(0.8, (0.28 * 5 / Math.max(1, motorV)) * (motorLoad === "full" ? 1.4 : 1.0))).toFixed(2) + "s";

  const isVertical = Boolean(
    component.properties["vertical"] === true ||
    component.properties["orientation"] === "vertical" ||
    component.properties["facing"] === "up"
  );

  if (isVertical) {
    return (
      <div className="orbit-custom-component orbit-dcmotor-component orbit-dcmotor-vertical">
        <svg viewBox="0 0 120 114" width="120" height="114">
          <defs>
            <radialGradient id={`dcMotorVertCan-${component.id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#f1f5f9" />
              <stop offset="45%" stopColor="#cbd5e1" />
              <stop offset="75%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#334155" />
            </radialGradient>
            <radialGradient id={`dcMotorVertBoss-${component.id}`} cx="45%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="60%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>
          </defs>

          {/* Solder lead strips extending down to terminals */}
          <line x1="42" y1="72" x2="42" y2="94" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="78" y1="72" x2="78" y2="94" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" />

          {/* Outer Cylindrical Can Body (Top-down circular view, centered at 60, 48) */}
          <circle cx="60" cy="48" r="34" fill={`url(#dcMotorVertCan-${component.id})`} stroke="#1e293b" strokeWidth="1.5" />
          <circle cx="60" cy="48" r="30" fill="none" stroke="#475569" strokeWidth="0.8" strokeDasharray="3 2" opacity="0.6" />

          {/* 2 Mounting Screws */}
          <circle cx="44" cy="48" r="2.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />
          <circle cx="76" cy="48" r="2.2" fill="#0f172a" stroke="#64748b" strokeWidth="0.8" />

          {/* Central Brass Bearing Collar */}
          <circle cx="60" cy="48" r="9" fill={`url(#dcMotorVertBoss-${component.id})`} stroke="#78350f" strokeWidth="1" />

          {/* Vertical Upward Spinning 3-Blade Drone Rotor */}
          <g transform="translate(60, 48)">
            <g>
              {isActive && (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  values="0 0 0; 360 0 0"
                  dur={spinDur}
                  repeatCount="indefinite"
                />
              )}
              {/* 3 Aerodynamic Drone Blades */}
              {[0, 120, 240].map((angle) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  <path
                    d="M -3.5,0 C -6,-16 -1.5,-30 0,-36 C 1.5,-30 6,-16 3.5,0 Z"
                    fill="#ef4444"
                    stroke="#b91c1c"
                    strokeWidth="0.8"
                  />
                  {/* High contrast aerodynamic blade tip */}
                  <circle cx="0" cy="-32" r="1.6" fill="#ffffff" />
                </g>
              ))}
              {/* Central Nose Cone Spinner */}
              <circle cx="0" cy="0" r="5" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1" />
              <circle cx="0" cy="0" r="2" fill="#fef2f2" />
            </g>

            {/* Kinetic Rotor Blur Circle */}
            {isActive && (
              <circle
                cx="0"
                cy="0"
                r="36"
                fill="none"
                stroke="#fca5a5"
                strokeWidth="1.2"
                strokeDasharray="4 4"
                opacity="0.65"
              />
            )}
          </g>

          {/* Terminals (Positive + / Red, Negative - / Black) */}
          {[
            { id: "positive", label: "+", color: "#ef4444", bg: "#dc2626", text: "#ffffff", x: 42 },
            { id: "negative", label: "-", color: "#0f172a", bg: "#1e293b", text: "#cbd5e1", x: 78 },
          ].map((pin) => (
            <g
              key={pin.id}
              transform={`translate(${pin.x}, 94)`}
              onClick={(e) => onPinClick(e, component.id, pin.id)}
              style={{ cursor: "crosshair" }}
              aria-label={pin.label === "+" ? "Positive (+) Terminal" : "Negative (-) Terminal"}
            >
              <rect x="-5" y="-12" width="10" height="6" rx="1.5" fill={pin.bg} stroke="#0f172a" strokeWidth="0.5" />
              <text x="0" y="-7.5" textAnchor="middle" fill={pin.text} fontSize="5.5" fontWeight="bold">
                {pin.label}
              </text>
              <line x1="0" y1="-6" x2="0" y2="4" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
              <circle cx="0" cy="4" r="5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
              <circle cx="0" cy="4" r="2.2" fill={pin.color} />
              {selectedPinId === pin.id && (
                <circle cx="0" cy="4" r="8" fill="none" stroke="#38bdf8" strokeWidth="2.5" className="orbit-pin-selected-glow" />
              )}
              <foreignObject x="-6" y="-1" width="12" height="12" pointerEvents="none">
                <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 12, height: 12 }} />
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="orbit-custom-component orbit-dcmotor-component">
      <svg viewBox="0 0 120 114" width="120" height="114">
        <defs>
          {/* Metallic brushed steel can gradient */}
          <linearGradient id={`dcMotorCan-${component.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="12%" stopColor="#64748b" />
            <stop offset="28%" stopColor="#cbd5e1" />
            <stop offset="40%" stopColor="#f8fafc" />
            <stop offset="54%" stopColor="#cbd5e1" />
            <stop offset="80%" stopColor="#94a3b8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>

          {/* Front molded plastic bearing boss */}
          <linearGradient id={`dcMotorCap-${component.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="50%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>

          {/* Polished metal axle */}
          <linearGradient id={`dcMotorShaft-${component.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="50%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>

          {/* Orange-Red Rotor Hub */}
          <radialGradient id={`dcMotorRotor-${component.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="65%" stopColor="#ea580c" />
            <stop offset="100%" stopColor="#c2410c" />
          </radialGradient>

          {/* Brass bushing */}
          <radialGradient id={`dcMotorBrass-${component.id}`} cx="40%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="65%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </radialGradient>
        </defs>

        {/* Rear Plastic End Cap / Housing Base */}
        <rect x="36" y="74" width="48" height="12" rx="3" fill="#1e293b" stroke="#0f172a" strokeWidth="1" />

        {/* Cylindrical Metallic Motor Body (Rounded can with flat sides) */}
        <rect
          x="31"
          y="30"
          width="58"
          height="48"
          rx="10"
          fill={`url(#dcMotorCan-${component.id})`}
          stroke="#334155"
          strokeWidth="1.2"
        />

        {/* Side Crimp Vents / Indent Grooves */}
        <rect x="35" y="42" width="2.5" height="24" rx="1.25" fill="#334155" opacity="0.5" />
        <rect x="82.5" y="42" width="2.5" height="24" rx="1.25" fill="#334155" opacity="0.5" />

        {/* Specular Highlight Streak */}
        <line x1="53" y1="31" x2="53" y2="77" stroke="#ffffff" strokeWidth="1.2" opacity="0.4" />

        {/* Front Molded Plastic Bearing Boss */}
        <rect
          x="44"
          y="20"
          width="32"
          height="12"
          rx="4"
          fill={`url(#dcMotorCap-${component.id})`}
          stroke="#94a3b8"
          strokeWidth="1"
        />

        {/* 2 Mounting Screw Holes on Boss */}
        <circle cx="49" cy="26" r="1.8" fill="#0f172a" stroke="#64748b" strokeWidth="0.5" />
        <circle cx="71" cy="26" r="1.8" fill="#0f172a" stroke="#64748b" strokeWidth="0.5" />

        {/* Center Brass Bearing Collar */}
        <circle cx="60" cy="20" r="4.5" fill={`url(#dcMotorBrass-${component.id})`} stroke="#854d0e" strokeWidth="0.6" />

        {/* Protruding Steel Shaft Base */}
        <rect x="58.5" y="8" width="3" height="12" rx="1" fill={`url(#dcMotorShaft-${component.id})`} />

        {/* =========================================================
            ROTATING SPINNER ROTOR (Centered at x=60, y=16)
        ========================================================= */}
        <g transform="translate(60, 16)">
          <g>
            {isActive && (
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="0 0 0; 360 0 0"
                dur={spinDur}
                repeatCount="indefinite"
              />
            )}
            {/* Outer Rotor Disc */}
            <circle cx="0" cy="0" r="15" fill={`url(#dcMotorRotor-${component.id})`} stroke="#9a3412" strokeWidth="1.2" />

            {/* 4 Cutout Spoke Windows */}
            <circle cx="0" cy="-8.5" r="3" fill="#1e293b" opacity="0.85" />
            <circle cx="8.5" cy="0" r="3" fill="#1e293b" opacity="0.85" />
            <circle cx="0" cy="8.5" r="3" fill="#1e293b" opacity="0.85" />
            <circle cx="-8.5" cy="0" r="3" fill="#1e293b" opacity="0.85" />

            {/* 4 Rotor Blade Highlights */}
            <line x1="-5" y1="-5" x2="5" y2="5" stroke="#fdba74" strokeWidth="0.8" opacity="0.7" />
            <line x1="-5" y1="5" x2="5" y2="-5" stroke="#fdba74" strokeWidth="0.8" opacity="0.7" />

            {/* High-Contrast Position Markers */}
            <circle cx="0" cy="-12" r="1.8" fill="#ffffff" />
            <circle cx="12" cy="0" r="1.2" fill="#fed7aa" />
            <circle cx="0" cy="12" r="1.2" fill="#fed7aa" />
            <circle cx="-12" cy="0" r="1.2" fill="#fed7aa" />

            {/* Center Brass Hub Bushing & Shaft Pin */}
            <circle cx="0" cy="0" r="4" fill={`url(#dcMotorBrass-${component.id})`} stroke="#78350f" strokeWidth="0.8" />
            <circle cx="0" cy="0" r="1.6" fill="#0f172a" />
          </g>

          {/* Kinetic Spinning Motion Trails */}
          {isActive && (
            <g stroke="#fed7aa" fill="none" opacity="0.7">
              <path d="M -17,0 A 17,17 0 0,1 0,-17" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="3 3" />
              <path d="M 17,0 A 17,17 0 0,1 0,17" strokeWidth="1.2" strokeLinecap="round" strokeDasharray="3 3" />
            </g>
          )}
        </g>

        {/* =========================================================
            TERMINALS (Positive + / Red, Negative - / Black)
        ========================================================= */}
        {[
          { id: "positive", label: "+", color: "#ef4444", bg: "#dc2626", text: "#ffffff", x: 42 },
          { id: "negative", label: "-", color: "#0f172a", bg: "#1e293b", text: "#cbd5e1", x: 78 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 94)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={pin.label === "+" ? "Positive (+) Terminal" : "Negative (-) Terminal"}
          >
            {/* Colored Terminal Insulator Block */}
            <rect x="-5" y="-12" width="10" height="6" rx="1.5" fill={pin.bg} stroke="#0f172a" strokeWidth="0.5" />
            <text x="0" y="-7.5" textAnchor="middle" fill={pin.text} fontSize="5.5" fontWeight="bold">
              {pin.label}
            </text>

            {/* Stamped Metal Solder Lug */}
            <line x1="0" y1="-6" x2="0" y2="4" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
            <circle cx="0" cy="4" r="5" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
            <circle cx="0" cy="4" r="2.2" fill={pin.color} />

            {selectedPinId === pin.id && (
              <circle cx="0" cy="4" r="8" fill="none" stroke="#38bdf8" strokeWidth="2.5" className="orbit-pin-selected-glow" />
            )}

            <foreignObject x="-6" y="-1" width="12" height="12" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 12, height: 12 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   16. BATTERY COMPONENT (9V DC)
========================================================= */
export function BatteryVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const voltage = (component.properties["voltage"] as number) ?? 9;

  return (
    <div className="orbit-custom-component orbit-battery-component">
      <svg viewBox="0 0 100 120" width="100" height="120">
        {/* 9V Rectangular Casing */}
        <rect x="22" y="28" width="56" height="78" rx="6" fill="#0f172a" stroke={isActive ? "#f59e0b" : "#1e293b"} strokeWidth="2" />
        <rect x="26" y="32" width="48" height="24" fill={isActive ? "#d97706" : "#b45309"} rx="3" />
        <text x="50" y="48" fill="#fef3c7" fontSize="12" fontWeight="900" fontFamily="sans-serif" textAnchor="middle">
          {voltage}V
        </text>

        {/* Live Power Supply Pulse */}
        {isActive && (
          <circle cx="64" cy="18" r="10" fill="none" stroke="#ef4444" strokeWidth="1.2">
            <animate attributeName="r" values="7;13;7" dur="1s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1s" repeatCount="indefinite" />
          </circle>
        )}

        {/* Snap Terminals at Top */}
        {/* Negative (-) Hex Snap (Left) */}
        <g
          transform="translate(36, 18)"
          onClick={(e) => onPinClick(e, component.id, "negative")}
          style={{ cursor: "crosshair" }}
          aria-label="Negative (-) Snap Terminal"
        >
          <polygon points="-5,-4 5,-4 8,0 5,4 -5,4 -8,0" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
          <circle cx="0" cy="0" r="2.5" fill="#0f172a" />
          {selectedPinId === "negative" && (
            <circle cx="0" cy="0" r="8" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:negative`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        {/* Positive (+) Circular Snap (Right) */}
        <g
          transform="translate(64, 18)"
          onClick={(e) => onPinClick(e, component.id, "positive")}
          style={{ cursor: "crosshair" }}
          aria-label="Positive (+) Snap Terminal"
        >
          <circle cx="0" cy="0" r="6" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
          <circle cx="0" cy="0" r="3" fill="#ef4444" />
          {selectedPinId === "positive" && (
            <circle cx="0" cy="0" r="8" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
          )}
          <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
            <div ref={(el) => registerPinRef?.(`${component.id}:positive`, el)} style={{ width: 10, height: 10 }} />
          </foreignObject>
        </g>

        <text x="36" y="28" fill="#94a3b8" fontSize="8" fontWeight="800" textAnchor="middle">-</text>
        <text x="64" y="28" fill="#ef4444" fontSize="8" fontWeight="800" textAnchor="middle">+</text>
      </svg>
    </div>
  );
}

/* =========================================================
   17. 16x2 LCD DISPLAY COMPONENT (HD44780 16-Pin Module)
========================================================= */
export function Lcd16x2Visual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
  lcdText,
}: ComponentVisualProps) {
  const row1 = lcdText?.row1 ?? (component.properties["textRow1"] as string) ?? "ORBIT";
  const row2 = lcdText?.row2 ?? (component.properties["textRow2"] as string) ?? "Astronics Alpha";
  const isBacklightSetting = component.properties["backlight"] !== undefined ? Boolean(component.properties["backlight"]) : true;
  const isScreenActive = isActive && isBacklightSetting;

  const LCD_PINS = [
    { id: "gnd", label: "GND", title: "Ground (0V)" },
    { id: "vcc", label: "VCC", title: "Power Supply (+5V)" },
    { id: "v0", label: "V0", title: "Contrast Adjustment" },
    { id: "rs", label: "RS", title: "Register Select" },
    { id: "rw", label: "RW", title: "Read / Write" },
    { id: "e", label: "E", title: "Enable Strobe Clock" },
    { id: "db0", label: "DB0", title: "Data Bit 0" },
    { id: "db1", label: "DB1", title: "Data Bit 1" },
    { id: "db2", label: "DB2", title: "Data Bit 2" },
    { id: "db3", label: "DB3", title: "Data Bit 3" },
    { id: "db4", label: "DB4", title: "Data Bit 4" },
    { id: "db5", label: "DB5", title: "Data Bit 5" },
    { id: "db6", label: "DB6", title: "Data Bit 6" },
    { id: "db7", label: "DB7", title: "Data Bit 7" },
    { id: "led_anode", label: "LED+", title: "Backlight Anode (+)" },
    { id: "led_cathode", label: "LED-", title: "Backlight Cathode (-)" },
  ];

  return (
    <div className="orbit-custom-component orbit-lcd-component">
      <svg viewBox="0 0 320 170" width="320" height="170">
        <defs>
          <linearGradient id="lcdBacklightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <filter id="lcdGlow" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* =========================================================
            1. GREEN PCB BOARD WITH MOUNTING HOLES (300 x 150)
        ========================================================= */}
        <rect
          x="10"
          y="10"
          width="300"
          height="150"
          rx="6"
          fill="#2d6a4f"
          stroke="#1b4332"
          strokeWidth="2"
        />
        <rect
          x="12"
          y="12"
          width="296"
          height="146"
          rx="5"
          fill="none"
          stroke="rgba(255, 255, 255, 0.12)"
          strokeWidth="1"
        />

        {/* 4 Corner Screw Mounting Holes */}
        {[
          { cx: 20, cy: 20 },
          { cx: 300, cy: 20 },
          { cx: 20, cy: 150 },
          { cx: 300, cy: 150 },
        ].map((hole, idx) => (
          <g key={idx}>
            <circle cx={hole.cx} cy={hole.cy} r="6.5" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />
            <circle cx={hole.cx} cy={hole.cy} r="3.5" fill="#0b0f14" />
          </g>
        ))}

        {/* Silkscreen Brand Markings */}
        <text x="296" y="36" fill="rgba(255,255,255,0.4)" fontSize="6" fontFamily="sans-serif" fontWeight="700" textAnchor="end">
          ORBIT 1602A
        </text>

        {/* =========================================================
            2. 16 THROUGH-HOLE PINS ALONG TOP EDGE
        ========================================================= */}
        {LCD_PINS.map((pin, i) => {
          const pinX = 42 + i * 15.733;
          const pinY = 19;
          const isSelected = selectedPinId === pin.id;

          return (
            <g
              key={pin.id}
              transform={`translate(${pinX}, ${pinY})`}
              onClick={(e) => onPinClick(e, component.id, pin.id)}
              style={{ cursor: "crosshair" }}
              aria-label={`${pin.label} - ${pin.title}`}
            >
              {/* Click Hotspot */}
              <circle cx="0" cy="0" r="7.5" fill="transparent" />

              {/* Gold Pad Ring & Through Hole */}
              <circle cx="0" cy="0" r="4.8" fill="#ca8a04" stroke="#eab308" strokeWidth="1" />
              <circle cx="0" cy="0" r="2.2" fill="#0f172a" />

              {/* Selected Glow Indicator */}
              {isSelected && (
                <circle cx="0" cy="0" r="7.5" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
              )}

              {/* Vertical Silkscreen Pin Label pointing downward */}
              <text
                x="0"
                y="7"
                transform="rotate(90, 0, 7)"
                fill="#ffffff"
                fontSize="6"
                fontFamily="monospace"
                fontWeight="700"
                textAnchor="start"
              >
                {pin.label}
              </text>

              {/* Wiring Ref Mount */}
              <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
                <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
              </foreignObject>
            </g>
          );
        })}

        {/* =========================================================
            3. DARK MATTE BEZEL FRAME
        ========================================================= */}
        <rect
          x="24"
          y="39"
          width="272"
          height="111"
          rx="4"
          fill="#1e242b"
          stroke="#101418"
          strokeWidth="1.5"
        />
        <rect
          x="25"
          y="40"
          width="270"
          height="109"
          rx="3"
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="1"
        />

        {/* Metal Bezel Clamping Tabs */}
        <rect x="65" y="38" width="12" height="3" fill="#64748b" rx="1" />
        <rect x="245" y="38" width="12" height="3" fill="#64748b" rx="1" />
        <rect x="65" y="148" width="12" height="3" fill="#64748b" rx="1" />
        <rect x="245" y="148" width="12" height="3" fill="#64748b" rx="1" />

        {/* =========================================================
            4. LIQUID CRYSTAL DISPLAY SCREEN
        ========================================================= */}
        {isScreenActive && (
          <rect
            x="33"
            y="47"
            width="254"
            height="95"
            rx="2"
            fill="#38bdf8"
            opacity="0.2"
            filter="url(#lcdGlow)"
          />
        )}
        <rect
          x="33"
          y="47"
          width="254"
          height="95"
          rx="2"
          fill={isScreenActive ? "url(#lcdBacklightGrad)" : "#131c2b"}
          stroke="#0c1420"
          strokeWidth="1.2"
        />

        {/* Character Cell Matrix Grid Background (16 Cols x 2 Rows) */}
        {Array.from({ length: 16 }).map((_, c) => {
          const colX = 39 + c * 15.1;
          return (
            <g key={c}>
              {/* Row 1 Cell Block */}
              <rect
                x={colX}
                y="53"
                width="13.2"
                height="38"
                rx="1"
                fill={isActive ? "rgba(3, 105, 161, 0.45)" : "rgba(15, 23, 42, 0.4)"}
                stroke={isActive ? "rgba(255, 255, 255, 0.04)" : "rgba(255, 255, 255, 0.02)"}
                strokeWidth="0.5"
              />
              {/* Row 2 Cell Block */}
              <rect
                x={colX}
                y="97"
                width="13.2"
                height="38"
                rx="1"
                fill={isActive ? "rgba(3, 105, 161, 0.45)" : "rgba(15, 23, 42, 0.4)"}
                stroke={isActive ? "rgba(255, 255, 255, 0.04)" : "rgba(255, 255, 255, 0.02)"}
                strokeWidth="0.5"
              />
            </g>
          );
        })}

        {/* Alphanumeric Text Content */}
        <text
          x="45"
          y="79"
          fill={isActive ? "#ffffff" : "#1e3a5f"}
          fontSize="17.5"
          fontFamily="'Courier New', Courier, monospace"
          fontWeight="700"
          letterSpacing="4"
          style={isActive ? { textShadow: "0 0 6px rgba(255, 255, 255, 0.85)" } : undefined}
        >
          {row1.slice(0, 16).padEnd(16, " ")}
        </text>
        <text
          x="45"
          y="123"
          fill={isActive ? "#ffffff" : "#1e3a5f"}
          fontSize="17.5"
          fontFamily="'Courier New', Courier, monospace"
          fontWeight="700"
          letterSpacing="4"
          style={isActive ? { textShadow: "0 0 6px rgba(255, 255, 255, 0.85)" } : undefined}
        >
          {row2.slice(0, 16).padEnd(16, " ")}
        </text>

        {/* Authentic HD44780 Blinking Block Cursor */}
        {isActive && (
          <rect
            x={45 + Math.min(15, row1.trim().length) * 16}
            y="65"
            width="12"
            height="16"
            fill="#ffffff"
            opacity="0.8"
          >
            <animate attributeName="opacity" values="0.85;0.05;0.85" dur="0.8s" repeatCount="indefinite" />
          </rect>
        )}
      </svg>
    </div>
  );
}

/* =========================================================
   18. PIR MOTION SENSOR COMPONENT
========================================================= */
export function PirSensorVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  onPropertyChange,
  isActive = false,
}: ComponentVisualProps) {
  const motion = (component.properties["motionDetected"] as boolean) ?? false;
  const activeMotion = isActive && motion;

  return (
    <div className="orbit-custom-component orbit-pir-component">
      <svg viewBox="0 0 110 110" width="110" height="110">
        {/* Blue PCB Frame */}
        <rect x="18" y="18" width="74" height="66" rx="4" fill="#0284c7" stroke="#0369a1" strokeWidth="1.5" />

        {/* Active Infrared Motion Sensing Waves */}
        {activeMotion && (
          <g stroke="#ef4444" fill="none">
            <circle cx="55" cy="46" r="10">
              <animate attributeName="r" values="8;36" dur="1.1s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.85;0" dur="1.1s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2;0.5" dur="1.1s" repeatCount="indefinite" />
            </circle>
            <circle cx="55" cy="46" r="18">
              <animate attributeName="r" values="8;36" dur="1.1s" begin="0.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.85;0" dur="1.1s" begin="0.4s" repeatCount="indefinite" />
              <animate attributeName="stroke-width" values="2;0.5" dur="1.1s" begin="0.4s" repeatCount="indefinite" />
            </circle>
          </g>
        )}

        {/* White Faceted Fresnel Dome */}
        <g
          style={{ cursor: "pointer" }}
          onClick={(e) => {
            e.stopPropagation();
            onPropertyChange?.(component.id, "motionDetected", !motion);
          }}
        >
          <circle cx="55" cy="46" r="26" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <circle cx="55" cy="46" r="20" fill="none" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="55" cy="46" r="14" fill="none" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="2 2" />
          <circle cx="55" cy="46" r={activeMotion ? 6.5 : 5} fill={activeMotion ? "#ef4444" : "#94a3b8"}>
            {activeMotion && <animate attributeName="opacity" values="1;0.4;1" dur="0.6s" repeatCount="indefinite" />}
          </circle>
        </g>

        {/* 3 Header Pins: VCC, OUT, GND */}
        {[
          { id: "vcc", label: "VCC", x: 38 },
          { id: "out", label: "OUT", x: 55 },
          { id: "gnd", label: "GND", x: 72 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 86)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.label} Pin`}
          >
            <rect x="-2" y="0" width="4" height="12" fill="#eab308" stroke="#a16207" strokeWidth="0.8" rx="0.5" />
            <circle cx="0" cy="12" r="3.5" fill="#ca8a04" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="12" r="6.5" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <text x="0" y="-3" fill="#ffffff" fontSize="5" fontFamily="monospace" fontWeight="700" textAnchor="middle">
              {pin.label}
            </text>
            <foreignObject x="-5" y="7" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   19. DHT11 TEMPERATURE & HUMIDITY SENSOR COMPONENT
========================================================= */
export function Dht11Visual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
}: ComponentVisualProps) {
  const temp = (component.properties["temperature"] as number) ?? 24;
  const humidity = (component.properties["humidity"] as number) ?? 50;

  return (
    <div className="orbit-custom-component orbit-dht11-component">
      <svg viewBox="0 0 90 100" width="90" height="100">
        {/* Active Sampling Pulse */}
        {isActive && (
          <g>
            <circle cx="64" cy="18" r="2.5" fill="#22c55e">
              <animate attributeName="opacity" values="1;0.2;1" dur="1s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {/* Cyan Slotted Casing */}
        <rect x="18" y="12" width="54" height="60" rx="3" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1.5" />
        {/* Vent Slots */}
        <rect x="26" y="20" width="38" height="3" fill="#0369a1" rx="1" />
        <rect x="26" y="27" width="38" height="3" fill="#0369a1" rx="1" />
        <rect x="26" y="34" width="38" height="3" fill="#0369a1" rx="1" />
        <text x="45" y="52" fill="#ffffff" fontSize="7" fontWeight="800" textAnchor="middle">DHT11</text>
        <text x="45" y="62" fill="#e0f2fe" fontSize="6" fontWeight="600" textAnchor="middle">{temp}°C | {humidity}%</text>

        {/* 3 Header Pins: VCC, DATA, GND */}
        {[
          { id: "vcc", label: "VCC", x: 30 },
          { id: "data", label: "DAT", x: 45 },
          { id: "gnd", label: "GND", x: 60 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 74)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.label} Pin`}
          >
            <rect x="-2" y="0" width="4" height="12" fill="#eab308" stroke="#a16207" strokeWidth="0.8" rx="0.5" />
            <circle cx="0" cy="12" r="3.5" fill="#ca8a04" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="12" r="6.5" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="7" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   20. 4x4 MATRIX KEYPAD COMPONENT
========================================================= */
export function KeypadVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  onPropertyChange,
}: ComponentVisualProps) {
  const keys = [
    ["1", "2", "3", "A"],
    ["4", "5", "6", "B"],
    ["7", "8", "9", "C"],
    ["*", "0", "#", "D"],
  ];
  const pressed = (component.properties["pressedKey"] as string) || "";

  return (
    <div className="orbit-custom-component orbit-keypad-component">
      <svg viewBox="0 0 130 150" width="130" height="150">
        {/* Membrane Keyboard Base */}
        <rect x="10" y="24" width="110" height="116" rx="6" fill="#181e26" stroke="#2b3648" strokeWidth="1.5" />

        {/* 16 Buttons */}
        {keys.map((row, rIdx) =>
          row.map((k, cIdx) => {
            const x = 20 + cIdx * 25;
            const y = 34 + rIdx * 25;
            const isDown = pressed === k;

            return (
              <g
                key={k}
                transform={`translate(${x}, ${y})`}
                style={{ cursor: "pointer" }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPropertyChange?.(component.id, "pressedKey", isDown ? "" : k);
                }}
              >
                <rect
                  x="0"
                  y="0"
                  width="20"
                  height="20"
                  rx="3"
                  fill={isDown ? "#38bdf8" : "#242e3d"}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <text
                  x="10"
                  y="14"
                  fill={isDown ? "#0f172a" : "#f1f5f9"}
                  fontSize="9"
                  fontWeight="800"
                  fontFamily="sans-serif"
                  textAnchor="middle"
                >
                  {k}
                </text>
              </g>
            );
          })
        )}

        {/* 8-Pin Header at Top: R1..R4, C1..C4 */}
        {[
          { id: "r1", x: 26 },
          { id: "r2", x: 38 },
          { id: "r3", x: 50 },
          { id: "r4", x: 62 },
          { id: "c1", x: 74 },
          { id: "c2", x: 86 },
          { id: "c3", x: 98 },
          { id: "c4", x: 110 },
        ].map((pin) => (
          <g
            key={pin.id}
            transform={`translate(${pin.x}, 12)`}
            onClick={(e) => onPinClick(e, component.id, pin.id)}
            style={{ cursor: "crosshair" }}
            aria-label={`${pin.id.toUpperCase()} Pin`}
          >
            <rect x="-2" y="0" width="4" height="10" fill="#eab308" rx="0.5" />
            <circle cx="0" cy="0" r="3" fill="#ca8a04" />
            {selectedPinId === pin.id && (
              <circle cx="0" cy="0" r="6" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
            )}
            <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
              <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* =========================================================
   21. 0.96" I2C OLED DISPLAY (SSD1306 128x64 Monochrome Display)
========================================================= */
export function OledVisual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
  lcdText,
}: ComponentVisualProps) {
  const row1 = lcdText?.row1 ?? ((component.properties["textRow1"] as string) || "Astronics Alpha");
  const row2 = lcdText?.row2 ?? ((component.properties["textRow2"] as string) || "OLED 128x64");
  const row3 = (component.properties["textRow3"] as string) || "System: ONLINE";
  const colorMode = (component.properties["textColor"] as string) || "cyan";
  const contrast = typeof component.properties["contrast"] === "number" ? Math.max(0, Math.min(255, component.properties["contrast"])) : 255;
  const contrastOpacity = Math.max(0.15, contrast / 255);
  const isInverted = Boolean(component.properties["invert"]);
  const isDisplayActive = Boolean(isActive);
  const i2cAddr = (component.properties["i2cAddress"] as string) || "0x3C";

  const isBlue = colorMode === "blue";
  const primaryColor = isBlue ? "#38bdf8" : "#00f5ff";
  const headerColor = isBlue ? "#60a5fa" : "#facc15";

  const OLED_PINS = [
    { id: "gnd", label: "GND", title: "Ground (0V)" },
    { id: "vcc", label: "VCC", title: "Power Supply (+3.3V / +5V)" },
    { id: "scl", label: "SCL", title: "I2C Clock SCL (Alpha A5)" },
    { id: "sda", label: "SDA", title: "I2C Data SDA (Alpha A4)" },
  ];

  return (
    <div className="orbit-custom-component orbit-oled-component">
      <svg viewBox="0 0 190 150" width="190" height="150">
        <defs>
          <filter id={`oled-glow-${component.id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.2" result="glow" />
            <feMerge>
              <feMergeNode in="glow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={`oledGlass-${component.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.15)" />
            <stop offset="35%" stopColor="rgba(255, 255, 255, 0.03)" />
            <stop offset="100%" stopColor="rgba(0, 0, 0, 0.2)" />
          </linearGradient>
        </defs>

        {/* 1. Deep Navy Matte PCB Board */}
        <rect
          x="8"
          y="8"
          width="174"
          height="134"
          rx="6"
          fill="#0c1222"
          stroke="#1e293b"
          strokeWidth="1.5"
        />
        <rect
          x="10"
          y="10"
          width="170"
          height="130"
          rx="5"
          fill="none"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth="0.8"
        />

        {/* 4 Corner Screw Mounting Holes */}
        {[
          { cx: 16, cy: 16 },
          { cx: 174, cy: 16 },
          { cx: 16, cy: 134 },
          { cx: 174, cy: 134 },
        ].map((hole, idx) => (
          <g key={idx}>
            <circle cx={hole.cx} cy={hole.cy} r="5" fill="#94a3b8" stroke="#475569" strokeWidth="0.8" />
            <circle cx={hole.cx} cy={hole.cy} r="2.8" fill="#080d1a" />
          </g>
        ))}

        {/* Top Header Black Shroud */}
        <rect x="52" y="11" width="86" height="16" rx="2" fill="#0f172a" stroke="#334155" strokeWidth="1" />

        {/* 4 Top Header Pins (GND, VCC, SCL, SDA) */}
        {OLED_PINS.map((pin, i) => {
          const pinX = 64 + i * 21;
          const pinY = 19;
          const isSelected = selectedPinId === pin.id;

          return (
            <g
              key={pin.id}
              transform={`translate(${pinX}, ${pinY})`}
              onClick={(e) => onPinClick(e, component.id, pin.id)}
              style={{ cursor: "crosshair" }}
              aria-label={`${pin.label} - ${pin.title}`}
            >
              {/* Click Hotspot */}
              <circle cx="0" cy="0" r="7.5" fill="transparent" />

              {/* Gold Pad Ring & Through Hole */}
              <circle cx="0" cy="0" r="4.5" fill="#ca8a04" stroke="#eab308" strokeWidth="0.9" />
              <circle cx="0" cy="0" r="2" fill="#020617" />

              {/* Selected Glow */}
              {isSelected && (
                <circle cx="0" cy="0" r="7.5" fill="none" stroke="#38bdf8" strokeWidth="2" className="orbit-pin-selected-glow" />
              )}

              {/* Label */}
              <text
                x="0"
                y="13"
                fill="#cbd5e1"
                fontSize="5.5"
                fontFamily="monospace"
                fontWeight="700"
                textAnchor="middle"
              >
                {pin.label}
              </text>

              {/* Pin Ref */}
              <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
                <div ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)} style={{ width: 10, height: 10 }} />
              </foreignObject>
            </g>
          );
        })}

        {/* 2. Dark Glass Bezel Surrounding Active Display */}
        <rect
          x="18"
          y="38"
          width="154"
          height="96"
          rx="4"
          fill="#03050c"
          stroke="#1e293b"
          strokeWidth="1.2"
        />

        {/* 3. OLED Active Matrix Area */}
        <rect
          x="24"
          y="44"
          width="142"
          height="84"
          rx="2"
          fill={isDisplayActive && isInverted ? primaryColor : "#000000"}
        />

        {/* Diagonal Gloss Glare on Glass */}
        <path
          d="M 18 38 L 85 38 L 40 134 L 18 134 Z"
          fill={`url(#oledGlass-${component.id})`}
          pointerEvents="none"
          opacity="0.25"
        />

        {/* Display Content when Powered ON */}
        {isDisplayActive ? (
          <g filter={isInverted ? undefined : `url(#oled-glow-${component.id})`} opacity={contrastOpacity}>
            {/* Top Yellow/Cyan Banner Bar */}
            <rect x="26" y="46" width="138" height="14" fill={isInverted ? "rgba(255, 255, 255, 0.4)" : "rgba(0, 0, 0, 0.4)"} />
            <text
              x="29"
              y="56"
              fill={isInverted ? "#010307" : headerColor}
              fontSize="7"
              fontFamily="'Courier New', monospace"
              fontWeight="700"
              letterSpacing="0.5"
            >
              SSD1306 [{i2cAddr}]
            </text>
            <text
              x="160"
              y="56"
              fill={isInverted ? "#010307" : headerColor}
              fontSize="6"
              fontFamily="'Courier New', monospace"
              fontWeight="700"
              textAnchor="end"
            >
              <tspan fill={isInverted ? "#15803d" : "#22c55e"}>● </tspan>LIVE
              <animate attributeName="opacity" values="1;0.35;1" dur="1s" repeatCount="indefinite" />
            </text>
            <line x1="26" y1="62" x2="164" y2="62" stroke={isInverted ? "#010307" : headerColor} strokeWidth="0.8" opacity="0.7" />

            {/* Cyan/Blue Pixel Data Rows */}
            <text
              x="29"
              y="74"
              fill={isInverted ? "#010307" : primaryColor}
              fontSize="8"
              fontFamily="'Courier New', monospace"
              fontWeight="600"
            >
              {row1}
            </text>

            <text
              x="29"
              y="87"
              fill={isInverted ? "#010307" : primaryColor}
              fontSize="7.5"
              fontFamily="'Courier New', monospace"
              fontWeight="500"
            >
              {row2}
            </text>

            <text
              x="29"
              y="100"
              fill={isInverted ? "#010307" : primaryColor}
              fontSize="7.5"
              fontFamily="'Courier New', monospace"
              fontWeight="500"
            >
              {row3}
            </text>

            {/* Bottom Realtime Mini Oscilloscope / Waveform Line */}
            <g>
              <path
                d="M 29 116 L 45 116 L 52 108 L 58 122 L 64 116 L 85 116 L 90 110 L 96 120 L 102 116 L 156 116"
                fill="none"
                stroke={primaryColor}
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="64 12"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="76;0"
                  dur="1.4s"
                  repeatCount="indefinite"
                />
              </path>
              {/* Pulsing Telemetry Dot */}
              <circle cx="158" cy="116" r="1.8" fill={primaryColor}>
                <animate attributeName="r" values="1.5;3;1.5" dur="0.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.4;1;0.4" dur="0.8s" repeatCount="indefinite" />
              </circle>
            </g>
          </g>
        ) : null}

        {/* Silkscreen Markings at bottom */}
        <text x="95" y="142" fill="rgba(255,255,255,0.4)" fontSize="6" fontFamily="sans-serif" fontWeight="700" textAnchor="middle">
          0.96" OLED 128x64 I2C
        </text>
      </svg>
    </div>
  );
}

export function OledIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="4" width="16" height="16" rx="2" fill="#0c1222" stroke="#334155" strokeWidth="1" />
      <rect x="6" y="7" width="12" height="10" rx="1" fill="#020408" stroke="#00f5ff" strokeWidth="0.8" />
      <line x1="8" y1="10" x2="16" y2="10" stroke="#facc15" strokeWidth="0.8" />
      <line x1="8" y1="13" x2="14" y2="13" stroke="#00f5ff" strokeWidth="0.8" />
    </svg>
  );
}

/* =========================================================
   22. MINI ICONS FOR SIDEBAR COMPONENT LIBRARY
========================================================= */
export function LedIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M 8,14 L 8,9 A 4,4 0 0,1 16,9 L 16,14 Z" fill="#ef4444" />
      <rect x="7" y="14" width="10" height="2" rx="0.5" fill="#dc2626" />
      <line x1="10" y1="16" x2="10" y2="21" stroke="#cbd5e1" strokeWidth="1.5" />
      <line x1="14" y1="16" x2="14" y2="21" stroke="#cbd5e1" strokeWidth="1.5" />
    </svg>
  );
}

export function ResistorIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <line x1="2" y1="12" x2="7" y2="12" stroke="#94a3b8" strokeWidth="1.5" />
      <line x1="17" y1="12" x2="22" y2="12" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="7" y="8" width="10" height="8" rx="2" fill="#d4b996" stroke="#a38259" strokeWidth="1" />
      <line x1="9" y1="8" x2="9" y2="16" stroke="#dc2626" strokeWidth="1.2" />
      <line x1="12" y1="8" x2="12" y2="16" stroke="#dc2626" strokeWidth="1.2" />
      <line x1="15" y1="8" x2="15" y2="16" stroke="#ca8a04" strokeWidth="1.2" />
    </svg>
  );
}

export function ButtonIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="5" y="5" width="14" height="14" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
      <circle cx="12" cy="12" r="4.5" fill="#1e293b" />
    </svg>
  );
}

export function UltrasonicIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="6" width="18" height="12" rx="2" fill="#0284c7" />
      <circle cx="8" cy="12" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
      <circle cx="16" cy="12" r="3.5" fill="#cbd5e1" stroke="#334155" strokeWidth="0.8" />
    </svg>
  );
}

export function ServoIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="5" y="8" width="14" height="11" rx="1.5" fill="#2563eb" />
      <circle cx="9" cy="6" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.8" />
      <line x1="6" y1="6" x2="15" y2="6" stroke="#f8fafc" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function BuzzerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="8" fill="#1e293b" stroke="#475569" strokeWidth="1" />
      <circle cx="12" cy="12" r="2.5" fill="#080b10" />
    </svg>
  );
}

export function BreadboardIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="3" y="5" width="18" height="14" rx="2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="5" y1="12" x2="19" y2="12" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="7" cy="8" r="1" fill="#1e293b" />
      <circle cx="12" cy="8" r="1" fill="#1e293b" />
      <circle cx="17" cy="8" r="1" fill="#1e293b" />
      <circle cx="7" cy="16" r="1" fill="#1e293b" />
      <circle cx="12" cy="16" r="1" fill="#1e293b" />
      <circle cx="17" cy="16" r="1" fill="#1e293b" />
    </svg>
  );
}

export function PotentiometerIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="11" r="8" fill="#0284c7" stroke="#0369a1" strokeWidth="1" />
      <circle cx="12" cy="11" r="5" fill="#1e293b" />
      <line x1="12" y1="8" x2="12" y2="11" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="8" y1="19" x2="8" y2="22" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="12" y1="19" x2="12" y2="22" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="16" y1="19" x2="16" y2="22" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

export function CapacitorIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="6" y="5" width="12" height="12" rx="2" fill="#0f172a" stroke="#475569" strokeWidth="1" />
      <rect x="14" y="5" width="4" height="12" fill="#cbd5e1" />
      <line x1="9" y1="17" x2="9" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="15" y1="17" x2="15" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

export function DiodeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <line x1="2" y1="12" x2="7" y2="12" stroke="#94a3b8" strokeWidth="1.5" />
      <line x1="17" y1="12" x2="22" y2="12" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="7" y="8" width="10" height="8" rx="1.5" fill="#0f172a" stroke="#334155" strokeWidth="1" />
      <rect x="14" y="8" width="2.5" height="8" fill="#cbd5e1" />
    </svg>
  );
}

export function RgbLedIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="9" r="6" fill="#ec4899" stroke="#db2777" strokeWidth="1" />
      <line x1="8" y1="15" x2="8" y2="21" stroke="#ef4444" strokeWidth="1" />
      <line x1="10.5" y1="15" x2="10.5" y2="22" stroke="#cbd5e1" strokeWidth="1" />
      <line x1="13.5" y1="15" x2="13.5" y2="21" stroke="#22c55e" strokeWidth="1" />
      <line x1="16" y1="15" x2="16" y2="21" stroke="#3b82f6" strokeWidth="1" />
    </svg>
  );
}

export function SlideSwitchIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="8" width="16" height="8" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1" />
      <rect x="6" y="6" width="6" height="12" rx="1.5" fill="#0f172a" />
      <line x1="7" y1="16" x2="7" y2="20" stroke="#94a3b8" strokeWidth="1" />
      <line x1="12" y1="16" x2="12" y2="20" stroke="#94a3b8" strokeWidth="1" />
      <line x1="17" y1="16" x2="17" y2="20" stroke="#94a3b8" strokeWidth="1" />
    </svg>
  );
}

export function PhotoresistorIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="10" r="7" fill="#fde68a" stroke="#b45309" strokeWidth="1.2" />
      <path d="M 8,8 Q 12,7 16,8 Q 16,10 12,10 Q 8,10 8,12 Q 12,12 16,12" stroke="#dc2626" strokeWidth="1" fill="none" />
      <line x1="9" y1="17" x2="9" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="15" y1="17" x2="15" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

export function TransistorIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M 6,14 A 6,6 0 0,1 18,14 Z" fill="#0f172a" stroke="#475569" strokeWidth="1" />
      <line x1="8" y1="14" x2="8" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="12" y1="14" x2="12" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
      <line x1="16" y1="14" x2="16" y2="21" stroke="#94a3b8" strokeWidth="1.2" />
    </svg>
  );
}

export function DcMotorIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* Cylindrical metallic motor can with rounded corners */}
      <rect x="5.5" y="8" width="13" height="10" rx="2.5" fill="#94a3b8" stroke="#475569" strokeWidth="1" />
      <line x1="9.5" y1="8.5" x2="9.5" y2="17.5" stroke="#f1f5f9" strokeWidth="1" opacity="0.75" />
      {/* Front molded plastic bearing boss */}
      <rect x="8.5" y="6" width="7" height="3" rx="1" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.6" />
      {/* Steel shaft */}
      <rect x="11.2" y="2.5" width="1.6" height="4" fill="#cbd5e1" />
      {/* Orange-red rotor spinner */}
      <circle cx="12" cy="4" r="3.6" fill="#ea580c" stroke="#9a3412" strokeWidth="0.7" />
      <circle cx="12" cy="4" r="1.1" fill="#fde047" />
      <circle cx="12" cy="2" r="0.6" fill="#ffffff" />
      {/* Bottom terminals: positive (red) and negative (black) */}
      <line x1="8" y1="18" x2="8" y2="21.5" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="16" y1="18" x2="16" y2="21.5" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function BatteryIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="6" y="6" width="12" height="15" rx="1.5" fill="#0f172a" stroke="#b45309" strokeWidth="1" />
      <rect x="8" y="3" width="3" height="3" fill="#cbd5e1" />
      <circle cx="15" cy="4.5" r="1.5" fill="#ef4444" />
    </svg>
  );
}

export function LcdIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      {/* Green PCB Body */}
      <rect x="2" y="4" width="20" height="16" rx="1.5" fill="#1b4332" stroke="#2d6a4f" strokeWidth="0.8" />
      {/* 4 Corner Screw Holes */}
      <circle cx="3.5" cy="5.5" r="0.7" fill="#0b0f14" stroke="#94a3b8" strokeWidth="0.4" />
      <circle cx="20.5" cy="5.5" r="0.7" fill="#0b0f14" stroke="#94a3b8" strokeWidth="0.4" />
      <circle cx="3.5" cy="18.5" r="0.7" fill="#0b0f14" stroke="#94a3b8" strokeWidth="0.4" />
      <circle cx="20.5" cy="18.5" r="0.7" fill="#0b0f14" stroke="#94a3b8" strokeWidth="0.4" />
      {/* Top 16 Header Pin Pads Strip */}
      <line x1="5" y1="5.5" x2="19" y2="5.5" stroke="#ca8a04" strokeWidth="0.8" strokeDasharray="0.6 0.35" />
      {/* Dark Matte Bezel */}
      <rect x="4" y="8" width="16" height="10" rx="0.8" fill="#0f172a" stroke="#334155" strokeWidth="0.6" />
      {/* Blue LCD Screen with 2 Character Rows */}
      <rect x="5.5" y="9.5" width="13" height="7" rx="0.5" fill="#0284c7" />
      <line x1="6.8" y1="11.5" x2="17.2" y2="11.5" stroke="#e0f2fe" strokeWidth="0.8" strokeDasharray="1 0.4" opacity="0.9" />
      <line x1="6.8" y1="14" x2="17.2" y2="14" stroke="#e0f2fe" strokeWidth="0.8" strokeDasharray="1 0.4" opacity="0.9" />
    </svg>
  );
}

export function PirIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="5" y="7" width="14" height="13" rx="1.5" fill="#0284c7" />
      <circle cx="12" cy="13" r="5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
      <circle cx="12" cy="13" r="1.5" fill="#ef4444" />
    </svg>
  );
}

export function Dht11Icon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="6" y="5" width="12" height="14" rx="2" fill="#0ea5e9" stroke="#0284c7" strokeWidth="1" />
      <line x1="8" y1="8" x2="16" y2="8" stroke="#0369a1" strokeWidth="1" />
      <line x1="8" y1="11" x2="16" y2="11" stroke="#0369a1" strokeWidth="1" />
      <line x1="8" y1="14" x2="16" y2="14" stroke="#0369a1" strokeWidth="1" />
    </svg>
  );
}

export function KeypadIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <rect x="4" y="4" width="16" height="16" rx="2" fill="#181e26" stroke="#475569" strokeWidth="1" />
      <circle cx="7.5" cy="7.5" r="1.2" fill="#cbd5e1" />
      <circle cx="10.5" cy="7.5" r="1.2" fill="#cbd5e1" />
      <circle cx="13.5" cy="7.5" r="1.2" fill="#cbd5e1" />
      <circle cx="16.5" cy="7.5" r="1.2" fill="#38bdf8" />
      <circle cx="7.5" cy="10.5" r="1.2" fill="#cbd5e1" />
      <circle cx="10.5" cy="10.5" r="1.2" fill="#cbd5e1" />
      <circle cx="13.5" cy="10.5" r="1.2" fill="#cbd5e1" />
      <circle cx="16.5" cy="10.5" r="1.2" fill="#38bdf8" />
      <circle cx="7.5" cy="13.5" r="1.2" fill="#cbd5e1" />
      <circle cx="10.5" cy="13.5" r="1.2" fill="#cbd5e1" />
      <circle cx="13.5" cy="13.5" r="1.2" fill="#cbd5e1" />
      <circle cx="16.5" cy="13.5" r="1.2" fill="#38bdf8" />
      <circle cx="7.5" cy="16.5" r="1.2" fill="#cbd5e1" />
      <circle cx="10.5" cy="16.5" r="1.2" fill="#cbd5e1" />
      <circle cx="13.5" cy="16.5" r="1.2" fill="#cbd5e1" />
      <circle cx="16.5" cy="16.5" r="1.2" fill="#38bdf8" />
    </svg>
  );
}

/* =========================================================
   22. 4-DIGIT 7-SEGMENT DISPLAY CLOCK MODULE (TM1637 / 3642BH)
   Exact top-down visual matching reference: blue PCB, 4 mounting
   holes, white-rimmed 3642BH dark module, beveled slanted red
   7-segment digits + center colon, J1 right-angle CLK/DIO/VCC/GND
   ========================================================= */
export function Tm1637Visual({
  component,
  selectedPinId,
  onPinClick,
  registerPinRef,
  isActive = false,
  tm1637Output,
}: ComponentVisualProps) {
  const fallbackText = String(component.properties["displayText"] ?? "12:00");
  const fallbackColon = component.properties["colon"] !== false;
  const fallbackBrightness =
    typeof component.properties["brightness"] === "number"
      ? component.properties["brightness"]
      : 7;

  const activeData =
    tm1637Output ??
    encodeTm1637Text(fallbackText, fallbackColon, fallbackBrightness);

  const isDisplayLit = Boolean(isActive);
  const brightnessFactor = Math.max(0.28, Math.min(1, (activeData.brightness + 1) / 8));
  const litColor = "#ff2b2b";
  const litHighlight = "#ff7878";
  const unlitColor = "#b5b8be";

  const TM1637_PINS = [
    { id: "clk", label: "CLK", y: 30, title: "TM1637 Clock Input (Digital GPIO)" },
    { id: "dio", label: "DIO", y: 44, title: "TM1637 Data I/O (Digital GPIO)" },
    { id: "vcc", label: "VCC", y: 58, title: "Power Supply (+3.3V / +5V)" },
    { id: "gnd", label: "GND", y: 72, title: "Common Ground (0V)" },
  ];

  // Digit slot X coordinates inside the 112x54 dark display face (x=25..137)
  const digitXs = [31, 55, 86, 110];
  const digitScale = 0.56;
  const digitY = 30.5;

  return (
    <div className="orbit-custom-component orbit-tm1637-component">
      <svg viewBox="0 0 196 100" width="196" height="100">
        {/* 1. Royal Blue PCB Body */}
        <rect
          x="4"
          y="6"
          width="154"
          height="88"
          rx="6"
          fill="#0b5ca8"
          stroke="#073d73"
          strokeWidth="1.5"
        />
        <rect
          x="6"
          y="8"
          width="150"
          height="84"
          rx="4.5"
          fill="none"
          stroke="rgba(147, 197, 253, 0.25)"
          strokeWidth="0.8"
        />

        {/* Subtle PCB copper traces under solder mask */}
        <path
          d="M 40 20 L 40 14 L 116 14 L 116 20 M 138 30 L 145 30 M 138 44 L 145 44 M 138 58 L 145 58 M 138 72 L 145 72"
          fill="none"
          stroke="#0f70c7"
          strokeWidth="1.2"
          opacity="0.8"
        />

        {/* 4 Corner Mounting Holes (silver/white annular ring + dark drill center) */}
        {[
          { cx: 12, cy: 14 },
          { cx: 150, cy: 14 },
          { cx: 12, cy: 86 },
          { cx: 150, cy: 86 },
        ].map((hole, idx) => (
          <g key={idx}>
            <circle cx={hole.cx} cy={hole.cy} r="5.2" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.7" />
            <circle cx={hole.cx} cy={hole.cy} r="3.2" fill="#07121e" />
          </g>
        ))}

        {/* Silkscreen "U1", "J1", and "4-Digit Display  v1.0" matching real PCB */}
        <text
          x="76"
          y="18.5"
          fill="#e2e8f0"
          fontSize="5.5"
          fontFamily="monospace"
          fontWeight="700"
          textAnchor="middle"
        >
          U1
        </text>
        <text
          x="148"
          y="22.5"
          fill="#e2e8f0"
          fontSize="5.5"
          fontFamily="monospace"
          fontWeight="700"
          textAnchor="middle"
        >
          J1
        </text>
        <text
          x="69"
          y="90.5"
          fill="#f1f5f9"
          fontSize="6.6"
          fontFamily="monospace"
          fontWeight="700"
          textAnchor="middle"
          letterSpacing="0.3"
        >
          4-Digit Display
        </text>
        <text
          x="121"
          y="90.5"
          fill="#f1f5f9"
          fontSize="5.8"
          fontFamily="monospace"
          fontWeight="700"
          textAnchor="middle"
        >
          v1.0
        </text>

        {/* 2. White-Walled 3642BH Display Package & Dark Matte Front Face */}
        <rect
          x="24"
          y="22"
          width="114"
          height="57"
          rx="1.5"
          fill="#f1f5f9"
          stroke="#cbd5e1"
          strokeWidth="0.9"
        />
        <rect
          x="25.5"
          y="23.5"
          width="111"
          height="54"
          rx="1"
          fill="#1b1c20"
          stroke="#0f172a"
          strokeWidth="0.6"
        />

        {/* 3. Authentic Beveled & Slanted 4-Digit 7-Segment LEDs + Center Colon */}
        {digitXs.map((dx, digitIdx) => {
          const mask = isDisplayLit ? activeData.segments[digitIdx] ?? 0 : 0;
          return (
            <g
              key={digitIdx}
              transform={`translate(${dx}, ${digitY}) skewX(-8) scale(${digitScale})`}
            >
              {TM1637_SEGMENT_POLYGONS.map((seg) => {
                const isSegOn = isDisplayLit && (mask & seg.bit) !== 0;
                const pts = seg.points.map(([px, py]) => `${px},${py}`).join(" ");
                return (
                  <polygon
                    key={seg.key}
                    points={pts}
                    fill={isSegOn ? litColor : unlitColor}
                    fillOpacity={isSegOn ? brightnessFactor : 0.78}
                    stroke={isSegOn ? litHighlight : "#26282e"}
                    strokeWidth={isSegOn ? 0.65 : 0.45}
                  />
                );
              })}
            </g>
          );
        })}

        {/* Center Clock Colon (Two Dots Between Digit 2 and Digit 3) */}
        {[43, 56].map((cy, idx) => {
          const isColonOn = isDisplayLit && activeData.colon;
          return (
            <circle
              key={idx}
              cx={idx === 0 ? 78.6 : 77.2}
              cy={cy}
              r="2.1"
              fill={isColonOn ? litColor : unlitColor}
              fillOpacity={isColonOn ? brightnessFactor : 0.78}
              stroke={isColonOn ? litHighlight : "#26282e"}
              strokeWidth="0.45"
            />
          );
        })}

        {/* 4. Right-Side Black Header Shroud + 4 Horizontal Male Pins (CLK, DIO, VCC, GND) */}
        <rect
          x="143"
          y="24.5"
          width="9"
          height="53"
          rx="1"
          fill="#18181b"
          stroke="#09090b"
          strokeWidth="0.8"
        />

        {TM1637_PINS.map((pin) => {
          const isSelected = selectedPinId === pin.id;
          return (
            <g key={pin.id}>
              {/* Black plastic separator rib */}
              <rect x="143.5" y={pin.y - 4.5} width="8" height="9" rx="0.5" fill="#27272a" />
              {/* Solder pad on PCB */}
              <circle cx="147.5" cy={pin.y} r="2.6" fill="#ca8a04" stroke="#eab308" strokeWidth="0.6" />
              {/* Metallic horizontal male pin extending right */}
              <rect
                x="148"
                y={pin.y - 1.35}
                width="36"
                height="2.7"
                rx="0.5"
                fill="#cbd5e1"
                stroke="#64748b"
                strokeWidth="0.4"
              />
              {/* Interactive Pin Hotspot at tip */}
              <g
                transform={`translate(184, ${pin.y})`}
                onClick={(e) => onPinClick(e, component.id, pin.id)}
                style={{ cursor: "crosshair" }}
                aria-label={`${pin.label} - ${pin.title}`}
              >
                <circle cx="0" cy="0" r="7.5" fill="transparent" />
                <circle
                  cx="0"
                  cy="0"
                  r="3.2"
                  fill={isSelected ? "#38bdf8" : "#94a3b8"}
                  stroke="#0f172a"
                  strokeWidth="0.8"
                />
                {isSelected && (
                  <circle
                    cx="0"
                    cy="0"
                    r="6.8"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2"
                    className="orbit-pin-selected-glow"
                  />
                )}
                <text
                  x="-11"
                  y="-3.8"
                  fill="#f8fafc"
                  fontSize="5.2"
                  fontFamily="monospace"
                  fontWeight="700"
                  textAnchor="end"
                  style={{ paintOrder: "stroke", stroke: "#0b1220", strokeWidth: 1.6 }}
                >
                  {pin.label}
                </text>
                <foreignObject x="-5" y="-5" width="10" height="10" pointerEvents="none">
                  <div
                    ref={(el) => registerPinRef?.(`${component.id}:${pin.id}`, el)}
                    style={{ width: 10, height: 10 }}
                  />
                </foreignObject>
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
