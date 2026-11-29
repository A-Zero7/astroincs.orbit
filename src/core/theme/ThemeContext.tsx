import React, { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  dark1: string;
  dark2: string;
  dark3: string;
  dark4: string;
  dark5: string;
}

/**
 * Exact color palette from astronia_circuit_designer.html
 */
export const ASTRONIA_DARK_COLORS: ThemeColors = {
  dark1: "#4a4a4a", // Lighter grey accent / hover / focus
  dark2: "#383838", // Medium grey panel / sub-border
  dark3: "#262626", // Dark border / card / sub-elements
  dark4: "#181818", // Deep charcoal background (headers, sidebars, base)
  dark5: "#0a0a0a", // Deepest black for canvas
};

export const ASTRONIA_LIGHT_COLORS = {
  desk: "#ece3d6",
  rail: "#dfcebc",
  railActive: "#cbbaa6",
  panel: "#f3ece1",
  card: "#faf5ee",
  borderSubtle: "#ded0bf",
  borderMedium: "#cfbea9",
  canvas: "#174330",
  textPrimary: "#2d1d14",
  textSecondary: "#725743",
  textMuted: "#8e7663",
};

interface ThemeContextType {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  isDark: boolean;
  colors: typeof ASTRONIA_DARK_COLORS;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = "orbit_theme";

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "dark" || saved === "light") {
        return saved;
      }
    } catch {
      // Ignore localStorage access issues
    }
    return "light";
  });

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch {
      // Ignore
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "light" ? "dark" : "light");
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", theme);
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  const value: ThemeContextType = {
    theme,
    setTheme,
    toggleTheme,
    isDark: theme === "dark",
    colors: ASTRONIA_DARK_COLORS,
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};

export const useOptionalTheme = (): ThemeContextType | undefined => {
  return useContext(ThemeContext);
};
