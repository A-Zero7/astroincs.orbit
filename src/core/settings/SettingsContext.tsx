import React, { createContext, useContext, useEffect, useState, useRef, type ReactNode } from "react";
import { useTheme } from "../theme/ThemeContext";
import { cinematicAudio } from "../audio/cinematicLaunchAudio";

export interface AstroniaSettings {
  theme: "parchment" | "midnight" | "system";
  accent: string;
  grid: "lines" | "dots" | "none";
  compactComponents: boolean;
  reduceMotion: boolean;
  snapToGrid: boolean;
  showPinLabels: boolean;
  autoRouteWires: boolean;
  autoSaveProject: boolean;
  highlightPowerRails: boolean;
  animateCurrentFlow: boolean;
  pauseOnError: boolean;
  componentRatingWarnings: boolean;
  soundEnabled: boolean;
  simulationSpeed: "0.5x" | "1x" | "2x" | "4x";
  geminiApiKey: string;
}

export const DEFAULT_SETTINGS: AstroniaSettings = {
  theme: "parchment",
  accent: "#1F7A55",
  grid: "lines",
  compactComponents: false,
  reduceMotion: false,
  snapToGrid: true,
  showPinLabels: true,
  autoRouteWires: true,
  autoSaveProject: true,
  highlightPowerRails: true,
  animateCurrentFlow: true,
  pauseOnError: false,
  componentRatingWarnings: true,
  soundEnabled: true,
  simulationSpeed: "1x",
  geminiApiKey: "",
};

export interface CanvasColorOption {
  id: string;
  name: string;
  color: string;
  canvasBg: string;
  canvasBorder: string;
  matBorder: string;
  gridLine: string;
  gridDot: string;
  darkCanvasBg: string;
  darkCanvasBorder: string;
  darkMatBorder: string;
  darkGridLine: string;
  darkGridDot: string;
}

export const ACCENT_OPTIONS: CanvasColorOption[] = [
  {
    id: "forest-green",
    name: "Forest green",
    color: "#1F7A55",
    canvasBg: "#174330",
    canvasBorder: "#113827",
    matBorder: "rgba(58, 131, 100, 0.75)",
    gridLine: "rgba(58, 131, 100, 0.45)",
    gridDot: "rgba(110, 231, 183, 0.95)",
    darkCanvasBg: "#0c2118",
    darkCanvasBorder: "#071710",
    darkMatBorder: "rgba(31, 122, 85, 0.55)",
    darkGridLine: "rgba(31, 122, 85, 0.35)",
    darkGridDot: "rgba(52, 211, 153, 0.9)",
  },
  {
    id: "amber",
    name: "Amber",
    color: "#B8691F",
    canvasBg: "#3d2311",
    canvasBorder: "#2b180a",
    matBorder: "rgba(184, 105, 31, 0.8)",
    gridLine: "rgba(184, 105, 31, 0.45)",
    gridDot: "rgba(251, 191, 36, 0.95)",
    darkCanvasBg: "#1f1208",
    darkCanvasBorder: "#140a04",
    darkMatBorder: "rgba(184, 105, 31, 0.55)",
    darkGridLine: "rgba(184, 105, 31, 0.35)",
    darkGridDot: "rgba(251, 191, 36, 0.9)",
  },
  {
    id: "ocean-blue",
    name: "Ocean blue",
    color: "#2F6DB5",
    canvasBg: "#13263d",
    canvasBorder: "#0d1b2b",
    matBorder: "rgba(47, 109, 181, 0.8)",
    gridLine: "rgba(47, 109, 181, 0.45)",
    gridDot: "rgba(125, 211, 252, 0.95)",
    darkCanvasBg: "#0a1524",
    darkCanvasBorder: "#060d17",
    darkMatBorder: "rgba(47, 109, 181, 0.55)",
    darkGridLine: "rgba(47, 109, 181, 0.35)",
    darkGridDot: "rgba(147, 197, 253, 0.9)",
  },
  {
    id: "plum",
    name: "Plum",
    color: "#8A4FA0",
    canvasBg: "#2d1738",
    canvasBorder: "#200f29",
    matBorder: "rgba(138, 79, 160, 0.8)",
    gridLine: "rgba(138, 79, 160, 0.45)",
    gridDot: "rgba(216, 180, 254, 0.95)",
    darkCanvasBg: "#180a20",
    darkCanvasBorder: "#100615",
    darkMatBorder: "rgba(138, 79, 160, 0.55)",
    darkGridLine: "rgba(138, 79, 160, 0.35)",
    darkGridDot: "rgba(216, 180, 254, 0.9)",
  },
  {
    id: "clay-red",
    name: "Clay red",
    color: "#B8472F",
    canvasBg: "#3d1a15",
    canvasBorder: "#2b110d",
    matBorder: "rgba(184, 71, 47, 0.8)",
    gridLine: "rgba(184, 71, 47, 0.45)",
    gridDot: "rgba(252, 165, 165, 0.95)",
    darkCanvasBg: "#210c09",
    darkCanvasBorder: "#150604",
    darkMatBorder: "rgba(184, 71, 47, 0.55)",
    darkGridLine: "rgba(184, 71, 47, 0.35)",
    darkGridDot: "rgba(252, 165, 165, 0.9)",
  },
  {
    id: "black",
    name: "Black",
    color: "#000000",
    canvasBg: "#000000",
    canvasBorder: "#000000",
    matBorder: "rgba(255, 255, 255, 0.28)",
    gridLine: "rgba(255, 255, 255, 0.16)",
    gridDot: "rgba(255, 255, 255, 0.85)",
    darkCanvasBg: "#000000",
    darkCanvasBorder: "#18181b",
    darkMatBorder: "rgba(255, 255, 255, 0.25)",
    darkGridLine: "rgba(255, 255, 255, 0.14)",
    darkGridDot: "rgba(255, 255, 255, 0.8)",
  },
];

