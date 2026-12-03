import React, { useState, useMemo, useEffect } from "react";
import type {
  CircuitComponent,
  CircuitConnection,
} from "../../core/types/circuit";
import { type CircuitSimulationState } from "../../core/simulation/circuitSimulationEngine";
import {
  buildCodeAwareAssemblySteps,
  analyzeCodeWiringIssues,
} from "../../core/circuit/codeCircuitGuidance";
import CircuitCanvas from "../circuit/CircuitCanvas";
import ComponentInspector from "./ComponentInspector";
import { useTheme } from "../../core/theme/ThemeContext";
import { useSettings } from "../../core/settings/SettingsContext";
import {
  Search,
  ChevronDown,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Crosshair,
  Trash2,
  ChevronUp,
  AlertOctagon,
  AlertTriangle,
  Info,
  CheckCircle2,

} from "lucide-react";

interface DesignWorkspaceProps {
  onOpenSettings?: (() => void) | undefined;
  components: CircuitComponent[];
  connections: CircuitConnection[];
  zoom: number;
  onZoomChange: (zoom: number) => void;
  simulationState: CircuitSimulationState;
  onComponentsChange: (components: CircuitComponent[], skipHistory?: boolean) => void;
  onConnectionsChange: (connections: CircuitConnection[], skipHistory?: boolean) => void;
  selectedComponent: CircuitComponent | null;
  onSelectComponent: (component: CircuitComponent | null) => void;
  onPropertyChange: (
    componentId: string,
    propertyKey: string,
    value: string | number | boolean,
    skipHistory?: boolean
  ) => void;
  onButtonToggle: (componentId: string, isPressed: boolean) => void;
  buttonStates?: Record<string, boolean> | undefined;
  onDropComponent: (type: string, name: string, x: number, y: number) => void;
  onAddBoard: () => void;
  onResetBoard: () => void;
  onLoadDemo: () => void;
  onAddComponent: (type: string, name: string) => void;
  onRotateComponent: (componentId: string) => void;
  onDeleteComponent: (componentId: string) => void;
  code?: string | undefined;
  onCodeChange?: ((code: string) => void) | undefined;
  onNavigateToDevelop?: (() => void) | undefined;
  isRightPanelOpen?: boolean | undefined;
  onToggleRightPanel?: (() => void) | undefined;
  selectedWireId?: string | null | undefined;
  onSelectWire?: ((wireId: string | null) => void) | undefined;
  onToggleSimulation?: (() => void) | undefined;
  isUploading?: boolean | undefined;
  isActive?: boolean | undefined;
}

interface ComponentItem {
  type: string;
  name: string;
  category: "mcu" | "prototyping" | "boards" | "basic" | "inputs" | "sensors" | "outputs";
  icon: React.ReactNode;
}

/* =========================================================
   AUTHENTIC ELECTRONIC SCHEMATIC SVG SYMBOLS (FROM HOME PAGE)
   Rendered in Walnut Colour #432616 with Transparent Background
========================================================= */

