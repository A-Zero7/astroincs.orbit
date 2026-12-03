import { AstroniaLogo } from "../common/AstroniaLogo";
import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  Undo2,
  Redo2,
  Pencil,
  Save,
  PanelRight,
  ChevronRight,
  Check,
  Upload,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "../../core/theme/ThemeContext";
import { STARTER_TEMPLATES } from "../../core/templates/starterTemplates";
import HardwarePortSelector from "./HardwarePortSelector";

export type StudioWorkspace = "design" | "develop" | "explore";

export interface TopControlCenterProps {
  activeWorkspace?: StudioWorkspace;
  onWorkspaceChange?: (ws: StudioWorkspace) => void;
  projectName?: string;
  onProjectNameChange?: (name: string) => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onReset?: () => void;
  zoom?: number;
  onZoomChange?: (z: number) => void;
  simTimeSeconds?: number;
  boardName?: string;
  onGoHome?: () => void;
  onSaveAs?: () => void;
  onExportProject?: () => void;
  onExportCircuit?: () => void;
  onExportSketch?: () => void;
  onExportFolder?: () => void;
  isAiPanelOpen?: boolean;
  onToggleAiPanel?: () => void;
  isTurntableActive?: boolean;
  onToggleTurntable?: () => void;
  onImportCode?: (code: string, fileName?: string) => void;
  onImportProject?: (projectJson: string, fileName?: string) => void;
  onNewFile?: (fileName?: string) => void;
  onNewCanvas?: () => void;
  onLoadRecentProject?: (presetId: string) => void;
  onLoadTemplate?: (templateId: string) => void;
  onShowNotification?: (message: string) => void;
}