export const THEME_OPTIONS = [
  {
    id: "parchment",
    label: "Parchment",
    colors: {
      ground: "#F8F2E8",
      bar: "#F4EBDD",
      sidebar: "#EADFCB",
      board: "#1B5A43",
    },
  },
  {
    id: "midnight",
    label: "Midnight",
    colors: {
      ground: "#1A1D21",
      bar: "#22262B",
      sidebar: "#2B3035",
      board: "#0F3A2C",
    },
  },
  {
    id: "system",
    label: "System",
    colors: {
      ground: "#D9D3C7",
      bar: "#E9E4DA",
      sidebar: "#2B3035",
      board: "#17503B",
    },
  },
];

export function getCanvasColorConfig(color: string): CanvasColorOption {
  const normalized = color.toLowerCase().trim();
  const match = ACCENT_OPTIONS.find(
    (c) =>
      c.color.toLowerCase() === normalized ||
      c.id.toLowerCase() === normalized ||
      c.name.toLowerCase() === normalized ||
      (c.id === "black" &&
        (normalized === "black" ||
          normalized === "#000000" ||
          normalized === "#000" ||
          normalized === "#0a0a0c" ||
          normalized === "#18181b"))
  );
  if (match) return match;

  return {
    id: "custom",
    name: "Custom",
    color: color,
    canvasBg: color,
    canvasBorder: "#111827",
    matBorder: "rgba(255, 255, 255, 0.3)",
    gridLine: "rgba(255, 255, 255, 0.15)",
    gridDot: "rgba(255, 255, 255, 0.4)",
    darkCanvasBg: "#111827",
    darkCanvasBorder: "#030712",
    darkMatBorder: "rgba(255, 255, 255, 0.2)",
    darkGridLine: "rgba(255, 255, 255, 0.1)",
    darkGridDot: "rgba(255, 255, 255, 0.3)",
  };
}

