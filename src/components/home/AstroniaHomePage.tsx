import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence, useMotionValue } from "framer-motion";
import Lenis from "lenis";
import {
  getSavedProjectsFromStorage,
  deleteSavedProjectFromStorage,
  type SavedProjectItem,
} from "../../core/project/savedProjectsStore";

interface AstroniaHomePageProps {
  onLaunchStudio: () => void;
  onLoadTemplate: (templateId: string) => void;
  onLoadSavedProject?: (project: SavedProjectItem) => void;
}

interface ComponentItem {
  id: string;
  name: string;
  category: "mcu" | "sensors" | "actuators" | "displays" | "io" | "passives";
  categoryLabel: string;
  badge: string;
  designator: string;
  spec: string;
  desc: string;
}

interface TemplateItem {
  id: string;
  templateId: string;
  title: string;
  tagline: string;
  desc: string;
  badge: string;
  components: string[];
  isBlank?: boolean;
}

interface PinDetail {
  pin: string;
  name: string;
  mode: string;
  voltage: string;
  registers: string;
  desc: string;
  example: string;
}

const TYPED_PHRASES = [
  "embedded systems & robotics.",
  "SPICE circuit simulation.",
  "production-grade C++ firmware.",
  "interactive 3D digital twins.",
  "Gemini AI hardware intelligence.",
];

// Authentic Electronic Schematic SVG Symbols for Hardware Components (Pure Crisp White)
const renderComponentSymbol = (id: string) => {
  switch (id) {
    case "alpha":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <polygon
            points="32,6 55,19.3 55,44.7 32,58 9,44.7 9,19.3"
            fill="rgba(255,255,255,0.04)"
            stroke="#ffffff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect
            x="22"
            y="20"
            width="20"
            height="24"
            rx="2"
            fill="rgba(255,255,255,0.08)"
            stroke="#ffffff"
            strokeWidth="1.5"
          />
          <path d="M28 20 A4 4 0 0 0 36 20" fill="transparent" stroke="#ffffff" strokeWidth="1.3" />
          <line x1="13" y1="26" x2="22" y2="26" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="11" y1="32" x2="22" y2="32" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="13" y1="38" x2="22" y2="38" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="42" y1="26" x2="51" y2="26" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="42" y1="32" x2="53" y2="32" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="42" y1="38" x2="51" y2="38" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="32" y1="11" x2="32" y2="17" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="32" y1="47" x2="32" y2="53" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" />
          <text x="32" y="34.5" fill="#ffffff" fontSize="6" fontFamily="monospace" fontWeight="700" textAnchor="middle" letterSpacing="0.5">MCU</text>
        </svg>
      );
    case "breadboard":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="10" y="14" width="44" height="36" rx="3" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="14" y1="18" x2="50" y2="18" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="14" y1="46" x2="50" y2="46" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="14" y1="32" x2="50" y2="32" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.5" />
          <circle cx="20" cy="25" r="1.2" fill="#ffffff" />
          <circle cx="28" cy="25" r="1.2" fill="#ffffff" />
          <circle cx="36" cy="25" r="1.2" fill="#ffffff" />
          <circle cx="44" cy="25" r="1.2" fill="#ffffff" />
          <circle cx="20" cy="39" r="1.2" fill="#ffffff" />
          <circle cx="28" cy="39" r="1.2" fill="#ffffff" />
          <circle cx="36" cy="39" r="1.2" fill="#ffffff" />
          <circle cx="44" cy="39" r="1.2" fill="#ffffff" />
        </svg>
      );
    case "sonar":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="10" y="22" width="44" height="24" rx="3" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="22" cy="34" r="7" stroke="#ffffff" strokeWidth="1.8" fill="rgba(255,255,255,0.08)" />
          <circle cx="22" cy="34" r="2.5" fill="#ffffff" />
          <circle cx="42" cy="34" r="7" stroke="#ffffff" strokeWidth="1.8" fill="rgba(255,255,255,0.08)" />
          <circle cx="42" cy="34" r="2.5" fill="#ffffff" />
          <path d="M15 15 A12 12 0 0 1 29 15" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M35 15 A12 12 0 0 1 49 15" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="26" y1="46" x2="26" y2="54" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="30" y1="46" x2="30" y2="54" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="34" y1="46" x2="34" y2="54" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="38" y1="46" x2="38" y2="54" stroke="#ffffff" strokeWidth="1.5" />
        </svg>
      );
    case "dht11":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="16" y="12" width="32" height="38" rx="3" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="22" y1="18" x2="42" y2="18" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="22" y1="23" x2="42" y2="23" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="22" y1="28" x2="42" y2="28" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M32 34 C30 38 27 40 27 43 A5 5 0 0 0 37 43 C37 40 34 38 32 34 Z" fill="rgba(255,255,255,0.18)" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="22" y1="50" x2="22" y2="56" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="28" y1="50" x2="28" y2="56" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="36" y1="50" x2="36" y2="56" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="42" y1="50" x2="42" y2="56" stroke="#ffffff" strokeWidth="1.8" />
        </svg>
      );
    case "pir":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="12" y="36" width="40" height="12" rx="2" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M20 36 A12 12 0 0 1 44 36 Z" fill="rgba(255,255,255,0.08)" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M12 24 A24 24 0 0 1 52 24" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="3 3" />
          <path d="M18 18 A18 18 0 0 1 46 18" stroke="#ffffff" strokeWidth="1.4" />
          <circle cx="32" cy="14" r="2" fill="#ffffff" />
          <line x1="24" y1="48" x2="24" y2="55" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="32" y1="48" x2="32" y2="55" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="40" y1="48" x2="40" y2="55" stroke="#ffffff" strokeWidth="1.8" />
        </svg>
      );
    case "ldr":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="48" y1="32" x2="58" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="32" cy="32" r="16" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="38 4" fill="rgba(255,255,255,0.03)" />
          <path d="M16 32 L20 26 L24 38 L28 26 L32 38 L36 26 L40 38 L44 26 L48 32" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 12 L26 20 M26 20 L21 20 M26 20 L26 15" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 8 L34 16 M34 16 L29 16 M34 16 L34 11" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "servo":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="18" y="24" width="28" height="26" rx="2" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="12" y="28" width="6" height="4" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.5" />
          <rect x="46" y="28" width="6" height="4" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.5" />
          <circle cx="28" cy="20" r="5" fill="rgba(255,255,255,0.08)" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M20 20 L48 12" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
          <circle cx="28" cy="20" r="2" fill="#ffffff" />
          <circle cx="46" cy="12.5" r="1.5" fill="#ffffff" />
          <path d="M40 28 A12 12 0 0 1 48 20" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="2 2" />
        </svg>
      );
    case "motor":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <circle cx="32" cy="32" r="16" stroke="#ffffff" strokeWidth="2" fill="rgba(255,255,255,0.04)" />
          <text x="32" y="38" fill="#ffffff" fontSize="16" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">M</text>
          <rect x="10" y="28" width="6" height="8" fill="#ffffff" />
          <rect x="48" y="28" width="6" height="8" fill="#ffffff" />
          <line x1="4" y1="32" x2="10" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="54" y1="32" x2="60" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <text x="14" y="22" fill="#ffffff" fontSize="10" fontWeight="bold">+</text>
          <text x="47" y="22" fill="#ffffff" strokeOpacity="0.6" fontSize="10" fontWeight="bold">-</text>
        </svg>
      );
    case "buzzer":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <path d="M18 20 L28 20 L38 12 L38 52 L28 44 L18 44 Z" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M44 24 A12 12 0 0 1 44 40" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M50 18 A20 20 0 0 1 50 46" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="8" y1="26" x2="18" y2="26" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="8" y1="38" x2="18" y2="38" stroke="#ffffff" strokeWidth="1.8" />
        </svg>
      );
    case "oled":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="10" y="14" width="44" height="36" rx="2" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="14" y="18" width="36" height="24" fill="rgba(255,255,255,0.08)" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1" />
          <path d="M16 30 Q20 22 25 30 T34 30 T43 30 T48 30" stroke="#ffffff" strokeWidth="1.8" fill="none" />
          <line x1="16" y1="22" x2="32" y2="22" stroke="#ffffff" strokeWidth="1.2" />
          <line x1="22" y1="50" x2="22" y2="56" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="28" y1="50" x2="28" y2="56" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="36" y1="50" x2="36" y2="56" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="42" y1="50" x2="42" y2="56" stroke="#ffffff" strokeWidth="1.5" />
        </svg>
      );
    case "lcd":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="6" y="18" width="52" height="28" rx="2" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="12" y="22" width="40" height="20" fill="rgba(255,255,255,0.08)" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="1" />
          <line x1="15" y1="27" x2="49" y2="27" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="3 1.5" />
          <line x1="15" y1="35" x2="49" y2="35" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="3 1.5" />
        </svg>
      );
    case "led":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="40" y1="32" x2="56" y2="32" stroke="#ffffff" strokeWidth="2" />
          <polygon points="24,20 24,44 40,32" fill="rgba(255,255,255,0.2)" stroke="#ffffff" strokeWidth="2" />
          <line x1="40" y1="18" x2="40" y2="46" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M30 18 L38 10 M38 10 L33 10 M38 10 L38 15" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 22 L46 14 M46 14 L41 14 M46 14 L46 19" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "rgb":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="16" y1="46" x2="48" y2="46" stroke="#ffffff" strokeWidth="2" />
          <line x1="32" y1="46" x2="32" y2="56" stroke="#ffffff" strokeWidth="2" />
          <polygon points="16,34 16,46 22,40" fill="rgba(255,255,255,0.15)" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="16" y1="18" x2="16" y2="34" stroke="#ffffff" strokeWidth="1.8" />
          <polygon points="28,34 28,46 34,40" fill="rgba(255,255,255,0.15)" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="32" y1="18" x2="32" y2="34" stroke="#ffffff" strokeWidth="1.8" />
          <polygon points="40,34 40,46 46,40" fill="rgba(255,255,255,0.15)" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="48" y1="18" x2="48" y2="34" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="16" cy="14" r="2.5" fill="#ffffff" />
          <circle cx="32" cy="14" r="2.5" fill="#ffffff" />
          <circle cx="48" cy="14" r="2.5" fill="#ffffff" />
        </svg>
      );
    case "button":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="36" x2="22" y2="36" stroke="#ffffff" strokeWidth="2" />
          <line x1="42" y1="36" x2="56" y2="36" stroke="#ffffff" strokeWidth="2" />
          <circle cx="22" cy="36" r="3" fill="transparent" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="42" cy="36" r="3" fill="transparent" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="18" y1="26" x2="46" y2="26" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="32" y1="14" x2="32" y2="26" stroke="#ffffff" strokeWidth="2" />
          <rect x="24" y="10" width="16" height="4" rx="1" fill="#ffffff" />
        </svg>
      );
    case "pot":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="16" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="48" y1="32" x2="56" y2="32" stroke="#ffffff" strokeWidth="1.8" />
          <path d="M16 32 L20 25 L24 39 L28 25 L32 39 L36 25 L40 39 L44 25 L48 32" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="32" y1="12" x2="32" y2="28" stroke="#ffffff" strokeWidth="2" />
          <polygon points="32,29 28,22 36,22" fill="#ffffff" />
          <circle cx="32" cy="10" r="2.5" fill="#ffffff" />
        </svg>
      );
    case "switch":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke="#ffffff" strokeWidth="2" />
          <circle cx="22" cy="32" r="3" fill="transparent" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="44" cy="22" r="3" fill="transparent" stroke="#ffffff" strokeWidth="1.8" />
          <circle cx="44" cy="42" r="3" fill="transparent" stroke="#ffffff" strokeWidth="1.8" />
          <line x1="47" y1="22" x2="56" y2="22" stroke="#ffffff" strokeWidth="2" />
          <line x1="47" y1="42" x2="56" y2="42" stroke="#ffffff" strokeWidth="2" />
          <line x1="24" y1="31" x2="42" y2="24" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "resistor":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="48" y1="32" x2="58" y2="32" stroke="#ffffff" strokeWidth="2" />
          <path d="M16 32 L20 22 L24 42 L28 22 L32 42 L36 22 L40 42 L44 22 L48 32" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "cap":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="26" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="38" y1="32" x2="56" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="26" y1="18" x2="26" y2="46" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M38 18 Q32 32 38 46" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <text x="17" y="24" fill="#ffffff" fontSize="11" fontWeight="bold">+</text>
        </svg>
      );
    case "diode":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="40" y1="32" x2="56" y2="32" stroke="#ffffff" strokeWidth="2" />
          <polygon points="24,18 24,46 40,32" fill="rgba(255,255,255,0.2)" stroke="#ffffff" strokeWidth="2" />
          <line x1="40" y1="16" x2="40" y2="48" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "npn":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <circle cx="32" cy="32" r="18" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="3 3" />
          <line x1="8" y1="32" x2="24" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="24" y1="20" x2="24" y2="44" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="24" y1="26" x2="42" y2="16" stroke="#ffffff" strokeWidth="2" />
          <line x1="42" y1="16" x2="42" y2="8" stroke="#ffffff" strokeWidth="2" />
          <line x1="24" y1="38" x2="42" y2="48" stroke="#ffffff" strokeWidth="2" />
          <line x1="42" y1="48" x2="42" y2="56" stroke="#ffffff" strokeWidth="2" />
          <polygon points="34,44 42,48 40,40" fill="#ffffff" />
        </svg>
      );
    case "battery":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="42" y1="32" x2="56" y2="32" stroke="#ffffff" strokeWidth="2" />
          <line x1="22" y1="18" x2="22" y2="46" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="24" x2="28" y2="40" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="36" y1="18" x2="36" y2="46" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="24" x2="42" y2="40" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          <text x="14" y="24" fill="#ffffff" fontSize="11" fontWeight="bold">+</text>
          <text x="47" y="24" fill="#ffffff" strokeOpacity="0.6" fontSize="11" fontWeight="bold">-</text>
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="16" y="16" width="32" height="32" rx="4" stroke="#ffffff" strokeWidth="2" />
          <circle cx="32" cy="32" r="6" fill="#ffffff" />
        </svg>
      );
  }
};

// Deterministic organic scatter offsets for authentic workbench constellation layout (non-serial, non-inline)
const SCATTER_OFFSETS = [
  { x: -16, y: 18, r: -6 },
  { x: 22, y: -22, r: 5 },
  { x: -28, y: 14, r: -8 },
  { x: 14, y: 26, r: 7 },
  { x: 30, y: -16, r: -4 },
  { x: -20, y: -22, r: 9 },
  { x: 18, y: 20, r: -7 },
  { x: -26, y: 26, r: 6 },
  { x: 24, y: -24, r: -5 },
  { x: -14, y: -18, r: 8 },
  { x: 28, y: 16, r: -9 },
  { x: -30, y: -14, r: 4 },
  { x: 18, y: 24, r: -6 },
  { x: -18, y: 25, r: 7 },
  { x: 26, y: -20, r: -7 },
  { x: -24, y: 18, r: 5 },
  { x: 16, y: -26, r: -8 },
  { x: -18, y: -16, r: 6 },
  { x: 28, y: 18, r: -5 },
  { x: -20, y: 22, r: 7 },
  { x: 15, y: -18, r: -4 },
];

