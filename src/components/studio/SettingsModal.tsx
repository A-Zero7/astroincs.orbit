import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  useSettings,
  DEFAULT_SETTINGS,
  ACCENT_OPTIONS,
  THEME_OPTIONS,
  type AstroniaSettings,
} from "../../core/settings/SettingsContext";
import { GEMINI_MODEL_CONFIG } from "../../core/ai/modelConfig";

export { DEFAULT_SETTINGS, ACCENT_OPTIONS, THEME_OPTIONS, type AstroniaSettings };

type SettingsTab = "appearance" | "workspace" | "simulation" | "shortcuts" | "ai";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const getModalPalette = (isDark: boolean) => {
  if (isDark) {
    return {
      backdrop: "rgba(0, 0, 0, 0.82)",
      modalBg: "#0c0c0c",
      modalText: "#f5f5f5",
      modalBorder: "rgba(255, 255, 255, 0.12)",
      modalShadow: "0 30px 80px rgba(0, 0, 0, 0.95), inset 0 0 0 1px rgba(255, 255, 255, 0.06)",
      headerBg: "#121212",
      headerBorder: "rgba(255, 255, 255, 0.10)",
      titleColor: "#ffffff",
      subtitleColor: "#8e8e8e",
      closeBtnBg: "#1a1a1a",
      closeBtnBorder: "rgba(255, 255, 255, 0.12)",
      closeBtnColor: "#e5e5e5",
      closeBtnHover: "#262626",
      sidebarBg: "#0f0f0f",
      sidebarBorder: "rgba(255, 255, 255, 0.10)",
      navActiveBg: "#222222",
      navActiveColor: "#ffffff",
      navInactiveColor: "#8e8e8e",
      contentBg: "#121212",
      sectionTitle: "#ffffff",
      sectionSub: "#8e8e8e",
      cardBg: "#171717",
      cardBorder: "rgba(255, 255, 255, 0.10)",
      cardText: "#f5f5f5",
      segBg: "#171717",
      segActiveBg: "#262626",
      segActiveColor: "#ffffff",
      segInactiveColor: "#8e8e8e",
      borderSubtle: "rgba(255, 255, 255, 0.08)",
      kbdBg: "#1a1a1a",
      kbdBorder: "rgba(255, 255, 255, 0.14)",
      kbdColor: "#d4d4d4",
      inputBg: "#141414",
      inputBorder: "rgba(255, 255, 255, 0.15)",
      inputColor: "#ffffff",
      btnSecondaryBg: "#1a1a1a",
      btnSecondaryBorder: "rgba(255, 255, 255, 0.14)",
      btnSecondaryColor: "#e5e5e5",
      btnSecondaryHover: "#262626",
      footerBg: "#0f0f0f",
      footerBorder: "rgba(255, 255, 255, 0.10)",
      switchOffBg: "#2c2c2c",
      codeBg: "#181818",
      codeColor: "#e5e5e5",
      swatchBorder: "#0c0c0c",
      swatchRingUnselected: "rgba(255, 255, 255, 0.20)",
      versionColor: "#737373",
      resetColor: "#8e8e8e",
      resetHoverColor: "#ffffff",
    };
  }
  return {
    backdrop: "rgba(22, 40, 32, 0.42)",
    modalBg: "#F8F2E8",
    modalText: "#2B2A26",
    modalBorder: "#D9CBB4",
    modalShadow: "0 30px 80px rgba(8, 20, 14, 0.5), inset 0 0 0 1px rgba(255, 255, 255, 0.4)",
    headerBg: "#F8F2E8",
    headerBorder: "#E5D8C4",
    titleColor: "#2B2A26",
    subtitleColor: "#6B6458",
    closeBtnBg: "#FBF7F0",
    closeBtnBorder: "#D9CBB4",
    closeBtnColor: "#2B2A26",
    closeBtnHover: "#EDE3D2",
    sidebarBg: "#F1E7D6",
    sidebarBorder: "#E5D8C4",
    navActiveBg: "#FBF7F0",
    navActiveColor: "#2B2A26",
    navInactiveColor: "#4A453B",
    contentBg: "#F8F2E8",
    sectionTitle: "#2B2A26",
    sectionSub: "#6B6458",
    cardBg: "#FBF7F0",
    cardBorder: "#E0D3BD",
    cardText: "#2B2A26",
    segBg: "#EADFCB",
    segActiveBg: "#FBF7F0",
    segActiveColor: "#2B2A26",
    segInactiveColor: "#6B6458",
    borderSubtle: "#E5D8C4",
    kbdBg: "#FBF7F0",
    kbdBorder: "#D5C6AE",
    kbdColor: "#4A453B",
    inputBg: "#FFFFFF",
    inputBorder: "#D5C7B0",
    inputColor: "#2B2A26",
    btnSecondaryBg: "#FBF7F0",
    btnSecondaryBorder: "#CDBFA8",
    btnSecondaryColor: "#2B2A26",
    btnSecondaryHover: "#EDE3D2",
    footerBg: "#F1E7D6",
    footerBorder: "#E5D8C4",
    switchOffBg: "#C9BBA3",
    codeBg: "#EAE0D0",
    codeColor: "#2B2A26",
    swatchBorder: "#F8F2E8",
    swatchRingUnselected: "#D9CBB4",
    versionColor: "#6B6458",
    resetColor: "#6B6458",
    resetHoverColor: "#2B2A26",
  };
};

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { settings, saveSettings, previewSettings, revertPreview } = useSettings();
  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");
  const [draft, setDraft] = useState<AstroniaSettings>(settings);
  const [showApiKey, setShowApiKey] = useState(false);

  const modalRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const prevIsOpenRef = useRef(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Initialize draft when modal opens
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      triggerRef.current = document.activeElement as HTMLElement | null;
      setDraft(settingsRef.current);
      setActiveTab("appearance");
    }
    prevIsOpenRef.current = isOpen;
  }, [isOpen]);

  const updateDraft = (updater: (prev: AstroniaSettings) => AstroniaSettings) => {
    setDraft((prev) => {
      const next = updater(prev);
      previewSettings(next);
      return next;
    });
  };

  const handleClose = () => {
    revertPreview();
    onClose();
  };

  const handleSave = () => {
    saveSettings(draft);
    onClose();
  };

  const handleReset = () => {
    updateDraft(() => DEFAULT_SETTINGS);
  };

  // Focus trap and keyboard controls (Escape, Tab, Shift+Tab)
  useEffect(() => {
    if (!isOpen) return;

    // Focus first focusable element inside modal
    const timer = setTimeout(() => {
      const focusable = modalRef.current?.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable && focusable.length > 0 && focusable[0]) {
        focusable[0].focus();
      }
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === "Tab" && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);

        if (focusable.length === 0) return;

        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstEl && lastEl) {
            e.preventDefault();
            lastEl.focus();
          }
        } else {
          if (document.activeElement === lastEl && firstEl) {
            e.preventDefault();
            firstEl.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [isOpen]);

  const isReducedMotion = draft.reduceMotion;

  const isDraftDark = useMemo(() => {
    if (draft.theme === "midnight") return true;
    if (draft.theme === "parchment") return false;
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  }, [draft.theme]);

  const p = useMemo(() => getModalPalette(isDraftDark), [isDraftDark]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center select-none"
          style={{
            backgroundColor: p.backdrop,
            transition: "background-color 0.2s ease",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleClose();
            }
          }}
        >
          {/* Inject Scoped Style for Focus Rings & Scrollbar */}
          <style>{`
            .astronia-settings-modal button:focus-visible {
              outline: 2px solid ${draft.accent} !important;
              outline-offset: 2px !important;
            }
          `}</style>

          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            initial={{ opacity: isReducedMotion ? 1 : 0, scale: isReducedMotion ? 1 : 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: isReducedMotion ? 1 : 0, scale: isReducedMotion ? 1 : 0.98 }}
            transition={isReducedMotion ? { duration: 0 } : { duration: 0.15, ease: "easeOut" }}
            className="astronia-settings-modal"
            style={
              {
                width: "780px",
                height: "616px",
                borderRadius: "16px",
                overflow: "hidden",
                backgroundColor: p.modalBg,
                border: `1px solid ${p.modalBorder}`,
                boxShadow: p.modalShadow,
                display: "flex",
                flexDirection: "column",
                fontFamily: "'Hanken Grotesk', system-ui, sans-serif",
                color: p.modalText,
                transition: "background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease",
                "--modal-accent": draft.accent,
              } as any
            }
            onClick={(e) => e.stopPropagation()}
          >
            {/* =========================================================
                HEADER (64 px, padding 0 24 px, bottom border 1 px)
            ========================================================= */}
            <header
              style={{
                height: "64px",
                padding: "0 24px",
                borderBottom: `1px solid ${p.headerBorder}`,
                backgroundColor: p.headerBg,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexShrink: 0,
                transition: "background-color 0.2s ease, border-color 0.2s ease",
              }}
            >
              {/* Left: Icon Tile + Text Block */}
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {/* Icon tile 32 x 32 px, radius 8 px, background = current accent */}
                <div
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "8px",
                    backgroundColor: draft.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#ffffff",
                    flexShrink: 0,
                    transition: "background-color 0.2s ease",
                  }}
                >
                  {/* White 18 px gear icon (stroke 2) */}
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                  </svg>
                </div>

                {/* Text Block */}
                <div>
                  <h2
                    style={{
                      fontSize: "18px",
                      fontWeight: 700,
                      lineHeight: 1.1,
                      color: p.titleColor,
                      margin: 0,
                      transition: "color 0.2s ease",
                    }}
                  >
                    Settings
                  </h2>
                  <p
                    style={{
                      fontSize: "12.5px",
                      color: p.subtitleColor,
                      margin: 0,
                      marginTop: "3px",
                      lineHeight: 1.2,
                      transition: "color 0.2s ease",
                    }}
                  >
                    Customize your ORBIT workspace
                  </p>
                </div>
              </div>

              {/* Close Button on far right */}
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close settings"
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "8px",
                  border: `1px solid ${p.closeBtnBorder}`,
                  backgroundColor: p.closeBtnBg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: p.closeBtnColor,
                  cursor: "pointer",
                  transition: "background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease",
                  outline: "none",
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </header>

            {/* =========================================================
                BODY (flex row, flex 1, min-height 0, overflow hidden)
            ========================================================= */}
            <div
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "row",
                minHeight: 0,
                overflow: "hidden",
              }}
            >
              {/* -----------------------------------------------------
                  LEFT NAV
              ----------------------------------------------------- */}
              <nav
                style={{
                  width: "188px",
                  backgroundColor: p.sidebarBg,
                  borderRight: `1px solid ${p.sidebarBorder}`,
                  padding: "14px 10px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  flexShrink: 0,
                  transition: "background-color 0.2s ease, border-color 0.2s ease",
                }}
              >
                {[
                  { id: "appearance", label: "Appearance" },
                  { id: "workspace", label: "Workspace" },
                  { id: "simulation", label: "Simulation" },
                  { id: "shortcuts", label: "Shortcuts" },
                  { id: "ai", label: "Gemini AI" },
                ].map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id as SettingsTab)}
                      aria-current={isActive ? "page" : undefined}
                      style={{
                        height: "38px",
                        padding: "0 12px",
                        borderRadius: "8px",
                        border: "none",
                        textAlign: "left",
                        fontSize: "14px",
                        fontWeight: isActive ? 700 : 500,
                        color: isActive ? p.navActiveColor : p.navInactiveColor,
                        backgroundColor: isActive ? p.navActiveBg : "transparent",
                        boxShadow: isActive
                          ? `inset 3px 0 0 ${draft.accent}, 0 1px 2px ${isDraftDark ? "rgba(0, 0, 0, 0.3)" : "rgba(0, 0, 0, 0.08)"}`
                          : "none",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        display: "flex",
                        alignItems: "center",
                        width: "100%",
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              {/* -----------------------------------------------------
                  CONTENT AREA
              ----------------------------------------------------- */}
              <div
                style={{
                  flex: 1,
                  padding: "22px 26px",
                  overflowY: "auto",
                  overflowX: "hidden",
                  backgroundColor: p.contentBg,
                  transition: "background-color 0.2s ease",
                }}
              >
                {/* ===================================================
                    TAB 1: APPEARANCE
                =================================================== */}
                {activeTab === "appearance" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                    {/* 1. Theme */}
                    <div>
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: p.sectionTitle,
                          margin: 0,
                          marginBottom: "10px",
                          transition: "color 0.2s ease",
                        }}
                      >
                        Theme
                      </h3>

                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(3, 1fr)",
                          gap: "12px",
                        }}
                      >
                        {THEME_OPTIONS.map((theme) => {
                          const isSelected = draft.theme === theme.id;
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, theme: theme.id as any }))
                              }
                              aria-pressed={isSelected}
                              style={{
                                padding: "8px",
                                borderRadius: "12px",
                                backgroundColor: p.cardBg,
                                border: `2px solid ${isSelected ? draft.accent : p.cardBorder}`,
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                textAlign: "left",
                                outline: "none",
                                transition: "all 0.15s ease",
                              }}
                            >
                              <div
                                style={{
                                  height: "76px",
                                  borderRadius: "8px",
                                  border: `1px solid ${isDraftDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.12)"}`,
                                  overflow: "hidden",
                                  display: "flex",
                                  flexDirection: "column",
                                  backgroundColor: theme.colors.ground,
                                  width: "100%",
                                }}
                              >
                                <div
                                  style={{
                                    height: "10px",
                                    width: "100%",
                                    backgroundColor: theme.colors.bar,
                                    flexShrink: 0,
                                  }}
                                />
                                <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
                                  <div
                                    style={{
                                      width: "22px",
                                      height: "100%",
                                      backgroundColor: theme.colors.sidebar,
                                      flexShrink: 0,
                                    }}
                                  />
                                  <div style={{ flex: 1, padding: "6px", display: "flex" }}>
                                    <div
                                      style={{
                                        width: "100%",
                                        height: "100%",
                                        borderRadius: "4px",
                                        backgroundColor: theme.colors.board,
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div
                                style={{
                                  marginTop: "8px",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  width: "100%",
                                  padding: "0 2px",
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "13.5px",
                                    fontWeight: 600,
                                    color: p.cardText,
                                    transition: "color 0.2s ease",
                                  }}
                                >
                                  {theme.label}
                                </span>
                                {isSelected ? (
                                  <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke={draft.accent}
                                    strokeWidth="3"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                ) : (
                                  <div style={{ width: "16px", height: "16px" }} />
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Canvas colour / Accent colour */}
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "baseline",
                          justifyContent: "space-between",
                          marginBottom: "8px",
                        }}
                      >
                        <h3
                          style={{
                            fontSize: "14px",
                            fontWeight: 700,
                            color: p.sectionTitle,
                            margin: 0,
                            transition: "color 0.2s ease",
                          }}
                        >
                          Canvas colour
                        </h3>
                        <span style={{ fontSize: "12px", color: p.sectionSub, transition: "color 0.2s ease" }}>
                          Workbench cutting mat & accent shade
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        {ACCENT_OPTIONS.map((opt) => {
                          const isSelected =
                            draft.accent.toLowerCase() === opt.color.toLowerCase() ||
                            draft.accent.toLowerCase() === opt.id.toLowerCase() ||
                            (opt.id === "black" &&
                              (draft.accent.toLowerCase() === "black" ||
                                draft.accent.toLowerCase() === "#000000" ||
                                draft.accent.toLowerCase() === "#000"));
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, accent: opt.color }))
                              }
                              aria-label={`${opt.name} canvas colour - Changes cutting mat canvas colour`}
                              style={{
                                width: "36px",
                                height: "36px",
                                borderRadius: "50%",
                                backgroundColor: opt.color,
                                border: `3px solid ${p.swatchBorder}`,
                                boxShadow: isSelected
                                  ? `0 0 0 2px ${opt.color === "#000000" ? (isDraftDark ? "#ffffff" : "#2B2A26") : opt.color}`
                                  : `0 0 0 2px ${p.swatchRingUnselected}`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#ffffff",
                                cursor: "pointer",
                                transition: "box-shadow 0.15s ease, transform 0.15s ease, border-color 0.2s ease",
                                transform: isSelected ? "scale(1.08)" : "scale(1)",
                                outline: "none",
                              }}
                            >
                              {isSelected && (
                                <svg
                                  width="16"
                                  height="16"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="#ffffff"
                                  strokeWidth="3.2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Workspace grid */}
                    <div>
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: p.sectionTitle,
                          margin: 0,
                          marginBottom: "10px",
                          transition: "color 0.2s ease",
                        }}
                      >
                        Workspace grid
                      </h3>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "2px",
                          padding: "3px",
                          backgroundColor: p.segBg,
                          borderRadius: "10px",
                          transition: "background-color 0.2s ease",
                        }}
                      >
                        {[
                          { id: "lines", label: "Lines" },
                          { id: "dots", label: "Dots" },
                          { id: "none", label: "None" },
                        ].map((seg) => {
                          const isSelected = draft.grid === seg.id;
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({ ...prev, grid: seg.id as any }))
                              }
                              style={{
                                height: "32px",
                                padding: "0 18px",
                                borderRadius: "8px",
                                fontSize: "13px",
                                fontWeight: 600,
                                border: "none",
                                cursor: "pointer",
                                backgroundColor: isSelected ? p.segActiveBg : "transparent",
                                color: isSelected ? p.segActiveColor : p.segInactiveColor,
                                boxShadow: isSelected ? (isDraftDark ? "0 1px 3px rgba(0, 0, 0, 0.35)" : "0 1px 3px rgba(0, 0, 0, 0.18)") : "none",
                                transition: "all 0.15s ease",
                              }}
                            >
                              {seg.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4. Interface Switches */}
                    <div>
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: p.sectionTitle,
                          margin: 0,
                          marginBottom: "4px",
                          transition: "color 0.2s ease",
                        }}
                      >
                        Interface
                      </h3>

                      <SwitchRow
                        label="Compact component library"
                        description="Tighter rows so more parts fit in the sidebar."
                        checked={draft.compactComponents}
                        onChange={(checked) =>
                          updateDraft((prev) => ({ ...prev, compactComponents: checked }))
                        }
                        accent={draft.accent}
                        palette={p}
                        padding="11px 0"
                      />

                      <SwitchRow
                        label="Reduce motion"
                        description="Turn off panel and wire animations."
                        checked={draft.reduceMotion}
                        onChange={(checked) =>
                          updateDraft((prev) => ({ ...prev, reduceMotion: checked }))
                        }
                        accent={draft.accent}
                        palette={p}
                        padding="11px 0"
                      />
                    </div>
                  </div>
                )}

                {/* ===================================================
                    TAB 2: WORKSPACE
                =================================================== */}
                {activeTab === "workspace" && (
                  <div>
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: p.sectionTitle,
                        margin: 0,
                        marginBottom: "4px",
                        transition: "color 0.2s ease",
                      }}
                    >
                      Canvas behaviour
                    </h3>

                    <SwitchRow
                      label="Snap to grid"
                      description="Align parts and wires to the nearest grid point."
                      checked={draft.snapToGrid}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, snapToGrid: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Show pin labels"
                      description="Display pin names when zoomed in on a board."
                      checked={draft.showPinLabels}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, showPinLabels: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Auto-route wires"
                      description="Let Astronia pick a clean path between pins."
                      checked={draft.autoRouteWires}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, autoRouteWires: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Auto-save project"
                      description="Synchronize workspace state automatically every 30 seconds."
                      checked={draft.autoSaveProject}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, autoSaveProject: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Highlight power rails"
                      description="Tint 5V and GND connections on the breadboard."
                      checked={draft.highlightPowerRails}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, highlightPowerRails: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="System sounds & voice"
                      description="Enable tactile UI audio, hardware cues, and voice dictation across ORBIT."
                      checked={draft.soundEnabled}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, soundEnabled: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />
                  </div>
                )}

                {/* ===================================================
                    TAB 3: SIMULATION
                =================================================== */}
                {activeTab === "simulation" && (
                  <div>
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: p.sectionTitle,
                        margin: 0,
                        marginBottom: "4px",
                        transition: "color 0.2s ease",
                      }}
                    >
                      Emulation
                    </h3>

                    <SwitchRow
                      label="Animate current flow"
                      description="Show moving dots along powered wires."
                      checked={draft.animateCurrentFlow}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, animateCurrentFlow: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Pause on error"
                      description="Stop emulation when a short circuit is detected."
                      checked={draft.pauseOnError}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, pauseOnError: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    <SwitchRow
                      label="Component rating warnings"
                      description="Warn when a part exceeds its voltage or current limit."
                      checked={draft.componentRatingWarnings}
                      onChange={(checked) =>
                        updateDraft((prev) => ({ ...prev, componentRatingWarnings: checked }))
                      }
                      accent={draft.accent}
                      palette={p}
                      padding="12px 0"
                    />

                    {/* Simulation speed segmented control */}
                    <div style={{ marginTop: "14px", marginBottom: "10px" }}>
                      <h3
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          color: p.sectionTitle,
                          margin: 0,
                          marginBottom: "10px",
                          transition: "color 0.2s ease",
                        }}
                      >
                        Simulation speed
                      </h3>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "2px",
                          padding: "3px",
                          backgroundColor: p.segBg,
                          borderRadius: "10px",
                          transition: "background-color 0.2s ease",
                        }}
                      >
                        {[
                          { id: "0.5x", label: "0.5x" },
                          { id: "1x", label: "1x" },
                          { id: "2x", label: "2x" },
                          { id: "4x", label: "4x" },
                        ].map((speed) => {
                          const isSelected = draft.simulationSpeed === speed.id;
                          return (
                            <button
                              key={speed.id}
                              type="button"
                              onClick={() =>
                                updateDraft((prev) => ({
                                  ...prev,
                                  simulationSpeed: speed.id as any,
                                }))
                              }
                              style={{
                                height: "32px",
                                padding: "0 18px",
                                borderRadius: "8px",
                                fontSize: "13px",
                                fontWeight: 600,
                                border: "none",
                                cursor: "pointer",
                                backgroundColor: isSelected ? p.segActiveBg : "transparent",
                                color: isSelected ? p.segActiveColor : p.segInactiveColor,
                                boxShadow: isSelected ? (isDraftDark ? "0 1px 3px rgba(0, 0, 0, 0.35)" : "0 1px 3px rgba(0, 0, 0, 0.18)") : "none",
                                transition: "all 0.15s ease",
                              }}
                            >
                              {speed.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* ===================================================
                    TAB 4: SHORTCUTS
                =================================================== */}
                {activeTab === "shortcuts" && (
                  <div>
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: p.sectionTitle,
                        margin: 0,
                        marginBottom: "4px",
                        transition: "color 0.2s ease",
                      }}
                    >
                      Keyboard shortcuts
                    </h3>

                    {[
                      { action: "Run / stop emulation", keys: "Ctrl + Enter" },
                      { action: "Undo", keys: "Ctrl + Z" },
                      { action: "Redo", keys: "Ctrl + Y" },
                      { action: "Rotate selected part", keys: "R" },
                      { action: "Delete selected", keys: "Del" },
                      { action: "Open settings", keys: "Ctrl + ," },
                    ].map((item) => (
                      <div
                        key={item.action}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "11px 0",
                          borderTop: `1px solid ${p.borderSubtle}`,
                          fontSize: "13.5px",
                          color: p.modalText,
                          transition: "border-color 0.2s ease, color 0.2s ease",
                        }}
                      >
                        <span>{item.action}</span>
                        <kbd
                          style={{
                            padding: "3px 9px",
                            border: `1px solid ${p.kbdBorder}`,
                            borderRadius: "6px",
                            backgroundColor: p.kbdBg,
                            fontSize: "12.5px",
                            fontWeight: 600,
                            color: p.kbdColor,
                            fontFamily: "'Hanken Grotesk', system-ui, sans-serif",
                            transition: "all 0.2s ease",
                          }}
                        >
                          {item.keys}
                        </kbd>
                      </div>
                    ))}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "11px 0",
                        borderTop: `1px solid ${p.borderSubtle}`,
                        fontSize: "13.5px",
                        color: p.modalText,
                        transition: "border-color 0.2s ease, color 0.2s ease",
                      }}
                    >
                      <span>Guided tour of the Studio</span>
                      <button
                        type="button"
                        onClick={() => {
                          handleClose();
                          window.setTimeout(() => window.dispatchEvent(new CustomEvent("astronia:restart-tour")), 250);
                        }}
                        style={{
                          padding: "3px 9px",
                          border: `1px solid ${p.kbdBorder}`,
                          borderRadius: "6px",
                          backgroundColor: p.kbdBg,
                          fontSize: "12.5px",
                          fontWeight: 600,
                          color: p.kbdColor,
                          fontFamily: "'Hanken Grotesk', system-ui, sans-serif",
                          cursor: "pointer",
                        }}
                      >
                        Restart tour
                      </button>
                    </div>
                  </div>
                )}

                {/* ===================================================
                    TAB 5: GEMINI AI SETTINGS
                =================================================== */}
                {activeTab === "ai" && (
                  <div>
                    <h3
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: p.sectionTitle,
                        margin: 0,
                        marginBottom: "4px",
                        transition: "color 0.2s ease",
                      }}
                    >
                      Gemini API Configuration
                    </h3>
                    <p
                      style={{
                        fontSize: "12.5px",
                        color: p.subtitleColor,
                        margin: 0,
                        marginBottom: "16px",
                        transition: "color 0.2s ease",
                      }}
                    >
                      Used exclusively for intelligent C++ sketch generation and automatic compiler error repair via Google Gemini (<code style={{ backgroundColor: p.codeBg, color: p.codeColor, padding: "1px 4px", borderRadius: "3px", transition: "all 0.2s ease" }}>{GEMINI_MODEL_CONFIG.primaryModel}</code>).
                    </p>

                    <div
                      style={{
                        padding: "16px",
                        backgroundColor: p.cardBg,
                        borderRadius: "8px",
                        border: `1px solid ${p.cardBorder}`,
                        marginBottom: "16px",
                        transition: "all 0.2s ease",
                      }}
                    >
                      <label
                        htmlFor="gemini-api-key-input"
                        style={{
                          display: "block",
                          fontSize: "13px",
                          fontWeight: 600,
                          color: p.sectionTitle,
                          marginBottom: "6px",
                          transition: "color 0.2s ease",
                        }}
                      >
                        Google Gemini API Key
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          id="gemini-api-key-input"
                          type={showApiKey ? "text" : "password"}
                          value={draft.geminiApiKey || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft((prev) => ({ ...prev, geminiApiKey: val }));
                          }}
                          placeholder="AIzaSy..."
                          style={{
                            flex: 1,
                            height: "36px",
                            padding: "0 12px",
                            borderRadius: "6px",
                            border: `1px solid ${p.inputBorder}`,
                            backgroundColor: p.inputBg,
                            color: p.inputColor,
                            fontSize: "13px",
                            fontFamily: "monospace",
                            outline: "none",
                            transition: "all 0.2s ease",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          style={{
                            padding: "0 14px",
                            height: "36px",
                            borderRadius: "6px",
                            border: `1px solid ${p.btnSecondaryBorder}`,
                            backgroundColor: p.btnSecondaryBg,
                            color: p.btnSecondaryColor,
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: "pointer",
                            transition: "all 0.2s ease",
                          }}
                        >
                          {showApiKey ? "Hide" : "Show"}
                        </button>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginTop: "10px",
                          fontSize: "11.5px",
                          color: p.subtitleColor,
                          transition: "color 0.2s ease",
                        }}
                      >
                        <span>
                          Kept locally for your session. Never shared with third parties.
                        </span>
                        <a
                          href="https://aistudio.google.com/app/apikey"
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            color: draft.accent || "#1F7A55",
                            textDecoration: "underline",
                            fontWeight: 600,
                          }}
                        >
                          Get API Key from Google AI Studio &rarr;
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* =========================================================
                FOOTER
            ========================================================= */}
            <footer
              style={{
                height: "68px",
                backgroundColor: p.footerBg,
                borderTop: `1px solid ${p.footerBorder}`,
                padding: "0 24px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexShrink: 0,
                transition: "background-color 0.2s ease, border-color 0.2s ease",
              }}
            >
              {/* Left: "Reset to defaults" button */}
              <button
                type="button"
                onClick={handleReset}
                style={{
                  height: "38px",
                  padding: "0 14px",
                  border: "none",
                  backgroundColor: "transparent",
                  color: p.resetColor,
                  fontSize: "13.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                  transition: "color 0.15s ease",
                  outline: "none",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = p.resetHoverColor;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = p.resetColor;
                }}
              >
                Reset to defaults
              </button>

              {/* Right: "Cancel" & "Save changes" */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  marginLeft: "auto",
                }}
              >
                <button
                  type="button"
                  onClick={handleClose}
                  style={{
                    height: "40px",
                    padding: "0 20px",
                    borderRadius: "8px",
                    border: `1px solid ${p.btnSecondaryBorder}`,
                    backgroundColor: p.btnSecondaryBg,
                    color: p.btnSecondaryColor,
                    fontSize: "14px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                    outline: "none",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = p.btnSecondaryHover;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = p.btnSecondaryBg;
                  }}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  style={{
                    height: "40px",
                    padding: "0 22px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: draft.accent,
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 700,
                    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)",
                    cursor: "pointer",
                    transition: "filter 0.15s ease, background-color 0.2s ease",
                    outline: "none",
                  }}
                >
                  Save changes
                </button>
              </div>
            </footer>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

