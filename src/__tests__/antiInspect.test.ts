import { describe, it, expect } from "vitest";
import { shouldBlockContextMenu, shouldBlockKeyShortcut } from "../core/security/antiInspect";

describe("Anti-Inspect and DevTools Protection Shield", () => {
  describe("Context Menu (Right-Click) Filtering", () => {
    it("blocks context menu on general non-editable elements (DIV, SPAN, SVG, BUTTON)", () => {
      expect(shouldBlockContextMenu({ tagName: "DIV" })).toBe(true);
      expect(shouldBlockContextMenu({ tagName: "SPAN" })).toBe(true);
      expect(shouldBlockContextMenu({ tagName: "SVG" })).toBe(true);
      expect(shouldBlockContextMenu({ tagName: "BUTTON" })).toBe(true);
      expect(shouldBlockContextMenu(null)).toBe(true);
    });

    it("allows context menu inside text inputs and textareas for copy/paste", () => {
      expect(shouldBlockContextMenu({ tagName: "INPUT" })).toBe(false);
      expect(shouldBlockContextMenu({ tagName: "TEXTAREA" })).toBe(false);
      expect(shouldBlockContextMenu({ tagName: "DIV", isContentEditable: true })).toBe(false);
    });

    it("allows context menu inside code editors", () => {
      const editorElement = {
        tagName: "DIV",
        closest: (sel: string) => sel === ".orbit-code-editor",
      };
      expect(shouldBlockContextMenu(editorElement)).toBe(false);
    });
  });

  describe("DevTools Keyboard Shortcut Interception", () => {
    it("blocks F12 key", () => {
      expect(shouldBlockKeyShortcut({ key: "F12" })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "Escape" })).toBe(false);
    });

    it("blocks Ctrl+Shift+I (DevTools Inspect)", () => {
      expect(shouldBlockKeyShortcut({ key: "i", ctrlKey: true, shiftKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "I", metaKey: true, shiftKey: true })).toBe(true);
    });

    it("blocks Ctrl+Shift+J (DevTools Console)", () => {
      expect(shouldBlockKeyShortcut({ key: "j", ctrlKey: true, shiftKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "J", metaKey: true, shiftKey: true })).toBe(true);
    });

    it("blocks Ctrl+Shift+C (Element Inspector)", () => {
      expect(shouldBlockKeyShortcut({ key: "c", ctrlKey: true, shiftKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "C", metaKey: true, shiftKey: true })).toBe(true);
    });

    it("blocks Ctrl+U (View Page Source)", () => {
      expect(shouldBlockKeyShortcut({ key: "u", ctrlKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "U", metaKey: true })).toBe(true);
    });

    it("blocks macOS Cmd+Option+I/J/C/U and Firefox Ctrl+Shift+K/E shortcuts", () => {
      expect(shouldBlockKeyShortcut({ key: "i", metaKey: true, altKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "j", metaKey: true, altKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "c", metaKey: true, altKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "u", metaKey: true, altKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "k", ctrlKey: true, shiftKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "e", ctrlKey: true, shiftKey: true })).toBe(true);
    });

    it("blocks keyboard context-menu triggers (Shift+F10 and ContextMenu key)", () => {
      expect(shouldBlockKeyShortcut({ key: "F10", shiftKey: true })).toBe(true);
      expect(shouldBlockKeyShortcut({ key: "ContextMenu" })).toBe(true);
    });

    it("does not block normal typing and shortcuts like Ctrl+C or Ctrl+V or Ctrl+S", () => {
      expect(shouldBlockKeyShortcut({ key: "c", ctrlKey: true, shiftKey: false })).toBe(false);
      expect(shouldBlockKeyShortcut({ key: "v", ctrlKey: true, shiftKey: false })).toBe(false);
      expect(shouldBlockKeyShortcut({ key: "a", ctrlKey: true, shiftKey: false })).toBe(false);
      expect(shouldBlockKeyShortcut({ key: "s", ctrlKey: true, shiftKey: false })).toBe(false);
    });
  });
});