export
  function useDraggableComponentPos(initialX = 0, initialY = 0) {
  const x = useMotionValue(initialX);
  const y = useMotionValue(initialY);
  const [pos, setPos] = useState({ x: initialX, y: initialY });

  useEffect(() => {
    const unsubX = x.on("change", (latestX) => {
      setPos((p) => ({ ...p, x: Math.round(latestX) }));
    });
    const unsubY = y.on("change", (latestY) => {
      setPos((p) => ({ ...p, y: Math.round(latestY) }));
    });
    return () => {
      unsubX();
      unsubY();
    };
  }, [x, y]);

  return { x, y, pos };
}

const AstroniaHomePage: React.FC<AstroniaHomePageProps> = ({
  onLaunchStudio,
  onLoadTemplate,
  onLoadSavedProject,
}) => {
  // Typewriter animation state
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [currentText, setCurrentText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        searchInputRef.current &&
        !searchInputRef.current.contains(target) &&
        searchDropdownRef.current &&
        !searchDropdownRef.current.contains(target)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Component Lab filtering & interactive symbol hover
  const [selectedCompCategory, setSelectedCompCategory] = useState<string>("all");
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);

  // Docs interactive state
  const [activeDocTab, setActiveDocTab] = useState<"pins" | "wiring" | "cpp">("pins");
  const [selectedPin, setSelectedPin] = useState<string>("D13");
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // User Saved Projects Store
  const [savedProjects, setSavedProjects] = useState<SavedProjectItem[]>(() =>
    getSavedProjectsFromStorage()
  );

  const handleDeleteSavedProject = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to remove this saved project from recents?")) {
      const remaining = deleteSavedProjectFromStorage(id);
      setSavedProjects(remaining);
    }
  };


  // 120 FPS Premium Smooth Momentum Scroll Instance
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.8,
    });
    lenisRef.current = lenis;

    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
      window.scrollTo(0, 0);
    };
  }, []);

  // 1. Typewriter Animation Loop
  useEffect(() => {
    const fullPhrase: string = TYPED_PHRASES[phraseIdx] ?? "embedded systems & robotics.";
    let timer: ReturnType<typeof setTimeout>;

    if (!isDeleting) {
      if (currentText.length < fullPhrase.length) {
        timer = setTimeout(() => {
          setCurrentText(fullPhrase.slice(0, currentText.length + 1));
        }, 55);
      } else {
        // Completed typing full phrase; hold before erasing
        timer = setTimeout(() => {
          setIsDeleting(true);
        }, 2200);
      }
    } else {
      if (currentText.length > 0) {
        timer = setTimeout(() => {
          setCurrentText(fullPhrase.slice(0, currentText.length - 1));
        }, 28);
      } else {
        // Erased; cycle to next phrase
        setIsDeleting(false);
        setPhraseIdx((prev) => (prev + 1) % TYPED_PHRASES.length);
      }
    }

    return () => clearTimeout(timer);
  }, [currentText, isDeleting, phraseIdx]);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, { offset: -24, duration: 1.15 });
      } else {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCodeId(id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "1") {
        e.preventDefault();
        onLaunchStudio();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onLaunchStudio]);

  // Hardware components catalog with authentic schematic designators
  const COMPONENTS: ComponentItem[] = [
    {
      id: "alpha",
      name: "Astronics Alpha",
      category: "mcu",
      categoryLabel: "MCU & Controller",
      badge: "MCU",
      designator: "U1 • MCU",
      spec: "16MHz ATmega328P • DIP-28 • 14 I/O • 6 PWM",
      desc: "Flagship 8-bit AVR microcontroller with 14 digital I/O, 6 hardware PWM channels, and 6 high-precision analog ADC pins.",
    },
    {
      id: "breadboard",
      name: "Half Breadboard",
      category: "mcu",
      categoryLabel: "MCU & Controller",
      badge: "PROTOTYPING",
      designator: "BB1 • 400P",
      spec: "400 Tie-Points • Dual 5V/GND Rails",
      desc: "Solderless prototyping matrix with continuous power rails for distributing 5V and GND cleanly across circuits.",
    },
    {
      id: "sonar",
      name: "Ultrasonic HC-SR04",
      category: "sensors",
      categoryLabel: "Sensors",
      badge: "ACOUSTIC",
      designator: "SEN1 • HC-SR04",
      spec: "2cm – 400cm Range • 3mm Resolution",
      desc: "Dual-transducer acoustic rangefinder with 3mm resolution providing non-contact distance measurements via sonic burst echo timing.",
    },
    {
      id: "dht11",
      name: "DHT11 Sensor",
      category: "sensors",
      categoryLabel: "Sensors",
      badge: "CLIMATE",
      designator: "SEN2 • DHT11",
      spec: "0-50°C (±2°C) • 20-90% RH (±5%)",
      desc: "Calibrated digital composite sensor reading real-time ambient temperature and relative humidity over a single digital pin.",
    },
    {
      id: "pir",
      name: "PIR Motion Sensor",
      category: "sensors",
      categoryLabel: "Sensors",
      badge: "INFRARED",
      designator: "SEN3 • PIR",
      spec: "7m Range • 120° Angle • Pyroelectric",
      desc: "Passive infrared detector sensing movement and thermal emissions from humans and robotics obstacles.",
    },
    {
      id: "ldr",
      name: "Photoresistor (LDR)",
      category: "sensors",
      categoryLabel: "Sensors",
      badge: "OPTICAL",
      designator: "R_LDR • PHOTO",
      spec: "5kΩ Light – 500kΩ Dark Variable",
      desc: "Cadmium-sulfide light sensor dropping resistance proportionally to ambient luminous intensity.",
    },
    {
      id: "servo",
      name: "Micro Servo SG90",
      category: "actuators",
      categoryLabel: "Actuators",
      badge: "POSITIONING",
      designator: "M1 • SERVO",
      spec: "0° – 180° Range • 50Hz PWM • 1.8kg·cm",
      desc: "Geared micro rotary actuator accepting 1ms–2ms pulse widths for precise 0°–180° robotic articulation.",
    },
    {
      id: "motor",
      name: "DC Brushed Motor",
      category: "actuators",
      categoryLabel: "Actuators",
      badge: "TRACTION",
      designator: "M2 • MOTOR",
      spec: "5V High-Torque • Bidirectional PWM",
      desc: "Continuous bidirectional motor for robot drive wheels with variable PWM duty cycle speed tuning.",
    },
    {
      id: "buzzer",
      name: "Piezo Buzzer",
      category: "actuators",
      categoryLabel: "Actuators",
      badge: "ACOUSTIC",
      designator: "LS1 • BUZZER",
      spec: "100Hz – 10kHz Frequency • 85dB",
      desc: "Resonant acoustic transducer producing audible frequencies, error beeps, and musical tones via PWM square waves.",
    },
    {
      id: "oled",
      name: "OLED Display 128x64",
      category: "displays",
      categoryLabel: "Displays",
      badge: "GRAPHICAL",
      designator: "DISP1 • 128x64",
      spec: "0.96\" SSD1306 • I2C @ 0x3C • High Contrast",
      desc: "Monochrome high-contrast graphical display connected over standard 2-wire I2C bus @ address 0x3C.",
    },
    {
      id: "lcd",
      name: "LCD 16x2 Display",
      category: "displays",
      categoryLabel: "Displays",
      badge: "TELEMETRY",
      designator: "DISP2 • 16x2",
      spec: "HD44780 • 32 Chars • I2C Expander @ 0x27",
      desc: "Alphanumeric 32-character liquid crystal screen for system telemetry and sensor readouts @ 0x27.",
    },
    {
      id: "led",
      name: "Standard 5mm LED",
      category: "io",
      categoryLabel: "Inputs & Controls",
      badge: "INDICATOR",
      designator: "D_LED • 5mm",
      spec: "20mA • 2.0V Forward Drop • 630nm",
      desc: "Semiconductor gallium-arsenide indicator diode for digital pin state visualization and output testing.",
    },
    {
      id: "rgb",
      name: "RGB LED (Cathode)",
      category: "io",
      categoryLabel: "Inputs & Controls",
      badge: "FULL-COLOR",
      designator: "LED_RGB • 4P",
      spec: "Common Cathode • 4-Pin • 16M Colors",
      desc: "Tri-color red, green, and blue emitter enabling 16-million full-spectrum PWM color mixing.",
    },
    {
      id: "button",
      name: "Tactile Push Button",
      category: "io",
      categoryLabel: "Inputs & Controls",
      badge: "TRIGGER",
      designator: "SW1 • TACT",
      spec: "SPST Momentary • Normally Open • 50mA",
      desc: "Normally-open mechanical switch for triggering digital inputs or hardware MCU interrupts.",
    },
    {
      id: "pot",
      name: "Potentiometer 10k",
      category: "io",
      categoryLabel: "Inputs & Controls",
      badge: "ANALOG",
      designator: "VR1 • 10kΩ",
      spec: "0 – 10,000Ω Linear • 300° Rotary Range",
      desc: "3-terminal rotary variable resistor providing an adjustable 0.0V to 5.0V voltage divider for ADC inputs.",
    },
    {
      id: "switch",
      name: "Slide Switch SPDT",
      category: "io",
      categoryLabel: "Inputs & Controls",
      badge: "SELECTOR",
      designator: "SW2 • SPDT",
      spec: "Dual-Throw • 3-Pin • 300mA 5V",
      desc: "Mechanical sliding switch for routing VCC power rails or toggling manual circuit state modes.",
    },
    {
      id: "resistor",
      name: "Resistor (220Ω)",
      category: "passives",
      categoryLabel: "Passives & Power",
      badge: "LIMITER",
      designator: "R1 • 220Ω",
      spec: "220Ω • 1/4W Metal Film • 5% Tolerance",
      desc: "Current-limiting and pull-up bias resistor protecting semiconductors from over-current damage.",
    },
    {
      id: "cap",
      name: "Capacitor (100µF)",
      category: "passives",
      categoryLabel: "Passives & Power",
      badge: "FILTER",
      designator: "C1 • 100µF",
      spec: "100µF • 16V Electrolytic • Polarized",
      desc: "Electrolytic storage capacitor smoothing power rail ripple and filtering motor switching spikes.",
    },
    {
      id: "diode",
      name: "Diode (1N4007)",
      category: "passives",
      categoryLabel: "Passives & Power",
      badge: "RECTIFIER",
      designator: "D1 • 1N4007",
      spec: "1A 1000V • Fast Recovery • Axial",
      desc: "Silicon rectifier diode providing reverse-voltage protection and suppressing inductive flyback spikes from motors.",
    },
    {
      id: "npn",
      name: "NPN Transistor (2N2222)",
      category: "passives",
      categoryLabel: "Passives & Power",
      badge: "AMPLIFIER",
      designator: "Q1 • 2N2222",
      spec: "800mA 40V • TO-92 • hFE 100-300",
      desc: "Bipolar junction transistor acting as a fast digital switch for driving high-current coils, relays, and motors.",
    },
    {
      id: "battery",
      name: "9V Alkaline Battery",
      category: "passives",
      categoryLabel: "Passives & Power",
      badge: "POWER CELL",
      designator: "BT1 • 9V DC",
      spec: "9.0V DC Standalone • 550mAh Chemistry",
      desc: "High-density chemical power source providing untethered mobility for autonomous robotics.",
    },
  ];

  // Pre-existing Templates
  const TEMPLATES: TemplateItem[] = [
    {
      id: "rover",
      templateId: "template-smart",
      title: "Autonomous Sonar Rover",
      tagline: "Ultrasonic Navigation · Dual Motors",
      desc: "Autonomous obstacle-avoiding mobile rover combining HC-SR04 ultrasonic echo timing, SG90 radar scanning, and dual DC motor traction.",
      badge: "ROBOTICS",
      components: ["Astronics Alpha", "HC-SR04 Sonar", "SG90 Servo", "2x DC Motors", "9V Battery"],
    },
    {
      id: "traffic",
      templateId: "template-traffic-light",
      title: "Smart Traffic Controller",
      tagline: "4-Way Intersection · Pedestrian Crossing",
      desc: "Multi-phase street signaling system featuring state-machine sequenced LED arrays, pedestrian push-button interrupt, and audio crosswalk beeps.",
      badge: "AUTOMATION",
      components: ["Astronics Alpha", "3x LEDs (R/Y/G)", "Tactile Push Button", "Piezo Buzzer", "3x Resistors"],
    },
    {
      id: "weather",
      templateId: "template-sensor",
      title: "IoT Weather Monitor",
      tagline: "Climate Telemetry · 128x64 OLED Display",
      desc: "Live meteorological telemetry station sampling ambient temperature and relative humidity with graphical display charts and dew point estimation.",
      badge: "IOT & TELEMETRY",
      components: ["Astronics Alpha", "DHT11 Sensor", "128x64 OLED Display", "10kΩ Pull-up", "Status LED"],
    },
    {
      id: "theremin",
      templateId: "template-theremin",
      title: "Analog Light Theremin",
      tagline: "Optical Frequency Synthesizer · LDR",
      desc: "Cadmium-sulfide photoresistor voltage divider modulating dynamic square wave audio frequencies across a resonant piezo transducer.",
      badge: "AUDIO SYNTH",
      components: ["Astronics Alpha", "Photoresistor LDR", "Piezo Buzzer", "10kΩ Resistor", "Pitch LED"],
    },
    {
      id: "servo-sweep",
      templateId: "template-servo-sweep",
      title: "Servo Angle Sweeper",
      tagline: "Potentiometer Rotary Angle to PWM",
      desc: "Precision analog control converting continuous potentiometer rotary position into calibrated 0°–180° micro servo PWM pulse train.",
      badge: "CONTROL SYSTEMS",
      components: ["Astronics Alpha", "10kΩ Potentiometer", "SG90 Micro Servo", "Feedback LED", "220Ω Resistor"],
    },
    {
      id: "drone",
      templateId: "template-drone",
      title: "Autonomous Quadcopter Drone",
      tagline: "4x High-Speed Rotor Can Actuators",
      desc: "Quadcopter flight control array with 4 vertical brushless drone motors, safety arming switch, and telemetry LED indicators.",
      badge: "AEROSPACE",
      components: ["Astronics Alpha", "4x Lift Motors", "Arming Switch", "Beacon LED"],
    },
    {
      id: "motor",
      templateId: "template-motor",
      title: "DC TT Motor Controller",
      tagline: "H-Bridge High-Torque Actuator Control",
      desc: "DC motor speed regulation with potentiometer throttle, slide switch direction/enable, and status LED.",
      badge: "ACTUATORS",
      components: ["Astronics Alpha", "DC TT Motor", "Throttle Pot", "Slide Switch", "Speed LED"],
    },
    {
      id: "blink",
      templateId: "template-blink",
      title: "Blink an LED (Starter)",
      tagline: "Classic Hello World Electronics Circuit",
      desc: "Classic Hello World circuit switching an external 5mm LED through a 220Ω current-limiting resistor.",
      badge: "STARTER",
      components: ["Astronics Alpha", "Red LED", "220Ω Resistor"],
    },
    {
      id: "blank",
      templateId: "template-blank",
      title: "Blank Robotics Workspace",
      tagline: "Clean Prototyping Canvas · From Scratch",
      desc: "Pristine breadboard workspace with Astronics Alpha microcontroller and dual power distribution rails ready for your custom circuit.",
      badge: "CUSTOM PROJECT",
      components: ["Astronics Alpha", "Half Breadboard", "5V/GND Distribution Rails"],
      isBlank: true,
    },
  ];

  // Pin Details Catalog
  const PIN_DETAILS: Record<string, PinDetail> = {
    D13: {
      pin: "D13",
      name: "Digital Pin 13 / Built-in LED / SPI SCK",
      mode: "Digital I/O • Hardware SPI Clock",
      voltage: "5.0V Logic (Max 40mA)",
      registers: "PORTB Bit 5 • DDRB • SPCR",
      desc: "Hardwired to the onboard surface-mount status LED through a buffering resistor. Also serves as the master SPI Clock (SCK) signal for synchronous peripheral communication.",
      example: "pinMode(13, OUTPUT);\ndigitalWrite(13, HIGH); // Turn on built-in LED\ndelay(500);\ndigitalWrite(13, LOW);  // Turn off",
    },
    D11: {
      pin: "D11",
      name: "Digital Pin 11 (~PWM) / SPI MOSI",
      mode: "Hardware 8-bit PWM • SPI Master Out Slave In",
      voltage: "0V–5.0V PWM (490Hz)",
      registers: "Timer 2 • OCR2A • PORTB Bit 3",
      desc: "High-speed PWM channel driven by Timer 2. Essential for continuous analog-style power modulation, DC motor speed control, and high-speed SPI data transmission.",
      example: "pinMode(11, OUTPUT);\nanalogWrite(11, 180); // 70% PWM duty cycle",
    },
    D10: {
      pin: "D10",
      name: "Digital Pin 10 (~PWM) / SPI SS",
      mode: "Hardware 8-bit PWM • SPI Slave Select",
      voltage: "0V–5.0V PWM (490Hz)",
      registers: "Timer 1 • OCR1B • PORTB Bit 2",
      desc: "PWM output channel and default hardware Slave Select (SS) for the SPI bus. Must remain an output when configured as SPI master.",
      example: "pinMode(10, OUTPUT);\nanalogWrite(10, 128); // 50% PWM square wave",
    },
    D9: {
      pin: "D9",
      name: "Digital Pin 9 (~PWM)",
      mode: "Hardware 8-bit/16-bit PWM",
      voltage: "0V–5.0V PWM (490Hz)",
      registers: "Timer 1 • OCR1A • PORTB Bit 1",
      desc: "Precision PWM output commonly utilized for SG90 micro servos and motor driver pulse generation. Supported by the official Servo library.",
      example: "#include <Servo.h>\nServo arm;\narm.attach(9);\narm.write(90); // Position servo at center (90 deg)",
    },
    D6: {
      pin: "D6",
      name: "Digital Pin 6 (~PWM)",
      mode: "Hardware 8-bit Fast PWM",
      voltage: "0V–5.0V PWM (980Hz)",
      registers: "Timer 0 • OCR0A • PORTD Bit 6",
      desc: "Fast PWM output running at 980Hz. Excellent for smooth LED dimming and acoustic audio tone generation.",
      example: "pinMode(6, OUTPUT);\nfor(int i = 0; i <= 255; i++) {\n  analogWrite(6, i);\n  delay(5);\n}",
    },
    D5: {
      pin: "D5",
      name: "Digital Pin 5 (~PWM)",
      mode: "Hardware 8-bit Fast PWM",
      voltage: "0V–5.0V PWM (980Hz)",
      registers: "Timer 0 • OCR0B • PORTD Bit 5",
      desc: "Paired with D6 on Timer 0 for dual-phase motor speed or LED pulse width modulation at 980Hz.",
      example: "analogWrite(5, 64); // 25% Duty Cycle",
    },
    D3: {
      pin: "D3",
      name: "Digital Pin 3 (~PWM) / INT1",
      mode: "Hardware PWM • External Interrupt 1",
      voltage: "0V–5.0V PWM / 5V Logic",
      registers: "EICRA • EIMSK • Timer 2",
      desc: "External hardware interrupt channel 1. Captures sub-microsecond asynchronous signal transitions (RISING, FALLING, CHANGE) independent of loop execution.",
      example: "attachInterrupt(digitalPinToInterrupt(3), onSensorTrigger, RISING);",
    },
    D2: {
      pin: "D2",
      name: "Digital Pin 2 / INT0",
      mode: "Digital I/O • External Interrupt 0",
      voltage: "5.0V Logic",
      registers: "EICRA • EIMSK • PORTD Bit 2",
      desc: "External hardware interrupt channel 0. Ideal for momentary tactile buttons, rotary encoder pulses, and emergency robotics stop triggers.",
      example: "pinMode(2, INPUT_PULLUP);\nattachInterrupt(digitalPinToInterrupt(2), emergencyStop, FALLING);",
    },
    D1: {
      pin: "D1",
      name: "Digital Pin 1 (TX)",
      mode: "Hardware UART Serial Transmit",
      voltage: "5.0V Logic (115200 baud)",
      registers: "UDR0 • UCSR0B • UCSR0A",
      desc: "Serial transmit line sending telemetry bytes to computer, USB interface, and ORBIT Serial Monitor.",
      example: "Serial.begin(115200);\nSerial.println(\"Astronics Alpha Ready.\");",
    },
    D0: {
      pin: "D0",
      name: "Digital Pin 0 (RX)",
      mode: "Hardware UART Serial Receive",
      voltage: "5.0V Logic (115200 baud)",
      registers: "UDR0 • UCSR0B • UCSR0A",
      desc: "Serial receive line accepting remote commands, baud-rate characters, and external sensor data packets.",
      example: "if (Serial.available() > 0) {\n  char cmd = Serial.read();\n}",
    },
    A0: {
      pin: "A0",
      name: "Analog Pin A0 (ADC0)",
      mode: "10-bit Analog to Digital Converter (ADC)",
      voltage: "0.0V – 5.0V Analog (4.88mV/step)",
      registers: "ADMUX • ADCSRA • ADCL/ADCH",
      desc: "Reads continuous analog voltage levels from 0.0V to 5.0V, mapping input to an integer from 0 to 1023 with 4.88mV precision.",
      example: "int raw = analogRead(A0);\nfloat voltage = (raw / 1023.0) * 5.0;",
    },
    A4: {
      pin: "A4",
      name: "Analog Pin A4 (SDA / ADC4)",
      mode: "10-bit ADC • Hardware I2C Serial Data",
      voltage: "5.0V Logic (Pull-up Required)",
      registers: "TWDR • TWCR • TWBR",
      desc: "Hardware Two-Wire Serial Interface (I2C) Data line. Connects directly to OLED screens, IMUs, RTCs, and sensor matrices using addresses like 0x3C.",
      example: "#include <Wire.h>\nWire.begin();\nWire.beginTransmission(0x3C);",
    },
    A5: {
      pin: "A5",
      name: "Analog Pin A5 (SCL / ADC5)",
      mode: "10-bit ADC • Hardware I2C Serial Clock",
      voltage: "5.0V Logic (100kHz / 400kHz)",
      registers: "TWSR • TWBR • TWCR",
      desc: "Hardware I2C Clock sync line oscillating at 100kHz standard or 400kHz fast mode for synchronizing peripheral bus transactions.",
      example: "Wire.begin(); // Initializes I2C clock on A5",
    },
    "5V": {
      pin: "5V",
      name: "5.0V Regulated Power Rail",
      mode: "Regulated Power Supply Output",
      voltage: "+5.00V DC (Up to 500mA)",
      registers: "Onboard Regulator / USB 5V Bus",
      desc: "Primary regulated power rail supplying clean DC power to breadboards, sensors, displays, and servo motors.",
      example: "// Connect to Breadboard Red (+) Power Rail",
    },
    "3.3V": {
      pin: "3.3V",
      name: "3.3V Auxiliary Power Rail",
      mode: "Regulated Low-Voltage Output",
      voltage: "+3.30V DC (Up to 50mA)",
      registers: "Onboard LDO Regulator",
      desc: "Auxiliary power supply dedicated to low-voltage 3.3V sensor ICs, radio transceivers, and precision components.",
      example: "// Connect to 3.3V Sensitive Sensor VCC",
    },
    GND: {
      pin: "GND",
      name: "Common Ground Reference (0V)",
      mode: "Common Ground Return",
      voltage: "0.00V Reference",
      registers: "Circuit Ground Bus",
      desc: "Common ground potential. All circuits, sensors, actuators, and external power sources MUST tie their ground returns to this pin.",
      example: "// Tie all breadboard blue (-) rails to GND",
    },
  };

  const DEFAULT_PIN_DETAIL: PinDetail = {
    pin: "D13",
    name: "Digital Pin 13 / Built-in LED / SPI SCK",
    mode: "Digital I/O • Hardware SPI Clock",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTB Bit 5 • DDRB • SPCR",
    desc: "Hardwired to the onboard surface-mount status LED through a buffering resistor. Also serves as the master SPI Clock (SCK) signal for synchronous peripheral communication.",
    example: "pinMode(13, OUTPUT);\ndigitalWrite(13, HIGH); // Turn on built-in LED\ndelay(500);\ndigitalWrite(13, LOW);  // Turn off",
  };

  const selectedPinInfo: PinDetail = PIN_DETAILS[selectedPin] ?? DEFAULT_PIN_DETAIL;

  const filteredComponents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return COMPONENTS.filter((comp) => {
      const matchesCategory =
        selectedCompCategory === "all" || comp.category === selectedCompCategory;
      const matchesSearch =
        !q ||
        comp.name.toLowerCase().includes(q) ||
        comp.desc.toLowerCase().includes(q) ||
        comp.spec.toLowerCase().includes(q) ||
        comp.categoryLabel.toLowerCase().includes(q) ||
        comp.badge.toLowerCase().includes(q);
      return q ? matchesSearch : (matchesCategory && matchesSearch);
    });
  }, [selectedCompCategory, searchQuery]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return TEMPLATES;
    return TEMPLATES.filter(
      (tmpl) =>
        tmpl.title.toLowerCase().includes(q) ||
        tmpl.tagline.toLowerCase().includes(q) ||
        tmpl.desc.toLowerCase().includes(q) ||
        tmpl.badge.toLowerCase().includes(q) ||
        tmpl.components.some((c) => c.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const filteredSavedProjects = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return savedProjects;
    return savedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.badge && p.badge.toLowerCase().includes(q)) ||
        (p.tagline && p.tagline.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q))
    );
  }, [savedProjects, searchQuery]);

  const matchingPins = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return Object.values(PIN_DETAILS).filter(
      (p) =>
        p.pin.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.mode.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleSearchEnter = () => {
    if (!searchQuery.trim()) return;
    if (filteredTemplates.length > 0) {
      scrollTo("templates");
    } else if (filteredComponents.length > 0) {
      scrollTo("components");
    } else if (filteredSavedProjects.length > 0) {
      scrollTo("your-recents");
    } else if (matchingPins.length > 0) {
      scrollTo("docs");
      setActiveDocTab("pins");
      const firstPin = matchingPins[0];
      if (firstPin) setSelectedPin(firstPin.pin);
    }
    setIsSearchOpen(false);
  };

  return (
    <div className="astronia-home-root">
      <style>{`
        /* 120 FPS Lenis Luxury Momentum Scrolling Engine */
        html.lenis, html.lenis body {
          height: auto;
        }
        .lenis.lenis-smooth {
          scroll-behavior: auto !important;
        }
        .lenis.lenis-smooth [data-lenis-prevent] {
          overscroll-behavior: contain;
        }
        .lenis.lenis-stopped {
          overflow: hidden;
        }
        .lenis.lenis-scrolling iframe {
          pointer-events: none;
        }

        .astronia-home-root {
          --bg: #070d12;
          --panel: rgba(18,24,32,.78);
          --panel-hover: rgba(24,32,42,.88);
          --line: rgba(255,255,255,.10);
          --line-bright: rgba(255,255,255,.22);
          --muted: #94a3b8;
          --cyan: #19e5ee;
          --cyan2: #57fbff;
          --green: #10b981;
          --amber: #f59e0b;
          box-sizing: border-box;
          margin: 0;
          background: radial-gradient(ellipse at 70% 20%, rgba(255,255,255,0.03), transparent 45%),
                      var(--bg);
          color: #f3f7fa;
          font-family: Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
          min-height: 100vh;
          width: 100%;
          position: relative;
          overflow: visible;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        .astronia-home-root::-webkit-scrollbar,
        .astronia-home-root *::-webkit-scrollbar {
          display: none !important;
          width: 0px !important;
          height: 0px !important;
          background: transparent !important;
        }
        .astronia-home-root * {
          box-sizing: border-box;
        }
        .astronia-home-root:before {
          content: "";
          position: fixed;
          inset: 0;
          pointer-events: none;
          opacity: .12;
          background-image: linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);
          background-size: 42px 42px;
          mask-image: linear-gradient(transparent 12%,black 50%,transparent 95%);
          -webkit-mask-image: linear-gradient(transparent 12%,black 50%,transparent 95%);
          z-index: 0;
        }
        .astronia-home-root a {
          color: inherit;
          text-decoration: none;
        }
        .astronia-home-root button,
        .astronia-home-root input {
          font: inherit;
        }
        .astronia-home-root button {
          cursor: pointer;
        }
        .astronia-home-root .shell {
          width: min(1440px, 100%);
          margin: auto;
          padding: 8px 16px 80px;
          position: relative;
          z-index: 1;
        }

        /* Sticky Top Nav */
        .astronia-home-root .nav {
          height: 48px;
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 8px;
          background: linear-gradient(110deg,rgba(18,22,28,.95),rgba(12,16,21,.92));
          box-shadow: 0 8px 35px #0006, inset 0 1px 0 rgba(255,255,255,0.06);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          display: flex;
          align-items: center;
          padding: 0 24px;
          gap: 28px;
          position: sticky;
          top: 10px;
          z-index: 100;
          transition: transform .25s ease, box-shadow .25s ease;
        }
        .astronia-home-root .brand {
          font-size: 21px;
          letter-spacing: 1.6px;
          font-weight: 750;
          white-space: nowrap;
          margin-right: auto;
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .astronia-home-root .brand .orbit {
          color: #ffffff;
          position: relative;
        }
        .astronia-home-root .version {
          font-size: 10px;
          letter-spacing: 0;
          color: #d5e1e5;
          border: 1px solid #ffffff25;
          background: #ffffff0b;
          border-radius: 4px;
          padding: 3px 7px;
          font-weight: 500;
        }
        .astronia-home-root .navlinks {
          display: flex;
          align-items: center;
          gap: 28px;
          color: #c8d4db;
          font-size: 13px;
          font-weight: 500;
          white-space: nowrap;
        }
        .astronia-home-root .navlinks a {
          transition: color .2s;
          position: relative;
        }
        .astronia-home-root .navlinks a:after {
          content: "";
          position: absolute;
          bottom: -4px;
          left: 0;
          width: 0;
          height: 1.5px;
          background: #ffffff;
          transition: width .2s ease;
          border-radius: 2px;
        }
        .astronia-home-root .navlinks a:hover {
          color: #ffffff;
        }
        .astronia-home-root .navlinks a:hover:after {
          width: 100%;
        }
        .astronia-home-root .navright {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-left: auto;
          justify-content: flex-end;
        }
        .astronia-home-root .searchbox {
          width: 170px;
          height: 32px;
          border-radius: 6px;
          border: 1px solid #ffffff19;
          background: #ffffff09;
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 0 10px;
          color: #aab9c1;
          transition: border-color .2s, width .2s, box-shadow .2s;
        }
        .astronia-home-root .searchbox:focus-within {
          border-color: rgba(255,255,255,0.4);
          width: 220px;
          box-shadow: none;
        }
        .astronia-home-root .searchbox input {
          width: 100%;
          min-width: 0;
          border: 0;
          outline: 0;
          color: #ffffff;
          background: transparent;
          font-size: 12px;
        }
        .astronia-home-root .searchbox input::-webkit-search-cancel-button,
        .astronia-home-root .searchbox input::-webkit-search-decoration,
        .astronia-home-root .searchbox input::-webkit-search-results-button,
        .astronia-home-root .searchbox input::-webkit-search-results-decoration {
          -webkit-appearance: none;
          appearance: none;
          display: none;
        }
        .astronia-home-root .searchbox input::placeholder {
          color: #8da0a9;
        }

        /* Search Dropdown Popover matching home page cards */
        .astronia-home-root .home-search-dropdown {
          position: absolute;
          top: calc(100% + 10px);
          right: 0;
          width: 390px;
          max-width: calc(100vw - 32px);
          max-height: 460px;
          overflow-y: auto;
          background: linear-gradient(145deg, rgba(22, 26, 34, 0.96), rgba(13, 16, 22, 0.98));
          border: 1px solid rgba(255, 255, 255, 0.10);
          border-radius: 8px;
          box-shadow: 0 20px 48px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.06);
          backdrop-filter: blur(20px);
          z-index: 1000;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .astronia-home-root .home-search-dropdown::-webkit-scrollbar {
          width: 5px;
        }
        .astronia-home-root .home-search-dropdown::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.15);
          border-radius: 3px;
        }
        .astronia-home-root .home-search-section-label {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.8px;
          text-transform: uppercase;
          color: #cbd5e1;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.10);
          padding: 3px 8px;
          border-radius: 4px;
          margin-bottom: 6px;
          width: fit-content;
        }
        .astronia-home-root .home-search-item {
          padding: 9px 12px;
          border-radius: 6px;
          background: linear-gradient(145deg, rgba(22, 26, 34, 0.70), rgba(13, 16, 22, 0.75));
          border: 1px solid rgba(255, 255, 255, 0.08);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
          cursor: pointer;
          transition: transform 0.18s ease, background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .astronia-home-root .home-search-item:hover {
          transform: translateY(-1px);
          background: linear-gradient(145deg, rgba(26, 32, 40, 0.96), rgba(15, 20, 26, 0.96));
          border-color: rgba(255, 255, 255, 0.25);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        }
        .astronia-home-root .home-search-badge {
          font-size: 9px;
          font-weight: 600;
          letter-spacing: 0.6px;
          padding: 2px 6px;
          border-radius: 3px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #cbd5e1;
        }
        .astronia-home-root .home-search-item-title {
          font-size: 12.5px;
          font-weight: 650;
          color: #f8fafc;
        }
        .astronia-home-root .home-search-item-sub {
          font-size: 11px;
          color: #a3b2bc;
          margin-top: 3px;
          line-height: 1.4;
        }
        .astronia-home-root .home-search-footer {
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          padding-top: 8px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 10px;
          color: #a3b2bc;
        }
        .astronia-home-root .home-search-footer kbd {
          color: #ffffff;
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.12);
          padding: 1px 5px;
          border-radius: 3px;
          font-family: inherit;
          font-size: 9.5px;
        }
        .astronia-home-root .btn {
          border: 1px solid transparent;
          border-radius: 6px;
          padding: 8px 16px;
          font-size: 12px;
          font-weight: 600;
          transition: transform .2s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow .2s ease, background .2s;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          white-space: nowrap;
          width: auto;
          flex: 0 0 auto;
        }
        .astronia-home-root .btn:hover {
          transform: translateY(-2px) scale(1.02);
        }
        .astronia-home-root .btn-primary {
          color: #06090e;
          background: #ffffff;
          border: 1px solid #ffffff;
          box-shadow: 0 2px 6px rgba(0,0,0,0.35);
        }
        .astronia-home-root .btn-primary:hover {
          background: #f1f5f9;
          box-shadow: 0 4px 10px rgba(0,0,0,0.45);
        }
        .astronia-home-root .btn-secondary {
          color: #f4f8fa;
          background: linear-gradient(120deg,#ffffff14,#ffffff08);
          border-color: #ffffff20;
          box-shadow: inset 0 1px #ffffff0b;
        }
        .astronia-home-root .btn-secondary:hover {
          border-color: #ffffff40;
          background: linear-gradient(120deg,#ffffff20,#ffffff10);
        }
        .astronia-home-root .nav .btn {
          padding: 7px 15px;
          font-size: 12px;
        }

        /* Hero Hardware Showcase */
        .astronia-home-root .hero-hardware-wrapper {
          max-width: 1040px;
          margin: 32px auto 56px;
          padding: 0 16px;
          display: flex;
          justify-content: center;
          position: relative;
          z-index: 2;
        }
        .astronia-home-root .hero-hardware-card {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          cursor: pointer;
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .astronia-home-root .hero-hardware-card:hover {
          transform: translateY(-4px) scale(1.01);
        }
        .astronia-home-root .hero-hardware-img {
          width: 100%;
          max-width: 920px;
          height: auto;
          display: block;
          object-fit: contain;
          pointer-events: none;
          user-select: none;
          filter: drop-shadow(0 20px 40px rgba(0, 0, 0, 0.6));
        }

        /* Hero Section */
        .astronia-home-root .hero {
          text-align: center;
          padding: 42px 20px 0;
          position: relative;
          z-index: 1;
        }
        .astronia-home-root .announcement {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          border: 1px solid rgba(255,255,255,0.14);
          border-radius: 6px;
          padding: 7px 16px;
          background: rgba(255,255,255,0.04);
          color: #e2e8f0;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: .5px;
          box-shadow: inset 0 1px #ffffff0b;
          transition: transform .2s ease;
        }
        .astronia-home-root .announcement:hover {
          transform: translateY(-1px) scale(1.02);
        }
        .astronia-home-root .dot {
          height: 8px;
          width: 8px;
          border-radius: 50%;
          background: #10b981;
          box-shadow: none;
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: .6; transform: scale(1.2); }
        }

        /* Typed Title Animation */
        .astronia-home-root h1 {
          font-size: clamp(34px, 3.8vw, 52px);
          line-height: 1.12;
          letter-spacing: -1.6px;
          font-weight: 700;
          max-width: 960px;
          min-height: 120px;
          margin: 16px auto 12px;
          text-shadow: none;
        }
        .astronia-home-root .typed-highlight {
          background: linear-gradient(110deg, #ffffff 40%, #7dd3fc 90%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          filter: none;
          display: inline-block;
          font-weight: 800;
        }
        .astronia-home-root .typed-cursor {
          display: inline-block;
          color: #ffffff;
          -webkit-text-fill-color: #ffffff;
          font-weight: 300;
          margin-left: 2px;
          animation: blinkCursor 0.75s step-start infinite;
        }
        @keyframes blinkCursor {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }

        .astronia-home-root .subtitle {
          font-size: 15px;
          line-height: 1.6;
          color: #b8c1c8;
          max-width: 720px;
          margin: 0 auto;
        }
        .astronia-home-root .hero-actions {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 10px;
          margin-top: 20px;
        }
        .astronia-home-root .hero-actions .btn {
          padding: 8px 18px;
          font-size: 12px;
          font-weight: 600;
          border-radius: 6px;
          width: auto;
          min-width: 0;
          flex: 0 0 auto;
        }

        /* ========================================================
           INTERACTIVE CIRCUIT CANVAS (REFERENCE SCHEMATIC SYSTEM)
           1:1 implementation of the uploaded reference architecture:
           Signal Source, Switch, Astronics Alpha, Ultrasonic Sensor,
           Servo Motor, OLED Display with real-time interactive physics.
           ======================================================== */
        .astronia-home-root .visual-container {
          max-width: 1180px;
          margin: 32px auto 48px;
          position: relative;
        }

        .astronia-home-root .visual {
          position: relative;
          width: 100%;
          height: 560px;
          background: transparent;
          border: none;
          border-radius: 8px;
          box-shadow: none;
          isolation: isolate;
          overflow: visible;
          user-select: none;
          display: flex;
          justify-content: center;
        }

        .astronia-home-root .visual-inner {
          position: relative;
          width: 1120px;
          height: 560px;
          flex-shrink: 0;
        }

        /* Ambient Glow Backdrop */
        .astronia-home-root .visual:before {
          display: none;
        }

        /* SVG Wire Tracks Layer */
        .astronia-home-root .schematic-wires {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          z-index: 10;
          pointer-events: none;
        }

        .astronia-home-root .wire-base {
          fill: none;
          stroke: #475569;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.85;
        }

        .astronia-home-root .wire-red {
          fill: none;
          stroke: #ef4444;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-black {
          fill: none;
          stroke: #1e293b;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-yellow {
          fill: none;
          stroke: #eab308;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-green {
          fill: none;
          stroke: #22c55e;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-orange {
          fill: none;
          stroke: #f97316;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-brown {
          fill: none;
          stroke: #78350f;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-white {
          fill: none;
          stroke: #cbd5e1;
          stroke-width: 2.2;
          stroke-linecap: square;
          stroke-linejoin: miter;
          opacity: 0.95;
        }

        .astronia-home-root .wire-striped {
          fill: none;
          stroke: #94a3b8;
          stroke-width: 1.8;
          stroke-linecap: square;
          stroke-linejoin: miter;
          stroke-dasharray: 6 6;
          opacity: 0.7;
        }

        /* Terminal Eyelet Connectors */
        .astronia-home-root .terminal-eyelet {
          fill: #ffffff;
          stroke: #94a3b8;
          stroke-width: 2;
        }

        /* Component Module Headers */
        .astronia-home-root .module-label {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.2px;
          color: #7994a3;
          text-transform: uppercase;
          margin-bottom: 6px;
        }

        /* 1. SIGNAL SOURCE (TOP-LEFT) */
        
        /* Interactive Draggable Components */
        .astronia-home-root .draggable-mod {
          cursor: grab;
          touch-action: none;
          user-select: none;
        }
        .astronia-home-root .draggable-mod:active {
          cursor: grabbing;
        }
        .astronia-home-root .fixed-mcu {
          cursor: pointer;
        }
        .astronia-home-root .switch-card-transparent {
          background: transparent;
          border: none;
          box-shadow: none;
          display: flex;
          align-items: center;
          gap: 14px;
        }

.astronia-home-root .mod-signal-source {
          position: absolute;
          left: 40px;
          top: 25px;
          width: 220px;
          z-index: 2;
        }

        .astronia-home-root .signal-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.3);
          padding: 12px 14px;
          height: 140px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          position: relative;
          cursor: pointer;
          transition: transform .2s ease, box-shadow .2s ease;
        }
        .astronia-home-root .signal-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 30px rgba(0,0,0,0.4);
        }

        .astronia-home-root .signal-screen {
          width: 100%;
          height: 100%;
          background: #fafafa;
          border: 1px solid #f1f5f9;
          border-radius: 4px;
          overflow: hidden;
          position: relative;
        }

        @keyframes waveScrollContinuous {
          0% { transform: translateX(0); }
          100% { transform: translateX(-40px); }
        }

        .astronia-home-root .square-wave-path {
          fill: none;
          stroke: #ea580c;
          stroke-width: 2.6;
          stroke-linecap: square;
          stroke-linejoin: miter;
          filter: none;
        }

        .astronia-home-root .scrolling-wave {
          animation: waveScrollContinuous 1.1s linear infinite;
        }

        /* 2. SWITCH (BOTTOM-LEFT) */
        .astronia-home-root .mod-switch {
          position: absolute;
          left: 70px;
          top: 265px;
          width: 180px;
          z-index: 2;
        }

        .astronia-home-root .switch-card {
          background: transparent;
          border: none;
          box-shadow: none;
          padding: 8px 4px;
          height: 110px;
          display: flex;
          align-items: center;
          gap: 16px;
          position: relative;
          cursor: pointer;
          transition: transform .2s ease;
        }
        .astronia-home-root .switch-card:hover {
          transform: translateY(-2px);
        }

        /* Tactile Push Button Switch Component (1:1 Vector Illustration) */
        .astronia-home-root .tactile-button-wrap {
          width: 95px;
          height: 76px;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          filter: drop-shadow(0 4px 8px rgba(0,0,0,0.18));
          transition: filter .15s ease;
          flex-shrink: 0;
        }
        .astronia-home-root .switch-card:hover .tactile-button-wrap {
          filter: drop-shadow(0 6px 14px rgba(0,0,0,0.28));
        }
        .astronia-home-root .tactile-svg {
          width: 100%;
          height: 100%;
          display: block;
          overflow: visible;
        }
        .astronia-home-root .btn-plunger {
          transition: transform .12s cubic-bezier(0.34, 1.56, 0.64, 1), filter .12s ease;
          transform-origin: 50px 40px;
        }
        .astronia-home-root .tactile-button-wrap:active .btn-plunger,
        .astronia-home-root .btn-plunger.pressed {
          transform: scale(0.92);
          filter: brightness(0.8);
        }

        .astronia-home-root .switch-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .astronia-home-root .switch-name {
          font-size: 14px;
          font-weight: 750;
          color: #f1f5f9;
          letter-spacing: -0.2px;
        }
        .astronia-home-root .switch-status {
          font-size: 11px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 5px;
        }
        .astronia-home-root .switch-status.on {
          color: #ea580c;
        }
        .astronia-home-root .switch-status.off {
          color: #94a3b8;
        }
        .astronia-home-root .switch-status-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
        }
        .astronia-home-root .switch-status.on .switch-status-dot {
          background: #ea580c;
          box-shadow: none;
        }
        .astronia-home-root .switch-status.off .switch-status-dot {
          background: #94a3b8;
        }

        /* 3. ASTRONICS ALPHA MCU (CENTER) - Perfectly centered in spacious canvas */
        .astronia-home-root .mod-mcu {
          position: absolute;
          left: 390px;
          top: 175px;
          width: 300px;
          height: 215px;
          background: linear-gradient(145deg, #18222a, #0d1419);
          border: 2px solid #374751;
          border-radius: 8px;
          box-shadow: 0 16px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.06);
          z-index: 3;
          cursor: pointer;
          transition: transform .25s ease, box-shadow .25s ease;
        }
        .astronia-home-root .mod-mcu:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 20px 50px rgba(0,0,0,0.7);
        }

        /* 4 corner mounting screw holes */
        .astronia-home-root .mcu-screw {
          position: absolute;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          border: 3px solid #d4af37;
          background: #0d1419;
          box-shadow: inset 0 0 0 2px #26333c;
        }
        .astronia-home-root .mcu-screw.tl { left: 8px; top: 8px; }
        .astronia-home-root .mcu-screw.tr { right: 8px; top: 8px; }
        .astronia-home-root .mcu-screw.bl { left: 8px; bottom: 8px; }
        .astronia-home-root .mcu-screw.br { right: 8px; bottom: 8px; }

        /* Top & Bottom Gold Pin Headers */
        .astronia-home-root .mcu-header-pins {
          position: absolute;
          left: 36px;
          right: 36px;
          height: 12px;
          display: flex;
          justify-content: space-between;
          z-index: 2;
        }
        .astronia-home-root .mcu-header-pins.top { top: 6px; }
        .astronia-home-root .mcu-header-pins.bottom { bottom: 6px; }
        .astronia-home-root .mcu-header-pins i {
          width: 5px;
          height: 12px;
          background: linear-gradient(180deg, #ffd700, #b8860b);
          border-radius: 1px;
          box-shadow: none;
        }

        /* Side Connectors */
        .astronia-home-root .mcu-side-pins {
          position: absolute;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          z-index: 2;
        }
        .astronia-home-root .mcu-side-pins.left {
          left: -6px;
          top: 36px;
          bottom: 36px;
        }
        .astronia-home-root .mcu-side-pins.right {
          right: -6px;
          top: 36px;
          bottom: 36px;
        }
        .astronia-home-root .mcu-side-pins i {
          height: 5px;
          width: 10px;
          background: linear-gradient(90deg, #ffd700, #b8860b);
          border-radius: 1px;
        }

        /* Reset Button on MCU */
        .astronia-home-root .mcu-reset-btn {
          position: absolute;
          left: 10px;
          top: 50%;
          transform: translateY(-50%);
          width: 16px;
          height: 16px;
          background: #475569;
          border: 1px solid #64748b;
          border-radius: 3px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 1px 3px rgba(0,0,0,0.5);
        }
        .astronia-home-root .mcu-reset-btn span {
          width: 8px;
          height: 8px;
          background: #94a3b8;
          border-radius: 2px;
        }

        /* MCU Power Status LED */
        .astronia-home-root .mcu-led {
          position: absolute;
          left: 45px;
          top: 40px;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          transition: all .2s;
        }
        .astronia-home-root .mcu-led.on {
          background: #ea580c;
          box-shadow: none;
          animation: pulse 1.6s infinite;
        }
        .astronia-home-root .mcu-led.off {
          background: #334155;
          box-shadow: none;
        }

        /* Center IC Microcontroller Chip */
        .astronia-home-root .mcu-chip {
          position: absolute;
          left: 30%;
          top: 30%;
          width: 32%;
          height: 42%;
          background: linear-gradient(145deg, #1b262e, #0c1216);
          border: 1px solid #485b67;
          border-radius: 4px;
          box-shadow: inset 0 0 0 2px #101920, 0 4px 8px rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .astronia-home-root .mcu-chip:before {
          content: "";
          position: absolute;
          left: 5px;
          top: 5px;
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: #374751;
        }

        /* Silkscreen Brand Label */
        .astronia-home-root .mcu-brand-label {
          position: absolute;
          right: 22px;
          top: 50%;
          transform: translateY(-50%);
          text-align: left;
          color: #e2e8f0;
          font-size: 11px;
          line-height: 1.3;
          letter-spacing: 0.3px;
        }
        .astronia-home-root .mcu-brand-label strong {
          font-weight: 700;
          display: block;
        }

        /* 4. ULTRASONIC SENSOR (TOP-RIGHT) - Generous vertical spacing */
        .astronia-home-root .mod-ultrasonic {
          position: absolute;
          left: 810px;
          top: 20px;
          width: 220px;
          z-index: 2;
        }

        .astronia-home-root .ultrasonic-card {
          background: transparent;
          border: none;
          box-shadow: none;
          padding: 0;
          width: 220px;
          height: 112px;
          position: relative;
          cursor: pointer;
          transition: transform .2s ease;
          overflow: visible !important;
        }
        .astronia-home-root .ultrasonic-card:hover {
          transform: translateY(-2px);
        }
        .astronia-home-root .sr04-svg {
          width: 220px;
          height: 112px;
          display: block;
          filter: drop-shadow(0 8px 20px rgba(0,0,0,0.35));
          transition: filter .2s ease;
        }
        .astronia-home-root .ultrasonic-card:hover .sr04-svg {
          filter: drop-shadow(0 12px 28px rgba(0,0,0,0.45));
        }

        /* Concentric Sonar Acoustic Ripple Waves */
        @keyframes sonarPing {
          0% {
            opacity: 0;
            transform: translateY(-50%) translateX(-8px) scale(0.7);
          }
          30% {
            opacity: 0.95;
          }
          100% {
            opacity: 0;
            transform: translateY(-50%) translateX(32px) scale(1.25);
          }
        }

        .astronia-home-root .sonar-ripples {
          position: absolute;
          right: -15px;
          top: 42px;
          transform: translateY(-50%);
          width: 50px;
          height: 70px;
          pointer-events: none;
        }

        .astronia-home-root .sonar-wave {
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          border-right: 3px solid #38bdf8;
          border-radius: 0 50px 50px 0;
          filter: none;
        }
        .astronia-home-root .sonar-wave.w1 {
          width: 18px;
          height: 32px;
          animation: sonarPing 1.8s cubic-bezier(0.1, 0.4, 0.7, 1) infinite;
        }
        .astronia-home-root .sonar-wave.w2 {
          width: 32px;
          height: 52px;
          animation: sonarPing 1.8s cubic-bezier(0.1, 0.4, 0.7, 1) infinite 0.6s;
        }
        .astronia-home-root .sonar-wave.w3 {
          width: 48px;
          height: 72px;
          animation: sonarPing 1.8s cubic-bezier(0.1, 0.4, 0.7, 1) infinite 1.2s;
        }

        /* 5. SERVO MOTOR (MIDDLE-RIGHT) - Generous vertical spacing */
        .astronia-home-root .mod-servo {
          position: absolute;
          left: 820px;
          top: 190px;
          width: 200px;
          z-index: 2;
        }

        .astronia-home-root .servo-card {
          background: transparent;
          border: none;
          box-shadow: none;
          padding: 0;
          width: 220px;
          height: 104px;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          cursor: pointer;
          transition: transform .2s ease;
          overflow: visible !important;
        }
        .astronia-home-root .servo-card:hover {
          transform: translateY(-2px);
        }
        .astronia-home-root .servo-module-svg {
          width: 100%;
          height: 100%;
          display: block;
          filter: drop-shadow(0 6px 16px rgba(0,0,0,0.35));
          transition: filter .2s ease;
        }
        .astronia-home-root .servo-card:hover .servo-module-svg {
          filter: drop-shadow(0 10px 22px rgba(0,0,0,0.45));
        }

        @keyframes servoAxleSweep90 {
          0% { transform: rotate(-45deg); }
          50% { transform: rotate(45deg); }
          100% { transform: rotate(-45deg); }
        }

        .astronia-home-root .servo-horn-animated {
          transform-origin: 68px 48px;
          transition: transform 0.3s ease;
        }
        .astronia-home-root .servo-horn-animated.moving {
          animation: servoAxleSweep90 2s ease-in-out infinite;
        }

        /* 6. OLED DISPLAY (BOTTOM-RIGHT) */
        .astronia-home-root .mod-oled {
          position: absolute;
          left: 835px;
          top: 340px;
          width: 175px;
          z-index: 2;
        }

        .astronia-home-root .oled-card {
          background: transparent;
          border: none;
          box-shadow: none;
          padding: 0;
          width: 170px;
          height: 165px;
          position: relative;
          cursor: pointer;
          transition: transform .2s ease;
          user-select: none;
          overflow: visible;
        }
        .astronia-home-root .oled-card:hover {
          transform: translateY(-2px);
        }
        .astronia-home-root .oled-module-svg {
          width: 100%;
          height: 100%;
          display: block;
          filter: drop-shadow(0 10px 24px rgba(0,0,0,0.45));
          transition: filter .2s ease;
        }
        .astronia-home-root .oled-card:hover .oled-module-svg {
          filter: drop-shadow(0 14px 30px rgba(0,0,0,0.45));
        }

        .astronia-home-root .oled-glow text {
          text-shadow: none;
        }

        /* Responsive scaling on tablet/mobile */
        @media(max-width: 1060px) {
          .astronia-home-root .visual {
            overflow-x: auto;
          }
          .astronia-home-root .visual-inner {
            min-width: 980px;
            height: 440px;
            position: relative;
          }
        }

        /* Section Global Typography & Headers (120 FPS Optimized) */
        .astronia-home-root .section-wrapper {
          padding-top: 70px;
          padding-bottom: 30px;
        }
        .astronia-home-root .workspace-card,
        .astronia-home-root .comp-symbol-tile,
        .astronia-home-root .template-card,
        .astronia-home-root .wiring-card,
        .astronia-home-root .board,
        .astronia-home-root .sensor,
        .astronia-home-root .servo,
        .astronia-home-root .oled,
        .astronia-home-root .wave-card,
        .astronia-home-root .ai-card,
        .astronia-home-root .btn,
        .astronia-home-root .nav,
        .astronia-home-root .announcement {
          will-change: transform;
          transform: translate3d(0, 0, 0);
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
          perspective: 1000px;
        }
        .astronia-home-root .wires {
          will-change: transform;
          transform: translate3d(0, 0, 0);
          contain: paint layout;
        }
        .astronia-home-root .wires path.wire-pulse {
          will-change: stroke-dashoffset;
          transform: translateZ(0);
        }
        .astronia-home-root .section-header {
          text-align: center;
          margin-bottom: 36px;
        }
        .astronia-home-root .section-pill,
        .astronia-home-root .section-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 10px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.8px;
          color: #cbd5e1;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.12);
          margin-bottom: 12px;
        }
        .astronia-home-root .section-title {
          font-size: clamp(26px, 2.8vw, 36px);
          font-weight: 700;
          letter-spacing: -.8px;
          margin: 0 0 10px;
          color: #ffffff;
        }
        .astronia-home-root .section-desc {
          font-size: 14px;
          color: var(--muted);
          max-width: 640px;
          margin: 0 auto;
          line-height: 1.55;
        }

        /* 1. Workspaces Grid & Pop Transitions */
        .astronia-home-root .workspaces-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 22px;
          max-width: 1240px;
          margin: 0 auto;
        }
        .astronia-home-root .workspace-card {
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: linear-gradient(145deg,rgba(22,27,34,.88),rgba(13,17,23,.92));
          box-shadow: 0 16px 36px #0004, inset 0 1px #ffffff08;
          padding: 28px 26px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          position: relative;
          overflow: hidden;
          transition: transform .25s cubic-bezier(0.34, 1.56, 0.64, 1), border-color .25s ease, box-shadow .25s ease;
        }
        .astronia-home-root .workspace-card:hover {
          transform: translateY(-6px) scale(1.02);
          border-color: rgba(255,255,255,0.30);
          box-shadow: 0 20px 45px rgba(0,0,0,0.6), inset 0 1px rgba(255,255,255,0.08);
        }
        .astronia-home-root .workspace-badge {
          display: inline-block;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: .8px;
          color: #cbd5e1;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.12);
          padding: 3px 8px;
          border-radius: 4px;
          margin-bottom: 14px;
          width: fit-content;
        }
        .astronia-home-root .workspace-card h3 {
          font-size: 21px;
          font-weight: 650;
          margin: 0 0 10px;
          color: #f8fafc;
        }
        .astronia-home-root .workspace-card p {
          font-size: 13px;
          color: #a3b2bc;
          line-height: 1.55;
          margin: 0 0 18px;
        }
        .astronia-home-root .workspace-bullets {
          list-style: none;
          padding: 0;
          margin: 0 0 24px;
          font-size: 12px;
          color: #d1dde4;
        }
        .astronia-home-root .workspace-bullets li {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 7px;
        }
        .astronia-home-root .workspace-bullets li:before {
          content: "";
          width: 5px;
          height: 5px;
          background: #cbd5e1;
          display: inline-block;
          flex-shrink: 0;
        }

        /* 1.5 AI Integration Spotlight Section (120 FPS Optimized) */
        .astronia-home-root .ai-section-wrapper {
          padding-top: 45px;
          padding-bottom: 45px;
          position: relative;
        }
        .astronia-home-root .ai-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 18px;
          max-width: 1240px;
          margin: 0 auto 24px;
        }
        @media (max-width: 1060px) {
          .astronia-home-root .ai-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 600px) {
          .astronia-home-root .ai-grid {
            grid-template-columns: 1fr;
          }
        }
        .astronia-home-root .ai-feature-card {
          border: 1px solid rgba(255,255,255,0.10);
          border-radius: 8px;
          background: linear-gradient(145deg, rgba(22, 28, 36, 0.92), rgba(12, 16, 22, 0.96));
          box-shadow: 0 14px 34px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.05);
          padding: 22px 20px;
          display: flex;
          flex-direction: column;
          position: relative;
          overflow: hidden;
          transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1), border-color 0.22s ease, box-shadow 0.22s ease;
        }
        .astronia-home-root .ai-feature-card:hover {
          transform: translateY(-4px) scale(1.02);
          border-color: rgba(255,255,255,0.25);
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.5);
        }
        .astronia-home-root .ai-feature-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 14px;
        }
        .astronia-home-root .ai-icon-badge {
          width: 36px;
          height: 36px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #ffffff;
          flex-shrink: 0;
        }
        .astronia-home-root .ai-feature-tag {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.8px;
          color: #7994a3;
          text-transform: uppercase;
        }
        .astronia-home-root .ai-feature-card h4 {
          font-size: 16px;
          font-weight: 650;
          color: #f8fafc;
          margin: 0 0 8px;
          letter-spacing: -0.2px;
        }
        .astronia-home-root .ai-feature-card p {
          font-size: 12.5px;
          color: #9cb0bd;
          line-height: 1.55;
          margin: 0;
        }
        .astronia-home-root .ai-status-bar {
          max-width: 1240px;
          margin: 0 auto;
          border: 1px solid rgba(255, 255, 255, 0.10);
          border-radius: 6px;
          background: rgba(14, 18, 24, 0.75);
          backdrop-filter: blur(14px);
          padding: 12px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          font-size: 12px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
        }
        .astronia-home-root .ai-status-left {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #d1dde4;
          font-weight: 550;
        }
        .astronia-home-root .ai-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #10b981;
          box-shadow: none;
          animation: pulse 1.8s infinite;
        }
        .astronia-home-root .ai-status-right {
          display: flex;
          align-items: center;
          gap: 16px;
          color: #7994a3;
          font-family: 'Consolas', 'Courier New', monospace;
          font-size: 11.5px;
        }
        .astronia-home-root .ai-status-right span {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .astronia-home-root .ai-status-right strong {
          color: #ffffff;
          font-weight: 600;
        }

        /* 2. Component Library Section & Scattered Workbench Layout */
        .astronia-home-root .comp-filter-bar {
          display: flex;
          justify-content: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 32px;
        }
        .astronia-home-root .comp-filter-btn {
          border: 1px solid rgba(255,255,255,.10);
          background: rgba(255,255,255,.03);
          color: #94a3b8;
          padding: 6px 14px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 500;
          transition: all .2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .astronia-home-root .comp-filter-btn.active,
        .astronia-home-root .comp-filter-btn:hover {
          background: #ffffff;
          color: #0a0e14;
          border-color: #ffffff;
          transform: translateY(-2px) scale(1.03);
          box-shadow: 0 2px 6px rgba(0,0,0,0.35);
          font-weight: 600;
        }
        .astronia-home-root .comp-scatter-wrapper {
          max-width: 1240px;
          margin: 0 auto;
          position: relative;
          padding: 20px 10px;
          border-radius: 12px;
          overflow: visible;
        }
        .astronia-home-root .comp-scatter-area {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: center;
          gap: 40px 52px;
          position: relative;
          overflow: visible;
          min-height: 360px;
          padding: 24px 12px;
        }
        .astronia-home-root .comp-scatter-item {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          cursor: pointer;
          user-select: none;
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
          overflow: visible !important;
          transition: filter 0.25s ease;
          z-index: 5;
        }
        .astronia-home-root .comp-scatter-item:hover {
          z-index: 50;
        }
        .astronia-home-root .comp-symbol-icon {
          width: 58px;
          height: 58px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 0;
          transition: transform 0.28s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.28s ease;
        }
        .astronia-home-root .comp-symbol-icon svg {
          width: 100%;
          height: 100%;
          filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.6));
          transition: filter 0.25s ease;
        }
        .astronia-home-root .comp-scatter-item:hover .comp-symbol-icon svg {
          filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.6));
        }
        .astronia-home-root .comp-name-tooltip {
          position: absolute;
          bottom: calc(100% + 12px);
          left: 50%;
          transform: translateX(-50%);
          background: rgba(14, 18, 24, 0.96);
          border: 1px solid rgba(255, 255, 255, 0.22);
          color: #ffffff;
          padding: 5px 12px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.3px;
          white-space: nowrap;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255,255,255,0.1);
          pointer-events: none;
          z-index: 100;
        }

        /* 2.5 Your Recents Section & Card Pop */
        .astronia-home-root .recents-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          max-width: 1240px;
          margin: 0 auto;
          width: 100%;
        }
        @media (max-width: 1024px) {
          .astronia-home-root .recents-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 640px) {
          .astronia-home-root .recents-grid {
            grid-template-columns: 1fr;
          }
        }
        .astronia-home-root .recent-card {
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: linear-gradient(145deg,rgba(22,26,34,.88),rgba(13,16,22,.92));
          box-shadow: 0 12px 30px #0003, inset 0 1px #ffffff08;
          padding: 24px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          text-align: left;
          position: relative;
          overflow: hidden;
          transition: border-color .25s ease, transform .25s cubic-bezier(0.34, 1.56, 0.64, 1), background .25s ease, box-shadow .25s ease;
        }
        .astronia-home-root .recent-card:hover {
          transform: translateY(-4px);
          border-color: rgba(255,255,255,0.25);
          background: linear-gradient(145deg,rgba(26,32,40,.96),rgba(15,20,26,.96));
          box-shadow: 0 16px 36px rgba(0,0,0,0.5);
        }
        .astronia-home-root .recent-card h4 {
          font-size: 18px;
          font-weight: 650;
          margin: 0 0 6px;
          color: #f1f7fa;
        }
        .astronia-home-root .recent-delete-btn {
          width: 26px;
          height: 26px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 4px;
          cursor: pointer;
          color: #94a3b8;
          transition: all 0.2s ease;
        }
        .astronia-home-root .recent-delete-btn:hover {
          background: rgba(239, 68, 68, 0.2);
          border-color: rgba(239, 68, 68, 0.5);
          color: #fca5a5;
          transform: scale(1.05);
        }
        .astronia-home-root .recents-empty-state {
          grid-column: 1 / -1;
          text-align: center;
          padding: 48px 24px;
          background: rgba(15, 23, 42, 0.4);
          border: 1px dashed rgba(255, 255, 255, 0.15);
          border-radius: 16px;
          color: #94a3b8;
        }
        .astronia-home-root .recents-empty-icon {
          font-size: 36px;
          margin-bottom: 12px;
        }

        /* 3. Pre-existing Templates Section & Card Pop */
        .astronia-home-root .templates-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 20px;
          max-width: 1240px;
          margin: 0 auto;
        }
        .astronia-home-root .template-card {
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: linear-gradient(145deg,rgba(22,26,34,.88),rgba(13,16,22,.92));
          box-shadow: 0 12px 30px #0003, inset 0 1px #ffffff08;
          padding: 24px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          text-align: left;
          position: relative;
          overflow: hidden;
          transition: border-color .25s ease, transform .25s cubic-bezier(0.34, 1.56, 0.64, 1), background .25s ease, box-shadow .25s ease;
        }
        .astronia-home-root .template-card:hover {
          transform: translateY(-6px) scale(1.025);
          border-color: rgba(255,255,255,0.30);
          background: linear-gradient(145deg,rgba(26,32,40,.96),rgba(15,20,26,.96));
          box-shadow: 0 20px 45px rgba(0,0,0,0.6);
        }
        .astronia-home-root .template-card h4 {
          font-size: 18px;
          font-weight: 650;
          margin: 0 0 6px;
          color: #f1f7fa;
        }
        .astronia-home-root .template-tagline {
          font-size: 11px;
          color: #94a3b8;
          font-weight: 600;
          margin-bottom: 10px;
        }
        .astronia-home-root .template-desc {
          font-size: 12px;
          line-height: 1.5;
          color: #a6b5bf;
          margin-bottom: 16px;
        }
        .astronia-home-root .template-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 18px;
        }
        .astronia-home-root .template-chip {
          font-size: 10px;
          padding: 3px 8px;
          border-radius: 3px;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.1);
          color: #cbd5e1;
        }

        /* 4. Docs Section */
        .astronia-home-root .docs-container {
          max-width: 1200px;
          margin: 0 auto;
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: linear-gradient(150deg,rgba(16,20,26,.92),rgba(10,13,18,.96));
          box-shadow: 0 20px 50px #0006;
          overflow: hidden;
        }
        .astronia-home-root .docs-nav-bar {
          display: flex;
          border-bottom: 1px solid rgba(255,255,255,.10);
          background: rgba(12,15,20,.7);
        }
        .astronia-home-root .docs-tab-btn {
          flex: 1;
          padding: 14px 20px;
          text-align: center;
          font-size: 13px;
          font-weight: 600;
          color: #92a4af;
          background: transparent;
          border: 0;
          border-bottom: 2px solid transparent;
          transition: all .2s;
        }
        .astronia-home-root .docs-tab-btn.active {
          color: #ffffff;
          border-bottom-color: #ffffff;
          background: rgba(255,255,255,0.04);
        }
        .astronia-home-root .docs-body {
          padding: 28px;
        }
        .astronia-home-root .pins-layout {
          display: grid;
          grid-template-columns: 260px 1fr;
          gap: 24px;
        }
        .astronia-home-root .pins-list {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
          max-height: 400px;
          overflow-y: auto;
          padding-right: 6px;
        }
        .astronia-home-root .pin-select-btn {
          padding: 7px 10px;
          border-radius: 6px;
          font-size: 11px;
          font-family: monospace;
          font-weight: 600;
          text-align: left;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
          color: #cad8e0;
          transition: all .15s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .astronia-home-root .pin-select-btn.active,
        .astronia-home-root .pin-select-btn:hover {
          background: rgba(255,255,255,0.14);
          border-color: rgba(255,255,255,0.35);
          color: #ffffff;
          transform: scale(1.03);
        }
        .astronia-home-root .pin-detail-panel {
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: rgba(9,12,16,.75);
          padding: 22px;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
        }
        .astronia-home-root .pin-spec-row {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
          margin: 12px 0 16px;
        }
        .astronia-home-root .pin-spec-item {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          padding: 6px 12px;
          border-radius: 4px;
          font-size: 11px;
        }
        .astronia-home-root .pin-spec-item strong {
          color: #ffffff;
          margin-right: 4px;
        }
        .astronia-home-root .code-block {
          background: #05080c;
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 6px;
          padding: 12px 14px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          color: #cbd5e1;
          position: relative;
          white-space: pre-wrap;
          line-height: 1.5;
        }
        .astronia-home-root .copy-btn {
          position: absolute;
          right: 10px;
          top: 10px;
          font-size: 10px;
          padding: 4px 10px;
          border-radius: 4px;
          background: rgba(255,255,255,0.1);
          border: 1px solid rgba(255,255,255,0.2);
          color: #ffffff;
          cursor: pointer;
          transition: all .2s;
        }
        .astronia-home-root .copy-btn:hover {
          background: #ffffff;
          color: #06090e;
          border-color: #ffffff;
        }

        /* Docs: Wiring Logic */
        .astronia-home-root .wiring-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 18px;
        }
        .astronia-home-root .wiring-card {
          border: 1px solid rgba(255,255,255,.10);
          border-radius: 8px;
          background: rgba(14,18,24,.7);
          padding: 20px;
          transition: transform .2s ease, border-color .2s ease;
        }
        .astronia-home-root .wiring-card:hover {
          transform: translateY(-3px);
          border-color: rgba(255,255,255,0.25);
        }
        .astronia-home-root .wiring-card h4 {
          font-size: 15px;
          font-weight: 650;
          color: #f1f5f9;
          margin: 0 0 8px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .astronia-home-root .wiring-card p {
          font-size: 12px;
          line-height: 1.55;
          color: #a4b3be;
          margin: 0;
        }

        /* Docs: C++ IDE SDK */
        .astronia-home-root .cpp-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 18px;
        }

        /* Footer & Modals */
        .astronia-home-root .footer {
          margin-top: 70px;
          border-top: 1px solid rgba(181,211,222,.12);
          padding-top: 30px;
          text-align: center;
          color: #728590;
          font-size: 12px;
        }
        /* Responsive Breakpoints */
        @media(max-width: 1024px) {
          .astronia-home-root .workspaces-grid {
            grid-template-columns: 1fr;
          }
          .astronia-home-root .templates-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .astronia-home-root .wiring-grid,
          .astronia-home-root .cpp-grid {
            grid-template-columns: 1fr;
          }
          .astronia-home-root .pins-layout {
            grid-template-columns: 1fr;
          }
        }
        @media(max-width: 768px) {
          .astronia-home-root .nav {
            padding: 0 14px;
            gap: 14px;
          }
          .astronia-home-root .navlinks {
            gap: 14px;
            font-size: 12px;
          }
          .astronia-home-root .searchbox {
            display: none;
          }
          .astronia-home-root .templates-grid {
            grid-template-columns: 1fr;
          }
        }

        /* ========================================================
           MOBILE & TABLET LAYER (additive; desktop styles untouched)
           ======================================================== */
        .astronia-home-root { overflow-x: clip; }
        .astronia-home-root img,
        .astronia-home-root svg { max-width: 100%; }

        /* Tablet and below: nav wraps, links become a swipeable row */
        @media (max-width: 1024px) {
          .astronia-home-root .shell { padding: 8px 14px 64px; }
          .astronia-home-root .nav {
            height: auto;
            flex-wrap: wrap;
            padding: 8px 16px;
            gap: 8px 16px;
          }
          .astronia-home-root .navlinks {
            order: 3;
            width: 100%;
            overflow-x: auto;
            gap: 22px;
            padding: 4px 0 6px;
            -webkit-overflow-scrolling: touch;
            scrollbar-width: none;
          }
          .astronia-home-root .navlinks a { padding: 6px 0; flex: 0 0 auto; }
          .astronia-home-root .hero { padding: 32px 16px 0; }
          .astronia-home-root h1 { min-height: 0; letter-spacing: -1.2px; }
          .astronia-home-root .section-wrapper { padding-top: 56px; }
          .astronia-home-root .docs-body { padding: 22px; }
          .astronia-home-root .docs-nav-bar { overflow-x: auto; }
          .astronia-home-root .docs-tab-btn { white-space: nowrap; flex: 1 0 auto; }
          .astronia-home-root .code-block { overflow-x: auto; }
        }

        /* Phones */
        @media (max-width: 640px) {
          .astronia-home-root .shell { padding: 6px 12px 56px; }
          .astronia-home-root .nav { padding: 8px 12px; top: 6px; }
          .astronia-home-root .brand { font-size: 18px; margin-right: 0; }
          .astronia-home-root .brand .brand-subtitle,
          .astronia-home-root .version { display: none; }
          .astronia-home-root .navright { margin-left: auto; gap: 8px; }
          .astronia-home-root .nav .btn { padding: 7px 12px; }
          .astronia-home-root .hero { padding: 24px 6px 0; }
          .astronia-home-root h1 {
            font-size: clamp(28px, 8.4vw, 36px);
            line-height: 1.15;
            letter-spacing: -0.8px;
            margin: 12px auto 10px;
          }
          .astronia-home-root .subtitle { font-size: 14px; line-height: 1.6; }
          .astronia-home-root .hero-actions {
            flex-wrap: wrap;
            gap: 10px;
          }
          .astronia-home-root .hero-actions .btn {
            flex: 1 1 100%;
            max-width: 340px;
            min-height: 42px;
            padding: 10px 18px;
            font-size: 13px;
          }
          .astronia-home-root .hero-hardware-wrapper { margin: 20px auto 36px; padding: 0 4px; }
          .astronia-home-root .visual-container { margin: 20px auto 32px; }
          .astronia-home-root .visual { -webkit-overflow-scrolling: touch; }
          .astronia-home-root .section-wrapper { padding-top: 44px; padding-bottom: 20px; }
          .astronia-home-root .section-header { margin-bottom: 24px; padding: 0 4px; }
          .astronia-home-root .section-title { font-size: clamp(22px, 6.4vw, 28px); line-height: 1.2; }
          .astronia-home-root .section-desc { font-size: 13.5px; line-height: 1.6; }
          .astronia-home-root .workspaces-grid,
          .astronia-home-root .templates-grid,
          .astronia-home-root .recents-grid,
          .astronia-home-root .ai-grid { gap: 14px; }
          .astronia-home-root .workspace-card,
          .astronia-home-root .template-card,
          .astronia-home-root .ai-feature-card { padding-left: 16px; padding-right: 16px; }
          .astronia-home-root .recent-card { padding: 18px; }
          .astronia-home-root .docs-body { padding: 16px 14px; }
          .astronia-home-root .docs-tab-btn { padding: 12px 14px; font-size: 12.5px; }
          .astronia-home-root .pins-list { grid-template-columns: 1fr; max-height: 320px; }
          .astronia-home-root .code-block { font-size: 11px; padding: 10px 12px; }
          .astronia-home-root .home-search-dropdown {
            width: calc(100vw - 24px);
            max-height: 70vh;
            padding: 10px;
          }
          .astronia-home-root .footer { margin-top: 48px; padding: 24px 8px 0; font-size: 11.5px; line-height: 1.6; }
        }

        /* Touch devices: no hover lift, comfortable tap targets */
        @media (hover: none) {
          .astronia-home-root .workspace-card:hover,
          .astronia-home-root .template-card:hover,
          .astronia-home-root .recent-card:hover,
          .astronia-home-root .ai-feature-card:hover,
          .astronia-home-root .hero-hardware-card:hover { transform: none; }
          .astronia-home-root .btn,
          .astronia-home-root .docs-tab-btn { min-height: 40px; }
        }
      `}</style>

      <div className="shell">
        {/* Top Sticky Navigation Bar with ONLY Workspaces, Component Lab, Templates, Docs */}
        <header className="nav">
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-label="ORBIT home"
          >
            <img
              src="/assets/orbit-brand-dark.png"
              alt="ORBIT"
              style={{ height: "24px", width: "auto", objectFit: "contain", display: "inline-block" }}
              draggable={false}
            />
            <span className="brand-subtitle" style={{ fontSize: "10px", color: "#8a9aa6", letterSpacing: "1px", textTransform: "uppercase", marginLeft: "4px" }}>BY ASTRONICS</span>
          </a>

          {/* Navigation Links: Firmware IDE and 3D Digital Twin removed as requested */}
          <nav className="navlinks" aria-label="Main navigation">
            <a
              href="#workspaces"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("workspaces");
              }}
            >
              Workspaces
            </a>
            <a
              href="#component-lab"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("component-lab");
              }}
            >
              Component Lab
            </a>
            <a
              href="#your-recents"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("your-recents");
              }}
            >
              Your Recents
            </a>
            <a
              href="#templates"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("templates");
              }}
            >
              Templates
            </a>
            <a
              href="#docs"
              onClick={(e) => {
                e.preventDefault();
                scrollTo("docs");
              }}
            >
              Docs
            </a>
          </nav>

          <div className="navright" style={{ position: "relative" }}>
            <label className="searchbox" aria-label="Search components & templates">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
              >
                <circle
                  cx="10.8"
                  cy="10.8"
                  r="6.7"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
                <path
                  d="m16 16 5 5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
              </svg>
              <input
                ref={searchInputRef}
                id="search"
                type="text"
                role="searchbox"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="Search templates & components..."
                aria-label="Search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onFocus={() => {
                  if (searchQuery.trim()) setIsSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearchEnter();
                  } else if (e.key === "Escape") {
                    setIsSearchOpen(false);
                    searchInputRef.current?.blur();
                  }
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSearchQuery("");
                    setIsSearchOpen(false);
                    searchInputRef.current?.focus();
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#8da0a9",
                    cursor: "pointer",
                    padding: "2px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginLeft: "auto",
                  }}
                  aria-label="Clear search"
                  title="Clear search"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              )}
            </label>

            {/* Instant Search Dropdown Popover */}
            {isSearchOpen && searchQuery.trim().length > 0 && (
              <div
                ref={searchDropdownRef}
                className="home-search-dropdown"
              >
                {/* 1. Starter Templates Results */}
                {filteredTemplates.length > 0 && (
                  <div>
                    <div className="home-search-section-label">
                      Starter Templates ({filteredTemplates.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {filteredTemplates.slice(0, 4).map((tmpl) => (
                        <div
                          key={tmpl.id}
                          className="home-search-item"
                          onClick={() => {
                            onLoadTemplate(tmpl.templateId);
                            setIsSearchOpen(false);
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <span className="home-search-item-title">{tmpl.title}</span>
                            <span className="home-search-badge">
                              {tmpl.badge}
                            </span>
                          </div>
                          <div className="home-search-item-sub" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {tmpl.tagline}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Components Lab Results */}
                {filteredComponents.length > 0 && (
                  <div>
                    <div className="home-search-section-label">
                      Electronic Components ({filteredComponents.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {filteredComponents.slice(0, 4).map((comp) => (
                        <div
                          key={comp.id}
                          className="home-search-item"
                          onClick={() => {
                            scrollTo("components");
                            setSelectedCompCategory("all");
                            setHoveredCompId(comp.id);
                            setIsSearchOpen(false);
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <span className="home-search-item-title">{comp.name}</span>
                            <span className="home-search-badge">{comp.categoryLabel}</span>
                          </div>
                          <div className="home-search-item-sub" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {comp.spec}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Recents Results */}
                {filteredSavedProjects.length > 0 && (
                  <div>
                    <div className="home-search-section-label">
                      Your Recents ({filteredSavedProjects.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {filteredSavedProjects.slice(0, 3).map((proj) => (
                        <div
                          key={proj.id}
                          className="home-search-item"
                          onClick={() => {
                            if (onLoadSavedProject) onLoadSavedProject(proj);
                            else onLaunchStudio();
                            setIsSearchOpen(false);
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <span className="home-search-item-title">{proj.name}</span>
                            <span className="home-search-badge">
                              {proj.badge || "PROJECT"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 4. Documentation Pin Matches */}
                {matchingPins.length > 0 && (
                  <div>
                    <div className="home-search-section-label">
                      Hardware Pins & Docs ({matchingPins.length})
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {matchingPins.slice(0, 3).map((p) => (
                        <div
                          key={p.pin}
                          className="home-search-item"
                          onClick={() => {
                            scrollTo("docs");
                            setActiveDocTab("pins");
                            setSelectedPin(p.pin);
                            setIsSearchOpen(false);
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                            <span className="home-search-item-title">Pin {p.pin}</span>
                            <span className="home-search-badge">{p.mode}</span>
                          </div>
                          <div className="home-search-item-sub">{p.name}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Empty State */}
                {filteredTemplates.length === 0 &&
                  filteredComponents.length === 0 &&
                  filteredSavedProjects.length === 0 &&
                  matchingPins.length === 0 && (
                    <div style={{ padding: "24px 12px", textAlign: "center", color: "#a3b2bc", fontSize: "12px" }}>
                      No matching starters, components, or docs found for "{searchQuery}".
                    </div>
                  )}

                {/* Footer hint */}
                <div className="home-search-footer">
                  <span>Press <kbd>Enter</kbd> to jump</span>
                  <span>Press <kbd>Esc</kbd> to close</span>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Hero Section with Typed Text Animation */}
        <section className="hero">
          <motion.h1
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
          >
            The high-performance studio for
            <br />
            <span className="typed-highlight">
              {currentText}
              <span className="typed-cursor">|</span>
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="subtitle"
          >
            Simulate electronic circuits with SPICE accuracy, synthesize
            production-grade C++ firmware with AI, and inspect interactive 3D
            digital twins in real time.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.28 }}
            className="hero-actions"
          >
            <button
              className="btn btn-primary"
              onClick={() => onLaunchStudio()}
            >
              Open studio
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => scrollTo("templates")}
            >
              Browse Presets
            </button>
          </motion.div>
        </section>

        {/* ========================================================
            HERO VISUAL: ORBIT ISOMETRIC HARDWARE TWIN
            Blended seamlessly into site background (#070d12)
           ======================================================== */}
        <div className="hero-hardware-wrapper">
          <motion.a
            href="https://astronics.net"
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, y: 25, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="hero-hardware-card"
            style={{ textDecoration: "none", display: "flex" }}
            aria-label="Visit astronics.net"
            title="Visit astronics.net"
          >
            <img
              src="/assets/astronia-hero-hardware.png"
              alt="ORBIT Embedded Circuit Hardware & Prototyping Platform • Astronics"
              className="hero-hardware-img"
              draggable={false}
              loading="eager"
              decoding="async"
            />
          </motion.a>
        </div>

        {/* ========================================================
            1. WORKSPACES SECTION (#workspaces)
            Scroll-triggered entrance animations for all 3 workspaces
           ======================================================== */}
        <section className="section-wrapper" id="workspaces">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="section-header"
          >
            <div className="section-tag">UNIFIED WORKSPACE SUITE</div>
            <h2 className="section-title">Three Workspaces. Zero Friction.</h2>
            <p className="section-desc">
              Everything you need to design electronic circuits, synthesize
              embedded firmware, and inspect digital twins in one seamless web
              studio.
            </p>
          </motion.div>

          <div className="workspaces-grid">
            {/* Workspace 1: Circuit Studio */}
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="workspace-card"
            >
              <div>
                <span className="workspace-badge">SCHEMATIC &amp; SPICE</span>
                <h3>Circuit Studio</h3>
                <p>
                  Wire components interactively on a solderless breadboard with
                  real-time Kirchhoff nodal SPICE solving, multi-channel oscilloscope
                  monitoring, and automated short-circuit protection.
                </p>
                <ul className="workspace-bullets">
                  <li>Real-time analog &amp; digital node voltage solving</li>
                  <li>Live oscilloscope waveform visualization</li>
                  <li>Automated short-circuit &amp; overcurrent detection</li>
                  <li>Interactive 400-tie point breadboard matrix</li>
                </ul>
              </div>
            </motion.div>

            {/* Workspace 2: Firmware IDE */}
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="workspace-card"
            >
              <div>
                <span className="workspace-badge">C++ ENGINE &amp; AI</span>
                <h3>Firmware IDE</h3>
                <p>
                  Write, compile, and debug production-grade AVR C++ sketches
                  directly in-browser. Integrated with Google Gemini AI for
                  instant hardware logic synthesis and real-time UART serial telemetry.
                </p>
                <ul className="workspace-bullets">
                  <li>Monaco C++ syntax highlighting &amp; compiler diagnostics</li>
                  <li>Bidirectional 115200 baud serial terminal</li>
                  <li>Gemini AI hardware driver generation</li>
                  <li>ATmega328P register inspection</li>
                </ul>
              </div>
            </motion.div>

            {/* Workspace 3: 3D Digital Twin */}
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="workspace-card"
            >
              <div>
                <span className="workspace-badge">WEBGL PHYSICAL TWIN</span>
                <h3>3D Digital Twin</h3>
                <p>
                  Inspect physical PCB layouts in interactive 3D WebGL with
                  realistic component footprints, physical gold pins, trace routing
                  inspection, and spatial LED/actuator animations.
                </p>
                <ul className="workspace-bullets">
                  <li>High-fidelity Three.js WebGL physical shaders</li>
                  <li>Real-time pinout LED illumination states</li>
                  <li>Smooth orbit, zoom, and spatial camera controls</li>
                  <li>Authentic Astronics Alpha board geometry</li>
                </ul>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ========================================================
            1.5 AI INTEGRATION SPOTLIGHT (#ai-engine)
            Concise overview of Gemini AI integration & hardware synthesis
           ======================================================== */}
        {/* ========================================================
            1. INTELLIGENT HARDWARE ENGINE (AI SECTION) (#ai-engine)
            Showcases what Gemini actually does in the system
           ======================================================== */}
        <section className="section-wrapper ai-section-wrapper" id="ai-engine">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="section-header"
          >
            <div className="section-tag">
              <span className="dot" style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981" }}></span>
              INTELLIGENT HARDWARE ENGINE
            </div>
            <h2 className="section-title">AI-Powered Circuit &amp; Firmware Intelligence</h2>
            <p className="section-desc">
              Integrated with Google Gemini AI to auto-generate production-grade embedded C++ firmware,
              automatically repair compiler errors, and provide interactive circuit guidance in real time.
            </p>
          </motion.div>

          <div className="ai-grid">
            {/* Card 1: Firmware Synthesis */}
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="ai-feature-card"
            >
              <div className="ai-feature-top">
                <div className="ai-icon-badge">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="16 18 22 12 16 6" />
                    <polyline points="8 6 2 12 8 18" />
                  </svg>
                </div>
                <span className="ai-feature-tag">CODE SYNTHESIS</span>
              </div>
              <h4>Natural Language C++ Synthesis</h4>
              <p>
                Translates plain-English prompts into clean, modular Arduino C++ sketches,
                automatically factoring in your placed board components, sensor pins, and wiring matrix.
              </p>
            </motion.div>

            {/* Card 2: Autonomous Compiler Error Repair */}
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
              className="ai-feature-card"
            >
              <div className="ai-feature-top">
                <div className="ai-icon-badge">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
                  </svg>
                </div>
                <span className="ai-feature-tag">COMPILER REPAIR</span>
              </div>
              <h4>Autonomous Error Repair</h4>
              <p>
                Analyzes avr-gcc compiler diagnostics, syntax errors, and type mismatches to automatically
                rewrite and repair broken code with concise explanations in 1-click.
              </p>
            </motion.div>

            {/* Card 3: Interactive Hardware Copilot */}
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.19, ease: [0.16, 1, 0.3, 1] }}
              className="ai-feature-card"
            >
              <div className="ai-feature-top">
                <div className="ai-icon-badge">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="10" rx="2" />
                    <circle cx="12" cy="5" r="2" />
                    <path d="M12 7v4" />
                    <line x1="8" y1="16" x2="8" y2="16" />
                    <line x1="16" y1="16" x2="16" y2="16" />
                  </svg>
                </div>
                <span className="ai-feature-tag">HARDWARE COPILOT</span>
              </div>
              <h4>Interactive Circuit Assistant</h4>
              <p>
                Context-aware embedded AI chat that recommends compatible components for Astronics Alpha,
                explains pin routing, and provides step-by-step circuit assembly guidance.
              </p>
            </motion.div>

            {/* Card 4: Visual Code Diff & 1-Click Apply */}
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.96 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.45, delay: 0.26, ease: [0.16, 1, 0.3, 1] }}
              className="ai-feature-card"
            >
              <div className="ai-feature-top">
                <div className="ai-icon-badge">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 11 12 14 22 4" />
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                  </svg>
                </div>
                <span className="ai-feature-tag">CODE REFACTORING</span>
              </div>
              <h4>Visual Diff &amp; 1-Click Apply</h4>
              <p>
                Side-by-side color-coded visual diffs highlight AI modifications in real time,
                enabling instantaneous, verified one-click insertion directly into your active sketch editor.
              </p>
            </motion.div>
          </div>

          {/* Real-Time AI Status & Telemetry Strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-30px" }}
            transition={{ duration: 0.4, delay: 0.3 }}
            className="ai-status-bar"
          >
            <div className="ai-status-left">
              <span className="ai-status-dot"></span>
              <span>AI Engine Active • Natural Language Synthesis &amp; 1-Click Compiler Repair</span>
            </div>
            <div className="ai-status-right">
              <span>Model: <strong>Gemini 3.8 Flash</strong></span>
              <span>SDK: <strong>@google/genai</strong></span>
              <span>Latency: <strong>&lt;250ms</strong></span>
            </div>
          </motion.div>
        </section>

        {/* ========================================================
            2. COMPONENT LIBRARY SECTION (#component-lab)
            Mannerly schematic symbols grid with hover pop animations
           ======================================================== */}
        <section className="section-wrapper" id="component-lab">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="section-header"
          >
            <div className="section-tag">COMPONENT LIBRARY</div>
            <h2 className="section-title">Component Library</h2>
            <p className="section-desc">
              Authentic schematic symbols for microcontrollers, sensors, actuators,
              displays, and passives. Hover over any symbol to identify the component.
            </p>
          </motion.div>

          {/* Category Filter Tabs */}
          <div className="comp-filter-bar">
            {[
              { id: "all", label: "All Components" },
              { id: "mcu", label: "MCUs & Prototyping" },
              { id: "sensors", label: "Sensors" },
              { id: "actuators", label: "Actuators" },
              { id: "displays", label: "Displays" },
              { id: "io", label: "Inputs & Controls" },
              { id: "passives", label: "Passives & Power" },
            ].map((cat) => (
              <button
                key={cat.id}
                className={`comp-filter-btn ${selectedCompCategory === cat.id ? "active" : ""
                  }`}
                onClick={() => setSelectedCompCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Scattered Workbench Components (No Background Blocks, Organic Non-Serial Layout) */}
          <div className="comp-scatter-wrapper">
            <div className="comp-scatter-area">
              {filteredComponents.length === 0 ? (
                <div style={{ padding: "48px 16px", textAlign: "center", color: "#8da0a9", fontSize: "14px", width: "100%" }}>
                  No electronic components match "{searchQuery}".
                </div>
              ) : (
                filteredComponents.map((comp, idx) => {
                  const offset = SCATTER_OFFSETS[idx % SCATTER_OFFSETS.length] ?? { x: 0, y: 0, r: 0 };
                  const isHovered = hoveredCompId === comp.id;
                  return (
                    <motion.div
                      key={comp.id}
                      initial={{ opacity: 0, scale: 0.85 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true, margin: "-20px" }}
                      animate={{
                        x: isHovered ? 0 : offset.x,
                        y: isHovered ? -10 : offset.y,
                        rotate: isHovered ? 0 : offset.r,
                        scale: isHovered ? 1.25 : 1,
                      }}
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 24,
                        delay: isHovered ? 0 : (idx % 6) * 0.03,
                      }}
                      className="comp-scatter-item"
                      onMouseEnter={() => setHoveredCompId(comp.id)}
                      onMouseLeave={() => setHoveredCompId(null)}
                      tabIndex={0}
                      onFocus={() => setHoveredCompId(comp.id)}
                      onBlur={() => setHoveredCompId(null)}
                      aria-label={comp.name}
                    >
                      <div className="comp-symbol-icon">
                        {renderComponentSymbol(comp.id)}
                      </div>

                      {/* When hovered only show their names and nothing else */}
                      <AnimatePresence>
                        {isHovered && (
                          <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 4, scale: 0.92 }}
                            transition={{ duration: 0.16, ease: "easeOut" }}
                            className="comp-name-tooltip"
                          >
                            {comp.name}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* ========================================================
            2.5 YOUR RECENTS SECTION (#your-recents)
            Projects saved by the user in this system
           ======================================================== */}
        <section className="section-wrapper" id="your-recents">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="section-header"
          >
            <div className="section-tag">SAVED WORKSPACES</div>
            <h2 className="section-title">Your Recents</h2>
            <p className="section-desc">
              All electronic designs and firmware sketches saved by you in this system.
              Select any project to immediately resume in Circuit Studio.
            </p>
          </motion.div>

          <div className="recents-grid">
            {savedProjects.length > 0 ? (
              filteredSavedProjects.length > 0 ? (
                filteredSavedProjects.map((proj, idx) => (
                  <motion.div
                    key={proj.id}
                    initial={{ opacity: 0, y: 30, scale: 0.95 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="recent-card"
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "14px" }}>
                        <span className="workspace-badge" style={{ marginBottom: 0 }}>
                          {proj.badge || "CUSTOM PROJECT"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSavedProject(proj.id, e)}
                          className="recent-delete-btn"
                          title="Delete saved project"
                          aria-label="Delete saved project"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                          </svg>
                        </button>
                      </div>

                      <h4>{proj.name}</h4>
                      <div className="template-tagline">
                        {proj.tagline || `Last saved • ${new Date(proj.updatedAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`}
                      </div>
                      <p className="template-desc">{proj.description}</p>

                      <div className="template-chips">
                        {proj.components && proj.components.length > 0 ? (
                          proj.components.slice(0, 5).map((comp, ci) => (
                            <span key={ci} className="template-chip">
                              {typeof comp === "string" ? comp : comp.name || comp.type || "Component"}
                            </span>
                          ))
                        ) : (
                          <>
                            <span className="template-chip">{proj.componentCount || 0} Components</span>
                            <span className="template-chip">{proj.wireCount || 0} Wires</span>
                            <span className="template-chip">C++ Firmware</span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (onLoadSavedProject) {
                          onLoadSavedProject(proj);
                        } else {
                          onLaunchStudio();
                        }
                      }}
                      className="btn btn-primary"
                      style={{ width: "100%", padding: "10px 14px", fontSize: "12px", fontWeight: 700 }}
                    >
                      Open in Studio
                    </button>
                  </motion.div>
                ))
              ) : (
                <div style={{ gridColumn: "1 / -1", padding: "36px 16px", textAlign: "center", color: "#8da0a9", fontSize: "14px", border: "1px dashed rgba(255,255,255,0.1)", borderRadius: "8px" }}>
                  No saved workspaces match "{searchQuery}".
                </div>
              )
            ) : (
              <div className="recents-empty-state">
                <div className="recents-empty-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,0.4)" }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                  </svg>
                </div>
                <h4>No saved projects yet</h4>
                <p>When you save circuits and sketches in Studio, they will appear here automatically.</p>
                <button
                  type="button"
                  onClick={onLaunchStudio}
                  className="btn btn-primary"
                  style={{ marginTop: "16px" }}
                >
                  Create New Circuit
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ========================================================
            3. PRE-EXISTING TEMPLATES SECTION (#templates)
            Pop transitions and interactive template starters
           ======================================================== */}
        <section className="section-wrapper" id="templates">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="section-header"
          >
            <div className="section-tag">PRE-EXISTING TEMPLATES</div>
            <h2 className="section-title">Circuit Starters</h2>
            <p className="section-desc">
              Select a pre-built project template to immediately load pre-wired
              components and tested embedded C++ sketches into the studio.
            </p>
          </motion.div>

          <div className="templates-grid">
            {filteredTemplates.length === 0 ? (
              <div style={{ gridColumn: "1 / -1", padding: "48px 16px", textAlign: "center", color: "#8da0a9", fontSize: "14px", border: "1px dashed rgba(255,255,255,0.1)", borderRadius: "8px" }}>
                No starter templates match "{searchQuery}".
              </div>
            ) : (
              filteredTemplates.map((tmpl, idx) => (
                <motion.div
                  key={tmpl.id}
                  initial={{ opacity: 0, y: 30, scale: 0.95 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{
                    duration: 0.45,
                    delay: idx * 0.08,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="template-card"
                >
                  <div>
                    <span className="workspace-badge">{tmpl.badge}</span>
                    <h4>{tmpl.title}</h4>
                    <div className="template-tagline">{tmpl.tagline}</div>
                    <p className="template-desc">{tmpl.desc}</p>
                    <div className="template-chips">
                      {tmpl.components.map((c, i) => (
                        <span key={i} className="template-chip">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      onLoadTemplate(tmpl.templateId);
                    }}
                    style={{ width: "100%", padding: "8px 14px", fontSize: "12px" }}
                  >
                    Open in Studio
                  </button>
                </motion.div>
              ))
            )}
          </div>
        </section>

        {/* ========================================================
            4. DOCUMENTATION SECTION (#docs)
            Astronics Alpha pins, wiring logic, and IDE C++ functions
           ======================================================== */}
        <section className="section-wrapper" id="docs">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.5 }}
            className="section-header"
          >
            <div className="section-tag">ASTRONICS ALPHA DOCUMENTATION</div>
            <h2 className="section-title">Hardware Pins, Wiring &amp; C++ SDK</h2>
            <p className="section-desc">
              Comprehensive reference guide for the Astronics Alpha pinout,
              circuit connection rules, and core embedded functions.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 35 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.55 }}
            className="docs-container"
          >
            {/* Docs Navigation Tabs */}
            <div className="docs-nav-bar">
              <button
                className={`docs-tab-btn ${activeDocTab === "pins" ? "active" : ""
                  }`}
                onClick={() => setActiveDocTab("pins")}
              >
                1. Astronics Alpha Pins
              </button>
              <button
                className={`docs-tab-btn ${activeDocTab === "wiring" ? "active" : ""
                  }`}
                onClick={() => setActiveDocTab("wiring")}
              >
                2. Wiring Logic &amp; Principles
              </button>
              <button
                className={`docs-tab-btn ${activeDocTab === "cpp" ? "active" : ""
                  }`}
                onClick={() => setActiveDocTab("cpp")}
              >
                3. IDE C++ Functions
              </button>
            </div>

            {/* Docs Tab 1: Astronics Alpha Pins */}
            <AnimatePresence mode="wait">
              {activeDocTab === "pins" && (
                <motion.div
                  key="tab-pins"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="docs-body"
                >
                  <div className="pins-layout">
                    {/* Pin Selection Column */}
                    <div>
                      <div style={{ fontSize: "12px", color: "#cbd5e1", fontWeight: 600, marginBottom: "10px" }}>
                        SELECT A PIN TO INSPECT:
                      </div>
                      <div className="pins-list">
                        {Object.keys(PIN_DETAILS).map((pKey) => (
                          <button
                            key={pKey}
                            className={`pin-select-btn ${selectedPin === pKey ? "active" : ""
                              }`}
                            onClick={() => setSelectedPin(pKey)}
                          >
                            {pKey}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Pin Detail Panel with Animated Entrance */}
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={selectedPin}
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.98 }}
                        transition={{ duration: 0.18 }}
                        className="pin-detail-panel"
                      >
                        <h3 style={{ fontSize: "18px", fontWeight: 700, margin: "0 0 4px", color: "#f8fafc" }}>
                          {selectedPinInfo.name}
                        </h3>
                        <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>
                          {selectedPinInfo.mode}
                        </div>

                        <div className="pin-spec-row">
                          <div className="pin-spec-item">
                            <strong>Voltage:</strong> {selectedPinInfo.voltage}
                          </div>
                          <div className="pin-spec-item">
                            <strong>Registers:</strong> {selectedPinInfo.registers}
                          </div>
                        </div>

                        <p style={{ fontSize: "13px", lineHeight: "1.6", color: "#c8d6df", marginBottom: "16px" }}>
                          {selectedPinInfo.desc}
                        </p>

                        <div>
                          <div style={{ fontSize: "11px", color: "#8da2ae", fontWeight: 600, marginBottom: "6px" }}>
                            USAGE EXAMPLE:
                          </div>
                          <div className="code-block">
                            <button
                              className="copy-btn"
                              onClick={() =>
                                handleCopyCode(selectedPinInfo.example, `pin-${selectedPin}`)
                              }
                            >
                              {copiedCodeId === `pin-${selectedPin}` ? "Copied!" : "Copy"}
                            </button>
                            {selectedPinInfo.example}
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}

              {/* Docs Tab 2: Wiring Logic */}
              {activeDocTab === "wiring" && (
                <motion.div
                  key="tab-wiring"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="docs-body"
                >
                  <div className="wiring-grid">
                    <div className="wiring-card">
                      <h4>
                        <span style={{ color: "#ffffff" }}>01.</span> Common Ground Architecture
                      </h4>
                      <p>
                        All peripheral modules, sensors, motor drivers, and external power sources
                        (such as 9V batteries) MUST connect their ground returns to the Astronics Alpha
                        GND pin. Without a shared common ground, signals cannot establish an accurate
                        0.0V reference potential, resulting in erratic floating reads.
                      </p>
                    </div>

                    <div className="wiring-card">
                      <h4>
                        <span style={{ color: "#ffffff" }}>02.</span> Current-Limiting for LEDs
                      </h4>
                      <p>
                        Never connect an LED directly between a 5V digital pin and GND. Always place a
                        220Ω to 330Ω series resistor in line with the anode or cathode. This limits forward
                        current to safe levels (~15mA), protecting the ATmega328P output transistors from
                        burnout.
                      </p>
                    </div>

                    <div className="wiring-card">
                      <h4>
                        <span style={{ color: "#ffffff" }}>03.</span> Pull-Up Logic on Inputs
                      </h4>
                      <p>
                        High-impedance MCU input pins float unpredictably when left disconnected. When
                        wiring push buttons, enable the internal 20kΩ pull-up resistor via
                        <code style={{ color: "#ffffff", background: "rgba(255,255,255,0.08)", padding: "1px 5px", borderRadius: "3px", margin: "0 4px" }}>pinMode(pin, INPUT_PULLUP)</code>
                        and connect the other terminal to GND. The pin reads HIGH when unpressed and LOW when pressed.
                      </p>
                    </div>

                    <div className="wiring-card">
                      <h4>
                        <span style={{ color: "#ffffff" }}>04.</span> Inductive Flyback Protection
                      </h4>
                      <p>
                        Inductive components such as DC brushed motors and relays generate severe negative
                        voltage spikes (back-EMF) when switched off. Always place a reverse-biased 1N4007
                        silicon diode across motor terminals to safely clamp back-EMF spikes into the supply rail.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Docs Tab 3: IDE C++ Functions */}
              {activeDocTab === "cpp" && (
                <motion.div
                  key="tab-cpp"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="docs-body"
                >
                  <div className="cpp-grid">
                    <div className="wiring-card">
                      <h4>Digital I/O &amp; PWM</h4>
                      <p style={{ marginBottom: "10px" }}>
                        Configure pin directions, read instantaneous digital states, and write PWM analog duty cycles.
                      </p>
                      <div className="code-block">
                        <button
                          className="copy-btn"
                          onClick={() =>
                            handleCopyCode(
                              "pinMode(13, OUTPUT);\ndigitalWrite(13, HIGH);\nint val = digitalRead(2);\nanalogWrite(11, 180); // 0-255 PWM",
                              "cpp-gpio"
                            )
                          }
                        >
                          {copiedCodeId === "cpp-gpio" ? "Copied!" : "Copy"}
                        </button>
                        {`pinMode(13, OUTPUT);
digitalWrite(13, HIGH);
int val = digitalRead(2);
analogWrite(11, 180); // 0-255 PWM`}
                      </div>
                    </div>

                    <div className="wiring-card">
                      <h4>Analog ADC Inputs</h4>
                      <p style={{ marginBottom: "10px" }}>
                        Read continuous voltages on pins A0-A5 with 10-bit resolution (0 to 1023 integer range).
                      </p>
                      <div className="code-block">
                        <button
                          className="copy-btn"
                          onClick={() =>
                            handleCopyCode(
                              "int rawADC = analogRead(A0);\nfloat volts = (rawADC / 1023.0) * 5.0;\nint angle = map(rawADC, 0, 1023, 0, 180);",
                              "cpp-adc"
                            )
                          }
                        >
                          {copiedCodeId === "cpp-adc" ? "Copied!" : "Copy"}
                        </button>
                        {`int rawADC = analogRead(A0);
float volts = (rawADC / 1023.0) * 5.0;
int angle = map(rawADC, 0, 1023, 0, 180);`}
                      </div>
                    </div>

                    <div className="wiring-card">
                      <h4>UART Serial Communication</h4>
                      <p style={{ marginBottom: "10px" }}>
                        Transmit telemetry and receive command bytes over the hardware serial bridge at 115200 baud.
                      </p>
                      <div className="code-block">
                        <button
                          className="copy-btn"
                          onClick={() =>
                            handleCopyCode(
                              "void setup() {\n  Serial.begin(115200);\n}\nvoid loop() {\n  Serial.print(\"ADC: \");\n  Serial.println(analogRead(A0));\n  delay(200);\n}",
                              "cpp-uart"
                            )
                          }
                        >
                          {copiedCodeId === "cpp-uart" ? "Copied!" : "Copy"}
                        </button>
                        {`void setup() {
  Serial.begin(115200);
}
void loop() {
  Serial.print("ADC: ");
  Serial.println(analogRead(A0));
  delay(200);
}`}
                      </div>
                    </div>

                    <div className="wiring-card">
                      <h4>Timing &amp; Servo Actuation</h4>
                      <p style={{ marginBottom: "10px" }}>
                        Non-blocking execution timers and precision pulse-width angle control using the Servo library.
                      </p>
                      <div className="code-block">
                        <button
                          className="copy-btn"
                          onClick={() =>
                            handleCopyCode(
                              "#include <Servo.h>\nServo motor;\nunsigned long prev = 0;\n\nvoid setup() {\n  motor.attach(9);\n  motor.write(90);\n}\nvoid loop() {\n  if (millis() - prev >= 1000) {\n    prev = millis();\n    motor.write(0);\n  }\n}",
                              "cpp-servo"
                            )
                          }
                        >
                          {copiedCodeId === "cpp-servo" ? "Copied!" : "Copy"}
                        </button>
                        {`#include <Servo.h>
Servo motor;
unsigned long prev = 0;

void setup() {
  motor.attach(9);
  motor.write(90);
}
void loop() {
  if (millis() - prev >= 1000) {
    prev = millis();
    motor.write(0);
  }
}`}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </section>

        {/* Footer */}
        <footer className="footer">
          <p>
            ORBIT Embedded Systems &amp; Robotics Studio • A part of Astronics • Powered by
            Astronics Alpha &amp; Google Gemini AI
          </p>
        </footer>
      </div>
    </div>
  );
};

export default AstroniaHomePage;