const renderWalnutSymbol = (id: string) => {
  switch (id) {
    case "alpha":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <g transform="rotate(90 32 32)">
            <polygon
              points="32,6 55,19.3 55,44.7 32,58 9,44.7 9,19.3"
              fill="rgba(67,38,22,0.06)"
              stroke="#432616"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect
              x="22"
              y="20"
              width="20"
              height="24"
              rx="2"
              fill="rgba(67,38,22,0.12)"
              stroke="#432616"
              strokeWidth="1.8"
            />
            <path d="M28 20 A4 4 0 0 0 36 20" fill="transparent" stroke="#432616" strokeWidth="1.5" />
            <line x1="13" y1="26" x2="22" y2="26" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="11" y1="32" x2="22" y2="32" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="13" y1="38" x2="22" y2="38" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="26" x2="51" y2="26" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="32" x2="53" y2="32" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="38" x2="51" y2="38" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="32" y1="11" x2="32" y2="17" stroke="#432616" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="32" y1="47" x2="32" y2="53" stroke="#432616" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <text x="32" y="32" fill="#432616" fontSize="6" fontFamily="monospace" fontWeight="800" textAnchor="middle" dominantBaseline="central" letterSpacing="0.5">MCU</text>
        </svg>
      );
    case "breadboard":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="10" y="14" width="44" height="36" rx="3" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <line x1="14" y1="18" x2="50" y2="18" stroke="#432616" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="14" y1="46" x2="50" y2="46" stroke="#432616" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="14" y1="32" x2="50" y2="32" stroke="#432616" strokeOpacity="0.35" strokeWidth="1.8" />
          <circle cx="20" cy="25" r="1.5" fill="#432616" />
          <circle cx="28" cy="25" r="1.5" fill="#432616" />
          <circle cx="36" cy="25" r="1.5" fill="#432616" />
          <circle cx="44" cy="25" r="1.5" fill="#432616" />
          <circle cx="20" cy="39" r="1.5" fill="#432616" />
          <circle cx="28" cy="39" r="1.5" fill="#432616" />
          <circle cx="36" cy="39" r="1.5" fill="#432616" />
          <circle cx="44" cy="39" r="1.5" fill="#432616" />
        </svg>
      );
    case "battery":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="42" y1="32" x2="56" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="22" y1="18" x2="22" y2="46" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="28" y1="24" x2="28" y2="40" stroke="#432616" strokeWidth="3.6" strokeLinecap="round" />
          <line x1="36" y1="18" x2="36" y2="46" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="42" y1="24" x2="42" y2="40" stroke="#432616" strokeWidth="3.6" strokeLinecap="round" />
          <text x="14" y="24" fill="#432616" fontSize="11" fontWeight="bold">+</text>
          <text x="47" y="24" fill="#432616" strokeOpacity="0.7" fontSize="11" fontWeight="bold">-</text>
        </svg>
      );
    case "resistor":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke="#432616" strokeWidth="2.4" />
          <line x1="48" y1="32" x2="58" y2="32" stroke="#432616" strokeWidth="2.4" />
          <path d="M16 32 L20 22 L24 42 L28 22 L32 42 L36 22 L40 42 L44 22 L48 32" stroke="#432616" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "pot":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="16" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="48" y1="32" x2="56" y2="32" stroke="#432616" strokeWidth="2.2" />
          <path d="M16 32 L20 25 L24 39 L28 25 L32 39 L36 25 L40 39 L44 25 L48 32" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="32" y1="12" x2="32" y2="28" stroke="#432616" strokeWidth="2.2" />
          <polygon points="32,29 28,22 36,22" fill="#432616" />
          <circle cx="32" cy="10" r="2.6" fill="#432616" />
        </svg>
      );
    case "cap":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="26" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="38" y1="32" x2="56" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="26" y1="18" x2="26" y2="46" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M38 18 Q32 32 38 46" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <text x="17" y="24" fill="#432616" fontSize="11" fontWeight="bold">+</text>
        </svg>
      );
    case "diode":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="40" y1="32" x2="56" y2="32" stroke="#432616" strokeWidth="2.2" />
          <polygon points="24,18 24,46 40,32" fill="rgba(67,38,22,0.18)" stroke="#432616" strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="40" y1="16" x2="40" y2="48" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "npn":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <circle cx="32" cy="32" r="18" stroke="#432616" strokeWidth="1.8" strokeDasharray="3 3" />
          <line x1="8" y1="32" x2="24" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="24" y1="20" x2="24" y2="44" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="24" y1="26" x2="42" y2="16" stroke="#432616" strokeWidth="2.2" />
          <line x1="42" y1="16" x2="42" y2="8" stroke="#432616" strokeWidth="2.2" />
          <line x1="24" y1="38" x2="42" y2="48" stroke="#432616" strokeWidth="2.2" />
          <line x1="42" y1="48" x2="42" y2="56" stroke="#432616" strokeWidth="2.2" />
          <polygon points="34,44 42,48 40,40" fill="#432616" />
        </svg>
      );
    case "button":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="36" x2="22" y2="36" stroke="#432616" strokeWidth="2.2" />
          <line x1="42" y1="36" x2="56" y2="36" stroke="#432616" strokeWidth="2.2" />
          <circle cx="22" cy="36" r="3" fill="transparent" stroke="#432616" strokeWidth="2" />
          <circle cx="42" cy="36" r="3" fill="transparent" stroke="#432616" strokeWidth="2" />
          <line x1="18" y1="26" x2="46" y2="26" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="32" y1="14" x2="32" y2="26" stroke="#432616" strokeWidth="2.2" />
          <rect x="24" y="10" width="16" height="4" rx="1" fill="#432616" />
        </svg>
      );
    case "switch":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke="#432616" strokeWidth="2.2" />
          <circle cx="22" cy="32" r="3" fill="transparent" stroke="#432616" strokeWidth="2" />
          <circle cx="44" cy="22" r="3" fill="transparent" stroke="#432616" strokeWidth="2" />
          <circle cx="44" cy="42" r="3" fill="transparent" stroke="#432616" strokeWidth="2" />
          <line x1="47" y1="22" x2="56" y2="22" stroke="#432616" strokeWidth="2.2" />
          <line x1="47" y1="42" x2="56" y2="42" stroke="#432616" strokeWidth="2.2" />
          <line x1="24" y1="31" x2="42" y2="24" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case "keypad":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="12" y="12" width="40" height="40" rx="4" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <circle cx="22" cy="22" r="2" fill="#432616" />
          <circle cx="32" cy="22" r="2" fill="#432616" />
          <circle cx="42" cy="22" r="2" fill="#432616" />
          <circle cx="22" cy="32" r="2" fill="#432616" />
          <circle cx="32" cy="32" r="2" fill="#432616" />
          <circle cx="42" cy="32" r="2" fill="#432616" />
          <circle cx="22" cy="42" r="2" fill="#432616" />
          <circle cx="32" cy="42" r="2" fill="#432616" />
          <circle cx="42" cy="42" r="2" fill="#432616" />
        </svg>
      );
    case "ldr":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="48" y1="32" x2="58" y2="32" stroke="#432616" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="16" stroke="#432616" strokeWidth="1.8" strokeDasharray="38 4" fill="rgba(67,38,22,0.06)" />
          <path d="M16 32 L20 26 L24 38 L28 26 L32 38 L36 26 L40 38 L44 26 L48 32" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 12 L26 20 M26 20 L21 20 M26 20 L26 15" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 8 L34 16 M34 16 L29 16 M34 16 L34 11" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "dht11":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="16" y="12" width="32" height="38" rx="3" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <line x1="22" y1="18" x2="42" y2="18" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="22" y1="23" x2="42" y2="23" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="22" y1="28" x2="42" y2="28" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M32 34 C30 38 27 40 27 43 A5 5 0 0 0 37 43 C37 40 34 38 32 34 Z" fill="rgba(67,38,22,0.2)" stroke="#432616" strokeWidth="1.8" />
          <line x1="22" y1="50" x2="22" y2="56" stroke="#432616" strokeWidth="2.2" />
          <line x1="28" y1="50" x2="28" y2="56" stroke="#432616" strokeWidth="2.2" />
          <line x1="36" y1="50" x2="36" y2="56" stroke="#432616" strokeWidth="2.2" />
          <line x1="42" y1="50" x2="42" y2="56" stroke="#432616" strokeWidth="2.2" />
        </svg>
      );
    case "sonar":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="10" y="22" width="44" height="24" rx="3" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <circle cx="22" cy="34" r="7" stroke="#432616" strokeWidth="2" fill="rgba(67,38,22,0.1)" />
          <circle cx="22" cy="34" r="2.8" fill="#432616" />
          <circle cx="42" cy="34" r="7" stroke="#432616" strokeWidth="2" fill="rgba(67,38,22,0.1)" />
          <circle cx="42" cy="34" r="2.8" fill="#432616" />
          <path d="M15 15 A12 12 0 0 1 29 15" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M35 15 A12 12 0 0 1 49 15" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="26" y1="46" x2="26" y2="54" stroke="#432616" strokeWidth="1.8" />
          <line x1="30" y1="46" x2="30" y2="54" stroke="#432616" strokeWidth="1.8" />
          <line x1="34" y1="46" x2="34" y2="54" stroke="#432616" strokeWidth="1.8" />
          <line x1="38" y1="46" x2="38" y2="54" stroke="#432616" strokeWidth="1.8" />
        </svg>
      );
    case "pir":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="12" y="36" width="40" height="12" rx="2" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <path d="M20 36 A12 12 0 0 1 44 36 Z" fill="rgba(67,38,22,0.15)" stroke="#432616" strokeWidth="2.2" />
          <path d="M12 24 A24 24 0 0 1 52 24" stroke="#432616" strokeWidth="1.8" strokeDasharray="3 3" />
          <path d="M18 18 A18 18 0 0 1 46 18" stroke="#432616" strokeWidth="1.8" />
          <circle cx="32" cy="14" r="2.5" fill="#432616" />
          <line x1="24" y1="48" x2="24" y2="55" stroke="#432616" strokeWidth="2.2" />
          <line x1="32" y1="48" x2="32" y2="55" stroke="#432616" strokeWidth="2.2" />
          <line x1="40" y1="48" x2="40" y2="55" stroke="#432616" strokeWidth="2.2" />
        </svg>
      );
    case "led":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke="#432616" strokeWidth="2.4" />
          <line x1="40" y1="32" x2="56" y2="32" stroke="#432616" strokeWidth="2.4" />
          <polygon points="24,20 24,44 40,32" fill="rgba(67,38,22,0.2)" stroke="#432616" strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="40" y1="18" x2="40" y2="46" stroke="#432616" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M30 18 L38 10 M38 10 L33 10 M38 10 L38 15" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 22 L46 14 M46 14 L41 14 M46 14 L46 19" stroke="#432616" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "rgb":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <line x1="16" y1="46" x2="48" y2="46" stroke="#432616" strokeWidth="2.4" />
          <line x1="32" y1="46" x2="32" y2="56" stroke="#432616" strokeWidth="2.4" />
          <polygon points="16,34 16,46 22,40" fill="rgba(67,38,22,0.2)" stroke="#432616" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="16" y1="18" x2="16" y2="34" stroke="#432616" strokeWidth="2" />
          <polygon points="28,34 28,46 34,40" fill="rgba(67,38,22,0.2)" stroke="#432616" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="32" y1="18" x2="32" y2="34" stroke="#432616" strokeWidth="2" />
          <polygon points="40,34 40,46 46,40" fill="rgba(67,38,22,0.2)" stroke="#432616" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="48" y1="18" x2="48" y2="34" stroke="#432616" strokeWidth="2" />
          <circle cx="16" cy="14" r="2.8" fill="#432616" />
          <circle cx="32" cy="14" r="2.8" fill="#432616" />
          <circle cx="48" cy="14" r="2.8" fill="#432616" />
        </svg>
      );
    case "buzzer":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <path d="M18 20 L28 20 L38 12 L38 52 L28 44 L18 44 Z" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M44 24 A12 12 0 0 1 44 40" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M50 18 A20 20 0 0 1 50 46" stroke="#432616" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="8" y1="26" x2="18" y2="26" stroke="#432616" strokeWidth="2.2" />
          <line x1="8" y1="38" x2="18" y2="38" stroke="#432616" strokeWidth="2.2" />
        </svg>
      );
    case "servo":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="18" y="24" width="28" height="26" rx="2" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <rect x="12" y="28" width="6" height="4" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="1.8" />
          <rect x="46" y="28" width="6" height="4" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="1.8" />
          <circle cx="28" cy="20" r="5" fill="rgba(67,38,22,0.12)" stroke="#432616" strokeWidth="2.2" />
          <path d="M20 20 L48 12" stroke="#432616" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="28" cy="20" r="2.2" fill="#432616" />
          <circle cx="46" cy="12.5" r="1.8" fill="#432616" />
          <path d="M40 28 A12 12 0 0 1 48 20" stroke="#432616" strokeWidth="1.6" strokeDasharray="2 2" />
        </svg>
      );
    case "motor":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <circle cx="32" cy="32" r="16" stroke="#432616" strokeWidth="2.4" fill="rgba(67,38,22,0.06)" />
          <text x="32" y="38" fill="#432616" fontSize="16" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">M</text>
          <rect x="10" y="28" width="6" height="8" fill="#432616" />
          <rect x="48" y="28" width="6" height="8" fill="#432616" />
          <line x1="4" y1="32" x2="10" y2="32" stroke="#432616" strokeWidth="2.2" />
          <line x1="54" y1="32" x2="60" y2="32" stroke="#432616" strokeWidth="2.2" />
          <text x="14" y="22" fill="#432616" fontSize="10" fontWeight="bold">+</text>
          <text x="47" y="22" fill="#432616" strokeOpacity="0.7" fontSize="10" fontWeight="bold">-</text>
        </svg>
      );
    case "lcd":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="6" y="18" width="52" height="28" rx="2" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <rect x="12" y="22" width="40" height="20" fill="rgba(67,38,22,0.12)" stroke="#432616" strokeOpacity="0.5" strokeWidth="1.2" />
          <line x1="15" y1="27" x2="49" y2="27" stroke="#432616" strokeWidth="2.5" strokeDasharray="3 1.5" />
          <line x1="15" y1="35" x2="49" y2="35" stroke="#432616" strokeWidth="2.5" strokeDasharray="3 1.5" />
        </svg>
      );
    case "oled":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="10" y="14" width="44" height="36" rx="2" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <rect x="14" y="18" width="36" height="24" fill="rgba(67,38,22,0.12)" stroke="#432616" strokeOpacity="0.5" strokeWidth="1.2" />
          <path d="M16 30 Q20 22 25 30 T34 30 T43 30 T48 30" stroke="#432616" strokeWidth="2" fill="none" />
          <line x1="16" y1="22" x2="32" y2="22" stroke="#432616" strokeWidth="1.5" />
          <line x1="22" y1="50" x2="22" y2="56" stroke="#432616" strokeWidth="1.8" />
          <line x1="28" y1="50" x2="28" y2="56" stroke="#432616" strokeWidth="1.8" />
          <line x1="36" y1="50" x2="36" y2="56" stroke="#432616" strokeWidth="1.8" />
          <line x1="42" y1="50" x2="42" y2="56" stroke="#432616" strokeWidth="1.8" />
        </svg>
      );
    case "tm1637":
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="6" y="18" width="46" height="28" rx="2.5" fill="rgba(67,38,22,0.06)" stroke="#432616" strokeWidth="2.2" />
          <rect x="11" y="22" width="36" height="20" rx="1" fill="rgba(67,38,22,0.12)" stroke="#432616" strokeOpacity="0.5" strokeWidth="1.2" />
          <text x="29" y="35.5" fill="#432616" fontSize="11" fontFamily="monospace" fontWeight="800" textAnchor="middle">88:88</text>
          <line x1="52" y1="23" x2="58" y2="23" stroke="#432616" strokeWidth="1.8" />
          <line x1="52" y1="29" x2="58" y2="29" stroke="#432616" strokeWidth="1.8" />
          <line x1="52" y1="35" x2="58" y2="35" stroke="#432616" strokeWidth="1.8" />
          <line x1="52" y1="41" x2="58" y2="41" stroke="#432616" strokeWidth="1.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="w-5 h-5 flex-shrink-0" fill="none">
          <rect x="16" y="16" width="32" height="32" rx="4" stroke="#432616" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="6" fill="#432616" />
        </svg>
      );
  }
};