export function applySettingsToDOM(settings: AstroniaSettings, isDarkTheme: boolean) {
  if (typeof document === "undefined") return;

  const root = document.documentElement;
  const cfg = getCanvasColorConfig(settings.accent);
  const isDark = isDarkTheme;

  root.style.setProperty("--accent", settings.accent);
  root.style.setProperty("--canvas-bg", isDark ? cfg.darkCanvasBg : cfg.canvasBg);
  root.style.setProperty("--canvas-border", isDark ? cfg.darkCanvasBorder : cfg.canvasBorder);
  root.style.setProperty("--canvas-mat-border", isDark ? cfg.darkMatBorder : cfg.matBorder);
  root.style.setProperty("--canvas-grid-line", isDark ? cfg.darkGridLine : cfg.gridLine);
  root.style.setProperty("--canvas-grid-dot", isDark ? cfg.darkGridDot : cfg.gridDot);
  root.setAttribute("data-accent", cfg.id);

  // Set card and badge styling variables dynamically matched to the canvas color
  if (cfg.id === "black") {
    root.style.setProperty("--card-bg", "rgba(18, 18, 20, 0.94)");
    root.style.setProperty("--card-border", "rgba(255, 255, 255, 0.18)");
    root.style.setProperty("--card-accent", "#ffffff");
    root.style.setProperty("--card-desc", "#a1a1aa");
    root.style.setProperty("--card-btn-sec-bg", "rgba(255, 255, 255, 0.1)");
    root.style.setProperty("--card-btn-sec-border", "rgba(255, 255, 255, 0.2)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(255, 255, 255, 0.18)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(255, 255, 255, 0.35)");
  } else if (cfg.id === "forest-green") {
    root.style.setProperty("--card-bg", isDark ? "#0d261c" : "#153c2c");
    root.style.setProperty("--card-border", "rgba(82, 214, 137, 0.35)");
    root.style.setProperty("--card-accent", isDark ? "#4ade80" : "#52d689");
    root.style.setProperty("--card-desc", "#a4cebb");
    root.style.setProperty("--card-btn-sec-bg", "rgba(45, 84, 68, 0.72)");
    root.style.setProperty("--card-btn-sec-border", "rgba(120, 195, 155, 0.4)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(58, 106, 86, 0.9)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(140, 220, 175, 0.6)");
  } else if (cfg.id === "ocean-blue") {
    root.style.setProperty("--card-bg", isDark ? "#0d1e33" : "#132d4b");
    root.style.setProperty("--card-border", "rgba(96, 165, 250, 0.38)");
    root.style.setProperty("--card-accent", "#60a5fa");
    root.style.setProperty("--card-desc", "#93c5fd");
    root.style.setProperty("--card-btn-sec-bg", "rgba(30, 64, 110, 0.75)");
    root.style.setProperty("--card-btn-sec-border", "rgba(96, 165, 250, 0.4)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(37, 99, 168, 0.9)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(147, 197, 253, 0.65)");
  } else if (cfg.id === "amber") {
    root.style.setProperty("--card-bg", isDark ? "#29160a" : "#3e210e");
    root.style.setProperty("--card-border", "rgba(245, 158, 11, 0.38)");
    root.style.setProperty("--card-accent", "#f59e0b");
    root.style.setProperty("--card-desc", "#fcd34d");
    root.style.setProperty("--card-btn-sec-bg", "rgba(92, 49, 18, 0.75)");
    root.style.setProperty("--card-btn-sec-border", "rgba(245, 158, 11, 0.4)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(120, 64, 23, 0.9)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(252, 211, 77, 0.65)");
  } else if (cfg.id === "plum") {
    root.style.setProperty("--card-bg", isDark ? "#210d29" : "#32163d");
    root.style.setProperty("--card-border", "rgba(192, 132, 252, 0.38)");
    root.style.setProperty("--card-accent", "#c084fc");
    root.style.setProperty("--card-desc", "#e9d5ff");
    root.style.setProperty("--card-btn-sec-bg", "rgba(74, 30, 92, 0.75)");
    root.style.setProperty("--card-btn-sec-border", "rgba(192, 132, 252, 0.4)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(99, 39, 122, 0.9)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(233, 213, 255, 0.65)");
  } else if (cfg.id === "clay-red") {
    root.style.setProperty("--card-bg", isDark ? "#2a0f0b" : "#401811");
    root.style.setProperty("--card-border", "rgba(248, 113, 113, 0.38)");
    root.style.setProperty("--card-accent", "#f87171");
    root.style.setProperty("--card-desc", "#fca5a5");
    root.style.setProperty("--card-btn-sec-bg", "rgba(94, 32, 22, 0.75)");
    root.style.setProperty("--card-btn-sec-border", "rgba(248, 113, 113, 0.4)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(122, 42, 28, 0.9)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(254, 202, 202, 0.65)");
  } else {
    // Custom fallback
    root.style.setProperty("--card-bg", isDark ? cfg.darkCanvasBg : cfg.canvasBg);
    root.style.setProperty("--card-border", "rgba(255, 255, 255, 0.2)");
    root.style.setProperty("--card-accent", cfg.color);
    root.style.setProperty("--card-desc", "#d1d5db");
    root.style.setProperty("--card-btn-sec-bg", "rgba(255, 255, 255, 0.12)");
    root.style.setProperty("--card-btn-sec-border", "rgba(255, 255, 255, 0.25)");
    root.style.setProperty("--card-btn-sec-hover-bg", "rgba(255, 255, 255, 0.2)");
    root.style.setProperty("--card-btn-sec-hover-border", "rgba(255, 255, 255, 0.4)");
  }

  root.setAttribute("data-grid", settings.grid);
  root.setAttribute("data-compact-components", String(settings.compactComponents));
  root.setAttribute("data-reduce-motion", String(settings.reduceMotion));
  root.setAttribute("data-show-pin-labels", String(settings.showPinLabels));
  root.setAttribute("data-highlight-power-rails", String(settings.highlightPowerRails));
  root.setAttribute("data-animate-current-flow", String(settings.animateCurrentFlow));
  root.setAttribute("data-sound-enabled", String(settings.soundEnabled));

  if (settings.reduceMotion) {
    root.classList.add("reduce-motion");
  } else {
    root.classList.remove("reduce-motion");
  }
}

