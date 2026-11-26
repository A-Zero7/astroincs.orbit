import React from "react";
import type { CircuitComponent } from "../../core/types/circuit";
import { astronicsAlpha, type AlphaPin } from "../../core/components/alpha";
import astronicsAlphaBoardPng from "../../assets/astronics-alpha-board.png";

interface AstronicsBoardProps {
  component: CircuitComponent;
  selectedPinId?: string | null | undefined;
  onPinClick: (event: React.MouseEvent, componentId: string, pinId: string) => void;
  onResetClick?: (() => void) | undefined;
  registerPinRef?: ((key: string, el: HTMLElement | null) => void) | undefined;
  ledStates?: {
    led1?: boolean | undefined;
    led2?: boolean | undefined;
    led3?: boolean | undefined;
  } | undefined;
  isUploading?: boolean | undefined;
  showPinLabels?: boolean | undefined;
  highlightPowerRails?: boolean | undefined;
  isDragging?: boolean | undefined;
}

export default function AstronicsBoard({
  component,
  selectedPinId,
  onPinClick,
  onResetClick,
  registerPinRef,
  ledStates = { led1: false, led2: true, led3: false },
  isUploading = false,
  highlightPowerRails = true,
  isDragging = false,
}: AstronicsBoardProps) {
  const getPinKey = (pinId: string) => `${component.id}:${pinId}`;

  const isLed1Active = isUploading || Boolean(ledStates?.led1);
  const isLed2Active = Boolean(ledStates?.led2);
  const isLed3Active = isUploading || Boolean(ledStates?.led3);

  return (
    <div className="orbit-astronics-board-wrapper" style={{ pointerEvents: "none", width: "100%", height: "100%" }}>
      <svg
        className="orbit-astronics-board-svg"
        viewBox="0 0 572 498"
        width="100%"
        height="100%"
        xmlns="http://www.w3.org/2000/svg"
        shapeRendering="geometricPrecision"
        textRendering="geometricPrecision"
        style={{ pointerEvents: "none" }}
      >
        <defs>
          {/* Subtle LED Glow Filters without bloom */}
          <radialGradient id="amberHotspot" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="1" />
            <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#d97706" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="greenHotspot" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#bbf7d0" stopOpacity="1" />
            <stop offset="60%" stopColor="#22c55e" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#15803d" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="blueHotspot" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="1" />
            <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* =========================================================
            1. PIXEL-ACCURATE ASTRONICS ALPHA 2D BOARD ARTWORK (ULTRA HD 6X)
        ========================================================= */}
        <image
          href={astronicsAlphaBoardPng}
          x="0"
          y="0"
          width="572"
          height="498"
          preserveAspectRatio="none"
          style={{
            pointerEvents: "all",
            cursor: isDragging ? "grabbing" : "grab",
            imageRendering: "-webkit-optimize-contrast",
          }}
        />

        {/* =========================================================
            2. INTERACTIVE RESET BUTTON (at x=111.3, y=154.9)
        ========================================================= */}
        <circle
          cx="111.3"
          cy="154.9"
          r="14"
          fill="transparent"
          style={{ cursor: "pointer", pointerEvents: "all" }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onResetClick?.();
          }}
          aria-label="Reset MCU"
        />

        {/* =========================================================
            3. DYNAMIC ONBOARD STATUS LED OVERLAYS
        ========================================================= */}
        {/* LED: User / D13 Status LED (L) at (302.4, 137.1) */}
        {isLed1Active && (
          <g style={{ pointerEvents: "none" }}>
            <circle cx="302.4" cy="137.1" r="5" fill="url(#amberHotspot)" />
            <circle cx="302.4" cy="137.1" r="1.5" fill="#fef08a" />
          </g>
        )}

        {/* LED: Power Status LED (ON) at (302.1, 165.7) */}
        {isLed2Active && (
          <g style={{ pointerEvents: "none" }}>
            <circle cx="302.1" cy="165.7" r="5" fill="url(#greenHotspot)" />
            <circle cx="302.1" cy="165.7" r="1.5" fill="#bbf7d0" />
          </g>
        )}

        {/* LED: Serial RX Status LED (RX) at (332.0, 135.1) */}
        {isLed3Active && (
          <g style={{ pointerEvents: "none" }}>
            <circle cx="332.0" cy="135.1" r="5" fill="url(#blueHotspot)" />
            <circle cx="332.0" cy="135.1" r="1.5" fill="#bae6fd" />
          </g>
        )}

        {/* =========================================================
            4. POWER RAIL HIGHLIGHT GLOW (OPTIONAL)
        ========================================================= */}
        {highlightPowerRails && (
          <g className="orbit-power-rail-glow" style={{ pointerEvents: "none" }}>
            <rect x="190" y="344.5" width="96" height="14" rx="2" fill="#ef4444" fillOpacity="0.16" />
            <rect x="190" y="364.2" width="96" height="14" rx="2" fill="#3b82f6" fillOpacity="0.16" />
            <rect x="190" y="383.8" width="96" height="14" rx="2" fill="#f97316" fillOpacity="0.16" />
          </g>
        )}

        {/* =========================================================
            5. INTERACTIVE CLICKABLE PIN SOCKETS
        ========================================================= */}
        {astronicsAlpha.pins.map((pin: AlphaPin) => {
          if (pin.x === undefined || pin.y === undefined) return null;
          if (pin.headerGroup === "onboard" || pin.headerGroup === "icsp" || pin.disabled) return null;

          const isSelected = selectedPinId === pin.id;
          const pinKey = getPinKey(pin.id);

          return (
            <g
              key={pin.id}
              className="orbit-pin-socket-group orbit-pin"
              data-pin-id={pin.id}
              transform={`translate(${pin.x}, ${pin.y})`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onPinClick(e, component.id, pin.id);
              }}
              style={{ cursor: "crosshair", pointerEvents: "all" }}
              aria-label={`${pin.label} (${pin.id})${pin.description ? ` — ${pin.description}` : ""}`}
            >
              {/* Invisible touch/click hit area */}
              <circle cx="0" cy="0" r="9.5" fill="transparent" />

              {/* Pin Selection Highlight Ring */}
              {isSelected && (
                <circle
                  cx="0"
                  cy="0"
                  r="7.5"
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2"
                  className="orbit-pin-selected-glow"
                />
              )}

              {/* Invisible DOM anchor node for SVG wire line calculation */}
              <foreignObject x="-6" y="-6" width="12" height="12" pointerEvents="none">
                <div
                  ref={(elem) => {
                    registerPinRef?.(pinKey, elem);
                    if (/^D\d+$/.test(pin.id)) {
                      registerPinRef?.(getPinKey(pin.id.slice(1)), elem);
                    }
                    if (pin.id === "GND_BOT" || pin.id === "GND_TOP") {
                      registerPinRef?.(getPinKey("GND"), elem);
                    }
                    if (pin.id === "3V3") {
                      registerPinRef?.(getPinKey("3.3V"), elem);
                    }
                  }}
                  id={`pin-${pinKey}`}
                  style={{ width: "12px", height: "12px" }}
                />
              </foreignObject>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
