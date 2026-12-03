import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Lenis from "lenis";
import { CursorStarTrail } from "../common/CursorStarTrail";
import { OrbitBrandMark } from "../common/AstroniaLogo";

interface AstroniaHomePageProps {
  onLaunchStudio: () => void;
  onLoadTemplate: (templateId: string) => void;
  onOpenFromFileExplorer?: () => void;
}

interface ComponentItem {
  id: string;
  name: string;
  category: "mcu" | "sensors" | "actuators" | "displays" | "io" | "passives";
}

interface StarterItem {
  id: string;
  templateId: string;
  icons: [string, string, string];
  pips: number;
  level: string;
  parts: string;
  title: string;
  desc: string;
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

// Authentic Electronic Schematic SVG Symbols for Hardware Components (Pure Crisp White)
const renderComponentSymbol = (id: string) => {
  switch (id) {
    case "alpha":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <g transform="rotate(90 32 32)">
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
          </g>
          <text x="32" y="32" fill="#ffffff" fontSize="6" fontFamily="monospace" fontWeight="700" textAnchor="middle" dominantBaseline="central" letterSpacing="0.5">MCU</text>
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
    case "tm1637":
      return (
        <svg viewBox="0 0 64 64" className="comp-symbol-svg" fill="none">
          <rect x="8" y="18" width="44" height="28" rx="2" fill="rgba(255,255,255,0.04)" stroke="#ffffff" strokeWidth="1.8" />
          <rect x="14" y="23" width="32" height="18" fill="rgba(255,255,255,0.08)" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
          <path d="M18 28h4M18 32h4M18 36h4M25 28h4M25 32h4M25 36h4M33 28h4M33 32h4M33 36h4M40 28h4M40 32h4M40 36h4" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="30" cy="30" r="1" fill="#ffffff" />
          <circle cx="30" cy="34" r="1" fill="#ffffff" />
          <line x1="52" y1="25" x2="58" y2="25" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="52" y1="30" x2="58" y2="30" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="52" y1="35" x2="58" y2="35" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="52" y1="40" x2="58" y2="40" stroke="#ffffff" strokeWidth="1.5" />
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

const COMPONENTS: ComponentItem[] = [
  { id: "alpha", name: "Astronics Alpha", category: "mcu" },
  { id: "breadboard", name: "Half Breadboard", category: "mcu" },
  { id: "sonar", name: "Ultrasonic HC-SR04", category: "sensors" },
  { id: "dht11", name: "DHT11 Sensor", category: "sensors" },
  { id: "pir", name: "PIR Motion Sensor", category: "sensors" },
  { id: "ldr", name: "Photoresistor (LDR)", category: "sensors" },
  { id: "servo", name: "SG90 Micro Servo", category: "actuators" },
  { id: "motor", name: "DC Hobby Motor", category: "actuators" },
  { id: "buzzer", name: "Piezo Buzzer", category: "actuators" },
  { id: "oled", name: "SSD1306 OLED 128x64", category: "displays" },
  { id: "lcd", name: "16x2 Character LCD", category: "displays" },
  { id: "led", name: "5mm LED", category: "displays" },
  { id: "rgb", name: "RGB Common LED", category: "displays" },
  { id: "button", name: "Push Button", category: "io" },
  { id: "pot", name: "10 kΩ Potentiometer", category: "io" },
  { id: "switch", name: "SPDT Slide Switch", category: "io" },
  { id: "resistor", name: "Resistor (220Ω)", category: "passives" },
  { id: "cap", name: "Capacitor (100µF)", category: "passives" },
  { id: "diode", name: "Diode (1N4007)", category: "passives" },
  { id: "npn", name: "NPN Transistor (2N2222)", category: "passives" },
  { id: "battery", name: "9V Alkaline Battery", category: "passives" },
];

const STARTERS: StarterItem[] = [
  {
    id: "blink",
    templateId: "template-blink",
    icons: ["alpha", "resistor", "led"],
    pips: 1,
    level: "Beginner",
    parts: "Alpha, 220 Ω resistor, LED",
    title: "LED Blink",
    desc: "The hello world of hardware. Blinks an LED on D13 and prints its state to the serial monitor.",
  },
  {
    id: "traffic",
    templateId: "template-traffic-light",
    icons: ["button", "resistor", "led"],
    pips: 1,
    level: "Beginner",
    parts: "Alpha, 3 LEDs, button, buzzer",
    title: "Smart Traffic Controller",
    desc: "Multi-phase street signaling with pedestrian push-button interrupt and crosswalk tone.",
  },
  {
    id: "servo-sweep",
    templateId: "template-servo-sweep",
    icons: ["pot", "alpha", "servo"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, 10 kΩ pot, SG90 servo",
    title: "Servo Angle Sweeper",
    desc: "Turn the knob and the servo follows: analogRead drives calibrated 0–180° PWM pulses.",
  },
  {
    id: "rover",
    templateId: "template-smart",
    icons: ["sonar", "alpha", "motor"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, HC-SR04, 2x DC motors",
    title: "Autonomous Sonar Rover",
    desc: "Measures distance with an HC-SR04 using pulseIn and steers dual DC motors.",
  },
  {
    id: "weather",
    templateId: "template-sensor",
    icons: ["dht11", "alpha", "oled"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, DHT11, SSD1306 OLED",
    title: "IoT Weather Monitor",
    desc: "Samples temperature and relative humidity and plots telemetry on a 128×64 OLED.",
  },
  {
    id: "measuring-scale",
    templateId: "template-measuring-scale",
    icons: ["sonar", "alpha", "tm1637"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, HC-SR04, TM1637 display",
    title: "Digital Measuring Scale",
    desc: "Averages 5 HC-SR04 ultrasonic readings into cm on a 4-digit TM1637 display with ---- out-of-range alert.",
  },
  {
    id: "theremin",
    templateId: "template-theremin",
    icons: ["ldr", "alpha", "buzzer"],
    pips: 1,
    level: "Beginner",
    parts: "Alpha, LDR, piezo buzzer",
    title: "Analog Light Theremin",
    desc: "Optical frequency synthesizer modulating tone() pitch from ambient light levels.",
  },
  {
    id: "motor",
    templateId: "template-motor",
    icons: ["pot", "switch", "motor"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, DC motor, pot, switch",
    title: "DC Motor Controller",
    desc: "Regulates motor speed with PWM throttle, slide switch enable, and status LED.",
  },
  {
    id: "drone",
    templateId: "template-drone",
    icons: ["switch", "alpha", "motor"],
    pips: 2,
    level: "Intermediate",
    parts: "Alpha, 4x lift motors, arm switch",
    title: "Quadcopter Drone Array",
    desc: "Four-channel rotor control with safety arming switch and telemetry indicator LEDs.",
  },
];

const PIN_DETAILS: Record<string, PinDetail> = {
  D13: {
    pin: "D13",
    name: "Digital Pin 13 / Built-in LED / SPI SCK",
    mode: "Digital I/O · Hardware SPI Clock",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTB Bit 5 · DDRB · SPCR",
    desc: "Hardwired to the onboard surface-mount status LED through a buffering resistor. Also serves as the master SPI Clock (SCK) signal for synchronous peripheral communication.",
    example: "pinMode(13, OUTPUT);\ndigitalWrite(13, HIGH); // Turn on built-in LED\ndelay(500);\ndigitalWrite(13, LOW);  // Turn off",
  },
  D11: {
    pin: "D11",
    name: "Digital Pin 11 / PWM / SPI MOSI",
    mode: "Digital I/O · Timer2 PWM · SPI MOSI",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTB Bit 3 · OCR2A",
    desc: "Supports 8-bit hardware PWM (~490 Hz) via Timer2 and acts as Master Out Slave In (MOSI) for SPI peripherals.",
    example: "pinMode(11, OUTPUT);\nanalogWrite(11, 128); // 50% PWM duty cycle",
  },
  D10: {
    pin: "D10",
    name: "Digital Pin 10 / PWM / SPI SS",
    mode: "Digital I/O · Timer1 PWM · SPI SS",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTB Bit 2 · OCR1B",
    desc: "Hardware PWM output driven by 16-bit Timer1 and default SPI Slave Select (SS) line.",
    example: "pinMode(10, OUTPUT);\nanalogWrite(10, 200);",
  },
  D9: {
    pin: "D9",
    name: "Digital Pin 9 / PWM / Servo",
    mode: "Digital I/O · Timer1 PWM",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTB Bit 1 · OCR1A",
    desc: "Primary Timer1 PWM pin commonly paired with SG90 micro servos and LED dimmers.",
    example: "Servo s;\ns.attach(9);\ns.write(90);",
  },
  D6: {
    pin: "D6",
    name: "Digital Pin 6 / Fast PWM",
    mode: "Digital I/O · Timer0 PWM (~980 Hz)",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTD Bit 6 · OCR0A",
    desc: "High-frequency Timer0 PWM output suitable for RGB LED color mixing and buzzer modulation.",
    example: "analogWrite(6, 255); // Full brightness",
  },
  D5: {
    pin: "D5",
    name: "Digital Pin 5 / Fast PWM",
    mode: "Digital I/O · Timer0 PWM (~980 Hz)",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTD Bit 5 · OCR0B",
    desc: "Complementary Timer0 PWM output alongside D6 for smooth analog-like duty control.",
    example: "analogWrite(5, 64); // 25% duty cycle",
  },
  D3: {
    pin: "D3",
    name: "Digital Pin 3 / INT1 / PWM",
    mode: "External Interrupt 1 · Timer2 PWM",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTD Bit 3 · EICRA · OCR2B",
    desc: "Supports hardware external interrupts (INT1) as well as Timer2 PWM output.",
    example: "attachInterrupt(digitalPinToInterrupt(3), onPulse, RISING);",
  },
  D2: {
    pin: "D2",
    name: "Digital Pin 2 / INT0",
    mode: "External Interrupt 0 · Digital I/O",
    voltage: "5.0V Logic (Max 40mA)",
    registers: "PORTD Bit 2 · EICRA",
    desc: "Dedicated external interrupt input ideal for rotary encoders, buttons, and PIR motion triggers.",
    example: "pinMode(2, INPUT_PULLUP);\nint state = digitalRead(2);",
  },
  D1: {
    pin: "D1",
    name: "Digital Pin 1 / UART TX",
    mode: "Hardware Serial Transmit",
    voltage: "5.0V Logic",
    registers: "PORTD Bit 1 · UCSR0B",
    desc: "Transmits serial data to the USB-Serial bridge. Avoid heavy loads when Serial.begin() is active.",
    example: 'Serial.begin(9600);\nSerial.println("ORBIT Ready");',
  },
  D0: {
    pin: "D0",
    name: "Digital Pin 0 / UART RX",
    mode: "Hardware Serial Receive",
    voltage: "5.0V Logic",
    registers: "PORTD Bit 0 · UCSR0B",
    desc: "Receives serial data from USB or STK500v1 bootloader during firmware flashing.",
    example: "if (Serial.available()) {\n  char c = Serial.read();\n}",
  },
  A0: {
    pin: "A0",
    name: "Analog Pin A0 / ADC0",
    mode: "10-bit Analog Input · Digital D14",
    voltage: "0–5.0V Analog Input",
    registers: "PORTC Bit 0 · ADMUX",
    desc: "Reads continuous voltages (0–5 V) into 10-bit integers (0–1023) for potentiometers and LDRs.",
    example: "int raw = analogRead(A0);\nfloat v = raw * (5.0 / 1023.0);",
  },
  A4: {
    pin: "A4",
    name: "Analog Pin A4 / I2C SDA",
    mode: "I2C Serial Data · ADC4",
    voltage: "5.0V Logic",
    registers: "PORTC Bit 4 · TWBR · TWCR",
    desc: "Hardware TWI/I2C data line for SSD1306 OLEDs and I2C sensors.",
    example: "Wire.begin();\nWire.beginTransmission(0x3C);",
  },
  A5: {
    pin: "A5",
    name: "Analog Pin A5 / I2C SCL",
    mode: "I2C Serial Clock · ADC5",
    voltage: "5.0V Logic",
    registers: "PORTC Bit 5 · TWSR",
    desc: "Hardware TWI/I2C clock line paired with A4 (SDA) for synchronous bus devices.",
    example: "Wire.begin(); // Initializes SCL on A5",
  },
  "5V": {
    pin: "5V",
    name: "5V Regulated Power Rail",
    mode: "Main Logic Supply Output",
    voltage: "5.0V DC (Max 500mA USB)",
    registers: "Onboard LDO / USB VBUS",
    desc: "Provides regulated 5.0 V power to breadboard rails, sensors, and servos.",
    example: "// Connect to Breadboard (+) Rail",
  },
  "3.3V": {
    pin: "3.3V",
    name: "3.3V Regulated Power Rail",
    mode: "Low-Voltage Auxiliary Supply",
    voltage: "3.3V DC (Max 150mA)",
    registers: "3.3V Linear Regulator",
    desc: "Powers 3.3 V modules and precision analog references.",
    example: "// Connect to 3.3V sensor VCC",
  },
  GND: {
    pin: "GND",
    name: "Ground Reference (0V)",
    mode: "Common Circuit Return",
    voltage: "0.0V Reference",
    registers: "Ground Plane",
    desc: "Common negative reference shared across the hexagonal PCB, USB-B, and breadboard.",
    example: "// Always tie external supplies to GND",
  },
};

const ALPHA_PHOTOS = {
  top: { src: "/images/landing/topdown.webp", alt: "Top-down view of the matte-black hexagonal Astronics Alpha PCB" },
  macro: { src: "/images/landing/macro.webp", alt: "Angled macro photograph of the hexagonal Astronics Alpha PCB" },
  bench: { src: "/images/landing/bench.webp", alt: "Physical workbench test with Astronics Alpha connected to a breadboard and oscilloscope" },
} as const;

const ASTRONICS_SITE_URL = "https://astronics.net";

const ASTRONICS_SHOP_URL =
  ((import.meta.env as Record<string, string | undefined> | undefined)?.VITE_ASTRONICS_SHOP_URL ?? "").trim() ||
  "https://astronics.in/#shop";

type LandingSection = "home" | "workspaces" | "components" | "templates" | "about";

const LANDING_NAV_TABS: ReadonlyArray<{ id: LandingSection; label: string }> = [
  { id: "home", label: "Home" },
  { id: "workspaces", label: "Workspaces" },
  { id: "components", label: "Components" },
  { id: "templates", label: "Templates" },
  { id: "about", label: "About" },
];

const AstroniaHomePage: React.FC<AstroniaHomePageProps> = ({
  onLaunchStudio,
  onLoadTemplate,
  onOpenFromFileExplorer,
}) => {
  const [activePage, setActivePage] = useState<LandingSection>("home");
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const pendingAnchorRef = useRef<string | null>(null);
  const [wsTab, setWsTab] = useState<"design" | "develop" | "explore">("design");
  const [selectedCompCategory, setSelectedCompCategory] = useState<string>("all");
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);
  const [alphaPhoto, setAlphaPhoto] = useState<keyof typeof ALPHA_PHOTOS>("top");
  const [activeDocTab, setActiveDocTab] = useState<"pins" | "wiring" | "sdk">("pins");
  const [selectedPin, setSelectedPin] = useState<string>("D13");
  const [copiedCode, setCopiedCode] = useState(false);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [infoModal, setInfoModal] = useState<"privacy" | "terms" | "support" | null>(null);

  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.0,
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
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((v) => !v);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "1") {
        e.preventDefault();
        onLaunchStudio();
      }
      if (e.key === "Escape") {
        setIsSearchOpen(false);
        setInfoModal(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onLaunchStudio]);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [isSearchOpen]);

  const scrollTo = (id: string) => {
    setIsSearchOpen(false);
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { offset: -74, duration: 0.9 });
    } else {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const navigateTo = (page: LandingSection, anchorId?: string) => {
    setIsSearchOpen(false);
    if (page === activePage) {
      if (anchorId) {
        scrollTo(anchorId);
      } else if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { duration: 0.55 });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    const prevIndex = LANDING_NAV_TABS.findIndex((t) => t.id === activePage);
    const nextIndex = LANDING_NAV_TABS.findIndex((t) => t.id === page);
    setNavDirection(nextIndex >= prevIndex ? 1 : -1);
    pendingAnchorRef.current = anchorId ?? null;
    setActivePage(page);
  };

  const handleTabTransitionExitComplete = () => {
    const anchor = pendingAnchorRef.current;
    pendingAnchorRef.current = null;
    if (anchor) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollTo(anchor);
        });
      });
    } else if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  };

  const filteredComponents = useMemo(() => {
    if (selectedCompCategory === "all") return COMPONENTS;
    return COMPONENTS.filter((c) => c.category === selectedCompCategory);
  }, [selectedCompCategory]);

  const currentPinDetail = PIN_DETAILS[selectedPin] ?? PIN_DETAILS.D13!;

  const handleCopyPinCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(currentPinDetail.example).catch(() => { });
    }
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1400);
  };

  const stars = useMemo(
    () =>
      Array.from({ length: 65 }, (_, i) => ({
        id: i,
        orange: i % 7 === 0,
        size: i % 4 === 0 ? 2.2 : 1.4,
        left: `${((i * 37.3) % 100).toFixed(2)}%`,
        top: `${((i * 53.7) % 100).toFixed(2)}%`,
        delay: `${((i * 0.41) % 5).toFixed(2)}s`,
        dur: `${(3 + (i % 4)).toFixed(2)}s`,
      })),
    []
  );

  const shootingStars = useMemo(
    () =>
      Array.from({ length: 5 }, (_, i) => ({
        id: i,
        left: `${(8 + i * 15) % 70}%`,
        top: `${(6 + i * 11) % 55}%`,
        delay: `${(i * 2.5).toFixed(2)}s`,
        dur: `${(7.5 + (i % 3) * 1.8).toFixed(2)}s`,
      })),
    []
  );

  const searchItems = (
    [
      { label: "Home — ORBIT Overview", tag: "Home", page: "home" },
      { label: "One project, three workspaces & Astronics Alpha", tag: "Workspaces", page: "workspaces" },
      { label: "Astronics Alpha Board & Pinout Docs", tag: "Alpha Board", page: "workspaces", id: "alpha-board" },
      { label: "Component Library", tag: "Components", page: "components" },
      { label: "Verified Circuit Starters", tag: "Templates", page: "templates" },
      { label: "Open Project from File Explorer", tag: "File Explorer", page: "templates", id: "file-explorer" },
      { label: "A complete bench, without the bench", tag: "Features", page: "home", id: "features" },
      { label: "About ORBIT, Community & Astronics", tag: "About", page: "about" },
      { label: "Frequently Asked Questions", tag: "FAQ", page: "about", id: "faq" },
    ] satisfies Array<{ label: string; tag: string; page: LandingSection; id?: string | undefined }>
  ).filter(
    (item) =>
      !searchQuery.trim() ||
      item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tag.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="orbit-landing-root astronia-home-root">
      <CursorStarTrail />
      <style>{`
        .orbit-landing-root {
          --bg-base: #000000;
          --bg-surface: #0a0a0a;
          --bg-card: #111111;
          --bg-raised: #1a1a1a;
          --border-subtle: rgba(255, 255, 255, 0.09);
          --border-strong: rgba(255, 255, 255, 0.18);
          --text-primary: #f8fafc;
          --text-secondary: #94a3b8;
          --text-muted: #64748b;
          --accent: #f97316;
          --accent-soft: #fb923c;
          --accent-deep: #ea580c;
          --radius-sm: 8px;
          --radius-md: 12px;
          --radius-lg: 16px;
          --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          --font-display: 'Space Grotesk', 'Inter', sans-serif;
          --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background-color: var(--bg-base);
          color: var(--text-primary);
          font-family: var(--font-sans);
          background-image:
            linear-gradient(to right, rgba(255, 255, 255, 0.035) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.035) 1px, transparent 1px);
          background-size: 64px 64px;
          overflow-x: clip;
          position: relative;
        }

        .orbit-landing-root *, .orbit-landing-root *::before, .orbit-landing-root *::after {
          box-sizing: border-box;
        }

        .orbit-landing-root .container {
          max-width: 1220px;
          margin: 0 auto;
          padding: 0 28px;
        }

        /* Starfield & Shooting Stars */
        .orbit-landing-root .starfield {
          position: fixed;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }
        .orbit-landing-root .bg-star {
          position: absolute;
          border-radius: 1px;
          background: #ffffff;
          opacity: 0.25;
        }
        .orbit-landing-root .bg-star.orange { background: var(--accent-soft); }
        .orbit-landing-root .shooting-star {
          position: absolute;
          width: 110px;
          height: 1.5px;
          background: linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75) 70%, var(--accent-soft));
          opacity: 0;
          transform: rotate(32deg);
          transform-origin: left center;
        }

        @media (prefers-reduced-motion: no-preference) {
          @keyframes ol-twinkle {
            0%, 100% { opacity: 0.14; transform: scale(1); }
            50% { opacity: 0.65; transform: scale(1.25); }
          }
          @keyframes ol-shoot {
            0% { transform: translate3d(0,0,0) rotate(32deg); opacity: 0; }
            6% { opacity: 0.9; }
            28% { transform: translate3d(420px,260px,0) rotate(32deg); opacity: 0; }
            100% { transform: translate3d(420px,260px,0) rotate(32deg); opacity: 0; }
          }
          @keyframes ol-hero-float {
            0%, 100% { transform: translate3d(0,0,0); }
            50% { transform: translate3d(0,-10px,0); }
          }
          @keyframes ol-wire-pulse {
            0% { transform: translateX(-12px); opacity: 0; }
            25% { opacity: 1; }
            75% { opacity: 1; }
            100% { transform: translateX(46px); opacity: 0; }
          }
          @keyframes ol-status-blink {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.45; transform: scale(0.85); }
          }
          .orbit-landing-root .bg-star { animation: ol-twinkle 4s ease-in-out infinite; }
          .orbit-landing-root .shooting-star { animation: ol-shoot 9s cubic-bezier(0.2,0.6,0.4,1) infinite; }
          .orbit-landing-root .hero-float-img { animation: ol-hero-float 6.5s ease-in-out infinite; }
          .orbit-landing-root .starter-wire::after {
            content: "";
            position: absolute;
            top: -1px;
            left: 0;
            width: 10px;
            height: 3px;
            background: var(--accent);
            border-radius: 2px;
            animation: ol-wire-pulse 2.4s linear infinite;
          }
          .orbit-landing-root .live-dot { animation: ol-status-blink 1.6s ease-in-out infinite; }
        }

        /* Fixed Top Header (crisp surface without GPU-heavy backdrop blur) */
        .orbit-landing-root .site-header {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          width: 100%;
          z-index: 90;
          height: 60px;
          background: rgba(5, 7, 11, 0.92);
          border-bottom: 1px solid rgba(255, 255, 255, 0.10);
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
        }
        .orbit-landing-root .header-inner {
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }
        .orbit-landing-root .brand-btn {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          background: none;
          border: none;
          padding: 0;
          color: var(--text-primary);
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 15px;
          letter-spacing: 0.08em;
          cursor: pointer;
        }
        .orbit-landing-root .nav-list {
          display: flex;
          align-items: center;
          gap: 22px;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .orbit-landing-root .nav-btn {
          position: relative;
          background: none;
          border: none;
          padding: 6px 2px;
          color: var(--text-secondary);
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: color 150ms ease;
        }
        .orbit-landing-root .nav-btn:hover { color: var(--text-primary); }
        .orbit-landing-root .nav-btn[aria-current="page"] {
          color: #ffffff;
          font-weight: 600;
        }
        .orbit-landing-root .nav-active-indicator {
          position: absolute;
          left: 0;
          right: 0;
          bottom: -2px;
          height: 2px;
          background: var(--accent);
          border-radius: 2px;
        }
        .orbit-landing-root #main-content {
          overflow-x: clip;
        }
        .orbit-landing-root img {
          -webkit-user-drag: none;
          -webkit-user-select: none;
          user-select: none;
        }
        .orbit-landing-root .mobile-nav-strip {
          display: none;
        }
        .orbit-landing-root .header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .orbit-landing-root .search-trigger {
          display: inline-flex;
          align-items: center;
          height: 32px;
          padding: 0 12px;
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          color: var(--text-muted);
          font-size: 12.5px;
          cursor: pointer;
        }
        .orbit-landing-root .search-trigger:hover { border-color: var(--border-strong); color: var(--text-secondary); }
        .orbit-landing-root .ol-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 32px;
          padding: 0 14px;
          font-family: var(--font-sans);
          font-size: 12.5px;
          font-weight: 600;
          border-radius: var(--radius-sm);
          cursor: pointer;
          border: 1px solid transparent;
          transition: background-color 150ms ease, border-color 150ms ease, transform 180ms ease;
          text-decoration: none;
        }
        .orbit-landing-root .ol-btn-lg { height: 40px; padding: 0 18px; font-size: 13.5px; }
        .orbit-landing-root .ol-btn-white {
          background: #ffffff;
          color: #000000;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
        }
        .orbit-landing-root .ol-btn-white:hover { background: #e2e8f0; transform: translateY(-2px); }
        .orbit-landing-root .ol-btn-ghost {
          background: var(--bg-card);
          color: var(--text-primary);
          border-color: var(--border-subtle);
        }
        .orbit-landing-root .ol-btn-ghost:hover {
          background: var(--bg-raised);
          border-color: var(--border-strong);
          transform: translateY(-2px);
        }

        .orbit-landing-root main { position: relative; z-index: 1; flex: 1; padding-top: 60px; }
        .orbit-landing-root .section-band {
          position: relative;
          padding: 84px 0;
          border-bottom: 1px solid var(--border-subtle);
        }
        .orbit-landing-root .eyebrow-text {
          display: inline-block;
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--accent);
          margin-bottom: 14px;
        }
        .orbit-landing-root .section-h2 {
          margin: 0 0 12px;
          font-family: var(--font-display);
          font-size: clamp(1.85rem, 3.2vw, 2.55rem);
          font-weight: 700;
          letter-spacing: -0.025em;
          line-height: 1.1;
          color: var(--text-primary);
        }
        .orbit-landing-root .section-lead {
          margin: 0;
          max-width: 60ch;
          color: var(--text-secondary);
          font-size: 15px;
          line-height: 1.6;
        }

        /* Hero */
        .orbit-landing-root .hero-band {
          position: relative;
          padding: 56px 0 72px;
          border-bottom: 1px solid var(--border-subtle);
          overflow: hidden;
        }
        .orbit-landing-root .hero-grid {
          display: grid;
          grid-template-columns: minmax(0, 0.96fr) minmax(0, 1.14fr);
          gap: 36px;
          align-items: center;
        }
        .orbit-landing-root .hero-h1 {
          margin: 0 0 18px;
          font-family: var(--font-display);
          font-size: clamp(2.8rem, 5vw, 4.1rem);
          font-weight: 700;
          line-height: 1.02;
          letter-spacing: -0.03em;
          color: var(--text-primary);
        }
        .orbit-landing-root .hero-h1-accent { display: block; color: var(--accent); }
        .orbit-landing-root .hero-desc {
          margin: 0 0 26px;
          max-width: 48ch;
          font-size: 15.5px;
          line-height: 1.65;
          color: var(--text-secondary);
        }
        .orbit-landing-root .hero-ctas { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 28px; }
        .orbit-landing-root .kbd-box {
          padding: 2px 6px;
          background: var(--bg-raised);
          border: 1px solid var(--border-subtle);
          border-radius: 4px;
          font-family: var(--font-mono);
          font-size: 10px;
          color: var(--text-secondary);
        }
        .orbit-landing-root .hero-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          border-radius: var(--radius-md);
          overflow: hidden;
          border: 1px solid var(--border-subtle);
          background: linear-gradient(145deg, rgba(17,17,17,0.92), rgba(10,10,10,0.98));
        }
        .orbit-landing-root .hero-stat {
          padding: 16px;
          border-right: 1px solid var(--border-subtle);
        }
        .orbit-landing-root .hero-stat:last-child { border-right: none; }
        .orbit-landing-root .stat-num {
          display: block;
          font-family: var(--font-display);
          font-size: 19px;
          font-weight: 700;
          color: var(--accent);
          margin-bottom: 4px;
        }
        .orbit-landing-root .stat-desc { display: block; font-size: 11.5px; line-height: 1.4; color: var(--text-muted); }
        .orbit-landing-root .hero-img-wrap { display: flex; align-items: center; justify-content: center; }
        .orbit-landing-root .hero-img-wrap img { display: block; width: 108%; max-width: none; height: auto; pointer-events: none; }

        /* Workspaces */
        .orbit-landing-root .ws-tablist { display: flex; gap: 8px; margin: 28px 0 24px; overflow-x: auto; }
        .orbit-landing-root .ws-tab {
          height: 36px;
          padding: 0 14px;
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          font-family: var(--font-mono);
          font-size: 12px;
          color: var(--text-secondary);
          cursor: pointer;
        }
        .orbit-landing-root .ws-tab[aria-selected="true"] {
          background: var(--accent);
          color: #000000;
          border-color: var(--accent);
          font-weight: 600;
        }
        .orbit-landing-root .ws-panel-inner {
          display: grid;
          grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
          gap: 40px;
          align-items: center;
        }
        .orbit-landing-root .ws-panel-title {
          margin: 0 0 12px;
          font-family: var(--font-display);
          font-size: 1.5rem;
          font-weight: 700;
        }
        .orbit-landing-root .ws-panel-text { margin: 0 0 20px; color: var(--text-secondary); font-size: 14.5px; line-height: 1.6; }
        .orbit-landing-root .bullet-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
        .orbit-landing-root .bullet-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 13.5px; color: var(--text-secondary); line-height: 1.5; }
        .orbit-landing-root .bullet-sq { width: 6px; height: 6px; margin-top: 7px; background: var(--accent); border-radius: 2px; flex-shrink: 0; }
        .orbit-landing-root .studio-window {
          background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98));
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          overflow: hidden;
        }
        .orbit-landing-root .studio-titlebar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-bottom: 1px solid var(--border-subtle);
          background: var(--bg-card);
          font-family: var(--font-mono);
          font-size: 11px;
          color: var(--text-muted);
        }
        .orbit-landing-root .win-dots { display: flex; gap: 6px; align-items: center; }
        .orbit-landing-root .win-sq { width: 7px; height: 7px; background: rgba(255,255,255,0.16); border-radius: 2px; }
        .orbit-landing-root .live-dot { display: inline-block; width: 6px; height: 6px; border-radius: 2px; background: var(--accent); margin-right: 6px; }
        .orbit-landing-root .studio-body-grid { display: grid; grid-template-columns: 120px minmax(0, 1fr) 150px; min-height: 290px; }
        .orbit-landing-root .studio-side { padding: 12px; border-right: 1px solid var(--border-subtle); font-family: var(--font-mono); font-size: 11px; color: var(--text-secondary); }
        .orbit-landing-root .studio-inspector { padding: 12px; border-left: 1px solid var(--border-subtle); font-family: var(--font-mono); font-size: 11px; color: var(--text-secondary); }
        .orbit-landing-root .studio-canvas-mock { background: #000000; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 14px; }
        .orbit-landing-root .studio-canvas-mock img { width: 100%; height: 240px; object-fit: cover; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); }
        .orbit-landing-root .code-mock { padding: 16px; margin: 0; background: #000000; font-family: var(--font-mono); font-size: 12px; line-height: 1.65; color: #cbd5e1; overflow-x: auto; min-height: 280px; }

        /* Five Steps */
        .orbit-landing-root .steps-strip { margin-top: 32px; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
        .orbit-landing-root .step-card {
          padding: 22px 20px;
          background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98));
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          transition: transform 200ms ease, border-color 200ms ease;
        }
        .orbit-landing-root .step-card:hover { transform: translateY(-4px); border-color: rgba(249,115,22,0.28); }
        .orbit-landing-root .step-num { display: block; font-family: var(--font-mono); font-size: 11px; color: var(--accent); margin-bottom: 14px; }
        .orbit-landing-root .step-icon { width: 22px; height: 22px; color: var(--text-primary); margin-bottom: 14px; }
        .orbit-landing-root .step-h3 { margin: 0 0 8px; font-family: var(--font-display); font-size: 15px; font-weight: 700; }
        .orbit-landing-root .step-p { margin: 0; font-size: 12.5px; line-height: 1.55; color: var(--text-secondary); }
        .orbit-landing-root .strip-note { margin-top: 12px; font-size: 12px; color: var(--text-muted); }

        /* PRESERVED PRODUCTION COMPONENT LIBRARY (#component-lab) */
        .astronia-home-root .comp-filter-bar {
          display: flex;
          justify-content: center;
          gap: 8px;
          flex-wrap: wrap;
          margin: 26px 0 32px;
        }
        .astronia-home-root .comp-filter-btn {
          border: 1px solid rgba(255,255,255,.10);
          background: rgba(255,255,255,.03);
          color: #94a3b8;
          padding: 6px 14px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
          transition: all .2s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .astronia-home-root .comp-filter-btn.active,
        .astronia-home-root .comp-filter-btn:hover {
          background: var(--accent);
          color: #000000;
          border-color: var(--accent);
          transform: translateY(-2px) scale(1.03);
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
        .astronia-home-root .comp-scatter-item:hover,
        .astronia-home-root .comp-scatter-item:focus-visible { z-index: 50; }
        .astronia-home-root .comp-scatter-inner {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: visible;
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
        .astronia-home-root .comp-name-tooltip {
          position: absolute;
          bottom: calc(100% + 12px);
          left: 50%;
          transform: translateX(-50%);
          background: #111111;
          border: 1px solid rgba(249, 115, 22, 0.4);
          color: #ffffff;
          padding: 5px 12px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.3px;
          white-space: nowrap;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.8);
          pointer-events: none;
          z-index: 100;
        }

        /* Features 3x3 */
        .orbit-landing-root .features-grid { margin-top: 36px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .orbit-landing-root .feature-cell {
          padding: 26px 24px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 16px;
          background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98));
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          transition: transform 200ms ease, border-color 200ms ease;
        }
        .orbit-landing-root .feature-cell:hover { transform: translateY(-4px); border-color: rgba(249,115,22,0.25); }
        .orbit-landing-root .feature-h3 { margin: 12px 0 8px; font-family: var(--font-display); font-size: 15.5px; font-weight: 700; }
        .orbit-landing-root .feature-p { margin: 0; font-size: 13px; line-height: 1.58; color: var(--text-secondary); }
        .orbit-landing-root .feature-tag {
          align-self: flex-start;
          padding: 3px 8px;
          background: rgba(249, 115, 22, 0.07);
          border: 1px solid rgba(249, 115, 22, 0.18);
          border-radius: 6px;
          font-family: var(--font-mono);
          font-size: 10.5px;
          color: var(--accent-soft);
        }

        /* 4-Col Starters */
        .orbit-landing-root .starters-grid { margin-top: 30px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
        .orbit-landing-root .starter-card {
          background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98));
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          padding: 14px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 11px;
          transition: transform 200ms ease, border-color 200ms ease;
        }
        .orbit-landing-root .starter-card:hover { transform: translateY(-4px); border-color: rgba(249,115,22,0.25); }
        .orbit-landing-root .starter-diagram {
          height: 76px;
          background: var(--bg-base);
          background-image:
            linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px);
          background-size: 16px 16px;
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 0 14px;
        }
        .orbit-landing-root .starter-diagram svg { width: 28px; height: 28px; flex-shrink: 0; }
        .orbit-landing-root .starter-wire { position: relative; flex: 1; height: 1px; background: rgba(255,255,255,0.18); max-width: 44px; overflow: hidden; }
        .orbit-landing-root .starter-meta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; font-family: var(--font-mono); font-size: 10px; color: var(--text-muted); }
        .orbit-landing-root .pips-row { display: inline-flex; gap: 3px; margin-right: 6px; }
        .orbit-landing-root .pip-sq { width: 5px; height: 5px; background: rgba(255,255,255,0.18); border-radius: 2px; }
        .orbit-landing-root .pip-sq.on { background: var(--accent); }
        .orbit-landing-root .starter-h3 { margin: 0 0 6px; font-family: var(--font-display); font-size: 14.5px; font-weight: 700; }
        .orbit-landing-root .starter-desc { margin: 0; font-size: 12px; line-height: 1.5; color: var(--text-secondary); }
        .orbit-landing-root .starter-btn {
          width: 100%;
          height: 34px;
          justify-content: center;
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          color: var(--text-primary);
          font-size: 12px;
          font-weight: 600;
        }
        .orbit-landing-root .starter-btn:hover { background: var(--bg-raised); border-color: var(--accent); color: var(--accent); }

        /* Recents & Profile */
        .orbit-landing-root .recents-grid,
        .orbit-landing-root .profile-grid {
          display: grid;
          grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr);
          gap: 44px;
          align-items: center;
        }
        .orbit-landing-root .recents-card,
        .orbit-landing-root .profile-card {
          background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98));
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-lg);
          padding: 24px 28px;
        }
        .orbit-landing-root .saved-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; width: 100%; }
        .orbit-landing-root .saved-item {
          padding: 12px 14px;
          background: var(--bg-base);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          cursor: pointer;
        }
        .orbit-landing-root .saved-item:hover { border-color: var(--accent); }
        .orbit-landing-root .profile-top { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
        .orbit-landing-root .profile-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; padding-top: 16px; margin-top: 18px; border-top: 1px solid var(--border-subtle); }
        .orbit-landing-root .profile-stat-box { background: var(--bg-base); border: 1px solid var(--border-subtle); border-radius: var(--radius-sm); padding: 10px 12px; }

        /* Alpha Board & Docs */
        .orbit-landing-root .alpha-top-grid { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 36px; align-items: end; }
        .orbit-landing-root .gallery-card { background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); overflow: hidden; }
        .orbit-landing-root .gallery-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--border-subtle); background: var(--bg-card); }
        .orbit-landing-root .gallery-btn {
          height: 26px;
          padding: 0 10px;
          background: var(--bg-base);
          border: 1px solid var(--border-subtle);
          border-radius: 6px;
          font-family: var(--font-mono);
          font-size: 10.5px;
          color: var(--text-secondary);
          cursor: pointer;
        }
        .orbit-landing-root .gallery-btn[aria-pressed="true"] { background: var(--accent); color: #000000; border-color: var(--accent); font-weight: 600; }
        .orbit-landing-root .gallery-viewport { background: #000000; aspect-ratio: 1024 / 640; overflow: hidden; }
        .orbit-landing-root .gallery-viewport img { display: block; width: 100%; height: 100%; object-fit: cover; }
        .orbit-landing-root .spec-table-box { margin-top: 24px; background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); overflow: hidden; }
        .orbit-landing-root .spec-table { width: 100%; border-collapse: collapse; font-family: var(--font-mono); font-size: 12px; text-align: left; }
        .orbit-landing-root .spec-table th, .orbit-landing-root .spec-table td { padding: 13px 16px; border-bottom: 1px solid var(--border-subtle); }
        .orbit-landing-root .spec-table th { width: 34%; font-size: 10.5px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent-soft); font-weight: 500; }
        .orbit-landing-root .spec-table tr:last-child th, .orbit-landing-root .spec-table tr:last-child td { border-bottom: none; }

        .orbit-landing-root .alpha-docs-wrap { margin-top: 64px; padding-top: 56px; border-top: 1px solid var(--border-subtle); }
        .orbit-landing-root .alpha-docs-card { background: linear-gradient(145deg, rgba(17,17,17,0.96), rgba(10,10,10,0.99)); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); overflow: hidden; }
        .orbit-landing-root .docs-tablist { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); background: var(--bg-card); border-bottom: 1px solid var(--border-subtle); }
        .orbit-landing-root .docs-tab { height: 46px; background: transparent; border: none; border-bottom: 2px solid transparent; color: var(--text-secondary); font-size: 13px; font-weight: 500; cursor: pointer; }
        .orbit-landing-root .docs-tab[aria-selected="true"] { color: var(--text-primary); font-weight: 600; background: rgba(249,115,22,0.06); border-bottom-color: var(--accent); }
        .orbit-landing-root .pins-doc-grid { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 24px; align-items: start; }
        .orbit-landing-root .pins-btn-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .orbit-landing-root .pin-select-btn {
          height: 36px;
          padding: 0 12px;
          text-align: left;
          background: var(--bg-base);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-sm);
          font-family: var(--font-mono);
          font-size: 12px;
          color: var(--text-secondary);
          cursor: pointer;
        }
        .orbit-landing-root .pin-select-btn[aria-pressed="true"] { background: rgba(249,115,22,0.12); border-color: var(--accent); color: #fed7aa; font-weight: 600; }
        .orbit-landing-root .pin-detail-box { background: var(--bg-base); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 22px; }
        .orbit-landing-root .docs-cards-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
        .orbit-landing-root .doc-rule-card { background: var(--bg-base); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 18px; }

        /* About, Community & FAQ */
        .orbit-landing-root .about-editorial-hero {
          max-width: 680px;
          margin: 0 auto;
          padding: 16px 0 64px;
        }
        .orbit-landing-root .about-editorial-header {
          text-align: center;
          margin-bottom: 44px;
        }
        .orbit-landing-root .about-editorial-h1 {
          margin: 0 0 12px;
          font-family: var(--font-display);
          font-size: clamp(2.15rem, 4.4vw, 3.35rem);
          font-weight: 800;
          letter-spacing: -0.03em;
          line-height: 1.08;
          color: #ffffff;
        }
        .orbit-landing-root .about-editorial-sub {
          margin: 0;
          font-size: 15px;
          line-height: 1.6;
          color: var(--text-secondary);
        }
        .orbit-landing-root .about-editorial-intro {
          margin: 0 0 36px;
          font-size: 15.5px;
          line-height: 1.72;
          color: #e2e8f0;
        }
        .orbit-landing-root .about-editorial-block {
          margin-bottom: 30px;
        }
        .orbit-landing-root .about-editorial-block:last-child {
          margin-bottom: 0;
        }
        .orbit-landing-root .about-editorial-block h3 {
          margin: 0 0 8px;
          font-family: var(--font-display);
          font-size: 18px;
          font-weight: 700;
          letter-spacing: -0.01em;
          color: #ffffff;
        }
        .orbit-landing-root .about-editorial-block p {
          margin: 0;
          font-size: 15px;
          line-height: 1.72;
          color: var(--text-secondary);
        }
        .orbit-landing-root .about-editorial-link {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          margin-top: 10px;
          font-size: 14.5px;
          font-weight: 600;
          color: #38bdf8;
          text-decoration: none;
          background: none;
          border: none;
          padding: 0;
          cursor: pointer;
          transition: color 150ms ease, opacity 150ms ease;
        }
        .orbit-landing-root .about-editorial-link:hover {
          color: #7dd3fc;
        }
        .orbit-landing-root .about-community-wrap {
          padding-top: 56px;
          border-top: 1px solid var(--border-subtle);
        }
        .orbit-landing-root .about-faq-wrap {
          margin-top: 56px;
          padding-top: 48px;
          border-top: 1px solid var(--border-subtle);
        }
        .orbit-landing-root .community-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 36px; align-items: center; }
        .orbit-landing-root .community-card-img { border: 1px solid var(--border-subtle); border-radius: var(--radius-md); overflow: hidden; background: var(--bg-surface); }
        .orbit-landing-root .community-card-img img { display: block; width: 100%; height: auto; }
        .orbit-landing-root .faq-list { margin-top: 24px; display: flex; flex-direction: column; gap: 10px; max-width: 860px; }
        .orbit-landing-root .faq-item { background: linear-gradient(145deg, rgba(17,17,17,0.95), rgba(10,10,10,0.98)); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); overflow: hidden; }
        .orbit-landing-root .faq-item summary { list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 18px; font-size: 14.5px; font-weight: 600; cursor: pointer; }
        .orbit-landing-root .faq-item summary::-webkit-details-marker { display: none; }
        .orbit-landing-root .faq-answer { padding: 0 18px 18px; font-size: 13.5px; line-height: 1.65; color: var(--text-secondary); }

        /* Astronics-style Black Footer */
        .orbit-landing-root .orbit-footer {
          position: relative;
          z-index: 1;
          background: #000000;
          border-top: 1px solid var(--border-subtle);
          padding: 56px 0 36px;
        }
        .orbit-landing-root .orbit-footer-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.65fr) repeat(3, minmax(0, 1fr));
          gap: 40px;
          align-items: start;
        }
        .orbit-landing-root .orbit-footer-heading {
          margin: 0 0 16px;
          font-family: var(--font-mono);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: #ffffff;
        }
        .orbit-landing-root .orbit-footer-links {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .orbit-landing-root .orbit-footer-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: none;
          border: none;
          padding: 0;
          font-family: var(--font-sans);
          font-size: 13.5px;
          color: var(--text-secondary);
          text-decoration: none;
          cursor: pointer;
          transition: color 150ms ease;
          text-align: left;
        }
        .orbit-landing-root .orbit-footer-link:hover { color: #ffffff; }
        .orbit-landing-root .orbit-footer-bottom {
          margin-top: 44px;
          padding-top: 22px;
          border-top: 1px solid var(--border-subtle);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          font-size: 12px;
          color: var(--text-muted);
        }

        @media (max-width: 1024px) {
          .orbit-landing-root .hero-grid,
          .orbit-landing-root .ws-panel-inner,
          .orbit-landing-root .recents-grid,
          .orbit-landing-root .alpha-top-grid,
          .orbit-landing-root .community-grid { grid-template-columns: 1fr; }
          .orbit-landing-root .hero-img-wrap img { width: 100%; }
          .orbit-landing-root .steps-strip,
          .orbit-landing-root .features-grid,
          .orbit-landing-root .starters-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .orbit-landing-root .orbit-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .orbit-landing-root .nav-list { display: none; }
          .orbit-landing-root .mobile-nav-strip {
            display: flex;
            align-items: center;
            gap: 16px;
            overflow-x: auto;
            padding: 6px 28px 10px;
            border-top: 1px solid rgba(255, 255, 255, 0.06);
          }
          .orbit-landing-root .site-header { height: auto; }
          .orbit-landing-root .header-inner { height: 56px; }
          .orbit-landing-root main { padding-top: 96px; }
        }
        @media (max-width: 680px) {
          .orbit-landing-root .steps-strip,
          .orbit-landing-root .features-grid,
          .orbit-landing-root .starters-grid,
          .orbit-landing-root .orbit-footer-grid,
          .orbit-landing-root .hero-stats,
          .orbit-landing-root .pins-doc-grid,
          .orbit-landing-root .docs-cards-grid,
          .orbit-landing-root .docs-tablist { grid-template-columns: 1fr; }
          .orbit-landing-root .studio-body-grid { grid-template-columns: 1fr; }
          .orbit-landing-root .studio-side, .orbit-landing-root .studio-inspector { display: none; }
          .orbit-landing-root .search-trigger { display: none; }
        }
      `}</style>

      {/* Background Starfield & Shooting Stars */}
      <div className="starfield" aria-hidden="true">
        {stars.map((s) => (
          <div
            key={s.id}
            className={s.orange ? "bg-star orange" : "bg-star"}
            style={{
              width: `${s.size}px`,
              height: `${s.size}px`,
              left: s.left,
              top: s.top,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          />
        ))}
        {shootingStars.map((sh) => (
          <div
            key={sh.id}
            className="shooting-star"
            style={{
              left: sh.left,
              top: sh.top,
              animationDelay: sh.delay,
              animationDuration: sh.dur,
            }}
          />
        ))}
      </div>

      {/* Fixed Glassmorphism Header */}
      <header className="site-header">
        <div className="container header-inner">
          <button type="button" className="brand-btn" onClick={() => navigateTo("home")}>
            <OrbitBrandMark size={20} accentColor="var(--accent)" />
            <span>ORBIT</span>
          </button>

          <nav aria-label="Primary">
            <ul className="nav-list">
              {LANDING_NAV_TABS.map((tab) => (
                <li key={tab.id}>
                  <button
                    type="button"
                    className="nav-btn"
                    aria-current={activePage === tab.id ? "page" : undefined}
                    onClick={() => navigateTo(tab.id)}
                  >
                    {tab.label}
                    {activePage === tab.id && (
                      <motion.span
                        layoutId="orbit-desktop-nav-indicator"
                        className="nav-active-indicator"
                        transition={{ type: "spring", stiffness: 460, damping: 34 }}
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="header-actions">
            <button type="button" className="search-trigger" onClick={() => setIsSearchOpen(true)} aria-label="Search ORBIT sections">
              <span>Search</span>
            </button>
            <button type="button" className="ol-btn ol-btn-white" onClick={() => onLaunchStudio()}>
              Open Studio
            </button>
          </div>
        </div>

        <nav aria-label="Mobile sections" className="mobile-nav-strip">
          {LANDING_NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className="nav-btn"
              aria-current={activePage === tab.id ? "page" : undefined}
              onClick={() => navigateTo(tab.id)}
            >
              {tab.label}
              {activePage === tab.id && (
                <motion.span
                  layoutId="orbit-mobile-nav-indicator"
                  className="nav-active-indicator"
                  transition={{ type: "spring", stiffness: 460, damping: 34 }}
                />
              )}
            </button>
          ))}
        </nav>
      </header>

      <main id="main-content">
        <AnimatePresence
          mode="wait"
          initial={false}
          onExitComplete={handleTabTransitionExitComplete}
        >
          <motion.div
            key={activePage}
            initial={{ opacity: 0, x: navDirection * 18, y: 6 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: navDirection * -14, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
        {/* 1. HOME + FEATURES */}
        {activePage === "home" && (
          <>
            <section id="top" className="hero-band">
              <div className="container hero-grid">
                <div>
                  <span className="eyebrow-text">BROWSER-NATIVE ELECTRONICS STUDIO</span>
                  <h1 className="hero-h1">
                    Design it.<br />
                    Simulate it.<br />
                    <span className="hero-h1-accent">Flash it.</span>
                  </h1>
                  <p className="hero-desc">
                    Wire a circuit, write C++ firmware, watch a 3D digital twin run it, then flash a real Astronics Alpha board over USB. One browser tab, nothing to install.
                  </p>

                  <div className="hero-ctas">
                    <button type="button" className="ol-btn ol-btn-lg ol-btn-white" onClick={() => onLaunchStudio()}>
                      Open Studio &rarr;
                    </button>
                    <button type="button" className="ol-btn ol-btn-lg ol-btn-ghost" onClick={() => navigateTo("templates")}>
                      Start from a template
                    </button>
                  </div>

                  <div className="hero-stats">
                    <div className="hero-stat" onClick={() => navigateTo("workspaces")} style={{ cursor: "pointer" }}>
                      <span className="stat-num">3</span>
                      <span className="stat-desc">workspaces: Design, Develop, Explore</span>
                    </div>
                    <div className="hero-stat" onClick={() => navigateTo("components")} style={{ cursor: "pointer" }}>
                      <span className="stat-num">SPICE</span>
                      <span className="stat-desc">simulated hardware component library</span>
                    </div>
                    <div className="hero-stat" onClick={() => navigateTo("templates")} style={{ cursor: "pointer" }}>
                      <span className="stat-num">{STARTERS.length}</span>
                      <span className="stat-desc">starter circuits to open in one click</span>
                    </div>
                  </div>
                </div>

                <div className="hero-img-wrap">
                  <img
                    src="/images/landing/hero.webp"
                    className="hero-float-img"
                    alt="Hexagonal Astronics Alpha board wired to a breadboard with glowing red LED and live waveform trace"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                  />
                </div>
              </div>
            </section>

            <section id="features" className="section-band" style={{ borderBottom: "none" }}>
              <div className="container">
                <span className="eyebrow-text">WHAT IS INSIDE</span>
                <h2 className="section-h2">A complete bench, without the bench.</h2>
                <div className="features-grid">
                  {[
                    { title: "Circuit simulator", desc: "A nodal (MNA) solver resolves voltages and currents, and flags shorts, reversed polarity and overcurrent as you wire.", tag: "DC nodal analysis" },
                    { title: "AVR C++ IDE", desc: "Edit setup() and loop(), get line-numbered diagnostics, and run on a virtual ATmega328P at 16 MHz.", tag: "ATmega328P" },
                    { title: "3D digital twin", desc: "Your circuit in WebGL, with the board's onboard LEDs and outputs mirroring the simulation.", tag: "Three.js" },
                    { title: "Flash real hardware", desc: "Compile with arduino-cli and upload over USB using the STK500v1 protocol. Errors are reported exactly, never hidden.", tag: "Web Serial" },
                    { title: "Astronia AI", desc: "A Gemini-powered assistant that streams code and explanations into the editor, with a Stop button.", tag: "Streaming" },
                    { title: "Oscilloscope and plotter", desc: "Pin and net signals recorded from the running simulation. Nothing is drawn unless the circuit produced it.", tag: "Real signals only" },
                    { title: "Visual node flows", desc: "Build logic as a graph and generate the Arduino sketch from it when you want code.", tag: "Code generator" },
                    { title: "Projects that stay yours", desc: "Save projects directly to your computer as portable .orbit files or folders via File Explorer, ready to open anytime.", tag: "File Explorer" },
                    { title: "Guided tour", desc: "A first-run walkthrough of all three workspaces that you can skip or replay from Settings.", tag: "Replayable" },
                  ].map((f) => (
                    <article key={f.title} className="feature-cell">
                      <div>
                        <h3 className="feature-h3">{f.title}</h3>
                        <p className="feature-p">{f.desc}</p>
                      </div>
                      <span className="feature-tag">{f.tag}</span>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {/* 2. WORKSPACES (WITH ASTRONICS & ALPHA BOARD) */}
        {activePage === "workspaces" && (
          <section id="workspaces" className="section-band" style={{ borderBottom: "none" }}>
            <div className="container">
              <span className="eyebrow-text">DESIGN · DEVELOP · EXPLORE · ORBIT IS A PART OF ASTRONICS</span>
              <h2 className="section-h2">One project, three workspaces.</h2>
              <p className="section-lead">
                Built by <strong>Astronics</strong> as a unified studio companion for the <strong>Astronics Alpha</strong> development board. Every change you make in Design, Develop, or Explore stays synchronized so simulated circuits, C++ firmware, and physical silicon match pin for pin.
              </p>

              <div className="ws-tablist" role="tablist" aria-label="ORBIT Workspaces">
                <button type="button" role="tab" className="ws-tab" aria-selected={wsTab === "design"} onClick={() => setWsTab("design")}>01 &nbsp;Design</button>
                <button type="button" role="tab" className="ws-tab" aria-selected={wsTab === "develop"} onClick={() => setWsTab("develop")}>02 &nbsp;Develop</button>
                <button type="button" role="tab" className="ws-tab" aria-selected={wsTab === "explore"} onClick={() => setWsTab("explore")}>03 &nbsp;Explore</button>
              </div>

              {wsTab === "design" && (
                <div className="ws-panel-inner">
                  <div>
                    <h3 className="ws-panel-title">Wire it on a clean canvas.</h3>
                    <p className="ws-panel-text">
                      A new project starts empty. Pick a part, drop it on the grid and connect it with orthogonal jumpers.
                    </p>
                    <ul className="bullet-list">
                      <li><span className="bullet-sq" /><span>Astronics Alpha board, 400-point breadboard, sensors, and actuators snapped to a 20 px grid</span></li>
                      <li><span className="bullet-sq" /><span>Semantic wire colors: red for 5 V, black for GND, distinct colors for signals</span></li>
                      <li><span className="bullet-sq" /><span>A nodal solver checks the circuit while you build: shorts, reversed polarity and LED burnout are flagged</span></li>
                    </ul>
                  </div>
                  <div className="studio-window">
                    <div className="studio-titlebar">
                      <div className="win-dots"><span className="win-sq" /><span className="win-sq" /><span className="win-sq" /> &nbsp;blink-led.orbit</div>
                      <span><span className="live-dot" />Design &nbsp;&middot;&nbsp; <strong style={{ color: "var(--accent)" }}>Run</strong></span>
                    </div>
                    <div className="studio-body-grid">
                      <div className="studio-side">
                        <div style={{ color: "var(--text-muted)", marginBottom: "10px" }}>PARTS</div>
                        <div style={{ marginBottom: "6px" }}>~ Resistor</div>
                        <div style={{ marginBottom: "6px" }}>▷ LED</div>
                        <div style={{ marginBottom: "6px" }}>⊥ Button</div>
                        <div style={{ marginBottom: "6px" }}>⏚ Pot</div>
                        <div>⌖ Servo</div>
                      </div>
                      <div className="studio-canvas-mock">
                        <img
                          src="/images/landing/topdown.webp"
                          alt="Hexagonal Astronics Alpha PCB view inside workspace canvas"
                          draggable={false}
                          onDragStart={(e) => e.preventDefault()}
                        />
                        <span style={{ marginTop: "8px", fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--text-muted)" }}>
                          Starts blank. This circuit was placed and wired cleanly.
                        </span>
                      </div>
                      <div className="studio-inspector">
                        <div style={{ color: "var(--text-muted)", marginBottom: "10px" }}>INSPECTOR</div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span>Part</span><strong>Resistor</strong></div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span>Value</span><span>220 Ω</span></div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span>Current</span><span>13.6 mA</span></div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}><span>LED</span><span style={{ color: "var(--accent)" }}>Lit, safe</span></div>
                        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Shorts</span><span>None</span></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {wsTab === "develop" && (
                <div className="ws-panel-inner">
                  <div>
                    <h3 className="ws-panel-title">Write C++ firmware, flash physical silicon.</h3>
                    <p className="ws-panel-text">
                      Edit setup() and loop() with line-numbered compiler diagnostics, run the in-browser ATmega328P runtime, or upload verified Intel HEX straight over USB.
                    </p>
                    <ul className="bullet-list">
                      <li><span className="bullet-sq" /><span>Per-board firmware isolation for multi-Alpha circuits (`boardFirmware`)</span></li>
                      <li><span className="bullet-sq" /><span>Streaming Gemini assistant (`Astronia AI`) with live diff apply and Abort button</span></li>
                      <li><span className="bullet-sq" /><span>Containerized arduino-cli build + strict STK500v1 128-byte flash readback check</span></li>
                    </ul>
                  </div>
                  <div className="studio-window">
                    <div className="studio-titlebar">
                      <div className="win-dots"><span className="win-sq" /><span className="win-sq" /><span className="win-sq" /> &nbsp;sketch.ino</div>
                      <span><span className="live-dot" />ATmega328P @ 16 MHz</span>
                    </div>
                    <pre className="code-mock"><code>{`const int LED_PIN = 13;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(LED_PIN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(LED_PIN, HIGH);\n  Serial.println("D13:HIGH");\n  delay(500);\n  digitalWrite(LED_PIN, LOW);\n  delay(500);\n}`}</code></pre>
                  </div>
                </div>
              )}

              {wsTab === "explore" && (
                <div className="ws-panel-inner">
                  <div>
                    <h3 className="ws-panel-title">Watch the 3D digital twin and real desk hardware match.</h3>
                    <p className="ws-panel-text">
                      Run the circuit in Three.js with realistic Verlet wire physics, live LCD/OLED framebuffers and synced hardware telemetry.
                    </p>
                    <ul className="bullet-list">
                      <li><span className="bullet-sq" /><span>Hexagonal Astronics Alpha model with instanced 400-tie breadboard sockets</span></li>
                      <li><span className="bullet-sq" /><span>Onboard amber L, green PWR and activity status LEDs driven by the simulation</span></li>
                      <li><span className="bullet-sq" /><span>Real bench jumper layout mirrors pin-for-pin connectivity from 2D Design</span></li>
                    </ul>
                  </div>
                  <div className="studio-window">
                    <div className="studio-titlebar">
                      <div className="win-dots"><span className="win-sq" /><span className="win-sq" /><span className="win-sq" /> &nbsp;bench-twin.webgl</div>
                      <span><span className="live-dot" />WebGL 2.0 &middot; 60 FPS</span>
                    </div>
                    <div style={{ padding: "12px", background: "#000000" }}>
                      <img
                        src="/images/landing/explore.webp"
                        alt="Isometric 3D render of the hexagonal Astronics Alpha development board"
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                        style={{ display: "block", width: "100%", height: "280px", objectFit: "cover", borderRadius: "var(--radius-sm)" }}
                      />
                    </div>
                  </div>
                </div>
              )}
              {/* Astronics & Astronics Alpha Board Section inside Workspaces */}
              <div id="alpha-board" className="alpha-docs-wrap">
                <div className="alpha-top-grid">
                  <div>
                    <span className="eyebrow-text">ASTRONICS ALPHA · HARDWARE ECOSYSTEM</span>
                    <h3 className="section-h2">The board ORBIT is built around.</h3>
                    <p className="section-lead">
                      <strong>ORBIT is a part of Astronics</strong> — engineered natively for the hexagonal <strong>Astronics Alpha</strong> ATmega328P development board. Every workspace maps pin for pin to the hardware on your desk.
                    </p>
                    <div className="spec-table-box">
                      <table className="spec-table">
                        <tbody>
                          <tr><th scope="row">MCU</th><td>ATmega328P (DIP-28)</td></tr>
                          <tr><th scope="row">Clock</th><td>16 MHz</td></tr>
                          <tr><th scope="row">Logic Level</th><td>5 V</td></tr>
                          <tr><th scope="row">Input Voltage</th><td>7–12 V on VIN or USB-B</td></tr>
                          <tr><th scope="row">Flash / SRAM</th><td>32 KB Flash &middot; 2 KB SRAM</td></tr>
                          <tr><th scope="row">PWM Pins</th><td>3, 5, 6, 9, 10, 11</td></tr>
                          <tr><th scope="row">Bootloader</th><td>STK500v1 (115200 / 57600 baud)</td></tr>
                          <tr><th scope="row">Shields</th><td>Standard Arduino Uno shields plug straight on</td></tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="gallery-card">
                    <div className="gallery-bar">
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>HARDWARE VIEW</span>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button type="button" className="gallery-btn" aria-pressed={alphaPhoto === "top"} onClick={() => setAlphaPhoto("top")}>Top PCB</button>
                        <button type="button" className="gallery-btn" aria-pressed={alphaPhoto === "macro"} onClick={() => setAlphaPhoto("macro")}>3/4 Macro</button>
                        <button type="button" className="gallery-btn" aria-pressed={alphaPhoto === "bench"} onClick={() => setAlphaPhoto("bench")}>Bench Test</button>
                      </div>
                    </div>
                    <div className="gallery-viewport">
                      <img
                        src={ALPHA_PHOTOS[alphaPhoto].src}
                        alt={ALPHA_PHOTOS[alphaPhoto].alt}
                        draggable={false}
                        onDragStart={(e) => e.preventDefault()}
                      />
                    </div>
                  </div>
                </div>

                {/* Alpha Documentation Block */}
                <div className="alpha-docs-wrap">
                  <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", marginBottom: "28px" }}>
                    <span className="eyebrow-text">ASTRONICS ALPHA DOCUMENTATION</span>
                    <h3 className="section-h2" style={{ marginBottom: "10px" }}>Hardware Pins, Wiring &amp; C++ SDK</h3>
                    <p className="section-lead" style={{ textAlign: "center" }}>
                      Comprehensive reference guide for the Astronics Alpha pinout, circuit connection rules, and core embedded functions.
                    </p>
                  </div>

                  <div className="alpha-docs-card">
                    <div className="docs-tablist" role="tablist">
                      <button type="button" role="tab" className="docs-tab" aria-selected={activeDocTab === "pins"} onClick={() => setActiveDocTab("pins")}>1. Astronics Alpha Pins</button>
                      <button type="button" role="tab" className="docs-tab" aria-selected={activeDocTab === "wiring"} onClick={() => setActiveDocTab("wiring")}>2. Wiring Logic &amp; Principles</button>
                      <button type="button" role="tab" className="docs-tab" aria-selected={activeDocTab === "sdk"} onClick={() => setActiveDocTab("sdk")}>3. IDE C++ Functions</button>
                    </div>

                    <div style={{ padding: "24px" }}>
                      {activeDocTab === "pins" && (
                        <div className="pins-doc-grid">
                          <div>
                            <span style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--text-muted)", marginBottom: "12px" }}>
                              SELECT A PIN TO INSPECT:
                            </span>
                            <div className="pins-btn-grid">
                              {Object.keys(PIN_DETAILS).map((k) => (
                                <button
                                  key={k}
                                  type="button"
                                  className="pin-select-btn"
                                  aria-pressed={selectedPin === k}
                                  onClick={() => setSelectedPin(k)}
                                >
                                  {k}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="pin-detail-box">
                            <h4 style={{ margin: "0 0 4px", fontFamily: "var(--font-display)", fontSize: "1.25rem", fontWeight: 700 }}>{currentPinDetail.name}</h4>
                            <p style={{ margin: "0 0 14px", fontSize: "12.5px", color: "var(--text-muted)" }}>{currentPinDetail.mode}</p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px" }}>
                              <span style={{ padding: "5px 10px", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: "6px", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>
                                <strong style={{ color: "var(--accent-soft)" }}>Voltage:</strong> {currentPinDetail.voltage}
                              </span>
                              <span style={{ padding: "5px 10px", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: "6px", fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-secondary)" }}>
                                <strong style={{ color: "var(--accent-soft)" }}>Registers:</strong> {currentPinDetail.registers}
                              </span>
                            </div>
                            <p style={{ margin: "0 0 18px", fontSize: "13.5px", lineHeight: 1.6, color: "var(--text-secondary)" }}>{currentPinDetail.desc}</p>
                            <div style={{ marginBottom: "8px", fontFamily: "var(--font-mono)", fontSize: "10.5px", color: "var(--text-muted)" }}>USAGE EXAMPLE:</div>
                            <div style={{ position: "relative", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", padding: "14px 16px" }}>
                              <button
                                type="button"
                                onClick={handleCopyPinCode}
                                style={{ position: "absolute", top: "10px", right: "10px", height: "26px", padding: "0 10px", background: "var(--bg-card)", border: "1px solid var(--border-subtle)", borderRadius: "6px", fontSize: "11px", color: "var(--text-secondary)", cursor: "pointer" }}
                              >
                                {copiedCode ? "Copied" : "Copy"}
                              </button>
                              <pre style={{ margin: 0, fontFamily: "var(--font-mono)", fontSize: "12px", lineHeight: 1.6, color: "#e2e8f0", overflowX: "auto" }}>
                                <code>{currentPinDetail.example}</code>
                              </pre>
                            </div>
                          </div>
                        </div>
                      )}

                      {activeDocTab === "wiring" && (
                        <div className="docs-cards-grid">
                          {[
                            { t: "Current-Limiting Resistors", d: "Always place a 220 Ω–330 Ω resistor in series with 5 mm LEDs on 5 V digital pins. The MNA solver flags overcurrent and LED burnout immediately.", c: "D13 → [220 Ω] → LED(+) → LED(-) → GND" },
                            { t: "Pull-Down / Pull-Up Inputs", d: "Mechanical push buttons float when open. Use a 10 kΩ pull-down resistor to GND or enable the internal pull-up with INPUT_PULLUP.", c: "pinMode(2, INPUT_PULLUP); // Active LOW" },
                            { t: "Common Ground Reference", d: "All breadboard rails, external 9 V supplies, and sensors must share a common GND net with the Astronics Alpha board.", c: "Alpha GND ↔ Breadboard (-) Rail" },
                            { t: "Power Rail Isolation", d: "Use 5V for standard TTL logic, 3.3V for low-voltage sensors, and 7–12 V only on VIN. Never short 5V directly to GND.", c: "5V Max Draw: 500 mA (USB) · 800 mA (VIN)" },
                          ].map((r) => (
                            <div key={r.t} className="doc-rule-card">
                              <h4 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: "14.5px" }}>{r.t}</h4>
                              <p style={{ margin: "0 0 10px", fontSize: "13px", lineHeight: 1.55, color: "var(--text-secondary)" }}>{r.d}</p>
                              <code style={{ display: "block", padding: "8px 10px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "6px", fontFamily: "var(--font-mono)", fontSize: "11.5px", color: "var(--accent-soft)" }}>{r.c}</code>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeDocTab === "sdk" && (
                        <div className="docs-cards-grid">
                          {[
                            { t: "Digital I/O", d: "Configure pin direction and drive 0 V / 5 V logic states on D0–D13 or A0–A5.", c: "pinMode(pin, OUTPUT); digitalWrite(pin, HIGH);" },
                            { t: "PWM & Analog", d: "Read 10-bit ADC values (0–1023) on A0–A5 and output 8-bit PWM (0–255) on pins 3, 5, 6, 9, 10, 11.", c: "analogWrite(9, analogRead(A0) / 4);" },
                            { t: "Serial Telemetry", d: "Stream debug strings or numeric values to the ORBIT Serial Monitor and Serial Plotter.", c: "Serial.begin(9600); Serial.println(val);" },
                            { t: "Peripherals & Timing", d: "Control SG90 servos, ultrasonic echo timing with pulseIn(), and I2C OLED/LCD displays via Wire.", c: "servo.attach(9); servo.write(90);" },
                          ].map((r) => (
                            <div key={r.t} className="doc-rule-card">
                              <h4 style={{ margin: "0 0 6px", fontFamily: "var(--font-display)", fontSize: "14.5px" }}>{r.t}</h4>
                              <p style={{ margin: "0 0 10px", fontSize: "13px", lineHeight: 1.55, color: "var(--text-secondary)" }}>{r.d}</p>
                              <code style={{ display: "block", padding: "8px 10px", background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "6px", fontFamily: "var(--font-mono)", fontSize: "11.5px", color: "var(--accent-soft)" }}>{r.c}</code>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Five-step workflow inside Workspaces */}
              <div className="alpha-docs-wrap">
                <span className="eyebrow-text">FROM IDEA TO SILICON</span>
                <h3 className="section-h2">Five steps, one tab.</h3>
                <div className="steps-strip">
                  {[
                    { num: "01", title: "Place", desc: "Drop the Alpha board, a breadboard and parts onto an empty canvas." },
                    { num: "02", title: "Wire", desc: "Connect pins with orthogonal jumpers that the solver validates live." },
                    { num: "03", title: "Code", desc: "Write AVR C++, ask Astronia AI, or build logic with visual node flows." },
                    { num: "04", title: "Simulate", desc: "Run the firmware on a virtual ATmega328P and see it in 2D and 3D." },
                    { num: "05", title: "Flash", desc: "Compile, then upload to a real board over USB with Web Serial." },
                  ].map((st) => (
                    <article key={st.num} className="step-card">
                      <span className="step-num">{st.num}</span>
                      <h4 className="step-h3">{st.title}</h4>
                      <p className="step-p">{st.desc}</p>
                    </article>
                  ))}
                </div>
                <p className="strip-note">Flashing uses the Web Serial API, which is available in Chrome, Edge and other Chromium browsers.</p>
              </div>
            </div>
          </section>
        )}

        {/* 3. COMPONENT LIBRARY — PRESERVED SCATTERED MECHANISM & POPPING ANIMATION */}
        {activePage === "components" && (
          <section className="section-band" id="component-lab" style={{ borderBottom: "none" }}>
            <div className="container" style={{ textAlign: "center" }}>
              <h2 className="section-h2">Component Library</h2>
              <p className="section-lead" style={{ margin: "0 auto" }}>
                Authentic schematic symbols for microcontrollers, sensors, actuators,
                displays, and passives. Hover over any symbol to identify the component.
              </p>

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
                    type="button"
                    className={`comp-filter-btn ${selectedCompCategory === cat.id ? "active" : ""}`}
                    onClick={() => setSelectedCompCategory(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="comp-scatter-wrapper">
              <div className="comp-scatter-area">
                {filteredComponents.map((comp, idx) => {
                  const offset = SCATTER_OFFSETS[idx % SCATTER_OFFSETS.length] ?? { x: 0, y: 0, r: 0 };
                  const isHovered = hoveredCompId === comp.id;
                  return (
                    <div
                      key={comp.id}
                      className="comp-scatter-item"
                      style={{
                        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
                      }}
                      onMouseEnter={() => setHoveredCompId(comp.id)}
                      onMouseLeave={() => setHoveredCompId(null)}
                      tabIndex={0}
                      onFocus={() => setHoveredCompId(comp.id)}
                      onBlur={() => setHoveredCompId(null)}
                      aria-label={comp.name}
                    >
                      <motion.div
                        initial={{ opacity: 0, scale: 0.85 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true, margin: "-20px" }}
                        animate={{
                          x: isHovered ? -offset.x : 0,
                          y: isHovered ? -10 - offset.y : 0,
                          rotate: isHovered ? 0 : offset.r,
                          scale: isHovered ? 1.25 : 1,
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 24,
                          delay: isHovered ? 0 : (idx % 6) * 0.03,
                        }}
                        className="comp-scatter-inner"
                      >
                        <div className="comp-symbol-icon">
                          {renderComponentSymbol(comp.id)}
                        </div>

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
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* 4. TEMPLATES (CIRCUIT STARTERS & FILE EXPLORER) */}
        {activePage === "templates" && (
          <>
            <section id="templates" className="section-band">
              <div className="container">
                <span className="eyebrow-text">CIRCUIT STARTERS</span>
                <h2 className="section-h2">Start from a circuit that already works.</h2>
                <p className="section-lead">
                  Pick a starter and the canvas, wiring and firmware load together, ready to run in 2D and 3D.
                </p>
                <div className="starters-grid">
                  {STARTERS.map((s) => (
                    <article key={s.id} className="starter-card">
                      <div className="starter-diagram">
                        {renderComponentSymbol(s.icons[0])}
                        <span className="starter-wire" aria-hidden="true" />
                        {renderComponentSymbol(s.icons[1])}
                        <span className="starter-wire" aria-hidden="true" />
                        {renderComponentSymbol(s.icons[2])}
                      </div>
                      <div className="starter-meta">
                        <span style={{ display: "inline-flex", alignItems: "center", color: "var(--text-secondary)" }}>
                          <span className="pips-row">
                            <span className="pip-sq on" />
                            <span className={`pip-sq ${s.pips >= 2 ? "on" : ""}`} />
                            <span className="pip-sq" />
                          </span>
                          {s.level}
                        </span>
                        <span>{s.parts}</span>
                      </div>
                      <div>
                        <h3 className="starter-h3">{s.title}</h3>
                        <p className="starter-desc">{s.desc}</p>
                      </div>
                      <button type="button" className="ol-btn starter-btn" onClick={() => onLoadTemplate(s.templateId)}>
                        Open in Studio &rarr;
                      </button>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* OPEN & SAVE VIA FILE EXPLORER */}
            <section id="file-explorer" className="section-band" style={{ borderBottom: "none" }}>
              <div className="container recents-grid">
                <div>
                  <span className="eyebrow-text">FILE EXPLORER WORKFLOW</span>
                  <h2 className="section-h2">Your projects live on your computer.</h2>
                  <p className="section-lead">
                    Save circuits, firmware sketches, and 3D workspace configurations straight to your local File Explorer as portable <code>.orbit</code> files or project folders — and reopen any saved build whenever you need it.
                  </p>
                </div>
                <div className="recents-card">
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "20px" }}>
                    <div>
                      <p style={{ margin: "0 0 8px", fontSize: "15px", fontWeight: 600 }}>Open a saved .orbit project</p>
                      <p style={{ margin: 0, fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-muted)" }}>
                        Select any .orbit, .astronia, or .json project file from File Explorer.
                      </p>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                      <button
                        type="button"
                        className="ol-btn ol-btn-lg ol-btn-white"
                        onClick={() => (onOpenFromFileExplorer ? onOpenFromFileExplorer() : onLaunchStudio())}
                      >
                        Open from File Explorer &rarr;
                      </button>
                      <button type="button" className="ol-btn ol-btn-lg ol-btn-ghost" onClick={() => onLaunchStudio()}>
                        Blank Canvas
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* 5. ABOUT ORBIT & ASTRONICS.NET + COMMUNITY + FAQ */}
        {activePage === "about" && (
          <section id="about" className="section-band" style={{ borderBottom: "none" }}>
            <div className="container">
              <div className="about-editorial-hero">
                <header className="about-editorial-header">
                  <h2 className="about-editorial-h1">About ORBIT</h2>
                  <p className="about-editorial-sub">
                    Building the official circuit simulation and firmware workbench as a part of astronics.net.
                  </p>
                </header>

                <p className="about-editorial-intro">
                  ORBIT is the unified browser prototyping platform created as a part of astronics.net to empower students, makers, and embedded engineers to design circuits, test AVR C++ firmware, and validate hardware behavior before touching a soldering iron.
                </p>

                <div className="about-editorial-block">
                  <h3>Simulation That Matches Silicon</h3>
                  <p>
                    Every virtual bench combines a real MNA nodal electrical solver with an ATmega328P runtime at 16&nbsp;MHz and a 3D Three.js digital twin. Short circuits, reversed polarity, PWM waveforms, and pin states stay synchronized pin-for-pin across Design, Develop, and Explore.
                  </p>
                </div>

                <div className="about-editorial-block">
                  <h3>Local-First on Your Computer</h3>
                  <p>
                    Your circuits, breadboard layouts, and sketches stay strictly in your hands. Export and reopen complete builds directly through your operating system&apos;s File Explorer as portable <code>.orbit</code> files or workspace folders — with zero installations or accounts required.
                  </p>
                </div>

                <div className="about-editorial-block">
                  <h3>A Part of astronics.net</h3>
                  <p>
                    Built alongside the Astronics Alpha hardware ecosystem in Pune, Maharashtra, ORBIT compiles verified AVR Intel HEX and flashes physical microcontroller boards directly over USB via Web Serial.
                  </p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", marginTop: "2px" }}>
                    <button
                      type="button"
                      className="about-editorial-link"
                      onClick={() => onLaunchStudio()}
                    >
                      Launch ORBIT Studio &#8599;
                    </button>
                    <a
                      href={ASTRONICS_SITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="about-editorial-link"
                    >
                      Visit astronics.net &#8599;
                    </a>
                  </div>
                </div>
              </div>

              <div className="about-community-wrap">
                <div className="community-grid">
                  <div>
                    <span className="eyebrow-text">ASTRONICS HARDWARE COMMUNITY</span>
                    <h2 className="section-h2">Share builds, inspect pinouts, teach live.</h2>
                    <p className="section-lead">
                      Save circuits directly to your computer via File Explorer and keep everything aligned across Design, Develop and Explore with zero installs required.
                    </p>
                    <div style={{ marginTop: "24px", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      <button type="button" className="ol-btn ol-btn-lg ol-btn-white" onClick={() => onLaunchStudio()}>Open Studio &rarr;</button>
                      <button type="button" className="ol-btn ol-btn-lg ol-btn-ghost" onClick={() => navigateTo("workspaces", "alpha-board")}>Inspect Pinout</button>
                    </div>
                  </div>
                  <div className="community-card-img">
                    <img
                      src="/images/landing/community.webp"
                      alt="ORBIT by Astronics — Design, Develop, Explore workflow card"
                      draggable={false}
                      onDragStart={(e) => e.preventDefault()}
                    />
                  </div>
                </div>
              </div>

              <div id="faq" className="about-faq-wrap">
                <span className="eyebrow-text">FAQ</span>
                <h3 className="section-h2">Frequently Asked Questions</h3>
                <div className="faq-list">
                  <details className="faq-item">
                    <summary>How are ORBIT and astronics.net connected?</summary>
                    <div className="faq-answer">ORBIT is the official prototyping software platform developed as a part of astronics.net. Every virtual board, pinout, and 3D digital twin inside ORBIT is calibrated pin-for-pin to physical Astronics Alpha hardware and starter kits.</div>
                  </details>
                  <details className="faq-item">
                    <summary>Does ORBIT flash physical Astronics Alpha boards straight from the browser?</summary>
                    <div className="faq-answer">Yes. Chromium browsers (Chrome, Edge, Brave, Opera) connect directly over Web Serial using strict STK500v1 framing, DTR/RTS auto-reset, ATmega328P signature verification (<code>0x1E 0x95 0x0F</code>), and full 128-byte flash readback checks.</div>
                  </details>
                  <details className="faq-item">
                    <summary>Why does every new workspace start empty?</summary>
                    <div className="faq-answer">Blank launches ensure you never inherit stale wiring or phantom pin states from another sketch. Pick one of the verified starter circuits or open a saved <code>.orbit</code> file from your File Explorer whenever you want to resume a build.</div>
                  </details>
                  <details className="faq-item">
                    <summary>Do the Oscilloscope and Serial Plotter ever draw fake demo waves?</summary>
                    <div className="faq-answer">No. Traces render strictly from real pin/net samples and parsed Serial telemetry produced by the running ATmega328P simulation loop.</div>
                  </details>
                  <details className="faq-item">
                    <summary>How do I save and reopen my projects?</summary>
                    <div className="faq-answer">Press <code>Ctrl+S</code> or click Save in the studio to save your <code>.orbit</code> project file or folder directly to your computer&apos;s File Explorer. You can reopen any saved build anytime from Templates or the Studio File menu with zero accounts required.</div>
                  </details>
                </div>
              </div>
            </div>
          </section>
        )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Footer — Matching Astronics Black Footer Layout */}
      <footer className="orbit-footer" aria-label="ORBIT Footer">
        <div className="container">
          <div className="orbit-footer-grid">
            <div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "9px", marginBottom: "14px", color: "#ffffff", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "15px", letterSpacing: "0.08em" }}>
                <OrbitBrandMark size={20} accentColor="#f97316" />
                <span>ORBIT</span>
              </div>
              <p style={{ margin: 0, maxWidth: "34ch", fontSize: "13px", lineHeight: 1.65, color: "var(--text-secondary)" }}>
                A part of Astronics. Browser-native electronics studio for circuit simulation, AVR C++ firmware, and 3D digital twins built for engineers, students, and makers.
              </p>
            </div>

            <div>
              <h3 className="orbit-footer-heading">SHOP</h3>
              <ul className="orbit-footer-links">
                <li>
                  <a href={ASTRONICS_SHOP_URL} target="_blank" rel="noopener noreferrer" className="orbit-footer-link">
                    Microcontrollers
                  </a>
                </li>
                <li>
                  <a href={ASTRONICS_SHOP_URL} target="_blank" rel="noopener noreferrer" className="orbit-footer-link">
                    STEM Starter Kits
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="orbit-footer-heading">COMPANY</h3>
              <ul className="orbit-footer-links">
                <li>
                  <button type="button" className="orbit-footer-link" onClick={() => navigateTo("about")}>
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" className="orbit-footer-link" onClick={() => setInfoModal("support")}>
                    Contact Support
                  </button>
                </li>
                <li>
                  <button type="button" className="orbit-footer-link" onClick={() => navigateTo("about", "faq")}>
                    Frequently Asked Questions
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="orbit-footer-heading">LEGAL</h3>
              <ul className="orbit-footer-links">
                <li>
                  <button type="button" className="orbit-footer-link" onClick={() => setInfoModal("privacy")}>
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" className="orbit-footer-link" onClick={() => setInfoModal("terms")}>
                    Terms &amp; Conditions
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="orbit-footer-bottom">
            <span>&copy; 2026 ORBIT by Astronics Technologies. All rights reserved. Made in India.</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}>ORBIT IS A PART OF ASTRONICS</span>
          </div>
        </div>
      </footer>

      {/* Legal & Support Dialog */}
      {infoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            infoModal === "privacy"
              ? "ORBIT Privacy Policy"
              : infoModal === "terms"
                ? "ORBIT Terms and Conditions"
                : "Contact ORBIT Support"
          }
          onClick={() => setInfoModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 210,
            background: "rgba(0, 0, 0, 0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(640px, 100%)",
              maxHeight: "82vh",
              overflowY: "auto",
              background: "#0a0a0a",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-md)",
              padding: "26px 28px",
              color: "var(--text-primary)",
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.85)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", paddingBottom: "14px", borderBottom: "1px solid var(--border-subtle)", marginBottom: "18px" }}>
              <div>
                <span style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: "10.5px", letterSpacing: "0.12em", color: "var(--accent)", textTransform: "uppercase", marginBottom: "4px" }}>
                  ORBIT · ASTRONICS
                </span>
                <h3 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: "1.3rem", fontWeight: 700 }}>
                  {infoModal === "privacy"
                    ? "Privacy Policy"
                    : infoModal === "terms"
                      ? "Terms & Conditions"
                      : "Contact Support"}
                </h3>
              </div>
              <button type="button" className="kbd-box" onClick={() => setInfoModal(null)} style={{ cursor: "pointer", padding: "5px 10px" }}>
                ESC
              </button>
            </div>

            {infoModal === "privacy" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "13.5px", lineHeight: 1.65, color: "var(--text-secondary)" }}>
                <p style={{ margin: 0 }}>
                  <strong>1. File Explorer Storage:</strong> Circuits, breadboard wiring, custom component properties, and AVR sketches created in ORBIT are saved directly to your computer as <code>.orbit</code> files or folders via your operating system&apos;s File Explorer. ORBIT never stores your workspace files in external servers.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>2. Zero Account Requirement:</strong> You can design, simulate, and flash physical Astronics Alpha hardware directly on your computer without creating an account or profile.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>3. Astronia AI &amp; Hardware Access:</strong> Prompts sent to Astronia AI are transmitted only when you invoke the assistant using your configured Gemini API key. USB serial ports accessed via Web Serial run strictly inside your local session and require your explicit permission per device.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>4. Private Compilation &amp; Simulation:</strong> Circuit solving and AVR emulation execute inside your active workspace session so your designs stay private on your machine.
                </p>
              </div>
            )}

            {infoModal === "terms" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "13.5px", lineHeight: 1.65, color: "var(--text-secondary)" }}>
                <p style={{ margin: 0 }}>
                  <strong>1. Platform Ownership:</strong> ORBIT is a software platform operated as a part of Astronics Technologies. You retain full ownership and intellectual property rights over all original circuits and firmware sketches saved in your <code>.orbit</code> files.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>2. Simulation &amp; Hardware Safety:</strong> While ORBIT&apos;s MNA nodal solver flags shorts, overcurrent, and reversed polarity in software simulation, electrical verification before connecting physical power rails, LiPo packs, motors, or Astronics Alpha boards remains the responsibility of the user.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>3. Acceptable Use:</strong> Users may not attempt to bypass security controls or redistribute proprietary ORBIT platform assets as a competing service.
                </p>
                <p style={{ margin: 0 }}>
                  <strong>4. Updates &amp; Availability:</strong> Features across Design, Develop, and Explore workspaces are provided for educational, prototyping, and engineering workflows and may evolve alongside Astronics hardware releases.
                </p>
              </div>
            )}

            {infoModal === "support" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "13.5px", lineHeight: 1.65, color: "var(--text-secondary)" }}>
                <p style={{ margin: 0 }}>
                  Need help with <strong>ORBIT</strong>, Web Serial drivers, or your <strong>Astronics Alpha</strong> hardware kit?
                </p>
                <div style={{ padding: "14px 16px", background: "#111111", border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-sm)", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--text-primary)" }}>
                  <div>Email: support@astronics.in</div>
                  <div style={{ marginTop: "6px", color: "var(--text-secondary)" }}>Hardware &amp; Kits: Astronics Technologies (India)</div>
                </div>
                <div>
                  <a href={ASTRONICS_SHOP_URL} target="_blank" rel="noopener noreferrer" className="ol-btn ol-btn-white">
                    Visit Astronics Shop &rarr;
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search Modal */}
      {isSearchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search ORBIT sections"
          onClick={() => setIsSearchOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 200,
            background: "rgba(0, 0, 0, 0.72)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: "12vh",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(560px, calc(100vw - 32px))",
              background: "var(--bg-card)",
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-md)",
              boxShadow: "0 20px 50px rgba(0,0,0,0.75)",
              overflow: "hidden",
            }}
          >
            <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", gap: "10px" }}>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to section (e.g. Alpha, Components, Templates)..."
                style={{ flex: 1, background: "transparent", border: "none", color: "var(--text-primary)", fontSize: "14px", outline: "none" }}
              />
              <button type="button" className="kbd-box" onClick={() => setIsSearchOpen(false)} style={{ cursor: "pointer" }}>ESC</button>
            </div>
            <div style={{ padding: "10px 14px 16px", display: "flex", flexDirection: "column", gap: "6px", maxHeight: "280px", overflowY: "auto" }}>
              {searchItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => navigateTo(item.page, item.id)}
                  style={{
                    padding: "9px 12px",
                    borderRadius: "var(--radius-sm)",
                    background: "transparent",
                    border: "none",
                    color: "var(--text-secondary)",
                    fontSize: "13px",
                    display: "flex",
                    justifyContent: "space-between",
                    cursor: "pointer",
                  }}
                >
                  <span>{item.label}</span>
                  <span className="kbd-box">{item.tag}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AstroniaHomePage;