interface SettingsContextType {
  settings: AstroniaSettings;
  updateSettings: (partial: Partial<AstroniaSettings>) => void;
  saveSettings: (newSettings: AstroniaSettings) => void;
  previewSettings: (newSettings: AstroniaSettings) => void;
  revertPreview: () => void;
  resetSettings: () => void;
  currentCanvasColor: CanvasColorOption;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

const SETTINGS_STORAGE_KEY = "astronia.settings";

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { setTheme, isDark } = useTheme();

  const [savedSettings, setSavedSettings] = useState<AstroniaSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AstroniaSettings>;
        const legacyMuted = localStorage.getItem("astronia_launch_sound_muted") === "true";
        return {
          ...DEFAULT_SETTINGS,
          soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : !legacyMuted,
          ...parsed,
        };
      }
      const legacyMuted = localStorage.getItem("astronia_launch_sound_muted") === "true";
      return { ...DEFAULT_SETTINGS, soundEnabled: !legacyMuted };
    } catch {
      // Ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [activeSettings, setActiveSettings] = useState<AstroniaSettings>(savedSettings);
  const previewActiveRef = useRef(false);

  // Sync theme changes based on settings
  useEffect(() => {
    if (activeSettings.theme === "midnight") {
      setTheme("dark");
    } else if (activeSettings.theme === "parchment") {
      setTheme("light");
    } else if (activeSettings.theme === "system") {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      setTheme(media.matches ? "dark" : "light");

      const handleSystemThemeChange = (e: MediaQueryListEvent) => {
        if (activeSettings.theme === "system") {
          setTheme(e.matches ? "dark" : "light");
        }
      };

      media.addEventListener("change", handleSystemThemeChange);
      return () => media.removeEventListener("change", handleSystemThemeChange);
    }
  }, [activeSettings.theme, setTheme]);

  // Apply to DOM whenever active settings or dark mode change
  useEffect(() => {
    applySettingsToDOM(activeSettings, isDark);
  }, [activeSettings, isDark]);

  // Synchronize global Web Audio & browser voice synthesis mute state
  useEffect(() => {
    const muted = !activeSettings.soundEnabled;
    cinematicAudio.setMuted(muted);
    if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cleanup failures
      }
    }
  }, [activeSettings.soundEnabled]);

  const saveSettings = (newSettings: AstroniaSettings) => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(newSettings));
    } catch {
      // Ignore
    }
    previewActiveRef.current = false;
    setSavedSettings(newSettings);
    setActiveSettings(newSettings);

    window.dispatchEvent(
      new CustomEvent("astronia:settings-updated", { detail: newSettings })
    );
  };

  const previewSettings = (newSettings: AstroniaSettings) => {
    previewActiveRef.current = true;
    setActiveSettings(newSettings);
  };

  const revertPreview = () => {
    if (previewActiveRef.current) {
      previewActiveRef.current = false;
      setActiveSettings(savedSettings);
    }
  };

  const updateSettings = (partial: Partial<AstroniaSettings>) => {
    const updated = { ...savedSettings, ...partial };
    saveSettings(updated);
  };

  const resetSettings = () => {
    saveSettings(DEFAULT_SETTINGS);
  };

  const currentCanvasColor = getCanvasColorConfig(activeSettings.accent);

  return (
    <SettingsContext.Provider
      value={{
        settings: activeSettings,
        updateSettings,
        saveSettings,
        previewSettings,
        revertPreview,
        resetSettings,
        currentCanvasColor,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = (): SettingsContextType => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