// Reusable Switch Row Component
interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  accent: string;
  palette: ReturnType<typeof getModalPalette>;
  padding?: string;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onChange,
  accent,
  palette,
  padding = "12px 0",
}) => {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
        padding: padding,
        borderTop: `1px solid ${palette.borderSubtle}`,
        transition: "border-color 0.2s ease",
      }}
    >
      <div>
        <div
          style={{
            fontSize: "13.5px",
            fontWeight: 600,
            color: palette.sectionTitle,
            lineHeight: 1.3,
            transition: "color 0.2s ease",
          }}
        >
          {label}
        </div>
        <div
          style={{
            fontSize: "12.5px",
            color: palette.sectionSub,
            lineHeight: 1.3,
            transition: "color 0.2s ease",
          }}
        >
          {description}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        style={{
          width: "44px",
          height: "26px",
          borderRadius: "13px",
          padding: "3px",
          border: "none",
          backgroundColor: checked ? accent : palette.switchOffBg,
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          transition: "background-color 0.2s ease",
          flexShrink: 0,
          outline: "none",
        }}
      >
        <span
          style={{
            width: "20px",
            height: "20px",
            borderRadius: "50%",
            backgroundColor: "#FFFFFF",
            boxShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
            display: "block",
            transform: checked ? "translateX(18px)" : "translateX(0px)",
            transition: "transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      </button>
    </div>
  );
};

export default SettingsModal;