const CATEGORIES: Array<{
  id: "mcu" | "prototyping" | "boards" | "basic" | "inputs" | "sensors" | "outputs";
  title: string;
  items: ComponentItem[];
}> = [
    {
      id: "mcu",
      title: "Microcontroller Board",
      items: [
        {
          type: "astronics-alpha",
          name: "Astronics Alpha",
          category: "mcu",
          icon: renderWalnutSymbol("alpha"),
        },
      ],
    },
    {
      id: "prototyping",
      title: "Prototyping & Power",
      items: [
        {
          type: "breadboard",
          name: "Half Breadboard",
          category: "prototyping",
          icon: renderWalnutSymbol("breadboard"),
        },
        {
          type: "battery-9v",
          name: "9V Battery",
          category: "prototyping",
          icon: renderWalnutSymbol("battery"),
        },
      ],
    },
    {
      id: "basic",
      title: "Basic Components",
      items: [
        {
          type: "resistor",
          name: "Resistor",
          category: "basic",
          icon: renderWalnutSymbol("resistor"),
        },
        {
          type: "potentiometer",
          name: "Potentiometer",
          category: "basic",
          icon: renderWalnutSymbol("pot"),
        },
        {
          type: "capacitor",
          name: "Capacitor",
          category: "basic",
          icon: renderWalnutSymbol("cap"),
        },
        {
          type: "diode",
          name: "Diode (1N4007)",
          category: "basic",
          icon: renderWalnutSymbol("diode"),
        },
        {
          type: "transistor-npn",
          name: "NPN Transistor (2N2222)",
          category: "basic",
          icon: renderWalnutSymbol("npn"),
        },
      ],
    },
    {
      id: "inputs",
      title: "Inputs & Switches",
      items: [
        {
          type: "push-button",
          name: "Push Button",
          category: "inputs",
          icon: renderWalnutSymbol("button"),
        },
        {
          type: "slide-switch",
          name: "Slide Switch (SPOT)",
          category: "inputs",
          icon: renderWalnutSymbol("switch"),
        },
        {
          type: "keypad-4x4",
          name: "4x4 Matrix Keypad",
          category: "inputs",
          icon: renderWalnutSymbol("keypad"),
        },
      ],
    },
    {
      id: "sensors",
      title: "Sensors",
      items: [
        {
          type: "photoresistor",
          name: "Light Sensor (LDR)",
          category: "sensors",
          icon: renderWalnutSymbol("ldr"),
        },
        {
          type: "dht11",
          name: "Temp & Humidity (DHTT1)",
          category: "sensors",
          icon: renderWalnutSymbol("dht11"),
        },
        {
          type: "ultrasonic",
          name: "Ultrasonic (HC-SR04)",
          category: "sensors",
          icon: renderWalnutSymbol("sonar"),
        },
        {
          type: "pir-sensor",
          name: "PIR Motion Sensor",
          category: "sensors",
          icon: renderWalnutSymbol("pir"),
        },
      ],
    },
    {
      id: "outputs",
      title: "Outputs & indicators",
      items: [
        {
          type: "led",
          name: "LED",
          category: "outputs",
          icon: renderWalnutSymbol("led"),
        },
        {
          type: "rgb-led",
          name: "RGB LED",
          category: "outputs",
          icon: renderWalnutSymbol("rgb"),
        },
        {
          type: "buzzer",
          name: "Piezo Buzzer",
          category: "outputs",
          icon: renderWalnutSymbol("buzzer"),
        },
        {
          type: "servo",
          name: "Servo Motor",
          category: "outputs",
          icon: renderWalnutSymbol("servo"),
        },
        {
          type: "dc-motor",
          name: "DC Motor",
          category: "outputs",
          icon: renderWalnutSymbol("motor"),
        },
        {
          type: "lcd-16x2",
          name: "LCD 16x2",
          category: "outputs",
          icon: renderWalnutSymbol("lcd"),
        },
        {
          type: "oled",
          name: "OLED Display (0.96\")",
          category: "outputs",
          icon: renderWalnutSymbol("oled"),
        },
        {
          type: "tm1637",
          name: "4-Digit 7-Segment (TM1637)",
          category: "outputs",
          icon: renderWalnutSymbol("tm1637"),
        },
      ],
    },
  ];