export const TopControlCenter: React.FC<TopControlCenterProps> = ({
  activeWorkspace = "design",
  onWorkspaceChange: _onWorkspaceChange,
  projectName = "Untitled Project",
  onProjectNameChange,
  isSimulating,
  onToggleSimulation,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onGoHome,
  onSaveAs,
  onExportProject,
  onExportCircuit,
  onExportSketch,
  onExportFolder,
  isAiPanelOpen = true,
  onToggleAiPanel,
  onImportCode,
  onImportProject,
  onNewFile: _onNewFile,
  onNewCanvas,
  onLoadRecentProject,
  onLoadTemplate,
  onShowNotification,
}) => {
  const { isDark } = useTheme();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(projectName);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [activeSubmenu, setActiveSubmenu] = useState<string | null>(null);
  const [verifyToast, setVerifyToast] = useState<{ success: boolean; message: string } | null>(null);
  const [uploadToast, setUploadToast] = useState<{ success: boolean; message: string } | null>(null);

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const workspaceInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let verifyTimer: ReturnType<typeof setTimeout>;
    let uploadTimer: ReturnType<typeof setTimeout>;

    const handleCompileResult = (e: Event) => {
      const customEv = e as CustomEvent<{
        success: boolean;
        message?: string;
        diagnostics?: Array<{ severity: string; message: string; line?: number }>;
      }>;
      const detail = customEv.detail;
      clearTimeout(verifyTimer);
      clearTimeout(uploadTimer);
      setUploadToast(null); // Clear upload toast when verify runs

      if (detail && detail.success) {
        setVerifyToast({ success: true, message: detail.message || "Code Verified and is ready to be uploaded" });
      } else {
        const firstErr = detail?.diagnostics?.find(d => d.severity === "error");
        let msg = "Compilation failed";
        if (firstErr) {
          msg = firstErr.line ? `Error (Line ${firstErr.line}): ${firstErr.message}` : `Error: ${firstErr.message}`;
        } else if (detail?.message) {
          msg = detail.message;
        }
        setVerifyToast({ success: false, message: msg });
      }
      verifyTimer = setTimeout(() => {
        setVerifyToast(null);
      }, 3500);
    };

    const handleUploadResult = (e: Event) => {
      const customEv = e as CustomEvent<{ success: boolean; message?: string }>;
      const detail = customEv.detail;
      clearTimeout(uploadTimer);
      clearTimeout(verifyTimer);
      setVerifyToast(null); // Clear verify toast when upload runs

      if (detail && detail.success) {
        setUploadToast({ success: true, message: detail.message || "code uploaded successfully" });
      } else {
        setUploadToast({ success: false, message: detail?.message || "Upload failed" });
      }
      uploadTimer = setTimeout(() => {
        setUploadToast(null);
      }, 3500);
    };

    window.addEventListener("astronia:compile-result", handleCompileResult);
    window.addEventListener("astronia:upload-result", handleUploadResult);
    return () => {
      clearTimeout(verifyTimer);
      clearTimeout(uploadTimer);
      window.removeEventListener("astronia:compile-result", handleCompileResult);
      window.removeEventListener("astronia:upload-result", handleUploadResult);
    };
  }, []);

  useEffect(() => {
    setTitleValue(projectName);
  }, [projectName]);

  // Click outside to close menus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setActiveMenu(null);
        setActiveSubmenu(null);
      }
    };
    if (activeMenu) {
      document.addEventListener("pointerdown", handleClickOutside);
      return () => document.removeEventListener("pointerdown", handleClickOutside);
    }
  }, [activeMenu]);

  // Escape key to dismiss menus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMenu(null);
        setActiveSubmenu(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Keyboard shortcut Ctrl+O (Ctrl+N & Ctrl+S are handled once globally in App.tsx)
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement;
      if (
        (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) ||
        (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || (activeEl as HTMLElement).isContentEditable))
      ) {
        return;
      }

      // Ctrl+O: Open / Import File from device
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener("keydown", handleGlobalShortcuts);
    return () => window.removeEventListener("keydown", handleGlobalShortcuts);
  }, []);

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (onProjectNameChange && titleValue.trim()) {
      onProjectNameChange(titleValue.trim());
    }
  };

  // Open File from device
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;
      if (ext === "orbit" || ext === "json" || ext === "circuit" || ext === "astronia") {
        if (onImportProject) onImportProject(content, file.name);
      } else {
        if (onImportCode) onImportCode(content, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  useEffect(() => {
    const el = folderInputRef.current;
    if (el) {
      el.setAttribute("webkitdirectory", "");
      el.setAttribute("directory", "");
    }
  }, []);

  // Open Folder from device
  const handleOpenFolder = async () => {
    setActiveMenu(null);
    setActiveSubmenu(null);
    if ("showDirectoryPicker" in window) {
      try {
        const dirHandle = await (window as any).showDirectoryPicker();
        let loaded = false;
        for await (const entry of dirHandle.values()) {
          if (entry.kind === "file") {
            const lower = entry.name.toLowerCase();
            if (lower.endsWith(".orbit") || lower.endsWith(".json") || lower.endsWith(".circuit") || lower.endsWith(".astronia")) {
              const f = await entry.getFile();
              const text = await f.text();
              if (onImportProject) onImportProject(text, entry.name);
              loaded = true;
              break;
            } else if (lower.endsWith(".ino") || lower.endsWith(".cpp") || lower.endsWith(".c") || lower.endsWith(".h")) {
              const f = await entry.getFile();
              const text = await f.text();
              if (onImportCode) onImportCode(text, entry.name);
              loaded = true;
              break;
            }
          }
        }
        if (onShowNotification) {
          if (loaded) {
            onShowNotification(`Opened folder: ${dirHandle.name}`);
          } else {
            onShowNotification(`Opened folder: ${dirHandle.name} (no .ino or .orbit/.json found)`);
          }
        }
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }
    // Fallback hidden input
    folderInputRef.current?.click();
  };

  const handleFolderInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    if (fileList.length === 0) return;
    const first = fileList[0];
    if (!first) return;
    let targetFile: File = first;
    for (const f of fileList) {
      const name = f.name.toLowerCase();
      if (name.endsWith(".orbit") || name.endsWith(".json") || name.endsWith(".circuit") || name.endsWith(".astronia") || name.endsWith(".ino")) {
        targetFile = f;
        break;
      }
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;
      const ext = targetFile.name.split(".").pop()?.toLowerCase() || "";
      if (ext === "orbit" || ext === "json" || ext === "circuit" || ext === "astronia") {
        if (onImportProject) onImportProject(content, targetFile.name);
      } else {
        if (onImportCode) onImportCode(content, targetFile.name);
      }
    };
    reader.readAsText(targetFile);
    e.target.value = "";
  };

  // Open Workspace file
  const handleWorkspaceInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content && onImportProject) {
        onImportProject(content, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <header
      data-tour="top-toolbar"
      className={`h-12 w-full px-4 flex items-center justify-between z-50 select-none flex-shrink-0 border-b transition-colors ${isDark ? "bg-[#181818] border-[#262626]" : "bg-[#ece3d6] border-[#d5c6b4]"
        }`}
      style={{ paddingLeft: "16px", paddingRight: "16px" }}
    >
      {/* Hidden Native File & Folder Inputs for Importing Directly from Device */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".ino,.cpp,.c,.h,.orbit,.json,.circuit,.astronia,.txt"
        className="hidden"
        onChange={handleFileInputChange}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={handleFolderInputChange}
      />
      <input
        ref={workspaceInputRef}
        type="file"
        accept=".orbit,.json,.circuit,.astronia"
        className="hidden"
        onChange={handleWorkspaceInputChange}
      />

      {/* LEFT: Branding, VS Code Style Menu Bar, Project Title & Save */}
      <div className="flex items-center gap-2.5">
        {/* Brand Logo & Name */}
        <button
          onClick={onGoHome}
          className="flex items-center gap-2 hover:opacity-80 transition cursor-pointer text-left mr-0.5"
          aria-label="Return to Home"
        >
          <AstroniaLogo
            size="sm"
            variant={isDark ? "dark" : "light"}
          />
        </button>

        <div className={`h-4 w-px mx-0.5 ${isDark ? "bg-[#262626]" : "bg-[#cfbfaa]"}`} />

        {/* File Menu — compact, locally styled dropdown; all other header UI remains unchanged */}
        <div ref={menuContainerRef} className="relative flex items-center">
          <button
            type="button"
            onClick={() => {
              setActiveMenu((prev) => (prev === "file" ? null : "file"));
              setActiveSubmenu(null);
            }}
            className={`px-1.5 py-0.5 transition cursor-pointer select-none rounded ${
              activeMenu === "file"
                ? isDark ? "bg-[#262626] text-white" : "bg-[#ded0bf] text-[#2d1d14]"
                : isDark ? "text-white hover:text-gray-200 hover:bg-white/5" : "text-[#2d1d14] hover:text-[#1a0f08] hover:bg-[#ded0bf]/40"
            }`}
            style={{ fontFamily: "Inter, Arial, sans-serif", fontSize: "13px", lineHeight: "18px", fontWeight: 600 }}
          >
            File
          </button>

          {activeMenu === "file" && (
            <div
              className={`absolute top-full left-0 mt-1 min-w-[264px] w-max rounded-md shadow-2xl py-1.5 z-50 border ${
                isDark ? "bg-[#1f1f1f] border-[#383838] text-zinc-200" : "bg-[#ece3d6] border-[#cfbea9] text-[#2d1d14]"
              }`}
              style={{ boxSizing: "border-box", fontFamily: "Inter, Arial, sans-serif", fontSize: "13px", lineHeight: "18px", fontWeight: 400 }}
              role="menu"
              aria-label="File"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveMenu(null);
                  setActiveSubmenu(null);
                  if (onNewCanvas) onNewCanvas();
                }}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>New Canvas</span>
                <span className={`shrink-0 font-mono text-[11px] tracking-wide whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>Ctrl+N</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveMenu(null);
                  setActiveSubmenu(null);
                  fileInputRef.current?.click();
                }}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>Open File...</span>
                <span className={`shrink-0 font-mono text-[11px] tracking-wide whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>Ctrl+O</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleOpenFolder}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>Open Folder...</span>
                <span className={`shrink-0 font-mono text-[11px] tracking-wide whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>Ctrl+K&nbsp;&nbsp;Ctrl+O</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveMenu(null);
                  setActiveSubmenu(null);
                  workspaceInputRef.current?.click();
                }}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>Open Workspace from File...</span>
              </button>

              <div className={`mx-2.5 my-1 h-px ${isDark ? "bg-[#383838]" : "bg-[#cfbfaa]"}`} />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveMenu(null);
                  setActiveSubmenu(null);
                  onSaveAs?.();
                }}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>Save</span>
                <span className={`shrink-0 font-mono text-[11px] tracking-wide whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>Ctrl+S</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveMenu(null);
                  setActiveSubmenu(null);
                  fileInputRef.current?.click();
                }}
                className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
              >
                <span>Import File (.orbit / .json / .ino)...</span>
                <span className={`shrink-0 font-mono text-[11px] tracking-wide whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>Ctrl+O</span>
              </button>

              <div className="relative" onMouseEnter={() => setActiveSubmenu("export")} onMouseLeave={() => setActiveSubmenu(null)}>
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="true"
                  aria-expanded={activeSubmenu === "export"}
                  onClick={() => setActiveSubmenu((prev) => (prev === "export" ? null : "export"))}
                  className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                  style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                >
                  <span>Export...</span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-zinc-400" : "text-[#785c47]"}`} />
                </button>

                {activeSubmenu === "export" && (
                  <div
                    className={`absolute left-full -top-1.5 ml-0.5 min-w-[270px] w-max rounded-md shadow-2xl py-1.5 z-50 border ${
                      isDark ? "bg-[#1f1f1f] border-[#383838] text-zinc-200" : "bg-[#ece3d6] border-[#cfbea9] text-[#2d1d14]"
                    }`}
                    style={{ boxSizing: "border-box", fontFamily: "Inter, Arial, sans-serif", fontSize: "13px", lineHeight: "18px", fontWeight: 400 }}
                    role="menu"
                    aria-label="Export"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveMenu(null);
                        setActiveSubmenu(null);
                        onExportProject?.();
                      }}
                      className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                      style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                    >
                      <span>Export Project (.orbit)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveMenu(null);
                        setActiveSubmenu(null);
                        onExportCircuit?.();
                      }}
                      className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                      style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                    >
                      <span>Export Circuit Only (.circuit.json)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveMenu(null);
                        setActiveSubmenu(null);
                        onExportSketch?.();
                      }}
                      className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                      style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                    >
                      <span>Export Active Sketch (.ino)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActiveMenu(null);
                        setActiveSubmenu(null);
                        onExportFolder?.();
                      }}
                      className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                      style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                    >
                      <span>Export Workspace Folder...</span>
                    </button>
                  </div>
                )}
              </div>

              <div className={`mx-2.5 my-1 h-px ${isDark ? "bg-[#383838]" : "bg-[#cfbfaa]"}`} />

              <div className="relative" onMouseEnter={() => setActiveSubmenu("template")} onMouseLeave={() => setActiveSubmenu(null)}>
                <button
                  type="button"
                  role="menuitem"
                  aria-haspopup="true"
                  aria-expanded={activeSubmenu === "template"}
                  onClick={() => setActiveSubmenu((prev) => (prev === "template" ? null : "template"))}
                  className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                  style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                >
                  <span>Open Template...</span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${isDark ? "text-zinc-400" : "text-[#785c47]"}`} />
                </button>

                {activeSubmenu === "template" && (
                  <div
                    className={`absolute left-full -top-1.5 ml-0.5 min-w-[330px] w-max rounded-md shadow-2xl py-1.5 z-50 border ${
                      isDark ? "bg-[#1f1f1f] border-[#383838] text-zinc-200" : "bg-[#ece3d6] border-[#cfbea9] text-[#2d1d14]"
                    }`}
                    style={{ boxSizing: "border-box", fontFamily: "Inter, Arial, sans-serif", fontSize: "13px", lineHeight: "18px", fontWeight: 400 }}
                    role="menu"
                    aria-label="Open Template"
                  >
                    {STARTER_TEMPLATES.map((tmpl, index) => (
                      <React.Fragment key={tmpl.id}>
                        {index === STARTER_TEMPLATES.length - 1 && <div className={`mx-2.5 my-1 h-px ${isDark ? "bg-[#383838]" : "bg-[#cfbfaa]"}`} />}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setActiveMenu(null);
                            setActiveSubmenu(null);
                            if (onLoadTemplate) onLoadTemplate(tmpl.templateId);
                            else if (onLoadRecentProject) onLoadRecentProject(tmpl.templateId);
                          }}
                          className={`w-full h-8 px-4 flex items-center justify-between gap-6 text-left whitespace-nowrap cursor-pointer transition ${isDark ? "hover:bg-[#2b2b2b] hover:text-white" : "hover:bg-[#ded0bf] hover:text-[#1a0f08]"}`}
                          style={{ font: "inherit", boxSizing: "border-box", padding: "0 14px" }}
                        >
                          <span className="min-w-0 truncate">{tmpl.title}</span>
                          <span className={`shrink-0 text-[10px] font-mono tracking-wider opacity-60 uppercase whitespace-nowrap ${isDark ? "text-zinc-400" : "text-[#785c47]"}`}>{tmpl.badge}</span>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className={`h-4 w-px mx-0.5 ${isDark ? "bg-[#262626]" : "bg-[#cfbfaa]"}`} />

        {/* Project Name (Editable without outer box/shape, underlined with pencil on the right) */}
        {isEditingTitle ? (
          <div className="flex items-center gap-1.5 py-0.5 text-xs font-semibold">
            <input
              type="text"
              value={titleValue}
              onChange={(e) => setTitleValue(e.target.value)}
              onBlur={handleTitleSubmit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") handleTitleSubmit();
                if (e.key === "Escape") setIsEditingTitle(false);
              }}
              onKeyUp={(e) => e.stopPropagation()}
              onKeyPress={(e) => e.stopPropagation()}
              autoFocus
              className={`bg-transparent outline-none border-b text-xs font-semibold py-0 px-0.5 ${isDark
                ? "text-white border-gray-400 focus:border-white"
                : "text-[#2d1d14] border-[#725743] focus:border-[#2d1d14]"
                }`}
              style={{ minWidth: "100px", width: `${Math.max(titleValue.length, 1) + 2}ch` }}
            />
            <Pencil className={`w-3 h-3 flex-shrink-0 ${isDark ? "text-gray-400" : "text-[#725743]"}`} />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setTitleValue(projectName);
              setIsEditingTitle(true);
            }}
            className={`group flex items-center gap-1.5 py-0.5 text-xs font-semibold transition cursor-pointer select-none ${isDark
              ? "text-gray-200 hover:text-white"
              : "text-[#2d1d14] hover:text-[#1a0f08]"
              }`}
            aria-label="Click to rename project"
          >
            <span className={`underline underline-offset-4 decoration-1 ${isDark ? "decoration-gray-500 group-hover:decoration-gray-300" : "decoration-[#b8a491] group-hover:decoration-[#725743]"}`}>
              {projectName}
            </span>
            <Pencil className={`w-3 h-3 flex-shrink-0 transition-colors ${isDark ? "text-gray-400 group-hover:text-white" : "text-[#725743] group-hover:text-[#2d1d14]"}`} />
          </button>
        )}

        {/* Save Button — Pure symbol without outer box/shape */}
        <button
          type="button"
          onClick={() => onSaveAs?.()}
          title="Save Project & File (Ctrl+S)"
          className={`p-1 flex items-center justify-center transition cursor-pointer ${isDark
            ? "text-gray-400 hover:text-white"
            : "text-[#725743] hover:text-[#1f140e]"
            }`}
          aria-label="Save to System (Ctrl+S)"
        >
          <Save className="w-4 h-4" strokeWidth={1.8} />
        </button>

        {/* Hardware Board & Port Selector in Develop Top Centre (Arduino IDE style) */}
        {activeWorkspace === "develop" && (
          <>
            <div className={`h-4 w-px mx-1 ${isDark ? "bg-[#262626]" : "bg-[#cfbfaa]"}`} />
            <div className="astronia-port-fix" style={{ display: "contents" }}>
              <HardwarePortSelector
                isDark={isDark}
                onShowNotification={onShowNotification}
              />
            </div>
          </>
        )}
      </div>

      {/* RIGHT: Undo, Redo, Run & Panel Toggle (Shifted exactly 45px from right window edge) */}
      <div
        className="astronia-top-actions flex items-center gap-2.5"
        style={{ marginRight: "45px" }}
      >
        {/* Undo Button */}
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className={`w-7 h-7 rounded-[5px] border flex items-center justify-center disabled:opacity-30 transition shadow-2xs cursor-pointer ${isDark
            ? "border-[#383838] text-gray-300 hover:bg-[#262626] hover:text-white disabled:border-[#262626] disabled:hover:bg-transparent"
            : "border-[#cfbea9] bg-transparent hover:bg-[#ded0bf]/40 text-[#2d1d14] disabled:border-[#ded0bf] disabled:hover:bg-transparent"
            }`}
          aria-label="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>

        {/* Redo Button */}
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className={`w-7 h-7 rounded-[5px] border flex items-center justify-center disabled:opacity-30 transition shadow-2xs cursor-pointer ${isDark
            ? "border-[#383838] text-gray-300 hover:bg-[#262626] hover:text-white disabled:border-[#262626] disabled:hover:bg-transparent"
            : "border-[#cfbea9] bg-transparent hover:bg-[#ded0bf]/40 text-[#2d1d14] disabled:border-[#ded0bf] disabled:hover:bg-transparent"
            }`}
          aria-label="Redo (Ctrl+Y)"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        {/* Primary Action Button: Verify & Upload in Develop, Run/Stop in Design & Explore */}
        {activeWorkspace === "develop" ? (
          <>
            <div className="relative">
              {verifyToast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide flex items-center gap-1.5 shadow-md pointer-events-none whitespace-nowrap z-50 select-none ${
                    verifyToast.success
                      ? isDark
                        ? "bg-[#252525] text-emerald-400 border border-[#383838]"
                        : "bg-[#2d1d14] text-[#faf5ee] border border-[#432616]"
                      : isDark
                        ? "bg-[#252525] text-rose-400 border border-rose-900/60"
                        : "bg-[#2d1d14] text-rose-300 border border-rose-900/40"
                  } orbit-pop-under`}
                >
                  <div
                    className={`absolute bottom-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-b-4 ${
                      isDark ? "border-b-[#252525]" : "border-b-[#2d1d14]"
                    }`}
                  />
                  {verifyToast.success ? (
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3 h-3 text-rose-400 shrink-0" />
                  )}
                  <span>{verifyToast.message}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setUploadToast(null);
                  window.dispatchEvent(new CustomEvent("astronia:compile"));
                }}
                className={`w-[88px] h-7 flex items-center justify-center gap-1.5 text-xs font-semibold rounded-[5px] border transition cursor-pointer select-none ${isDark
                  ? "border-[#383838] bg-[#262626] text-gray-200 hover:text-white"
                  : "border-[#cfbea9] bg-transparent text-[#2d1d14] hover:bg-[#ded0bf]/40"
                  }`}
                aria-label="Verify Code"
                title="Verify and compile code"
              >
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Verify</span>
              </button>
            </div>

            <div className="relative">
              {uploadToast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`absolute top-full left-1/2 -translate-x-1/2 mt-2 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide flex items-center gap-1.5 shadow-md pointer-events-none whitespace-nowrap z-50 select-none ${
                    uploadToast.success
                      ? isDark
                        ? "bg-[#252525] text-emerald-400 border border-[#383838]"
                        : "bg-[#2d1d14] text-[#faf5ee] border border-[#432616]"
                      : isDark
                        ? "bg-[#252525] text-rose-400 border border-rose-900/60"
                        : "bg-[#2d1d14] text-rose-300 border border-rose-900/40"
                  } orbit-pop-under`}
                >
                  <div
                    className={`absolute bottom-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-b-4 ${
                      isDark ? "border-b-[#252525]" : "border-b-[#2d1d14]"
                    }`}
                  />
                  {uploadToast.success ? (
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3 h-3 text-rose-400 shrink-0" />
                  )}
                  <span>{uploadToast.message}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setVerifyToast(null);
                  window.dispatchEvent(new CustomEvent("astronia:upload"));
                }}
                className={`w-[88px] h-7 flex items-center justify-center gap-1.5 text-xs font-semibold rounded-[5px] border transition cursor-pointer select-none ${isDark
                  ? "border-emerald-600/50 bg-emerald-700 text-white hover:bg-emerald-600"
                  : "border-[#b8a491] bg-[#ded0bf] text-[#2d1d14] hover:bg-[#cfbea9]"
                  }`}
                aria-label="Upload to Design workspace's Astronics Alpha board"
                title="Upload code to Design workspace's Astronics Alpha board"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggleSimulation}
            className={`flex items-center gap-1.5 px-1 py-1 text-xs font-bold tracking-wider transition cursor-pointer select-none ${isSimulating
              ? isDark
                ? "text-rose-400 hover:text-rose-300"
                : "text-[#8a3114] hover:text-[#5f1f0a]"
              : isDark
                ? "text-gray-200 hover:text-white"
                : "text-[#2d1d14] hover:text-[#1a0f08]"
              }`}
            aria-label={isSimulating ? "Stop Simulation" : "Run Simulation"}
          >
            {isSimulating ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>STOP</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>RUN</span>
              </>
            )}
          </button>
        )}

        {/* Toggle AI Panel Button — Pure symbol without outer box/shape */}
        {activeWorkspace !== "explore" && (
          <button
            type="button"
            onClick={() => {
              if (onToggleAiPanel) onToggleAiPanel();
              else window.dispatchEvent(new CustomEvent("astronia:toggle-ai-panel"));
            }}
            className={`p-1 flex items-center justify-center transition cursor-pointer ${isAiPanelOpen
              ? isDark
                ? "text-white"
                : "text-[#1f140e]"
              : isDark
                ? "text-gray-400 hover:text-white"
                : "text-[#725743] hover:text-[#1f140e]"
              }`}
            aria-label="Toggle Astronia AI panel"
            title="Toggle Astronia AI panel"
          >
            <PanelRight className="w-4 h-4" strokeWidth={1.8} />
          </button>
        )}
      </div>
      <style>{`
        @keyframes popUnderFade {
          0% {
            opacity: 0;
            transform: translate(-50%, -6px) scale(0.96);
          }
          12% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
          85% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -2px) scale(0.98);
          }
        }
        .orbit-pop-under {
          animation: popUnderFade 3.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .astronia-port-fix button {
          padding-left: 14px !important;
          padding-right: 12px !important;
          gap: 10px !important;
          align-items: center;
        }
      `}</style>
    </header>
  );
};

export default TopControlCenter;
