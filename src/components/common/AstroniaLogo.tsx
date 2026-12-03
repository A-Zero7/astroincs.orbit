import React from "react";
import { useOptionalTheme } from "../../core/theme/ThemeContext";

export interface OrbitBrandMarkProps {
  size?: number | undefined;
  accentColor?: string | undefined;
  className?: string | undefined;
}

/**
 * Shared animated ORBIT orbital mark (circular core, tilted elliptical ring,
 * and continuously orbiting orange satellite) used across Landing & Auth screens.
 */
export const OrbitBrandMark: React.FC<OrbitBrandMarkProps> = ({
  size = 20,
  accentColor = "var(--accent, #f97316)",
  className = "",
}) => {
  const orbitPath = "M 22.5,12 A 10.5,4 0 1,0 1.5,12 A 10.5,4 0 1,0 22.5,12 Z";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`orbit-brand-svg ${className}`.trim()}
    >
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="currentColor"
        strokeWidth="1.8"
        className="orbit-brand-core"
      />
      <g className="orbit-brand-ring-group">
        <path
          d={orbitPath}
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
        />
        <circle cx="0" cy="0" r="1.9" fill={accentColor}>
          <animateMotion
            dur="5s"
            repeatCount="indefinite"
            begin="-0.9s"
            path={orbitPath}
          />
        </circle>
      </g>
    </svg>
  );
};

export interface AstroniaLogoProps {
  size?: "sm" | "md" | "lg" | "xl" | number;
  showWordmark?: boolean;
  className?: string;
  variant?: "light" | "dark" | "auto";
  wordmarkClassName?: string;
  subtitle?: string;
  onClick?: () => void;
}

export const AstroniaLogo: React.FC<AstroniaLogoProps> = ({
  size = "md",
  showWordmark = true,
  className = "",
  variant = "auto",
  wordmarkClassName = "",
  subtitle,
  onClick,
}) => {
  const theme = useOptionalTheme();
  const isDark = theme?.isDark ?? false;
  const effectiveIsDark =
    variant === "dark" ? true : variant === "light" ? false : isDark;

  // Dimension mapping
  let logoHeight = 26;

  if (typeof size === "number") {
    logoHeight = size;
  } else {
    switch (size) {
      case "sm":
        logoHeight = 22;
        break;
      case "md":
        logoHeight = 28;
        break;
      case "lg":
        logoHeight = 36;
        break;
      case "xl":
        logoHeight = 48;
        break;
    }
  }

  const markSrc = effectiveIsDark
    ? "/assets/orbit-logo-mark-dark.png"
    : "/assets/orbit-logo-mark-light.png";

  const wordmarkFontSize =
    size === "sm" ? 15 : Math.max(15, Math.round(logoHeight * 0.65));

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-[9px] select-none ${
        onClick ? "cursor-pointer hover:opacity-85" : ""
      } ${className}`}
      style={{ userSelect: "none" }}
    >
      <img
        src={markSrc}
        alt="Astronics"
        className="object-contain pointer-events-none select-none"
        style={{
          height: `${logoHeight}px`,
          width: "auto",
          maxWidth: "none",
          display: "block",
        }}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
      />
      {(showWordmark || subtitle) && (
        <div className="flex flex-col justify-center leading-none">
          {showWordmark && (
            <span
              className={`select-none leading-none ${
                effectiveIsDark ? "text-white" : "text-[#2d1d14]"
              } ${wordmarkClassName}`}
              style={{
                fontFamily: "'Space Grotesk', 'Inter', sans-serif",
                fontWeight: 700,
                fontSize: `${wordmarkFontSize}px`,
                letterSpacing: "0.08em",
              }}
            >
              ORBIT
            </span>
          )}
          {subtitle && (
            <span
              className={`text-[8.5px] font-semibold tracking-wider uppercase mt-0.5 leading-none ${
                effectiveIsDark ? "text-slate-400" : "text-[#785c47]"
              }`}
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
