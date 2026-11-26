import React from "react";
import { useTheme } from "../../core/theme/ThemeContext";

export interface AstroniaLogoProps {
  size?: "sm" | "md" | "lg" | "xl" | number;
  showWordmark?: boolean;
  className?: string;
  variant?: "light" | "dark" | "auto";
  wordmarkClassName?: string;
  subtitle?: string;
  onClick?: () => void;
}

const useThemeSafe = () => {
  try {
    return useTheme();
  } catch {
    return { isDark: false };
  }
};

export const AstroniaLogo: React.FC<AstroniaLogoProps> = ({
  size = "md",
  showWordmark = true,
  className = "",
  variant = "auto",
  wordmarkClassName = "",
  subtitle,
  onClick,
}) => {
  const { isDark } = useThemeSafe();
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

  const logoSrc = showWordmark
    ? effectiveIsDark
      ? "/assets/orbit-brand-dark.png"
      : "/assets/orbit-brand-light.png"
    : effectiveIsDark
      ? "/assets/orbit-logo-mark-dark.png"
      : "/assets/orbit-logo-mark-light.png";

  return (
    <div
      onClick={onClick}
      className={`inline-flex items-center gap-2 select-none ${
        onClick ? "cursor-pointer hover:opacity-85" : ""
      } ${className}`}
      style={{ userSelect: "none" }}
    >
      <div className="flex flex-col justify-center leading-none">
        <img
          src={logoSrc}
          alt="ORBIT"
          className={`object-contain pointer-events-none select-none ${wordmarkClassName}`}
          style={{
            height: `${logoHeight}px`,
            width: "auto",
            maxWidth: "none",
            display: "block",
          }}
          draggable={false}
        />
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
    </div>
  );
};
