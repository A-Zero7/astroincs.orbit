import { describe, it, expect, vi, afterEach } from "vitest";
import {
  ACCENT_OPTIONS,
  getCanvasColorConfig,
  applySettingsToDOM,
  DEFAULT_SETTINGS,
} from "../core/settings/SettingsContext";

describe("SettingsContext - Canvas Color Configuration", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("includes the black canvas color option in ACCENT_OPTIONS", () => {
    const blackOption = ACCENT_OPTIONS.find((opt) => opt.id === "black");
    expect(blackOption).toBeDefined();
    expect(blackOption?.name).toBe("Black");
    expect(blackOption?.color).toBe("#000000");
    expect(blackOption?.canvasBg).toBe("#000000");
    expect(blackOption?.darkCanvasBg).toBe("#000000");
  });

  it("resolves black canvas config correctly for various inputs", () => {
    expect(getCanvasColorConfig("black").id).toBe("black");
    expect(getCanvasColorConfig("Black").id).toBe("black");
    expect(getCanvasColorConfig("#000000").id).toBe("black");
    expect(getCanvasColorConfig("#000").id).toBe("black");
    expect(getCanvasColorConfig("#18181b").id).toBe("black");
  });

  it("applies black canvas background and accent attributes to DOM", () => {
    const setProperty = vi.fn();
    const setAttribute = vi.fn();
    const mockDoc = {
      documentElement: {
        style: {
          setProperty,
        },
        setAttribute,
        classList: {
          add: vi.fn(),
          remove: vi.fn(),
        },
      },
    };

    vi.stubGlobal("document", mockDoc);

    applySettingsToDOM(
      {
        ...DEFAULT_SETTINGS,
        accent: "#000000",
      },
      false
    );

    expect(setProperty).toHaveBeenCalledWith("--canvas-bg", "#000000");
    expect(setProperty).toHaveBeenCalledWith("--accent", "#000000");
    expect(setAttribute).toHaveBeenCalledWith("data-accent", "black");
    expect(setAttribute).toHaveBeenCalledWith("data-sound-enabled", "true");

    applySettingsToDOM(
      {
        ...DEFAULT_SETTINGS,
        soundEnabled: false,
      },
      true
    );
    expect(setAttribute).toHaveBeenCalledWith("data-sound-enabled", "false");
  });
});
