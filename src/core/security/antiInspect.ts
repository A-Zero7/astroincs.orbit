/**
 * ORBIT Client Protection Shield
 * Prevents casual source code inspection, blocks native DevTools shortcuts,
 * disables context-menu "Inspect" on non-editable elements, and displays
 * an industrial security warning in the browser console.
 */

export function shouldBlockContextMenu(target: {
  tagName?: string | undefined;
  isContentEditable?: boolean | undefined;
  closest?: ((selector: string) => unknown) | undefined;
} | null): boolean {
  if (!target) return true;
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    Boolean(target.isContentEditable) ||
    Boolean(target.closest?.(".orbit-code-editor")) ||
    Boolean(target.closest?.(".monaco-editor"))
  ) {
    return false;
  }
  return true;
}

export function shouldBlockKeyShortcut(event: {
  key: string;
  ctrlKey?: boolean | undefined;
  metaKey?: boolean | undefined;
  shiftKey?: boolean | undefined;
}): boolean {
  // F12 -> DevTools
  if (event.key === "F12") return true;

  const isCtrlOrCmd = Boolean(event.ctrlKey || event.metaKey);
  if (isCtrlOrCmd) {
    const key = event.key.toUpperCase();
    // Ctrl+Shift+I (DevTools Inspect)
    // Ctrl+Shift+J (DevTools Console)
    // Ctrl+Shift+C (DevTools Element Inspector)
    if (event.shiftKey && (key === "I" || key === "J" || key === "C")) {
      return true;
    }
    // Ctrl+U (View Page Source)
    if (key === "U") {
      return true;
    }
  }
  return false;
}

export function initAntiInspectShield(): void {
  if (typeof window === "undefined") return;

  // 1. Prevent Right-Click -> "Inspect" / "View Page Source" on general UI
  window.addEventListener(
    "contextmenu",
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (shouldBlockContextMenu(target)) {
        e.preventDefault();
      }
    },
    { capture: true }
  );

  // 2. Prevent DevTools shortcuts: F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C, Ctrl+U
  window.addEventListener(
    "keydown",
    (e: KeyboardEvent) => {
      if (shouldBlockKeyShortcut(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    { capture: true }
  );

  // 3. Security Warning in Console
  try {
    const bannerStyle =
      "color: #ef4444; font-size: 18px; font-weight: 900; font-family: monospace;";
    const bodyStyle =
      "color: #94a3b8; font-size: 12px; font-family: monospace; line-height: 1.6;";
    console.log("%c[ ORBIT SECURITY SHIELD ]", bannerStyle);
    console.log(
      "%cThis browser console is an internal execution environment for the ORBIT Prototyping Studio (Astronics). Inspecting, reverse-engineering, or tampering with nodal SPICE state, AVR memory, or firmware binaries is prohibited.",
      bodyStyle
    );
  } catch {
    // Ignore in environments where console is restricted
  }
}