export const DesignWorkspace: React.FC<DesignWorkspaceProps> = ({
  components,
  connections,
  zoom,
  onZoomChange,
  simulationState,
  onComponentsChange,
  onConnectionsChange,
  selectedComponent,
  onSelectComponent,
  onPropertyChange,
  onButtonToggle,
  buttonStates: _buttonStates = {},
  onDropComponent,
  onAddBoard,
  onResetBoard,
  onLoadDemo,
  onAddComponent,
  onRotateComponent,
  onDeleteComponent,
  code = "",
  onCodeChange: _onCodeChange,
  onNavigateToDevelop: _onNavigateToDevelop,
  onOpenSettings: _onOpenSettings,
  isRightPanelOpen: propIsRightPanelOpen,
  onToggleRightPanel,
  selectedWireId,
  onSelectWire,
  onToggleSimulation,
  isUploading = false,
  isActive = true,
}) => {
  // Resizable sidebar dimensions (VS Code style sideways dragging)
  const [sidebarWidth, setSidebarWidth] = useState(240);
  const [rightPanelWidth, setRightPanelWidth] = useState(360);
  const [internalRightPanelOpen, setInternalRightPanelOpen] = useState(true);
  const isRightPanelOpen = propIsRightPanelOpen !== undefined ? propIsRightPanelOpen : internalRightPanelOpen;

  const handleToggleAiPanel = () => {
    if (onToggleRightPanel) {
      onToggleRightPanel();
    } else {
      setInternalRightPanelOpen((prev) => !prev);
    }
  };

  useEffect(() => {
    window.addEventListener("astronia:toggle-ai-panel", handleToggleAiPanel);
    return () => window.removeEventListener("astronia:toggle-ai-panel", handleToggleAiPanel);
  }, [onToggleRightPanel]);

  const handleSidebarResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.min(420, Math.max(220, startWidth + delta));
      setSidebarWidth(newWidth);
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const handleRightResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = rightPanelWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const delta = startX - moveEvent.clientX;
      const newWidth = Math.min(500, Math.max(320, startWidth + delta));
      setRightPanelWidth(newWidth);
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  // Resizable bottom panel height and slide up/down drag mechanics
  const [bottomHeight, setBottomHeight] = useState(180);
  const [centerTrigger, setCenterTrigger] = useState(0);

  const handleBottomResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = isBottomCollapsed ? 0 : bottomHeight;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = startY - moveEvent.clientY; // dragging up increases height
      const targetHeight = startHeight + deltaY;
      if (targetHeight < 45) {
        setIsBottomCollapsed(true);
      } else {
        setIsBottomCollapsed(false);
        const newHeight = Math.min(540, Math.max(90, targetHeight));
        setBottomHeight(newHeight);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };
  const { isDark } = useTheme();
  const { settings } = useSettings();
  const [searchQuery, setSearchQuery] = useState("");
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({
    mcu: true,
    prototyping: true,
    basic: true,
    inputs: true,
    sensors: true,
    outputs: true,
  });
  const [activeBottomTab, setActiveBottomTab] = useState<"errors" | "assembly">("errors");
  const [isBottomCollapsed, setIsBottomCollapsed] = useState(true);



  const toggleCategory = (catId: string) => {
    setOpenCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  // Auto-center canvas whenever a template or project is loaded
  useEffect(() => {
    const handleTemplateLoaded = () => {
      setCenterTrigger((prev) => prev + 1);
    };
    window.addEventListener("astronia:template-loaded", handleTemplateLoaded);
    return () => window.removeEventListener("astronia:template-loaded", handleTemplateLoaded);
  }, []);

  // Auto-expand Errors tab to half height on critical short circuit or hazard error detection
  useEffect(() => {
    const hasHazard =
      simulationState.shortCircuitDetected ||
      (simulationState.burstLeds && simulationState.burstLeds.size > 0) ||
      simulationState.issues.some((iss) => iss.type === "hazard");
    if (hasHazard) {
      setActiveBottomTab("errors");
      setIsBottomCollapsed(false);
      setBottomHeight(320);
    }
  }, [simulationState.shortCircuitDetected, simulationState.burstLeds, simulationState.issues]);

  const codeWiringIssues = useMemo(
    () => (isActive ? analyzeCodeWiringIssues(components, connections, code) : []),
    [isActive, components, connections, code]
  );
  const issues = useMemo(
    () => [...(simulationState.issues || []), ...codeWiringIssues],
    [simulationState.issues, codeWiringIssues]
  );
  const hasShortCircuit = Boolean(simulationState.shortCircuitDetected);
  const totalIssueCount = (hasShortCircuit ? 1 : 0) + issues.length;

  const assemblySteps = useMemo(
    () => (isActive ? buildCodeAwareAssemblySteps(components, connections, code) : []),
    [isActive, components, connections, code]
  );

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return CATEGORIES;
    const q = searchQuery.toLowerCase();
    return CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter((item) => item.name.toLowerCase().includes(q)),
    })).filter((cat) => cat.items.length > 0);
  }, [searchQuery]);


  return (
    <div className={`w-full h-full flex overflow-hidden select-none transition-colors ${isDark ? "bg-[#181818] text-gray-200" : "bg-[#ece3d6] text-[#2d1d14]"}`}>{/* Outer Studio Workspace Container */}
      {/* =========================================================
          LEFT SIDEBAR: COMPONENTS PALETTE (VS Code Style Resizable)
      ========================================================= */}
      <aside
        data-tour="design-components"
        style={{ width: `${sidebarWidth}px` }}
        className={`border-r flex flex-col z-30 select-none flex-shrink-0 relative overflow-hidden transition-colors ${isDark ? "bg-[#181818] border-[#262626]" : "bg-[#f3ece1] border-[#d8c8b6]"}`}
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
            borderBottom: `1px solid ${isDark ? "#262626" : "#d8c8b6"}`,
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: ".06em",
              color: isDark ? "#e5e5e5" : "#2d1d14",
              fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
            }}
          >
            DESIGN
          </span>
        </div>

        {/* Component Panel (lowered down below DESIGN header) */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Title & Search */}
          <div className="p-3.5 pb-2.5 space-y-2.5 flex-shrink-0" style={{ padding: "14px 14px 10px" }}>
            <span className={`text-lg font-bold tracking-tight block text-center ${isDark ? "text-white" : "text-[#2d1d14]"}`}>
              Components
            </span>

            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="Search components..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full rounded-[3px] pl-3 pr-10 py-1.5 text-xs outline-none transition shadow-xs border ${isDark ? "bg-[#262626] border-[#383838] text-gray-200 placeholder-gray-500 focus:border-[#4a4a4a]" : "bg-[#faf5ee] border-[#cfbea9] text-[#2d1d14] placeholder-[#9a826c] focus:border-[#a68d74]"}`}
                style={{ padding: "7px 40px 7px 12px" }}
              />
              <div className={`absolute right-7 top-1/2 -translate-y-1/2 w-px h-3.5 ${isDark ? "bg-[#383838]" : "bg-[#cfbea9]"}`} />
              <Search className={`w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 ${isDark ? "text-gray-400" : "text-[#9a826c]"}`} />
            </div>
          </div>

          {/* Collapsible Category Accordion List */}
          <div style={{ padding: "0 10px 16px" }} className="flex-1 overflow-y-auto px-2 space-y-1 pb-4 scrollbar-thin scrollbar-thumb-[#debfa0] hover:scrollbar-thumb-[#c8baa7] scrollbar-track-transparent">
          {filteredCategories.map((cat) => {
            const isOpen = openCategories[cat.id] ?? true;
            return (
              <div key={cat.id} className="space-y-1">
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(cat.id)}
                  className={`w-full flex items-center gap-2 py-1.5 px-2 text-xs font-medium transition cursor-pointer select-none rounded ${isDark ? "text-gray-300 hover:text-white hover:bg-[#262626]" : "text-[#5a4233] hover:text-[#2d1d14] hover:bg-[#ebd9c4]/30"}`}
                  style={{ padding: "7px 10px" }}
                >
                  {isOpen ? (
                    <ChevronDown className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? "text-gray-400" : "text-[#8f7562]"}`} />
                  ) : (
                    <ChevronRight className={`w-3.5 h-3.5 flex-shrink-0 ${isDark ? "text-gray-400" : "text-[#8f7562]"}`} />
                  )}
                  <span className={`text-[12px] font-bold tracking-tight ${isDark ? "text-gray-200" : "text-[#4e3729]"}`}>

                    {cat.title}
                  </span>
                  <span className={`text-[11px] font-medium ml-auto ${isDark ? "text-gray-500" : "text-[#8e7663]"}`}>

                    {cat.items.length}
                  </span>
                </button>

                {/* Indented Subparts (Components shifted right with tree separator & clear spacing) */}
                {isOpen && (
                  <div
                    className={`pl-4 pr-1 ml-2.5 border-l-2 pt-1 pb-1 ${settings.compactComponents ? "space-y-0.5" : "space-y-0.5"
                      } ${isDark ? "border-[#262626]" : "border-[#d8c8b6]/60"}`}
                    style={{ padding: "2px 4px 2px 14px" }}
                  >
                    {cat.items.map((item) => {
                      return (
                        <div
                          key={item.name}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              "application/orbit-component",
                              JSON.stringify({ type: item.type, name: item.name })
                            );
                            e.dataTransfer.setData("componentType", item.type);
                            e.dataTransfer.setData("componentName", item.name);
                            e.dataTransfer.setData("text/plain", item.type);
                            e.dataTransfer.effectAllowed = "copyMove";
                          }}
                          onClick={() => onAddComponent(item.type, item.name)}
                          className={`orbit-comp-item-row flex items-center ${settings.compactComponents
                            ? "gap-2 px-2 py-0.5"
                            : "gap-3 px-2.5 py-1.5"
                            } rounded-[3px] font-medium transition cursor-grab active:cursor-grabbing select-none ${isDark
                              ? "text-gray-300 hover:bg-[#262626] hover:text-white"
                              : "text-[#2d1d14] hover:bg-[#eadbc9] hover:text-[#1a0f08]"
                            }`}
                          aria-label={`Drag or click to place ${item.name}`}
                          style={{ padding: settings.compactComponents ? "3px 10px" : "5px 12px" }}
                        >
                          <div
                            className={`orbit-comp-item-icon ${settings.compactComponents ? "w-4.5 h-4.5 scale-90" : "w-6 h-6"
                              } flex items-center justify-center flex-shrink-0 ${isDark ? "text-gray-400" : ""
                              }`}
                          >
                            {item.icon}
                          </div>
                          <span
                            className={`truncate ${settings.compactComponents ? "text-[12px]" : "text-[13.5px]"
                              } leading-snug tracking-tight ${isDark ? "text-gray-300" : "text-[#2d1d14]"}`}
                          >
                            {item.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>

      {/* Draggable Divider for Component Library (VS Code Style Sideways Dragging) */}
      <div
        onPointerDown={handleSidebarResizeStart}
        className={`w-1.5 h-full cursor-col-resize transition-colors relative z-40 flex-shrink-0 select-none flex items-center justify-center group ${isDark ? "hover:bg-[#383838] active:bg-[#4a4a4a]" : "hover:bg-[#c9b7a4] active:bg-[#967d67]"}`}
        aria-label="Drag sideways to resize component panel"
      >
        <div className={`w-0.5 h-7 rounded-sm transition-all ${isDark ? "bg-[#262626] group-hover:bg-[#4a4a4a] group-hover:h-12" : "bg-[#baa692] group-hover:bg-[#705642] group-hover:h-12"}`} />
      </div>

      {/* =========================================================
          CENTER: ELECTRONICS WORKBENCH CUTTING MAT & DRAWER
      ========================================================= */}
      <main className={`flex-1 h-full flex flex-col p-3.5 pb-1 ${!isRightPanelOpen ? "pr-14 md:pr-16 lg:pr-20" : ""} min-w-0 overflow-hidden relative transition-all duration-200 ${isDark ? "bg-[#181818]" : "bg-[#ece3d6]"}`}
        style={{ paddingTop: "14px", paddingBottom: "4px", paddingLeft: "14px", paddingRight: "14px" }}>

        {/* The Cutting Mat Container (Dynamic Canvas Color with Apple-Style Precision Curvature & Concentric Rim Lighting) */}
        <div
          data-tour="design-canvas"
          className={`flex-1 relative rounded-[32px] overflow-hidden flex flex-col min-h-0 border ${isDark
            ? "border-[var(--canvas-border,#113827)] ring-1 ring-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.08),inset_0_1.5px_2px_0_rgba(255,255,255,0.18),inset_0_-1.5px_2px_0_rgba(0,0,0,0.5),0_24px_56px_-12px_rgba(0,0,0,0.75),0_8px_24px_-4px_rgba(0,0,0,0.45)]"
            : "border-[var(--canvas-border,#baa692)] ring-1 ring-black/5 shadow-[0_0_0_1px_rgba(45,29,20,0.08),inset_0_1.5px_2.5px_0_rgba(255,255,255,0.85),inset_0_-1px_1px_0_rgba(45,29,20,0.08),0_20px_48px_-10px_rgba(54,35,23,0.22),0_6px_18px_-4px_rgba(54,35,23,0.12)]"
            }`}
          style={{
            backgroundColor: "var(--canvas-bg, #174330)",
            borderColor: "var(--canvas-border, #113827)",
          }}
        >{/* Cutting Mat */}
          {/* Floating Canvas Controls (Top-Right of the Cutting Mat) */}
          <div data-tour="design-canvas-controls" className={`absolute top-4 right-4 z-30 flex items-center gap-1.5 p-1.5 rounded-[16px] border ${isDark
            ? "bg-[#181818]/95 border-white/10 text-gray-300 shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
            : "bg-[#faf5ee]/95 border-[#d8c8b6] text-[#362317] shadow-[0_4px_14px_rgba(54,35,23,0.14)]"
            }`}>
            <button
              onClick={() => onZoomChange(Math.min(250, zoom + 15))}
              className={`w-7 h-7 flex items-center justify-center rounded-[10px] transition cursor-pointer ${isDark ? "hover:bg-white/10 hover:text-white text-gray-300" : "hover:bg-[#d8cbb8] text-[#362317]"}`}
              aria-label="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onZoomChange(Math.max(25, zoom - 15))}
              className={`w-7 h-7 flex items-center justify-center rounded-[10px] transition cursor-pointer ${isDark ? "hover:bg-white/10 hover:text-white text-gray-300" : "hover:bg-[#d8cbb8] text-[#362317]"}`}
              aria-label="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onZoomChange(100)}
              className={`w-7 h-7 flex items-center justify-center rounded-[10px] transition cursor-pointer ${isDark ? "hover:bg-white/10 hover:text-white text-gray-300" : "hover:bg-[#d8cbb8] text-[#362317]"}`}
              aria-label="Fit Screen / Reset Zoom"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                onZoomChange(100);
                setCenterTrigger((prev) => prev + 1);
              }}
              className={`w-7 h-7 flex items-center justify-center rounded-[10px] transition cursor-pointer ${isDark ? "hover:bg-white/10 hover:text-white text-gray-300" : "hover:bg-[#d8cbb8] text-[#362317]"}`}
              aria-label="Center Canvas"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                if (selectedComponent) {
                  onDeleteComponent(selectedComponent.id);
                } else if (components.length > 0) {
                  onComponentsChange([]);
                  onConnectionsChange([]);
                }
              }}
              className={`w-7 h-7 flex items-center justify-center rounded-[10px] transition cursor-pointer ${isDark ? "hover:bg-red-500/20 hover:text-red-400 text-gray-300" : "hover:bg-red-500/20 hover:text-red-700 text-[#362317]"}`}
              aria-label="Delete Selected or Clear Canvas"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Interactive Circuit Canvas with Authentic Solder Mat Framing */}
          <CircuitCanvas
            components={components}
            connections={connections}
            zoom={zoom}
            onZoomChange={onZoomChange}
            simulationState={simulationState}
            onComponentsChange={onComponentsChange}
            onConnectionsChange={onConnectionsChange}
            selectedComponent={selectedComponent}
            onSelectComponent={onSelectComponent}
            selectedWireId={selectedWireId}
            onSelectWire={onSelectWire}
            onRotateComponent={onRotateComponent}
            onPropertyChange={onPropertyChange}
            onButtonToggle={onButtonToggle}
            onDropComponent={onDropComponent}
            onAddBoard={onAddBoard}
            onResetBoard={onResetBoard}
            onLoadDemo={onLoadDemo}
            centerTrigger={centerTrigger}
            onToggleSimulation={onToggleSimulation}
            isUploading={isUploading}
          />
        </div>

        {/* =========================================================
            BOTTOM SLIDING DRAWER: ERRORS & GUIDANCE, ASSEMBLY GUIDE
            With Interactive Slide Up/Down Dragging & Pure Symbol Buttons
        ========================================================= */}
        <div data-tour="design-bottom-panel" className="w-full flex flex-col pt-1 flex-shrink-0">
          {/* Single Draggable Drawer Handle (Slide Up or Down) */}
          <div
            onPointerDown={handleBottomResizeStart}
            className="w-full h-3 -mt-1 cursor-row-resize flex items-center justify-center group select-none relative z-30"
            aria-label="Drag up or down to resize bottom drawer"
          >
            <div className={`w-16 h-1 rounded-sm transition-all ${isDark ? "bg-[#383838] group-hover:bg-[#4a4a4a] group-hover:h-1.5" : "bg-[#c8bba8] group-hover:bg-[#432616] group-hover:h-1.5"}`} />
          </div>

          <div className="flex items-center justify-between px-2 relative py-0.5" style={{ padding: "2px 16px" }}>
            {/* Left Tabs */}
            <div className="flex items-center gap-6" style={{ gap: "28px" }}>
              <button
                data-tour="design-tab-errors"
                onClick={() => {
                  if (activeBottomTab === "errors" && !isBottomCollapsed) {
                    setIsBottomCollapsed(true);
                  } else {
                    setActiveBottomTab("errors");
                    setIsBottomCollapsed(false);
                  }
                }}
                className={`py-1 text-[13.5px] tracking-tight transition relative cursor-pointer flex items-center gap-1.5 ${activeBottomTab === "errors"
                  ? isDark
                    ? "text-gray-200 font-bold"
                    : "text-[#2d1d14] font-bold"
                  : isDark
                    ? "text-gray-400 hover:text-gray-200 font-medium"
                    : "text-[#785c47] hover:text-[#2d1d14] font-medium"
                  }`}
              >
                <span>Errors & Guidance</span>
                {totalIssueCount > 0 ? (
                  <span
                    className={`text-[12px] font-bold ${hasShortCircuit || issues.some((i) => i.type === "hazard")
                      ? "text-red-600 dark:text-red-400"
                      : "text-amber-700 dark:text-amber-400"
                      }`}
                  >
                    {totalIssueCount}
                  </span>
                ) : (
                  <span className="opacity-60 text-[12px]">(0)</span>
                )}
                {activeBottomTab === "errors" && (
                  <span className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-sm ${isDark ? "bg-gray-200" : "bg-[#2d1d14]"}`} />
                )}
              </button>

              <button
                data-tour="design-tab-assembly"
                onClick={() => {
                  if (activeBottomTab === "assembly" && !isBottomCollapsed) {
                    setIsBottomCollapsed(true);
                  } else {
                    setActiveBottomTab("assembly");
                    setIsBottomCollapsed(false);
                  }
                }}
                className={`py-1 text-[13.5px] tracking-tight transition relative cursor-pointer ${activeBottomTab === "assembly"
                  ? isDark
                    ? "text-gray-200 font-bold"
                    : "text-[#2d1d14] font-bold"
                  : isDark
                    ? "text-gray-400 hover:text-gray-200 font-medium"
                    : "text-[#785c47] hover:text-[#2d1d14] font-medium"
                  }`}
              >
                Assembly Guide
                {activeBottomTab === "assembly" && (
                  <span className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-sm ${isDark ? "bg-gray-200" : "bg-[#2d1d14]"}`} />
                )}
              </button>
            </div>

            {/* Draggable center area between tabs and right actions (no redundant handle pill) */}
            <div
              onPointerDown={handleBottomResizeStart}
              className="flex-1 h-5 cursor-row-resize"
              aria-label="Drag up or down to resize bottom panel"
            />

            {/* Right: Pure Symbols Without Shapes (Half, Full, Toggle Expand/Collapse) */}
            <div className={`flex items-center gap-2 ${isDark ? "text-gray-400" : "text-[#785c47]"}`}>
              {/* 1. Open Half Symbol */}
              <button
                type="button"
                onClick={() => {
                  setIsBottomCollapsed(false);
                  setBottomHeight(320);
                }}
                className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                aria-label="Open half height (320px)"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="12" height="12" rx="1.5" />
                  <line x1="2" y1="9" x2="14" y2="9" />
                  <rect x="3" y="10" width="10" height="3" fill="currentColor" fillOpacity="0.3" stroke="none" />
                </svg>
              </button>

              {/* 2. Open Full Symbol */}
              <button
                type="button"
                onClick={() => {
                  setIsBottomCollapsed(false);
                  setBottomHeight(500);
                }}
                className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                aria-label="Open full height (500px)"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>

              {/* 3. Toggle Open / Close Symbol (Faces UP when closed, DOWN when opened) */}
              <button
                type="button"
                onClick={() => {
                  if (isBottomCollapsed) {
                    setIsBottomCollapsed(false);
                    if (bottomHeight < 180) {
                      setBottomHeight(260);
                    }
                  } else {
                    setIsBottomCollapsed(true);
                  }
                }}
                className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                aria-label={isBottomCollapsed ? "Open bottom panel" : "Close bottom panel"}
              >
                {isBottomCollapsed ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Drawer Expandable Body with Dynamic Resizable Height */}
          {!isBottomCollapsed && (
            <div
              style={{ height: `${bottomHeight}px`, padding: "14px 16px" }}
              className={`rounded-md mt-1 p-3 overflow-y-auto shadow-inner transition-[height] duration-75 border ${isDark ? "bg-[#181818] border-[#262626] text-gray-300" : "bg-[#f3ece1] border-[#d8c8b6] text-[#2d1d14]"}`}
            >
              {activeBottomTab === "errors" ? (
                totalIssueCount === 0 ? (
                  <div className={`flex items-center justify-center gap-2 h-full text-[13.5px] tracking-tight font-medium ${isDark ? "text-gray-300" : "text-[#785c47]"}`}>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    <span>All electrical net rules verified. No floating pins or short circuits detected.</span>
                  </div>
                ) : (
                  <div className="space-y-2.5" style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {/* Critical Short Circuit Alert */}
                    {hasShortCircuit && (
                      <div className={`p-3 rounded-md border flex items-start gap-3 ${isDark ? "bg-red-950/30 border-red-800/60 text-red-200" : "bg-red-50 border-red-200 text-red-900"
                        }`} style={{ padding: "12px 16px", gap: "14px" }}>
                        <AlertOctagon className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[13px] tracking-tight text-red-600 dark:text-red-400">
                              CRITICAL HAZARD: Direct Short Circuit Detected!
                            </span>
                            <span className="px-1.5 py-0.5 text-[10px] font-bold rounded uppercase tracking-wider bg-red-600 text-white">
                              Emergency Halt
                            </span>
                          </div>
                          <p className="text-[12px] mt-1 leading-relaxed opacity-90">
                            A direct 0Ω low-impedance path connects power (+5V/VCC) directly to Ground (GND). Power output has been shut off to prevent simulated thermal burnout. Check all jumper wires connecting to power and ground rails.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Mapped Circuit Issues */}
                    {issues.map((issue, idx) => {
                      const isHazard = issue.type === "hazard";
                      const isWarning = issue.type === "warning";
                      return (
                        <div
                          key={issue.id || `issue-${idx}`}
                          className={`p-2.5 rounded-md border flex items-start gap-3 transition ${isHazard
                            ? isDark
                              ? "bg-red-950/20 border-red-800/40 text-red-200"
                              : "bg-red-50/80 border-red-200 text-red-900"
                            : isWarning
                              ? isDark
                                ? "bg-amber-950/20 border-amber-800/40 text-amber-200"
                                : "bg-amber-50/80 border-amber-200 text-amber-900"
                              : isDark
                                ? "bg-sky-950/20 border-sky-800/40 text-sky-200"
                                : "bg-sky-50/80 border-sky-200 text-sky-900"
                            }`}
                          style={{ padding: "10px 16px", gap: "14px" }}
                        >
                          {isHazard ? (
                            <AlertOctagon className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                          ) : isWarning ? (
                            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                          ) : (
                            <Info className="w-4 h-4 text-sky-500 flex-shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2" style={{ gap: "12px" }}>
                              <span className="font-semibold text-[12.5px] tracking-tight">
                                {issue.title}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${isHazard
                                  ? "bg-red-500/20 text-red-600 dark:text-red-400"
                                  : isWarning
                                    ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                    : "bg-sky-500/20 text-sky-700 dark:text-sky-300"
                                  }`}
                              >
                                {issue.type}
                              </span>
                            </div>
                            <p className="text-[12px] mt-0.5 leading-snug opacity-85">
                              {issue.message}
                            </p>
                            {issue.componentIds && issue.componentIds.length > 0 && (
                              <div className="flex items-center gap-2 mt-2 flex-wrap">
                                <span className="text-[11px] opacity-70">Affected components:</span>
                                {issue.componentIds.map((compId) => {
                                  const comp = components.find((c) => c.id === compId);
                                  const compName = comp ? comp.name : compId;
                                  return (
                                    <button
                                      key={compId}
                                      type="button"
                                      onClick={() => {
                                        if (comp) {
                                          onSelectComponent(comp);
                                        }
                                      }}
                                      className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border transition cursor-pointer ${isDark
                                        ? "bg-black/30 border-white/10 hover:border-white/30 text-gray-200"
                                        : "bg-white/60 border-black/10 hover:border-black/30 text-[#2d1d14]"
                                        }`}
                                      title={`Click to select ${compName}`}
                                    >
                                      <Crosshair className="w-3 h-3 opacity-70" />
                                      <span>{compName}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                (() => {
                  const serif = 'Georgia, "Iowan Old Style", "Palatino Linotype", Palatino, serif';
                  const ink = isDark ? "#e8e0d2" : "#2d1d14";
                  const muted = isDark ? "#a89d8c" : "#785c47";
                  const accent = isDark ? "#d9a86c" : "#8a3114";
                  const rule = isDark ? "#3a342b" : "#d9c9ae";
                  return (
                    <div
                      style={{
                        position: "relative",
                        maxWidth: "820px",
                        margin: "0 auto",
                        padding: "20px 30px 16px 52px",
                        background: isDark ? "#1f1c17" : "#fbf5e6",
                        border: `1px solid ${isDark ? "#38322a" : "#d9c9ae"}`,
                        borderRadius: "4px 10px 10px 4px",
                        boxShadow: isDark
                          ? "0 6px 18px rgba(0,0,0,0.45), inset 0 0 40px rgba(0,0,0,0.25)"
                          : "0 6px 18px rgba(67,38,22,0.14), inset 0 0 40px rgba(180,140,80,0.10)",
                        fontFamily: serif,
                        color: ink,
                      }}
                    >
                      {/* Book spine / binding */}
                      <div
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          top: 0,
                          bottom: 0,
                          left: 0,
                          width: "30px",
                          borderRadius: "4px 0 0 4px",
                          background: isDark
                            ? "linear-gradient(90deg, #0f0d0a 0%, #2a251d 55%, #1f1c17 100%)"
                            : "linear-gradient(90deg, #c9b48f 0%, #e6d6b5 55%, #fbf5e6 100%)",
                          borderRight: `1px solid ${rule}`,
                        }}
                      />
                      {/* Margin line */}
                      <div
                        aria-hidden="true"
                        style={{ position: "absolute", top: 0, bottom: 0, left: "44px", width: "1px", background: isDark ? "#5a2f26" : "#e3a79a", opacity: 0.7 }}
                      />

                      {/* Page heading */}
                      <div style={{ textAlign: "center", paddingBottom: "10px", marginBottom: "4px", borderBottom: `2px double ${rule}` }}>
                        <div style={{ fontSize: "9.5px", letterSpacing: ".22em", textTransform: "uppercase", color: muted }}>
                          Astronia Build Manual
                        </div>
                        <div style={{ fontSize: "17px", fontWeight: 700, marginTop: "3px", letterSpacing: ".01em" }}>
                          Assembly Guide
                        </div>
                        <div style={{ fontSize: "10.5px", fontStyle: "italic", color: muted, marginTop: "3px" }}>
                          {components.length} component{components.length === 1 ? "" : "s"} on the canvas &middot; {assemblySteps.length} step{assemblySteps.length === 1 ? "" : "s"}
                        </div>
                      </div>

                      {/* Steps, one below another */}
                      <div>
                        {assemblySteps.map((step, sIdx) => {
                          const targetComp = step.componentId
                            ? components.find((c) => c.id === step.componentId) ?? null
                            : null;
                          return (
                            <div
                              key={sIdx}
                              style={{
                                padding: "10px 0",
                                borderBottom: sIdx === assemblySteps.length - 1 ? "none" : `1px dashed ${rule}`,
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
                                <span style={{ fontSize: "9.5px", fontWeight: 700, letterSpacing: ".16em", textTransform: "uppercase", color: accent, whiteSpace: "nowrap" }}>
                                  Step {sIdx + 1}
                                </span>
                                {targetComp ? (
                                  <button
                                    type="button"
                                    onClick={() => onSelectComponent(targetComp)}
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 700,
                                      lineHeight: 1.35,
                                      background: "transparent",
                                      border: "none",
                                      padding: 0,
                                      color: "inherit",
                                      cursor: "pointer",
                                      textDecoration: "underline",
                                      textDecorationColor: rule,
                                      textUnderlineOffset: "3px",
                                    }}
                                  >
                                    {step.title}
                                  </button>
                                ) : (
                                  <span style={{ fontSize: "13px", fontWeight: 700, lineHeight: 1.35 }}>
                                    {step.title}
                                  </span>
                                )}
                                {step.status === "mismatch" && (
                                  <span style={{
                                    fontSize: "9px",
                                    fontWeight: 700,
                                    letterSpacing: ".08em",
                                    textTransform: "uppercase",
                                    padding: "1px 6px",
                                    borderRadius: "4px",
                                    border: `1px solid ${isDark ? "rgba(248,113,113,0.45)" : "rgba(185,28,28,0.35)"}`,
                                    color: isDark ? "#fca5a5" : "#991b1b",
                                    background: isDark ? "rgba(127,29,29,0.25)" : "rgba(254,226,226,0.7)",
                                  }}>
                                    Pin Mismatch
                                  </span>
                                )}
                                {step.status === "matched" && step.pinSuggestions && step.pinSuggestions.length > 0 && (
                                  <span style={{
                                    fontSize: "9px",
                                    fontWeight: 700,
                                    letterSpacing: ".08em",
                                    textTransform: "uppercase",
                                    padding: "1px 6px",
                                    borderRadius: "4px",
                                    border: `1px solid ${isDark ? "rgba(74,222,128,0.4)" : "rgba(21,128,61,0.3)"}`,
                                    color: isDark ? "#86efac" : "#166534",
                                    background: isDark ? "rgba(20,83,45,0.25)" : "rgba(220,252,231,0.75)",
                                  }}>
                                    Wired
                                  </span>
                                )}
                              </div>
                              <p style={{ margin: "4px 0 0", fontSize: "11.5px", lineHeight: 1.65, color: isDark ? "#cfc5b4" : "#4a3626" }}>
                                {step.detail}
                              </p>
                              {step.pinSuggestions && step.pinSuggestions.length > 0 && (
                                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
                                  {step.pinSuggestions.map((pin) => {
                                    const targetDisplay =
                                      pin.suggestedTarget === "A4" && pin.componentPin === "sda"
                                        ? "SDA (A4)"
                                        : pin.suggestedTarget === "A5" && pin.componentPin === "scl"
                                          ? "SCL (A5)"
                                          : pin.suggestedTarget;
                                    const borderColor =
                                      pin.status === "matched"
                                        ? isDark ? "rgba(74,222,128,0.4)" : "rgba(21,128,61,0.35)"
                                        : pin.status === "mismatch"
                                          ? isDark ? "rgba(248,113,113,0.45)" : "rgba(185,28,28,0.4)"
                                          : rule;
                                    const textColor =
                                      pin.status === "matched"
                                        ? isDark ? "#86efac" : "#166534"
                                        : pin.status === "mismatch"
                                          ? isDark ? "#fca5a5" : "#991b1b"
                                          : isDark ? "#e2d9c8" : "#3a2819";
                                    return (
                                      <span
                                        key={pin.componentPin}
                                        title={pin.reason}
                                        style={{
                                          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
                                          fontSize: "10px",
                                          padding: "2px 7px",
                                          borderRadius: "4px",
                                          border: `1px solid ${borderColor}`,
                                          color: textColor,
                                          background: isDark ? "rgba(0,0,0,0.22)" : "rgba(255,255,255,0.45)",
                                        }}
                                      >
                                        {pin.componentPinLabel}:{" "}
                                        {pin.status === "matched"
                                          ? `${pin.actualTarget} OK`
                                          : pin.status === "mismatch"
                                            ? `${pin.actualTarget} -> move to ${targetDisplay}`
                                            : `wire to ${targetDisplay}`}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Page footer */}
                      <div style={{ textAlign: "center", marginTop: "6px", paddingTop: "8px", borderTop: `1px solid ${rule}`, fontSize: "10px", fontStyle: "italic", color: muted }}>
                        &mdash; end of assembly notes &mdash;
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          )}
        </div>

      </main>

      {isRightPanelOpen && (
        <>
          {/* Draggable Divider for AI Assistant Panel */}
          <div
            onPointerDown={handleRightResizeStart}
            className={`w-1.5 h-full cursor-col-resize transition-colors relative z-40 flex-shrink-0 select-none flex items-center justify-center group ${isDark
              ? "bg-[#181818] border-l border-[#2a2a2a] hover:bg-[#2a2a2a] active:bg-[#333333]"
              : "bg-[#dfcebc] border-l border-[#cfbea9] hover:bg-[#c9b7a4] active:bg-[#967d67]"
              }`}
            aria-label="Drag sideways to resize Properties panel"
          >
            <div className={`w-0.5 h-7 rounded-sm transition-all ${isDark
              ? "bg-[#2a2a2a] group-hover:bg-[#444444] group-hover:h-12"
              : "bg-[#baa692] group-hover:bg-[#705642] group-hover:h-12"
              }`} />
          </div>

          {/* =========================================================
              RIGHT SIDEBAR: CONFIGURATION PANEL
              (Airy floating card layout in Walnut Brown & Beige)
          ========================================================= */}
          <div
            data-tour="design-properties"
            style={{ width: `${rightPanelWidth}px`, minWidth: 0 }}
            className="h-full min-w-0 flex-shrink-0 overflow-hidden"
          >
            <ComponentInspector
              selectedComponent={selectedComponent}
              onPropertyChange={onPropertyChange}
              onDeleteComponent={onDeleteComponent}
              isDark={isDark}
              buttonStates={_buttonStates}
              onButtonToggle={onButtonToggle}
              onClose={() => onSelectComponent(null)}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default React.memo(DesignWorkspace);