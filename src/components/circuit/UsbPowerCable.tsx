import { useState, useEffect, useRef } from "react";
import type { CircuitComponent } from "../../core/types/circuit";
import { cinematicAudio } from "../../core/audio/cinematicLaunchAudio";

interface UsbPowerCableProps {
  board: CircuitComponent;
  isSimulating: boolean;
  onToggleSimulating?: (() => void) | undefined;
}

/**
 * High-fidelity USB Type-B Power Cable & Connector Plug.
 * Automatically docks into the Astronics Alpha board's USB port whenever
 * simulation runs ("Run"), delivering 5V DC power to the microcontroller.
 * Supports clicking the cable or plug in off-state to connect and start simulation.
 */
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export default function UsbPowerCable({
  board,
  isSimulating,
  onToggleSimulating,
}: UsbPowerCableProps) {
  const [showSpark, setShowSpark] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [retractDistance, setRetractDistance] = useState<number>(() =>
    isSimulating ? 0 : 115
  );

  const isInitialMount = useRef(true);
  const animFrameRef = useRef<number | null>(null);
  const currentRetractRef = useRef(isSimulating ? 0 : 115);

  useEffect(() => {
    currentRetractRef.current = retractDistance;
  }, [retractDistance]);

  // Synchronously animate retraction distance frame-by-frame via requestAnimationFrame
  // so the cable spline and the plug move in absolute 1:1 hardware sync without breaking
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    const startVal = currentRetractRef.current;
    const targetVal = isSimulating ? 0 : 115;

    if (isSimulating) {
      cinematicAudio.unlockOnUserInteraction();
      cinematicAudio.playUsbPlugIn();
      setShowSpark(true);
      const timer = setTimeout(() => setShowSpark(false), 550);

      // Insertion animation: ~380ms
      const duration = 380;
      const startTime = performance.now();

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const rawT = Math.min(1, elapsed / duration);
        const t = easeOutCubic(rawT);
        const current = startVal + (targetVal - startVal) * t;
        if (rawT < 1) {
          setRetractDistance(current);
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          setRetractDistance(targetVal);
          animFrameRef.current = null;
        }
      };
      animFrameRef.current = requestAnimationFrame(animate);

      return () => {
        clearTimeout(timer);
        if (animFrameRef.current !== null) {
          cancelAnimationFrame(animFrameRef.current);
        }
      };
    } else {
      cinematicAudio.unlockOnUserInteraction();
      cinematicAudio.playUsbUnplug();
      setShowSpark(false);

      // Smooth pull-out extraction: ~360ms
      const duration = 360;
      const startTime = performance.now();

      const animate = (now: number) => {
        const elapsed = now - startTime;
        const rawT = Math.min(1, elapsed / duration);
        const t = easeOutCubic(rawT);
        const current = startVal + (targetVal - startVal) * t;
        if (rawT < 1) {
          setRetractDistance(current);
          animFrameRef.current = requestAnimationFrame(animate);
        } else {
          setRetractDistance(targetVal);
          animFrameRef.current = null;
        }
      };
      animFrameRef.current = requestAnimationFrame(animate);

      return () => {
        if (animFrameRef.current !== null) {
          cancelAnimationFrame(animFrameRef.current);
        }
      };
    }
  }, [isSimulating]);

  const handleCableClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    cinematicAudio.unlockOnUserInteraction();
    onToggleSimulating?.();
  };

  // Dimensions & Coordinate mapping from AstronicsBoard (572x498 SVG -> 420x366 rendered)
  const scaleX = 420 / 572;
  const scaleY = 366 / 498;

  // Mouth of USB socket on the LEFT side of the white block (X=68, Y=46 in 572x498 coords)
  const localMouthX = 68 * scaleX;
  const localMouthY = 46 * scaleY;

  const boardCenterX = 210;
  const boardCenterY = 183;

  const rotDeg = board.rotation || 0;
  const rad = (rotDeg * Math.PI) / 180;

  // Rotate mouth around board center
  const relX = localMouthX - boardCenterX;
  const relY = localMouthY - boardCenterY;
  const rotMouthX = relX * Math.cos(rad) - relY * Math.sin(rad);
  const rotMouthY = relX * Math.sin(rad) + relY * Math.cos(rad);

  const mouthCanvasX = board.x + boardCenterX + rotMouthX;
  const mouthCanvasY = board.y + boardCenterY + rotMouthY;

  // Normal vector pointing OUT from the left side of USB socket (pointing LEFT towards incoming cable)
  const normalX = -Math.cos(rad);
  const normalY = -Math.sin(rad);

  // Effective retraction distance along normal vector when unplugged
  const plugRetractDistance = retractDistance;

  // Back of the plug's rubber strain relief boot in canvas coordinates
  // Plug body is ~80px long along the normal vector
  const bootCanvasX = mouthCanvasX + normalX * (plugRetractDistance + 80);
  const bootCanvasY = mouthCanvasY + normalY * (plugRetractDistance + 80);

  // Cable source anchor entering from the left side
  const cableSourceX = mouthCanvasX - 260;
  const cableSourceY = mouthCanvasY - 70;

  // Cubic bezier control points for natural left-side cable drape
  const control1X = cableSourceX + 110;
  const control1Y = cableSourceY + 15;
  const control2X = bootCanvasX + normalX * 60;
  const control2Y = bootCanvasY + normalY * 60;

  const cablePath = `M ${cableSourceX} ${cableSourceY} C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${bootCanvasX} ${bootCanvasY}`;

  return (
    <>
      <div
        id={`usb-power-assembly-${board.id}`}
        className="orbit-usb-power-assembly"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 4,
      }}
    >
      <svg
        className="orbit-usb-power-svg"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          overflow: "visible",
          pointerEvents: "none",
        }}
      >
        <defs>
          {/* Metallic gradient for USB connector shell */}
          <linearGradient id="usbPlugMetalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="25%" stopColor="#f8fafc" />
            <stop offset="50%" stopColor="#cbd5e1" />
            <stop offset="80%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>

          {/* Rubber grip dark gradient */}
          <linearGradient id="usbPlugGripGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="40%" stopColor="#334155" />
            <stop offset="70%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>

          {/* Glowing LED Green filter */}
          <filter id="usbPlugLedGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Contact spark flash filter */}
          <radialGradient id="usbContactSparkGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.85" />
            <stop offset="70%" stopColor="#22c55e" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* =========================================================
            1. FLEXIBLE USB CABLE (Deep Turquoise / Arduino Teal Cord)
        ========================================================= */}
        <g
          className="orbit-usb-cable-group"
          style={{ pointerEvents: "auto", cursor: "pointer" }}
          onClick={handleCableClick}
          onPointerDown={(e) => {
            if (e.button === 0) e.stopPropagation();
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Fat transparent hit boundary for effortless clicking anywhere along cord */}
          <path
            d={cablePath}
            fill="none"
            stroke="transparent"
            strokeWidth="32"
            style={{ cursor: "pointer" }}
          />

          {/* Cable Outer Ambient Drop Shadow */}
          <path
            d={cablePath}
            fill="none"
            stroke="rgba(0, 0, 0, 0.45)"
            strokeWidth="14"
            strokeLinecap="round"
            style={{
              filter: "blur(4px)",
              transform: "translate(0, 4px)",
            }}
          />

          {/* Cable Outer Protective Jacket (Signature teal-cyan #00878a) */}
          <path
            d={cablePath}
            fill="none"
            stroke="#00878a"
            strokeWidth="10"
            strokeLinecap="round"
          />

          {/* Subtle Secondary Dark Edge Contour */}
          <path
            d={cablePath}
            fill="none"
            stroke="#00575a"
            strokeWidth="7"
            strokeLinecap="round"
          />

          {/* Specular Light Highlight along cable crest */}
          <path
            d={cablePath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.42)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Active 5V DC Energy Flow Pulse (Visible while simulating) */}
          {isSimulating && (
            <path
              d={cablePath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="8 16"
              opacity="0.85"
              className="orbit-usb-energy-flow"
            />
          )}
        </g>

        {/* =========================================================
            2. USB TYPE-B CONNECTOR PLUG (Slides in / out of board port)
        ========================================================= */}
        <g
          className="orbit-usb-plug-anchor"
          transform={`translate(${mouthCanvasX}, ${mouthCanvasY}) rotate(${rotDeg - 90})`}
        >
          {/* Spring-like tactile slide-in animation group */}
          <g
            className="orbit-usb-plug-slider"
            style={{
              transform: `translate(0px, ${-retractDistance}px)`,
              pointerEvents: "auto",
              cursor: "pointer",
            }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onPointerDown={(e) => {
              if (e.button === 0) e.stopPropagation();
            }}
            onClick={handleCableClick}
          >
            {/* --- Strain Relief Rubber Boot (Segmented Ribs at tail) --- */}
            <g transform="translate(0, -56)">
              {/* Rib 3 (Top-most, narrowest collar) */}
              <rect x="-7.5" y="-24" width="15" height="7" rx="3.5" fill="#0f172a" stroke="#1e293b" strokeWidth="0.8" />
              {/* Rib 2 (Mid collar) */}
              <rect x="-10.5" y="-17" width="21" height="8" rx="3.5" fill="#1e293b" stroke="#334155" strokeWidth="0.8" />
              {/* Rib 1 (Base collar) */}
              <rect x="-14" y="-9" width="28" height="9" rx="3" fill="#1e293b" stroke="#334155" strokeWidth="0.8" />
            </g>

            {/* --- Molded Rubber Plug Body (Ergonomic Handle) --- */}
            <g transform="translate(0, -6)">
              {/* Plug Handle Shadow */}
              <rect x="-24" y="-52" width="48" height="52" rx="4" fill="rgba(0,0,0,0.3)" filter="blur(3px)" />

              {/* Main Ergonomic Grip Body */}
              <rect
                x="-23"
                y="-52"
                width="46"
                height="50"
                rx="4"
                fill="url(#usbPlugGripGrad)"
                stroke="#475569"
                strokeWidth="1.2"
              />

              {/* Side Grip Thumb Contours */}
              <path d="M -23,-36 C -21,-31 -21,-25 -23,-20" stroke="#0f172a" strokeWidth="2.5" fill="none" />
              <path d="M 23,-36 C 21,-31 21,-25 23,-20" stroke="#0f172a" strokeWidth="2.5" fill="none" />

              {/* Raised Tactile Grip Ribs (Top surface) */}
              <rect x="-16" y="-45" width="32" height="3" rx="1.5" fill="#0f172a" />
              <rect x="-16" y="-39" width="32" height="3" rx="1.5" fill="#0f172a" />
              <rect x="-16" y="-33" width="32" height="3" rx="1.5" fill="#0f172a" />

              {/* USB Trident Official Icon Silkscreen */}
              <g transform="translate(0, -18)" stroke="#94a3b8" strokeWidth="1.2" fill="#94a3b8">
                <line x1="0" y1="8" x2="0" y2="-6" />
                <circle cx="0" cy="8" r="1.8" />
                <polygon points="0,-9 -3,-4 3,-4" />
                {/* Left Branch */}
                <path d="M 0,2 C -4,0 -5,-2 -5,-4" fill="none" />
                <rect x="-6.5" y="-6.5" width="3" height="3" />
                {/* Right Branch */}
                <path d="M 0,0 C 4,-2 5,-4 5,-6" fill="none" />
                <circle cx="5" cy="-6" r="1.5" />
              </g>

              {/* Status Indicator LED (Glowing Emerald Green when 5V USB is active) */}
              <g transform="translate(15, -45)">
                <circle cx="0" cy="0" r="3.2" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />
                <circle
                  cx="0"
                  cy="0"
                  r="2.2"
                  fill={isSimulating ? "#22c55e" : "#064e3b"}
                  filter={isSimulating ? "url(#usbPlugLedGlow)" : undefined}
                />
                {isSimulating && <circle cx="0" cy="0" r="1" fill="#bbf7d0" />}
              </g>

              {/* Molded Front Collar Rim */}
              <rect x="-21" y="-4" width="42" height="4" rx="1" fill="#0f172a" stroke="#334155" strokeWidth="0.8" />
            </g>

            {/* --- Silver Nickel-Plated USB-B Male Neck --- */}
            {/* Enters board socket from y = -6 to y = +22 */}
            <g transform="translate(0, -6)">
              {/* Outer Nickel Metal Shell */}
              <path
                d="M -17,0 L -17,20 L 17,20 L 17,0 L 13,-4 L -13,-4 Z"
                fill="url(#usbPlugMetalGrad)"
                stroke="#64748b"
                strokeWidth="1"
              />

              {/* Metal Shell Split Seam */}
              <line x1="0" y1="-4" x2="0" y2="20" stroke="#475569" strokeWidth="0.75" />

              {/* Grounding Latch Detents (Side holes) */}
              <rect x="-14" y="6" width="3.5" height="6" rx="0.5" fill="#1e293b" />
              <rect x="10.5" y="6" width="3.5" height="6" rx="0.5" fill="#1e293b" />

              {/* Gold Plated Contact Pins (Visible when unplugged) */}
              {!isSimulating && (
                <g opacity="0.9">
                  <rect x="-7" y="10" width="2" height="7" rx="0.5" fill="#eab308" />
                  <rect x="-2.5" y="10" width="2" height="7" rx="0.5" fill="#eab308" />
                  <rect x="2" y="10" width="2" height="7" rx="0.5" fill="#eab308" />
                  <rect x="6.5" y="10" width="2" height="7" rx="0.5" fill="#eab308" />
                </g>
              )}
            </g>

            {/* --- Connection Spark Burst (Fires upon docking) --- */}
            {showSpark && (
              <circle
                cx="0"
                cy="0"
                r="24"
                fill="url(#usbContactSparkGrad)"
                className="orbit-usb-spark-burst"
                style={{ pointerEvents: "none" }}
              />
            )}
          </g>
        </g>
      </svg>
    </div>

    {/* Floating HUD Tooltip Overlay - Rendered in dedicated overlay layer (zIndex: 35) so it never hides under the board or wires */}
    {isHovered && (() => {
      const boxWidth = isSimulating ? 228 : 256;
      const boxHeight = 32;
      const plugDist = retractDistance + 45;
      const plugX = mouthCanvasX + normalX * plugDist;
      const plugY = mouthCanvasY + normalY * plugDist;

      // Position tooltip cleanly above the cable/plug body and guarantee it stays to the left of the board socket
      const rawBadgeX = plugX - boxWidth / 2;
      const badgeX = Math.min(rawBadgeX, mouthCanvasX - 20 - boxWidth);
      const badgeY = plugY - 54;

      const dotX = badgeX + 14;
      const textX = dotX + 13;
      const textY = badgeY + boxHeight / 2;

      return (
        <div
          className="orbit-usb-tooltip-layer"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            pointerEvents: "none",
            zIndex: 50,
          }}
        >
          <svg
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              overflow: "visible",
              pointerEvents: "none",
            }}
          >
            <g style={{ pointerEvents: "none" }}>
              <rect
                x={badgeX}
                y={badgeY}
                width={boxWidth}
                height={boxHeight}
                rx="6"
                fill="#0f1626"
                stroke={isSimulating ? "rgba(34, 197, 94, 0.7)" : "rgba(255, 255, 255, 0.16)"}
                strokeWidth="1.2"
                style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.55))" }}
              />
              <circle
                cx={dotX}
                cy={textY}
                r="4"
                fill={isSimulating ? "#22c55e" : "#64748b"}
              />
              <text
                x={textX}
                y={textY}
                dominantBaseline="central"
                fill="#f8fafc"
                fontSize="10"
                fontFamily="'Inter', -apple-system, BlinkMacSystemFont, sans-serif"
                fontWeight="600"
                letterSpacing="0.01em"
              >
                {isSimulating ? "USB 5.0V Active (Click to Disconnect)" : "USB Disconnected (Click to Connect & Run)"}
              </text>
            </g>
          </svg>
        </div>
      );
    })()}
  </>
  );
}
