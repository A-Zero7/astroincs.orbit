import React from "react";

export interface ComponentSymbolProps {
  type: string;
  isDark?: boolean;
  className?: string;
  color?: string;
}

export const renderComponentSymbol = (
  rawType: string,
  isDark = false,
  className = "w-6 h-6 flex-shrink-0",
  customColor?: string
): React.ReactElement => {
  const color = customColor || (isDark ? "#54a58e" : "#432616");
  const fillBg = customColor
    ? "rgba(250, 245, 238, 0.12)"
    : isDark
      ? "rgba(84, 165, 142, 0.12)"
      : "rgba(67, 38, 22, 0.06)";
  const fillHighlight = customColor
    ? "rgba(250, 245, 238, 0.22)"
    : isDark
      ? "rgba(84, 165, 142, 0.22)"
      : "rgba(67, 38, 22, 0.18)";

  const normalized = (rawType || "").toLowerCase().trim();

  switch (normalized) {
    case "alpha":
    case "astronics-alpha":
    case "astronia-alpha":
    case "mcu":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <g transform="rotate(90 32 32)">
            <polygon
              points="32,6 55,19.3 55,44.7 32,58 9,44.7 9,19.3"
              fill={fillBg}
              stroke={color}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <rect
              x="22"
              y="20"
              width="20"
              height="24"
              rx="2"
              fill={fillHighlight}
              stroke={color}
              strokeWidth="1.8"
            />
            <path d="M28 20 A4 4 0 0 0 36 20" fill="transparent" stroke={color} strokeWidth="1.5" />
            <line x1="13" y1="26" x2="22" y2="26" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="11" y1="32" x2="22" y2="32" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="13" y1="38" x2="22" y2="38" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="26" x2="51" y2="26" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="32" x2="53" y2="32" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="42" y1="38" x2="51" y2="38" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="32" y1="11" x2="32" y2="17" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="32" y1="47" x2="32" y2="53" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <text
            x="32"
            y="32"
            fill={color}
            fontSize="6"
            fontFamily="monospace"
            fontWeight="800"
            textAnchor="middle"
            dominantBaseline="central"
            letterSpacing="0.5"
          >
            MCU
          </text>
        </svg>
      );

    case "breadboard":
    case "half-breadboard":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="10" y="14" width="44" height="36" rx="3" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <line x1="14" y1="18" x2="50" y2="18" stroke={color} strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="14" y1="46" x2="50" y2="46" stroke={color} strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="3 2" />
          <line x1="14" y1="32" x2="50" y2="32" stroke={color} strokeOpacity="0.35" strokeWidth="1.8" />
          <circle cx="20" cy="25" r="1.5" fill={color} />
          <circle cx="28" cy="25" r="1.5" fill={color} />
          <circle cx="36" cy="25" r="1.5" fill={color} />
          <circle cx="44" cy="25" r="1.5" fill={color} />
          <circle cx="20" cy="39" r="1.5" fill={color} />
          <circle cx="28" cy="39" r="1.5" fill={color} />
          <circle cx="36" cy="39" r="1.5" fill={color} />
          <circle cx="44" cy="39" r="1.5" fill={color} />
        </svg>
      );

    case "battery":
    case "battery-9v":
    case "coin-cell":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="42" y1="32" x2="56" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="22" y1="18" x2="22" y2="46" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="28" y1="24" x2="28" y2="40" stroke={color} strokeWidth="3.6" strokeLinecap="round" />
          <line x1="36" y1="18" x2="36" y2="46" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="42" y1="24" x2="42" y2="40" stroke={color} strokeWidth="3.6" strokeLinecap="round" />
          <text x="14" y="24" fill={color} fontSize="11" fontWeight="bold">+</text>
          <text x="47" y="24" fill={color} strokeOpacity="0.7" fontSize="11" fontWeight="bold">-</text>
        </svg>
      );

    case "resistor":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke={color} strokeWidth="2.4" />
          <line x1="48" y1="32" x2="58" y2="32" stroke={color} strokeWidth="2.4" />
          <path d="M16 32 L20 22 L24 42 L28 22 L32 42 L36 22 L40 42 L44 22 L48 32" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "pot":
    case "potentiometer":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="16" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="48" y1="32" x2="56" y2="32" stroke={color} strokeWidth="2.2" />
          <path d="M16 32 L20 25 L24 39 L28 25 L32 39 L36 25 L40 39 L44 25 L48 32" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="32" y1="12" x2="32" y2="28" stroke={color} strokeWidth="2.2" />
          <polygon points="32,29 28,22 36,22" fill={color} />
          <circle cx="32" cy="10" r="2.6" fill={color} />
        </svg>
      );

    case "cap":
    case "capacitor":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="26" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="38" y1="32" x2="56" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="26" y1="18" x2="26" y2="46" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M38 18 Q32 32 38 46" stroke={color} strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <text x="17" y="24" fill={color} fontSize="11" fontWeight="bold">+</text>
        </svg>
      );

    case "diode":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="40" y1="32" x2="56" y2="32" stroke={color} strokeWidth="2.2" />
          <polygon points="24,18 24,46 40,32" fill={fillHighlight} stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="40" y1="16" x2="40" y2="48" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case "npn":
    case "transistor-npn":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="18" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <line x1="8" y1="32" x2="24" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="24" y1="20" x2="24" y2="44" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="24" y1="26" x2="42" y2="16" stroke={color} strokeWidth="2.2" />
          <line x1="42" y1="16" x2="42" y2="8" stroke={color} strokeWidth="2.2" />
          <line x1="24" y1="38" x2="42" y2="48" stroke={color} strokeWidth="2.2" />
          <line x1="42" y1="48" x2="42" y2="56" stroke={color} strokeWidth="2.2" />
          <polygon points="34,44 42,48 40,40" fill={color} />
        </svg>
      );

    case "button":
    case "push-button":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="36" x2="22" y2="36" stroke={color} strokeWidth="2.2" />
          <line x1="42" y1="36" x2="56" y2="36" stroke={color} strokeWidth="2.2" />
          <circle cx="22" cy="36" r="3" fill="transparent" stroke={color} strokeWidth="2" />
          <circle cx="42" cy="36" r="3" fill="transparent" stroke={color} strokeWidth="2" />
          <line x1="18" y1="26" x2="46" y2="26" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <line x1="32" y1="14" x2="32" y2="26" stroke={color} strokeWidth="2.2" />
          <rect x="24" y="10" width="16" height="4" rx="1" fill={color} />
        </svg>
      );

    case "switch":
    case "slide-switch":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="22" y2="32" stroke={color} strokeWidth="2.2" />
          <circle cx="22" cy="32" r="3" fill="transparent" stroke={color} strokeWidth="2" />
          <circle cx="44" cy="22" r="3" fill="transparent" stroke={color} strokeWidth="2" />
          <circle cx="44" cy="42" r="3" fill="transparent" stroke={color} strokeWidth="2" />
          <line x1="47" y1="22" x2="56" y2="22" stroke={color} strokeWidth="2.2" />
          <line x1="47" y1="42" x2="56" y2="42" stroke={color} strokeWidth="2.2" />
          <line x1="24" y1="31" x2="42" y2="24" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );

    case "keypad":
    case "keypad-4x4":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="12" y="12" width="40" height="40" rx="4" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <circle cx="22" cy="22" r="2" fill={color} />
          <circle cx="32" cy="22" r="2" fill={color} />
          <circle cx="42" cy="22" r="2" fill={color} />
          <circle cx="22" cy="32" r="2" fill={color} />
          <circle cx="32" cy="32" r="2" fill={color} />
          <circle cx="42" cy="32" r="2" fill={color} />
          <circle cx="22" cy="42" r="2" fill={color} />
          <circle cx="32" cy="42" r="2" fill={color} />
          <circle cx="42" cy="42" r="2" fill={color} />
        </svg>
      );

    case "ldr":
    case "photoresistor":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="6" y1="32" x2="16" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="48" y1="32" x2="58" y2="32" stroke={color} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="16" stroke={color} strokeWidth="1.8" strokeDasharray="38 4" fill={fillBg} />
          <path d="M16 32 L20 26 L24 38 L28 26 L32 38 L36 26 L40 38 L44 26 L48 32" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18 12 L26 20 M26 20 L21 20 M26 20 L26 15" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M26 8 L34 16 M34 16 L29 16 M34 16 L34 11" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "dht11":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="16" y="12" width="32" height="38" rx="3" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <line x1="22" y1="18" x2="42" y2="18" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="22" y1="23" x2="42" y2="23" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="22" y1="28" x2="42" y2="28" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M32 34 C30 38 27 40 27 43 A5 5 0 0 0 37 43 C37 40 34 38 32 34 Z" fill={fillHighlight} stroke={color} strokeWidth="1.8" />
          <line x1="22" y1="50" x2="22" y2="56" stroke={color} strokeWidth="2.2" />
          <line x1="28" y1="50" x2="28" y2="56" stroke={color} strokeWidth="2.2" />
          <line x1="36" y1="50" x2="36" y2="56" stroke={color} strokeWidth="2.2" />
          <line x1="42" y1="50" x2="42" y2="56" stroke={color} strokeWidth="2.2" />
        </svg>
      );

    case "sonar":
    case "ultrasonic":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="10" y="22" width="44" height="24" rx="3" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <circle cx="22" cy="34" r="7" stroke={color} strokeWidth="2" fill={fillHighlight} />
          <circle cx="22" cy="34" r="2.8" fill={color} />
          <circle cx="42" cy="34" r="7" stroke={color} strokeWidth="2" fill={fillHighlight} />
          <circle cx="42" cy="34" r="2.8" fill={color} />
          <path d="M15 15 A12 12 0 0 1 29 15" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M35 15 A12 12 0 0 1 49 15" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="26" y1="46" x2="26" y2="54" stroke={color} strokeWidth="1.8" />
          <line x1="30" y1="46" x2="30" y2="54" stroke={color} strokeWidth="1.8" />
          <line x1="34" y1="46" x2="34" y2="54" stroke={color} strokeWidth="1.8" />
          <line x1="38" y1="46" x2="38" y2="54" stroke={color} strokeWidth="1.8" />
        </svg>
      );

    case "pir":
    case "pir-sensor":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="12" y="36" width="40" height="12" rx="2" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <path d="M20 36 A12 12 0 0 1 44 36 Z" fill={fillHighlight} stroke={color} strokeWidth="2.2" />
          <path d="M12 24 A24 24 0 0 1 52 24" stroke={color} strokeWidth="1.8" strokeDasharray="3 3" />
          <path d="M18 18 A18 18 0 0 1 46 18" stroke={color} strokeWidth="1.8" />
          <circle cx="32" cy="14" r="2.5" fill={color} />
          <line x1="24" y1="48" x2="24" y2="55" stroke={color} strokeWidth="2.2" />
          <line x1="32" y1="48" x2="32" y2="55" stroke={color} strokeWidth="2.2" />
          <line x1="40" y1="48" x2="40" y2="55" stroke={color} strokeWidth="2.2" />
        </svg>
      );

    case "led":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="8" y1="32" x2="24" y2="32" stroke={color} strokeWidth="2.4" />
          <line x1="40" y1="32" x2="56" y2="32" stroke={color} strokeWidth="2.4" />
          <polygon points="24,20 24,44 40,32" fill={fillHighlight} stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
          <line x1="40" y1="18" x2="40" y2="46" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M30 18 L38 10 M38 10 L33 10 M38 10 L38 15" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M38 22 L46 14 M46 14 L41 14 M46 14 L46 19" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "rgb":
    case "rgb-led":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <line x1="16" y1="46" x2="48" y2="46" stroke={color} strokeWidth="2.4" />
          <line x1="32" y1="46" x2="32" y2="56" stroke={color} strokeWidth="2.4" />
          <polygon points="16,34 16,46 22,40" fill={fillHighlight} stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="16" y1="18" x2="16" y2="34" stroke={color} strokeWidth="2" />
          <polygon points="28,34 28,46 34,40" fill={fillHighlight} stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="32" y1="18" x2="32" y2="34" stroke={color} strokeWidth="2" />
          <polygon points="40,34 40,46 46,40" fill={fillHighlight} stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="48" y1="18" x2="48" y2="34" stroke={color} strokeWidth="2" />
          <circle cx="16" cy="14" r="2.8" fill={color} />
          <circle cx="32" cy="14" r="2.8" fill={color} />
          <circle cx="48" cy="14" r="2.8" fill={color} />
        </svg>
      );

    case "buzzer":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <path d="M18 20 L28 20 L38 12 L38 52 L28 44 L18 44 Z" fill={fillBg} stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M44 24 A12 12 0 0 1 44 40" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M50 18 A20 20 0 0 1 50 46" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="8" y1="26" x2="18" y2="26" stroke={color} strokeWidth="2.2" />
          <line x1="8" y1="38" x2="18" y2="38" stroke={color} strokeWidth="2.2" />
        </svg>
      );

    case "servo":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="18" y="24" width="28" height="26" rx="2" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <rect x="12" y="28" width="6" height="4" fill={fillBg} stroke={color} strokeWidth="1.8" />
          <rect x="46" y="28" width="6" height="4" fill={fillBg} stroke={color} strokeWidth="1.8" />
          <circle cx="28" cy="20" r="5" fill={fillHighlight} stroke={color} strokeWidth="2.2" />
          <path d="M20 20 L48 12" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="28" cy="20" r="2.2" fill={color} />
          <circle cx="46" cy="12.5" r="1.8" fill={color} />
          <path d="M40 28 A12 12 0 0 1 48 20" stroke={color} strokeWidth="1.6" strokeDasharray="2 2" />
        </svg>
      );

    case "motor":
    case "dc-motor":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="16" stroke={color} strokeWidth="2.4" fill={fillBg} />
          <text x="32" y="38" fill={color} fontSize="16" fontFamily="sans-serif" fontWeight="800" textAnchor="middle">M</text>
          <rect x="10" y="28" width="6" height="8" fill={color} />
          <rect x="48" y="28" width="6" height="8" fill={color} />
          <line x1="4" y1="32" x2="10" y2="32" stroke={color} strokeWidth="2.2" />
          <line x1="54" y1="32" x2="60" y2="32" stroke={color} strokeWidth="2.2" />
          <text x="14" y="22" fill={color} fontSize="10" fontWeight="bold">+</text>
          <text x="47" y="22" fill={color} strokeOpacity="0.7" fontSize="10" fontWeight="bold">-</text>
        </svg>
      );

    case "lcd":
    case "lcd-16x2":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="6" y="18" width="52" height="28" rx="2" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <rect x="12" y="22" width="40" height="20" fill={fillHighlight} stroke={color} strokeOpacity="0.5" strokeWidth="1.2" />
          <line x1="15" y1="27" x2="49" y2="27" stroke={color} strokeWidth="2.5" strokeDasharray="3 1.5" />
          <line x1="15" y1="35" x2="49" y2="35" stroke={color} strokeWidth="2.5" strokeDasharray="3 1.5" />
        </svg>
      );

    case "oled":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="10" y="14" width="44" height="36" rx="2" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <rect x="14" y="18" width="36" height="24" fill={fillHighlight} stroke={color} strokeOpacity="0.5" strokeWidth="1.2" />
          <path d="M16 30 Q20 22 25 30 T34 30 T43 30 T48 30" stroke={color} strokeWidth="2" fill="none" />
          <line x1="16" y1="22" x2="32" y2="22" stroke={color} strokeWidth="1.5" />
          <line x1="22" y1="50" x2="22" y2="56" stroke={color} strokeWidth="1.8" />
          <line x1="28" y1="50" x2="28" y2="56" stroke={color} strokeWidth="1.8" />
          <line x1="36" y1="50" x2="36" y2="56" stroke={color} strokeWidth="1.8" />
          <line x1="42" y1="50" x2="42" y2="56" stroke={color} strokeWidth="1.8" />
        </svg>
      );

    case "tm1637":
    case "7-segment":
    case "seven-segment":
    case "3642bh":
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="6" y="18" width="46" height="28" rx="2.5" fill={fillBg} stroke={color} strokeWidth="2.2" />
          <rect x="11" y="22" width="36" height="20" rx="1" fill={fillHighlight} stroke={color} strokeOpacity="0.55" strokeWidth="1.2" />
          <text
            x="29"
            y="35"
            fill={color}
            fontSize="11.5"
            fontFamily="monospace"
            fontWeight="800"
            textAnchor="middle"
            letterSpacing="0.5"
          >
            88:88
          </text>
          <line x1="52" y1="23" x2="59" y2="23" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="52" y1="29" x2="59" y2="29" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="52" y1="35" x2="59" y2="35" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="52" y1="41" x2="59" y2="41" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <rect x="16" y="16" width="32" height="32" rx="4" stroke={color} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="6" fill={color} />
        </svg>
      );
  }
};

