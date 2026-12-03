import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CircuitComponent, CircuitConnection } from "../../core/types/circuit";
import { compilerService, type CompilationDiagnostic, type CompilationResult } from "../../core/firmware/compilerService";
import {
  ARDUINO_LIBRARIES,
  type ArduinoLibraryCategory,
  type ArduinoLibrarySpec,
  insertLibraryInclude,
  isLibraryIncluded,
  loadInstalledLibraryIds,
  removeLibraryInclude,
  saveInstalledLibraryIds,
} from "../../core/firmware/arduinoLibraries";
import { tokenizeCppDocument, VSCODE_COLORS, VSCODE_LIGHT_COLORS, type CodeToken } from "../../core/firmware/cppSyntaxHighlighter";
import { useSettings } from "../../core/settings/SettingsContext";
import { useOptionalTheme } from "../../core/theme/ThemeContext";
import { toCanonicalBoardPinId } from "../../core/simulation/arduinoRuntime";
import { geminiCodeService, isGeminiApiKeyError, isGeminiAbortError, formatGeminiErrorMessage } from "../../core/ai/geminiCodeService";
import { GEMINI_MODEL_CONFIG } from "../../core/ai/modelConfig";
import { webSerialHardware } from "../../core/hardware/webSerialHardware";
import { projectStore } from "../../core/project/projectStore";
import { analyzeCodeWiringIssues } from "../../core/circuit/codeCircuitGuidance";
import OscilloscopeView from "./OscilloscopeView";
import {
  BookOpen, Check, ChevronDown, ChevronRight, ChevronUp, Copy,
  FileCode2, Maximize2, Minimize2,
  Plus, Search, Send, Square, Trash2,
  X, Activity, Eye, EyeOff, Loader2, Pencil, AlertCircle
} from "lucide-react";

interface DevelopWorkspaceProps {
  fileName?: string;
  onOpenFile?: () => void;
  code: string;
  onCodeChange: (code: string) => void;
  onUploadCode: (code: string, fileName?: string, targetBoardId?: string) => void;
  boards?: { id: string; name: string }[];
  activeBoardId?: string | null;
  onSelectBoard?: (boardId: string) => void;
  serialLogs: string[];
  onClearSerial: () => void;
  onSendSerial: (text: string) => void;
  pinStates: Record<string, boolean>;
  pwmValues: Record<string, number>;
  activeSketchPins?: string[];
  isSimulating: boolean;
  allComponents?: CircuitComponent[];
  connections?: CircuitConnection[];
  selectedComponent?: CircuitComponent | null;
  onSelectComponent?: (comp: CircuitComponent | null) => void;
  selectedWireId?: string | null;
  onSelectWire?: (wireId: string | null) => void;
  onPropertyChange?: (componentId: string, propertyKey: string, value: string | number | boolean) => void;
  onRotateComponent?: (componentId: string) => void;
  onDeleteComponent?: (componentId: string) => void;
  isRightPanelOpen?: boolean;
  onToggleRightPanel?: () => void;
  onUndoRedoStateChange?: (canUndo: boolean, canRedo: boolean) => void;
  onRegisterUndoRedo?: (handlers: { undo: () => void; redo: () => void }) => void;
  isActive?: boolean;
}

interface CodeHistoryEntry {
  code: string;
  selectionStart: number;
  selectionEnd: number;
}

interface SketchFile { id: string; name: string; code: string; savedAt: string; }
interface Template { id: string; title: string; meta: string; fileName: string; code: string; }
interface DiffLine { kind: "add" | "remove" | "same"; text: string; oldNo?: number; newNo?: number; }

const LIGHT_COLORS = {
  page: "#F3EEE5",
  panel: "#FBF9F5",
  editor: "#FFFFFF",
  line: "#D9D0C2",
  text: "#33291F",
  muted: "#897B6B",
  green: "#477B69",
  greenSoft: "#E7F0EA",
  amber: "#B77A2E",
  red: "#B85C4A",
  code: "#1D2430",
  gutter: "#F7F4EE",
  activeItem: "#F0ECE4",
  chip: "#F1ECE3",
  badgeBg: "#F4F0E8",
  tabInactive: "#F0E9DE",
  bottomBg: "#F8F5EF",
  diffAdd: "#EAF3EA",
  diffAddText: "#39714D",
  diffRemove: "#F9EAE5",
  diffRemoveText: "#B85C4A",
  btnNeutralBg: "#E9E1D5",
};

// Pure neutral black and charcoal palette matching Image 2 with zero blue tint
const DARK_COLORS = {
  page: "#000000",
  panel: "#121212",
  editor: "#000000",
  line: "#262626",
  text: "#e5e5e5",
  muted: "#888888",
  green: "#477B69",
  greenSoft: "rgba(71, 123, 105, 0.25)",
  amber: "#d99b38",
  red: "#e06c75",
  code: "#d4d4d4",
  gutter: "#0c0c0c",
  activeItem: "#222222",
  chip: "#1a1a1a",
  badgeBg: "#1a2620",
  tabInactive: "#1c1c1c",
  bottomBg: "#111111",
  diffAdd: "#14291c",
  diffAddText: "#4ade80",
  diffRemove: "#2d1616",
  diffRemoveText: "#f87171",
  btnNeutralBg: "#222222",
};

const FONT = 'Inter, "Segoe UI", Arial, sans-serif';
const MONO = 'Consolas, "SFMono-Regular", Menlo, monospace';

const useThemeSafe = () => {
  const theme = useOptionalTheme();
  return theme ?? { isDark: false, theme: "light" as const, toggleTheme: () => { }, setTheme: () => { }, colors: {} as Record<string, string> };
};

const TEMPLATES: Template[] = [
  { id: "blink", title: "Blink", meta: "Pin 13", fileName: "blink.ino", code: `// Astronia Starter: Blink\nvoid setup() {\n  pinMode(13, OUTPUT);\n  Serial.begin(115200);\n  Serial.println("Astronics Alpha ready.");\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(1000);\n  digitalWrite(13, LOW);\n  delay(1000);\n}` },
  { id: "button", title: "Push Button & LED", meta: "Pin 2", fileName: "button_led.ino", code: `// Push Button & LED\nconst int buttonPin = 2;\nconst int ledPin = 13;\n\nvoid setup() {\n  pinMode(ledPin, OUTPUT);\n  pinMode(buttonPin, INPUT_PULLUP);\n}\n\nvoid loop() {\n  digitalWrite(ledPin, digitalRead(buttonPin) == LOW);\n}` },
  { id: "servo", title: "Servo Sweep", meta: "SG90", fileName: "servo_sweep.ino", code: `#include <Servo.h>\n\nServo myservo;\n\nvoid setup() {\n  myservo.attach(9);\n}\n\nvoid loop() {\n  for (int pos = 0; pos <= 180; pos++) {\n    myservo.write(pos);\n    delay(15);\n  }\n}` },
  { id: "ultrasonic", title: "HC-SR04 Rangefinder", meta: "Ultrasonic", fileName: "ultrasonic.ino", code: `#define TRIGGER_PIN 4\n#define ECHO_PIN 5\n\nvoid setup() {\n  pinMode(TRIGGER_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  digitalWrite(TRIGGER_PIN, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIGGER_PIN, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIGGER_PIN, LOW);\n  long duration = pulseIn(ECHO_PIN, HIGH);\n  Serial.println(duration * 0.034 / 2);\n}` },
  { id: "tm1637", title: "TM1637 4-Digit Clock", meta: "TM1637", fileName: "tm1637_clock.ino", code: `#include <TM1637Display.h>\n\n#define CLK 2\n#define DIO 3\n\nTM1637Display display(CLK, DIO);\n\nvoid setup() {\n  display.setBrightness(7);\n}\n\nvoid loop() {\n  display.showNumberDecEx(1245, 0b01000000, true);\n  delay(1000);\n  display.showNumberDecEx(1245, 0x00, true);\n  delay(1000);\n}` },
  { id: "measuring-scale", title: "Digital Measuring Scale", meta: "TM1637 + HC-SR04", fileName: "digital_measuring_scale.ino", code: `#include <TM1637Display.h>\n\n// Pin Definitions\n#define TRIG_PIN 9\n#define ECHO_PIN 10\n#define CLK_PIN  2\n#define DIO_PIN  3\n\nTM1637Display display(CLK_PIN, DIO_PIN);\n\n// Custom "----" pattern for out-of-range readings\nconst uint8_t OUT_OF_RANGE[] = {\n  SEG_G, SEG_G, SEG_G, SEG_G\n};\n\nvoid setup() {\n  pinMode(TRIG_PIN, OUTPUT);\n  pinMode(ECHO_PIN, INPUT);\n  \n  display.setBrightness(7); // Brightness: 0 (dim) to 7 (brightest)\n  display.clear();\n  \n  Serial.begin(9600); // Optional: view readings in Serial Monitor\n}\n\n// Function to get a single distance reading in cm\nlong readDistanceCM() {\n  digitalWrite(TRIG_PIN, LOW);\n  delayMicroseconds(2);\n  \n  digitalWrite(TRIG_PIN, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG_PIN, LOW);\n  \n  // Timeout after 30ms (~500 cm max) so the code never hangs\n  long duration = pulseIn(ECHO_PIN, HIGH, 30000);\n  \n  if (duration == 0) return -1; // No echo received\n  \n  // Speed of sound = 0.0343 cm/us (divide by 2 for round trip)\n  return (duration * 0.0343) / 2;\n}\n\nvoid loop() {\n  long total = 0;\n  int validReadings = 0;\n\n  // Take 5 readings and average them for a stable display\n  for (int i = 0; i < 5; i++) {\n    long dist = readDistanceCM();\n    if (dist >= 2 && dist <= 400) {\n      total += dist;\n      validReadings++;\n    }\n    delay(20);\n  }\n\n  if (validReadings > 0) {\n    int avgDistance = total / validReadings;\n    display.showNumberDec(avgDistance, false); // Show distance in cm\n    \n    Serial.print("Distance: ");\n    Serial.print(avgDistance);\n    Serial.println(" cm");\n  } else {\n    display.setSegments(OUT_OF_RANGE); // Show "----" if too close or too far\n    Serial.println("Out of range");\n  }\n\n  delay(100);\n}` },
  { id: "telemetry", title: "Serial Telemetry", meta: "UART", fileName: "telemetry.ino", code: `void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  Serial.print("A0: ");\n  Serial.println(analogRead(A0));\n  delay(500);\n}` }
];

const nowLabel = () => {
  const d = new Date();
  return `Saved ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() >= 12 ? "PM" : "AM"}`;
};

function makeDiff(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  const out: DiffLine[] = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: "same", text: a[i] ?? "", oldNo: i + 1, newNo: j + 1 }); i++; j++; continue;
    }
    let matchB = -1, matchA = -1;
    for (let k = j; k < Math.min(b.length, j + 5); k++) if (b[k] === a[i]) { matchB = k; break; }
    for (let k = i; k < Math.min(a.length, i + 5); k++) if (a[k] === b[j]) { matchA = k; break; }
    if (matchB >= 0 && (matchA < 0 || matchB - j <= matchA - i)) {
      while (j < matchB) { out.push({ kind: "add", text: b[j] ?? "", newNo: j + 1 }); j++; }
    } else if (matchA >= 0) {
      while (i < matchA) { out.push({ kind: "remove", text: a[i] ?? "", oldNo: i + 1 }); i++; }
    } else {
      if (i < a.length) { out.push({ kind: "remove", text: a[i] ?? "", oldNo: i + 1 }); i++; }
      if (j < b.length) { out.push({ kind: "add", text: b[j] ?? "", newNo: j + 1 }); j++; }
    }
  }
  return out;
}

const DevelopPaletteContext = React.createContext<{ c: typeof DARK_COLORS; isDark: boolean }>({
  c: DARK_COLORS,
  isDark: true,
});

const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { title: string }> = React.memo(
  ({ title, children, style, ...btnProps }) => {
    const { c } = React.useContext(DevelopPaletteContext);
    return (
      <button
        title={title}
        {...btnProps}
        style={{
          width: 28,
          height: 27,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: `1px solid ${c.line}`,
          background: c.panel,
          color: c.muted,
          borderRadius: 3,
          cursor: "pointer",
          ...style,
        }}
      >
        {children}
      </button>
    );
  }
);

const ActionButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "green" | "neutral" | "outline" }> = React.memo(
  ({ tone = "outline", children, style, ...btnProps }) => {
    const { c } = React.useContext(DevelopPaletteContext);
    const colors =
      tone === "green"
        ? { bg: c.green, fg: "#FFFFFF", border: c.green }
        : tone === "neutral"
          ? { bg: c.btnNeutralBg, fg: c.text, border: c.line }
          : { bg: c.panel, fg: c.text, border: c.line };
    return (
      <button
        {...btnProps}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          height: 29,
          padding: "0 10px",
          border: `1px solid ${colors.border}`,
          background: colors.bg,
          color: colors.fg,
          borderRadius: 3,
          font: `600 11px ${FONT}`,
          cursor: btnProps.disabled ? "not-allowed" : "pointer",
          opacity: btnProps.disabled ? 0.6 : 1,
          whiteSpace: "nowrap",
          ...style,
        }}
      >
        {children}
      </button>
    );
  }
);

const SyntaxLine: React.FC<{ tokens: CodeToken[] }> = React.memo(({ tokens }) => {
  const { isDark } = React.useContext(DevelopPaletteContext);
  const palette = isDark ? VSCODE_COLORS : VSCODE_LIGHT_COLORS;
  return (
    <>
      {tokens.length
        ? tokens.map((token, index) => (
          <span
            key={index}
            style={{
              color: palette[token.type],
              fontStyle: token.type === "comment" ? "italic" : "normal",
            }}
          >
            {token.text}
          </span>
        ))
        : " "}
    </>
  );
});

const DevelopWorkspaceImpl: React.FC<DevelopWorkspaceProps> = (props) => {
  const {
    fileName = "sketch.ino", code, onCodeChange, onUploadCode, boards = [], activeBoardId = null, onSelectBoard, serialLogs, onClearSerial,
    onSendSerial, pinStates, pwmValues, activeSketchPins = [], isSimulating, allComponents = [], connections = [],
    isRightPanelOpen: controlledPanelOpen, onToggleRightPanel,
    onUndoRedoStateChange, onRegisterUndoRedo, isActive = true
  } = props;
  const { settings, updateSettings } = useSettings();
  const { isDark } = useThemeSafe();
  const c = isDark ? DARK_COLORS : LIGHT_COLORS;
  const paletteCtxValue = useMemo(() => ({ c, isDark }), [c, isDark]);

  // Load sketches from projectStore or initialize from active code
  const [sketches, setSketches] = useState<SketchFile[]>(() => {
    const storeSketches = projectStore.getProject().firmware.sketches;
    if (storeSketches && storeSketches.length > 0) {
      return storeSketches.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        savedAt: nowLabel(),
      }));
    }
    if (code && code.trim().length > 0) {
      return [{ id: "active", name: fileName || "sketch.ino", code, savedAt: nowLabel() }];
    }
    return [];
  });
  const [openTabIds, setOpenTabIds] = useState<string[]>(() => {
    const storeSketches = projectStore.getProject().firmware.sketches;
    if (storeSketches && storeSketches.length > 0) {
      return storeSketches.map((s) => s.id);
    }
    if (code && code.trim().length > 0) {
      return ["active"];
    }
    return [];
  });
  const [activeId, setActiveId] = useState<string>(() => {
    const activeFromStore = projectStore.getProject().firmware.activeSketchId;
    const storeSketches = projectStore.getProject().firmware.sketches;
    if (activeFromStore && storeSketches?.some((s) => s.id === activeFromStore)) {
      return activeFromStore;
    }
    if (storeSketches && storeSketches.length > 0 && storeSketches[0]) {
      return storeSketches[0].id;
    }
    if (code && code.trim().length > 0) {
      return "active";
    }
    return "";
  });

  // Automatically sync sketches to projectStore
  useEffect(() => {
    if (sketches.length > 0) {
      const userSketches = sketches.map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
        updatedAt: Date.now(),
      }));
      projectStore.setSketches(userSketches, activeId);
    }
  }, [sketches, activeId]);
  const [editingSketchId, setEditingSketchId] = useState<string | null>(null);
  const [editingSketchName, setEditingSketchName] = useState<string>("");
  const [editingOriginalName, setEditingOriginalName] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"serial" | "scope">("serial");
  const [leftPanelWidth, setLeftPanelWidth] = useState(240);
  const [rightPanelWidth, setRightPanelWidth] = useState(360);
  const [bottomHeight, setBottomHeight] = useState(190);
  const [isBottomCollapsed, setIsBottomCollapsed] = useState(false);

  const handleLeftResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = leftPanelWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const delta = moveEvent.clientX - startX;
      const newWidth = Math.min(420, Math.max(180, startWidth + delta));
      setLeftPanelWidth(newWidth);
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const handleRightResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = rightPanelWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const delta = startX - moveEvent.clientX;
      const newWidth = Math.min(540, Math.max(280, startWidth + delta));
      setRightPanelWidth(newWidth);
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };

  const handleBottomResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = isBottomCollapsed ? 35 : bottomHeight;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaY = startY - moveEvent.clientY;
      const targetHeight = startHeight + deltaY;
      if (targetHeight < 50) {
        setIsBottomCollapsed(true);
      } else {
        setIsBottomCollapsed(false);
        const newHeight = Math.min(540, Math.max(90, targetHeight));
        setBottomHeight(newHeight);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
  };
  const [prompt, setPrompt] = useState("");
  const [mode, setMode] = useState<"generate" | "fix">("generate");
  const [aiBusy, setAiBusy] = useState(false);
  const [streamingPreview, setStreamingPreview] = useState("");
  const [aiResult, setAiResult] = useState<{ code: string; original: string; explanation: string; kind: "generate" | "fix" } | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);
  const [_logs, setLogs] = useState<string[]>([
    "avr-gcc toolchain idle. Click Verify to compile, or Upload to flash the binary to the board.",
    "> Astronia ready.",
    "> Astronics Alpha environment initialized.",
    "> Workspace is ready. Press Verify to check C++ syntax."
  ]);
  const [diagnostics, setDiagnostics] = useState<CompilationDiagnostic[]>([]);
  const [compiling, setCompiling] = useState(false);
  const [serialInput, setSerialInput] = useState("");
  const [baudRate, setBaudRate] = useState("115200");
  const [showOutline, setShowOutline] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [showLibraries, setShowLibraries] = useState(true);
  const [libraryManagerOpen, setLibraryManagerOpen] = useState(false);
  const [librarySearch, setLibrarySearch] = useState("");
  const [libraryCategory, setLibraryCategory] = useState<"all" | "circuit" | ArduinoLibraryCategory>("all");
  const [installedLibraryIds, setInstalledLibraryIds] = useState<string[]>(() => loadInstalledLibraryIds());
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyDialog, setApiKeyDialog] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.geminiApiKey || "");
  const [pendingAction, setPendingAction] = useState<"generate" | "fix" | null>(null);
  const [savedAt, setSavedAt] = useState(nowLabel());
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const serialEndRef = useRef<HTMLDivElement>(null);
  const sketchHistoriesRef = useRef<Record<string, { entries: CodeHistoryEntry[]; index: number }>>({});
  const isNavigatingHistoryRef = useRef(false);
  const lastSnapshotTimeRef = useRef(Date.now());
  const recordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openSketches = useMemo(() => {
    return openTabIds
      .map((tabId) => sketches.find((s) => s.id === tabId))
      .filter((s): s is SketchFile => Boolean(s));
  }, [openTabIds, sketches]);

  const active = openSketches.find(s => s.id === activeId) || openSketches[0];
  const activeCode = active ? active.code : (sketches.length === 0 ? "" : "");
  const rightOpen = controlledPanelOpen ?? true;
  const tokens = useMemo(() => tokenizeCppDocument(activeCode), [activeCode]);

  // Strictly identifies the code file currently on screen
  const getFileOnScreen = useCallback((): { sketch: SketchFile | null; code: string; name: string } => {
    const activeFromOpen = openSketches.find((s) => s.id === activeId);
    const activeFromAll = sketches.find((s) => s.id === activeId);
    const targetSketch = activeFromOpen || openSketches[0] || activeFromAll || sketches[0] || null;

    const currentCode = (editorRef.current ? editorRef.current.value : "") || targetSketch?.code || activeCode || code || "";
    const currentName = targetSketch?.name || active?.name || fileName || "sketch.ino";

    return {
      sketch: targetSketch,
      code: currentCode,
      name: currentName,
    };
  }, [activeId, openSketches, sketches, activeCode, active?.name, fileName, code]);

  const updateUndoRedoFlags = useCallback((sketchId: string) => {
    const state = sketchHistoriesRef.current[sketchId];
    const canUndo = state ? state.index > 0 : false;
    const canRedo = state ? state.index < state.entries.length - 1 : false;
    onUndoRedoStateChange?.(canUndo, canRedo);
  }, [onUndoRedoStateChange]);

  const pushCodeHistory = useCallback((sketchId: string, newCode: string, immediate = false) => {
    if (isNavigatingHistoryRef.current) return;
    if (!sketchHistoriesRef.current[sketchId]) {
      sketchHistoriesRef.current[sketchId] = {
        entries: [{ code: newCode, selectionStart: 0, selectionEnd: 0 }],
        index: 0,
      };
      updateUndoRedoFlags(sketchId);
      return;
    }

    const state = sketchHistoriesRef.current[sketchId];
    const currentEntry = state.entries[state.index];
    if (currentEntry && currentEntry.code === newCode) return;

    const now = Date.now();
    const timeDiff = now - lastSnapshotTimeRef.current;
    const start = editorRef.current?.selectionStart ?? 0;
    const end = editorRef.current?.selectionEnd ?? start;

    if (!immediate && timeDiff < 600 && state.index > 0) {
      state.entries[state.index] = { code: newCode, selectionStart: start, selectionEnd: end };
      if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
      recordTimerRef.current = setTimeout(() => {
        lastSnapshotTimeRef.current = 0;
      }, 600);
      updateUndoRedoFlags(sketchId);
      return;
    }

    lastSnapshotTimeRef.current = now;
    if (recordTimerRef.current) clearTimeout(recordTimerRef.current);

    const nextEntries = state.entries.slice(0, state.index + 1);
    nextEntries.push({ code: newCode, selectionStart: start, selectionEnd: end });
    if (nextEntries.length > 80) nextEntries.shift();

    state.entries = nextEntries;
    state.index = nextEntries.length - 1;
    updateUndoRedoFlags(sketchId);
  }, [updateUndoRedoFlags]);

  const syncScroll = useCallback(() => {
    if (editorRef.current) {
      const top = editorRef.current.scrollTop;
      const left = editorRef.current.scrollLeft;
      if (gutterRef.current) {
        gutterRef.current.scrollTop = top;
      }
      if (preRef.current) {
        preRef.current.scrollTop = top;
        preRef.current.scrollLeft = left;
      }
    }
  }, []);

  const undoCode = useCallback(() => {
    const state = sketchHistoriesRef.current[activeId];
    if (!state || state.index <= 0) return;
    const targetIdx = state.index - 1;
    const entry = state.entries[targetIdx];
    if (!entry) return;

    isNavigatingHistoryRef.current = true;
    state.index = targetIdx;
    updateUndoRedoFlags(activeId);

    setSketches(prev => prev.map(s => s.id === activeId ? { ...s, code: entry.code, savedAt: nowLabel() } : s));
    setSavedAt(nowLabel());
    onCodeChange(entry.code);
    if (diagnostics.length) setDiagnostics([]);

    requestAnimationFrame(() => {
      if (editorRef.current) {
        editorRef.current.value = entry.code;
        editorRef.current.focus();
        const start = Math.min(entry.selectionStart, entry.code.length);
        const end = Math.min(entry.selectionEnd, entry.code.length);
        editorRef.current.setSelectionRange(start, end);
        syncScroll();
      }
      setTimeout(() => {
        isNavigatingHistoryRef.current = false;
      }, 50);
    });
  }, [activeId, diagnostics.length, onCodeChange, updateUndoRedoFlags, syncScroll]);

  const redoCode = useCallback(() => {
    const state = sketchHistoriesRef.current[activeId];
    if (!state || state.index >= state.entries.length - 1) return;
    const targetIdx = state.index + 1;
    const entry = state.entries[targetIdx];
    if (!entry) return;

    isNavigatingHistoryRef.current = true;
    state.index = targetIdx;
    updateUndoRedoFlags(activeId);

    setSketches(prev => prev.map(s => s.id === activeId ? { ...s, code: entry.code, savedAt: nowLabel() } : s));
    setSavedAt(nowLabel());
    onCodeChange(entry.code);
    if (diagnostics.length) setDiagnostics([]);

    requestAnimationFrame(() => {
      if (editorRef.current) {
        editorRef.current.value = entry.code;
        editorRef.current.focus();
        const start = Math.min(entry.selectionStart, entry.code.length);
        const end = Math.min(entry.selectionEnd, entry.code.length);
        editorRef.current.setSelectionRange(start, end);
        syncScroll();
      }
      setTimeout(() => {
        isNavigatingHistoryRef.current = false;
      }, 50);
    });
  }, [activeId, diagnostics.length, onCodeChange, updateUndoRedoFlags, syncScroll]);

  useEffect(() => {
    if (!sketchHistoriesRef.current[activeId]) {
      sketchHistoriesRef.current[activeId] = {
        entries: [{ code: activeCode, selectionStart: 0, selectionEnd: 0 }],
        index: 0,
      };
    }
    updateUndoRedoFlags(activeId);
  }, [activeId, activeCode, updateUndoRedoFlags]);

  useEffect(() => {
    syncScroll();
  }, [activeId, syncScroll]);

  useEffect(() => {
    onRegisterUndoRedo?.({ undo: undoCode, redo: redoCode });
    const onUndoEvent = () => undoCode();
    const onRedoEvent = () => redoCode();
    window.addEventListener("astronia:code-undo", onUndoEvent);
    window.addEventListener("astronia:code-redo", onRedoEvent);
    return () => {
      window.removeEventListener("astronia:code-undo", onUndoEvent);
      window.removeEventListener("astronia:code-redo", onRedoEvent);
    };
  }, [undoCode, redoCode, onRegisterUndoRedo]);

  useEffect(() => {
    if (isActive) {
      updateUndoRedoFlags(activeId);
      onRegisterUndoRedo?.({ undo: undoCode, redo: redoCode });
    }
  }, [isActive, activeId, updateUndoRedoFlags, onRegisterUndoRedo, undoCode, redoCode]);

  useEffect(() => {
    if (!isActive) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement;
      const isInput =
        (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) ||
        (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || (activeEl as HTMLElement).isContentEditable));

      if (isInput && !target?.closest?.(".develop-code-editor") && !target?.closest?.(".monaco-editor")) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) {
          redoCode();
        } else {
          undoCode();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        e.stopPropagation();
        redoCode();
        return;
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown, true);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown, true);
  }, [isActive, undoCode, redoCode]);
  const contextLines = useMemo(() => {
    const result: string[] = [];
    const map = new Map<string, CircuitComponent>();
    allComponents.forEach(c => { map.set(c.id, c); if (c.type !== "mcu" && c.type !== "microcontroller") result.push(`${c.name || c.type} (${c.type})`); });
    connections.forEach(w => {
      const from = map.get(w.from.componentId)?.name || w.from.componentId;
      const to = map.get(w.to.componentId)?.name || w.to.componentId;
      result.push(`Wire: ${from}.${w.from.pinId} ↔ ${to}.${w.to.pinId}`);
    });
    return result;
  }, [allComponents, connections]);

  const codeSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingParentCodeRef = useRef<string | null>(null);

  const flushCodeSync = useCallback(() => {
    if (codeSyncTimerRef.current) {
      clearTimeout(codeSyncTimerRef.current);
      codeSyncTimerRef.current = null;
    }
    if (pendingParentCodeRef.current !== null) {
      const latest = pendingParentCodeRef.current;
      pendingParentCodeRef.current = null;
      onCodeChange(latest);
    }
  }, [onCodeChange]);

  useEffect(() => {
    if (!isActive) {
      flushCodeSync();
    }
  }, [isActive, flushCodeSync]);

  useEffect(() => {
    return () => {
      if (codeSyncTimerRef.current) {
        clearTimeout(codeSyncTimerRef.current);
        codeSyncTimerRef.current = null;
      }
      if (pendingParentCodeRef.current !== null) {
        onCodeChange(pendingParentCodeRef.current);
        pendingParentCodeRef.current = null;
      }
    };
  }, [onCodeChange]);

  const updateActiveCode = useCallback((next: string, options?: { immediate?: boolean }) => {
    setSketches(prev => prev.map(s => s.id === activeId ? { ...s, code: next } : s));
    if (diagnostics.length) setDiagnostics([]);
    pushCodeHistory(activeId, next, options?.immediate);

    if (options?.immediate) {
      if (codeSyncTimerRef.current) {
        clearTimeout(codeSyncTimerRef.current);
        codeSyncTimerRef.current = null;
      }
      pendingParentCodeRef.current = null;
      const label = nowLabel();
      setSavedAt(label);
      setSketches(prev => prev.map(s => s.id === activeId ? { ...s, savedAt: label } : s));
      onCodeChange(next);
    } else {
      pendingParentCodeRef.current = next;
      if (codeSyncTimerRef.current) {
        clearTimeout(codeSyncTimerRef.current);
      }
      codeSyncTimerRef.current = setTimeout(() => {
        codeSyncTimerRef.current = null;
        if (pendingParentCodeRef.current !== null) {
          const latest = pendingParentCodeRef.current;
          pendingParentCodeRef.current = null;
          const label = nowLabel();
          setSavedAt(label);
          setSketches(prev => prev.map(s => s.id === activeId ? { ...s, savedAt: label } : s));
          onCodeChange(latest);
        }
      }, 180);
    }
  }, [activeId, diagnostics.length, onCodeChange, pushCodeHistory]);

  const compile = useCallback(async (
    target?: string,
    targetName?: string,
    options?: { silentToast?: boolean }
  ) => {
    const onScreen = getFileOnScreen();
    const effectiveCode = target !== undefined ? target : onScreen.code;
    const effectiveName = targetName !== undefined ? targetName : onScreen.name;

    if (!effectiveCode || effectiveCode.trim().length === 0) {
      const emptyResult: CompilationResult = {
        success: false,
        toolchain: "ast-syntactic-validator",
        target: effectiveName,
        diagnostics: [{
          file: effectiveName,
          line: 1,
          column: 1,
          severity: "error",
          message: "No active sketch to compile. Create a sketch first.",
        }],
        flashBytes: 0,
        maxFlashBytes: 32256,
        sramBytes: 0,
        maxSramBytes: 2048,
        outputLog: ["> [Compiler] Error: No active sketch. Click '+ New Sketch' to create a file and write code."],
      };
      setDiagnostics(emptyResult.diagnostics);
      setLogs(emptyResult.outputLog);
      setActiveTab("serial");
      if (!options?.silentToast) {
        window.dispatchEvent(new CustomEvent("astronia:compile-result", { detail: emptyResult }));
      }
      return emptyResult;
    }

    setCompiling(true);
    try {
      const result = await compilerService.compile(effectiveCode, effectiveName);
      setDiagnostics(result.diagnostics);
      setLogs(result.outputLog);
      setActiveTab("serial");
      if (!options?.silentToast) {
        window.dispatchEvent(new CustomEvent("astronia:compile-result", { detail: result }));
      }
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Compilation failed.";
      setLogs(prev => [...prev, `> [Compiler] ${message}`]);
      if (!options?.silentToast) {
        window.dispatchEvent(new CustomEvent("astronia:compile-result", { detail: { success: false, message } }));
      }
      return null;
    } finally { setCompiling(false); }
  }, [getFileOnScreen]);

  // Dedicated physical hardware flasher (used when triggered via Hardware Port Selector or when hardware is connected)
  const flashPhysicalHardware = useCallback(async () => {
    if (!webSerialHardware.isSupported()) {
      const reason =
        webSerialHardware.getUnsupportedReason() ||
        "Physical USB flashing requires a Chromium browser over HTTPS or localhost.";
      setLogs(prev => [...prev, `> [Hardware Flasher] ${reason}`]);
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: { success: false, message: reason }
      }));
      return;
    }

    const { code: codeToUpload, name: targetName } = getFileOnScreen();
    if (!codeToUpload || codeToUpload.trim().length === 0) {
      setLogs(prev => [...prev, "> [Hardware Flasher] Flashing cancelled: No sketch available to flash."]);
      return;
    }
    const result = await compile(codeToUpload, targetName, { silentToast: true });
    if (!result?.success) {
      const firstErr = result?.diagnostics?.find(d => d.severity === "error")?.message;
      setLogs(prev => [...prev, "> [Hardware Flasher] Flashing cancelled. Resolve compilation errors first."]);
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: {
          success: false,
          message: firstErr ? `Error: ${firstErr}` : "Compilation failed. Resolve errors before uploading.",
        }
      }));
      return;
    }

    const currentBoard = webSerialHardware.getBoard();
    setLogs(prev => [
      ...prev,
      `> [Hardware Flasher] Target: ${currentBoard ? `${currentBoard.company} ${currentBoard.model}` : "Astronics Alpha"} (${currentBoard?.portLabel || "USB"}) • Sketch: '${targetName}'`,
      "> [WebSerial] Initializing STK500v1 hardware flasher...",
    ]);
    const hardwareSuccess = await webSerialHardware.flashSketchToHardware(codeToUpload, targetName);
    if (hardwareSuccess) {
      if (allComponents.some((comp) => comp.type === "astronics-alpha")) {
        onUploadCode(codeToUpload, targetName, activeBoardId ?? undefined);
      }
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: { success: true, message: `'${targetName}' flashed and verified on physical hardware` }
      }));
    } else {
      const failureMsg = webSerialHardware.getFlashStatus().message || "Hardware upload failed";
      setLogs(prev => [...prev, `> [Hardware Flasher Error] ${failureMsg}`]);
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: { success: false, message: failureMsg }
      }));
    }
  }, [compile, getFileOnScreen, onUploadCode, allComponents, activeBoardId]);

  // Toolbar Upload button targets the Design workspace's virtual simulation board only
  // (Physical board flashing is triggered explicitly via HardwarePortSelector's "Upload Directly to Hardware" button)
  const upload = useCallback(async () => {
    // Strict Board Existence Guard for virtual simulation upload
    const hasBoard = allComponents.some((comp) => comp.type === "astronics-alpha");
    if (!hasBoard) {
      const msg = "Place an Astronics Alpha on the canvas first.";
      setLogs(prev => [...prev, `> [Upload] ${msg}`]);
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: { success: false, message: msg }
      }));
      return;
    }

    const { code: codeToUpload, name: targetName } = getFileOnScreen();
    if (!codeToUpload || codeToUpload.trim().length === 0) {
      setLogs(prev => [...prev, "> [Upload] Upload cancelled: No sketch available to upload."]);
      return;
    }

    const result = await compile(codeToUpload, targetName, { silentToast: true });
    if (!result?.success) {
      const firstErr = result?.diagnostics?.find(d => d.severity === "error")?.message;
      setLogs(prev => [...prev, "> [Upload] Upload cancelled. Resolve compilation errors first."]);
      window.dispatchEvent(new CustomEvent("astronia:upload-result", {
        detail: {
          success: false,
          message: firstErr ? `Error: ${firstErr}` : "Compilation failed. Resolve errors before uploading.",
        }
      }));
      return;
    }

    // Upload to the Design Workspace's virtual Astronics Alpha via unified RuntimeController
    setLogs(prev => [
      ...prev,
      `> [Virtual MCU] Compiled '${targetName}' (${result.flashBytes} bytes Flash, ${result.sramBytes} bytes SRAM).`,
      `> [Virtual MCU${activeBoardId ? `:${activeBoardId}` : ""}] Resetting virtual ATmega328P state and starting real-time simulation.`,
    ]);
    onUploadCode(codeToUpload, targetName, activeBoardId ?? undefined);
    window.dispatchEvent(new CustomEvent("astronia:upload-result", {
      detail: { success: true, message: `'${targetName}' loaded on virtual Astronics Alpha` }
    }));
  }, [compile, getFileOnScreen, onUploadCode, allComponents, activeBoardId]);

  useEffect(() => {
    const onCompile = () => { void compile(); };
    const onUploadEvent = () => { void upload(); };
    const onFlashHardwareEvent = () => { void flashPhysicalHardware(); };
    const onHardwareSerial = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (text) {
        setLogs(prev => [...prev, text]);
      }
    };

    window.addEventListener("astronia:compile", onCompile);
    window.addEventListener("astronia:upload", onUploadEvent);
    window.addEventListener("astronia:flash-hardware", onFlashHardwareEvent);
    window.addEventListener("astronia:hardware-serial-data", onHardwareSerial);

    return () => {
      window.removeEventListener("astronia:compile", onCompile);
      window.removeEventListener("astronia:upload", onUploadEvent);
      window.removeEventListener("astronia:flash-hardware", onFlashHardwareEvent);
      window.removeEventListener("astronia:hardware-serial-data", onHardwareSerial);
    };
  }, [compile, upload, flashPhysicalHardware]);

  useEffect(() => { serialEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [serialLogs, activeTab]);

  // Synchronize sketches when a template, imported project, or code file is loaded
  useEffect(() => {
    const handleTemplateLoaded = (e: Event) => {
      const customEvent = e as CustomEvent<{
        code: string;
        name?: string;
        fileName?: string;
        sketches?: Array<{ id: string; name: string; code: string }>;
        activeSketchId?: string;
      }>;
      const incomingSketches = customEvent.detail?.sketches;
      if (Array.isArray(incomingSketches) && incomingSketches.length > 0) {
        const mapped: SketchFile[] = incomingSketches.map((s, idx) => ({
          id: s.id || `sketch_${idx}`,
          name: s.name || `sketch${idx + 1}.ino`,
          code: s.code ?? "",
          savedAt: nowLabel(),
        }));
        const targetId =
          customEvent.detail?.activeSketchId &&
          mapped.some((s) => s.id === customEvent.detail.activeSketchId)
            ? customEvent.detail.activeSketchId
            : mapped[0]!.id;
        setSketches(mapped);
        setOpenTabIds(mapped.map((s) => s.id));
        setActiveId(targetId);
        setDiagnostics([]);
        return;
      }

      const newCode = customEvent.detail?.code ?? code;
      const newName = customEvent.detail?.fileName ?? fileName ?? "main.ino";
      const mainSketch: SketchFile = {
        id: "sketch_main",
        name: newName,
        code: newCode,
        savedAt: nowLabel(),
      };
      setSketches([mainSketch]);
      setOpenTabIds(["sketch_main"]);
      setActiveId("sketch_main");
      setDiagnostics([]);
    };

    const handleImportCodeEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ code: string; fileName?: string }>;
      const importedCode = customEvent.detail?.code ?? "";
      const importedName = customEvent.detail?.fileName || "imported_sketch.ino";
      setSketches((prev) => {
        const existing = prev.find((s) => s.name.toLowerCase() === importedName.toLowerCase());
        if (existing) {
          setOpenTabIds((tabs) => (tabs.includes(existing.id) ? tabs : [...tabs, existing.id]));
          setActiveId(existing.id);
          return prev.map((s) =>
            s.id === existing.id ? { ...s, code: importedCode, savedAt: nowLabel() } : s
          );
        }
        const next: SketchFile = {
          id: `imported-${Date.now()}`,
          name: importedName,
          code: importedCode,
          savedAt: nowLabel(),
        };
        setOpenTabIds((tabs) => [...tabs, next.id]);
        setActiveId(next.id);
        return [...prev, next];
      });
      setDiagnostics([]);
      setAiResult(null);
    };

    window.addEventListener("astronia:template-loaded", handleTemplateLoaded);
    window.addEventListener("astronia:import-code", handleImportCodeEvent);
    return () => {
      window.removeEventListener("astronia:template-loaded", handleTemplateLoaded);
      window.removeEventListener("astronia:import-code", handleImportCodeEvent);
    };
  }, [code, fileName]);

  useEffect(() => {
    if (code && code.trim().length > 0) {
      if (sketches.length === 0) {
        const newSketch: SketchFile = {
          id: "active",
          name: fileName || "sketch.ino",
          code,
          savedAt: nowLabel(),
        };
        setSketches([newSketch]);
        setOpenTabIds(["active"]);
        setActiveId("active");
      } else if (code !== activeCode) {
        setSketches((prev) => {
          const targetId = activeId || prev[0]?.id;
          if (!targetId) return prev;
          return prev.map((s) => (s.id === targetId ? { ...s, code, name: fileName || s.name } : s));
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, fileName]);

  const createSketch = () => {
    const names = new Set(sketches.map(s => s.name.toLowerCase()));
    let name = "sketch.ino", i = 1;
    while (names.has(name.toLowerCase())) name = `sketch${i++}.ino`;
    const next = { id: `sketch-${Date.now()}`, name, code: `// ${name}\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n`, savedAt: nowLabel() };
    setSketches(prev => [...prev, next]);
    setOpenTabIds(prev => [...prev, next.id]);
    setActiveId(next.id);
    onCodeChange(next.code);
    setDiagnostics([]);
  };

  const chooseTemplate = (template: Template) => {
    const names = new Set(sketches.map(s => s.name.toLowerCase()));
    let name = template.fileName, n = 1;
    while (names.has(name.toLowerCase())) name = `${template.fileName.replace(/\.ino$/, "")}_${n++}.ino`;
    const next = { id: `template-${Date.now()}`, name, code: template.code, savedAt: nowLabel() };
    setSketches(prev => [...prev, next]);
    setOpenTabIds(prev => [...prev, next.id]);
    setActiveId(next.id);
    onCodeChange(next.code);
    setDiagnostics([]);
    setAiResult(null);
  };

  const installedLibrarySet = useMemo(() => new Set(installedLibraryIds), [installedLibraryIds]);

  const circuitComponentTypes = useMemo(
    () => new Set(allComponents.map((comp) => comp.type.toLowerCase())),
    [allComponents]
  );

  const sidebarLibraries = useMemo(() => {
    return ARDUINO_LIBRARIES
      .filter((lib) => installedLibrarySet.has(lib.id))
      .slice()
      .sort((a, b) => {
        const aInCircuit = a.componentTypes.some((t) => circuitComponentTypes.has(t)) ? 1 : 0;
        const bInCircuit = b.componentTypes.some((t) => circuitComponentTypes.has(t)) ? 1 : 0;
        if (aInCircuit !== bInCircuit) return bInCircuit - aInCircuit;
        const aIncl = isLibraryIncluded(activeCode, a) ? 1 : 0;
        const bIncl = isLibraryIncluded(activeCode, b) ? 1 : 0;
        if (aIncl !== bIncl) return bIncl - aIncl;
        return 0;
      });
  }, [installedLibrarySet, circuitComponentTypes, activeCode]);

  const filteredManagerLibraries = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return ARDUINO_LIBRARIES.filter((lib) => {
      if (libraryCategory === "circuit") {
        if (!lib.componentTypes.some((t) => circuitComponentTypes.has(t))) return false;
      } else if (libraryCategory !== "all") {
        if (lib.category !== libraryCategory) return false;
      }
      if (!q) return true;
      return (
        lib.name.toLowerCase().includes(q) ||
        lib.header.toLowerCase().includes(q) ||
        lib.componentLabel.toLowerCase().includes(q) ||
        lib.description.toLowerCase().includes(q) ||
        lib.author.toLowerCase().includes(q) ||
        lib.componentTypes.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [librarySearch, libraryCategory, circuitComponentTypes]);

  const handleToggleLibraryInstalled = useCallback((libId: string) => {
    setInstalledLibraryIds((prev) => {
      const next = prev.includes(libId) ? prev.filter((id) => id !== libId) : [...prev, libId];
      saveInstalledLibraryIds(next);
      return next;
    });
  }, []);

  const handleToggleLibraryInclude = useCallback((lib: ArduinoLibrarySpec) => {
    if (!installedLibrarySet.has(lib.id)) {
      setInstalledLibraryIds((prev) => {
        if (prev.includes(lib.id)) return prev;
        const next = [...prev, lib.id];
        saveInstalledLibraryIds(next);
        return next;
      });
    }

    if (!active) {
      const starter = `#include <${lib.header}>\n\nvoid setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n}\n`;
      const newSketch: SketchFile = {
        id: `sketch-${Date.now()}`,
        name: "sketch.ino",
        code: starter,
        savedAt: nowLabel(),
      };
      setSketches((prev) => [...prev, newSketch]);
      setOpenTabIds((prev) => [...prev, newSketch.id]);
      setActiveId(newSketch.id);
      onCodeChange(starter);
      setLogs((prev) => [...prev, `> [Libraries] Included #include <${lib.header}> in sketch.ino`]);
      return;
    }

    const currentlyIncluded = isLibraryIncluded(activeCode, lib);
    const updatedCode = currentlyIncluded
      ? removeLibraryInclude(activeCode, lib)
      : insertLibraryInclude(activeCode, lib);
    updateActiveCode(updatedCode, { immediate: true });
    setLogs((prev) => [
      ...prev,
      currentlyIncluded
        ? `> [Libraries] Removed #include <${lib.header}> from ${active.name}`
        : `> [Libraries] Included #include <${lib.header}> (${lib.name} v${lib.version})`,
    ]);
  }, [active, activeCode, installedLibrarySet, onCodeChange, updateActiveCode]);

  const handleLoadLibraryExample = useCallback((lib: ArduinoLibrarySpec) => {
    if (!installedLibrarySet.has(lib.id)) {
      setInstalledLibraryIds((prev) => {
        if (prev.includes(lib.id)) return prev;
        const next = [...prev, lib.id];
        saveInstalledLibraryIds(next);
        return next;
      });
    }
    const names = new Set(sketches.map((s) => s.name.toLowerCase()));
    let name = lib.exampleFileName;
    let n = 1;
    while (names.has(name.toLowerCase())) {
      name = `${lib.exampleFileName.replace(/\.ino$/, "")}_${n++}.ino`;
    }
    const next: SketchFile = {
      id: `lib-${lib.id}-${Date.now()}`,
      name,
      code: lib.exampleCode,
      savedAt: nowLabel(),
    };
    setSketches((prev) => [...prev, next]);
    setOpenTabIds((prev) => [...prev, next.id]);
    setActiveId(next.id);
    onCodeChange(next.code);
    setDiagnostics([]);
    setAiResult(null);
    setLibraryManagerOpen(false);
    setLogs((prev) => [
      ...prev,
      `> [Libraries] Loaded ${lib.name} example (${name}) with #include <${lib.header}>`,
    ]);
  }, [installedLibrarySet, onCodeChange, sketches]);

  const selectSketch = (sketch: SketchFile) => {
    // Flush current on-screen editor edits for the outgoing sketch before switching
    if (editorRef.current && activeId && activeId !== sketch.id) {
      const currentLiveVal = editorRef.current.value;
      setSketches(prev => prev.map(s => s.id === activeId ? { ...s, code: currentLiveVal, savedAt: nowLabel() } : s));
    }
    setOpenTabIds(prev => prev.includes(sketch.id) ? prev : [...prev, sketch.id]);
    setActiveId(sketch.id);
    onCodeChange(sketch.code);
    setDiagnostics([]);
    setAiResult(null);
  };

  // Close tab: ONLY removes the tab from the top editor tab bar, preserves sketch in sketches list!
  const closeTab = (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    const closingIndex = openTabIds.indexOf(id);
    const remainingTabs = openTabIds.filter((tabId) => tabId !== id);
    setOpenTabIds(remainingTabs);

    if (id === activeId) {
      if (remainingTabs.length > 0) {
        const nextIndex = Math.max(0, Math.min(closingIndex, remainingTabs.length - 1));
        const nextId = remainingTabs[nextIndex] || remainingTabs[0];
        const nextSketch = sketches.find((s) => s.id === nextId);
        if (nextSketch) {
          setActiveId(nextSketch.id);
          onCodeChange(nextSketch.code);
          setDiagnostics([]);
          setAiResult(null);
        }
      } else {
        setActiveId("");
        onCodeChange("");
        setDiagnostics([]);
        setAiResult(null);
      }
    }
  };

  // Delete sketch: Deletes the file from the sketches sidebar and removes from open tabs if present
  const deleteSketch = (id: string) => {
    const remaining = sketches.filter((s) => s.id !== id);
    setSketches(remaining);
    const remainingTabs = openTabIds.filter((tabId) => tabId !== id);
    setOpenTabIds(remainingTabs);
    if (id === activeId) {
      if (remainingTabs.length > 0) {
        const nextId = remainingTabs[0]!;
        const nextSketch = remaining.find((s) => s.id === nextId);
        if (nextSketch) {
          setActiveId(nextSketch.id);
          onCodeChange(nextSketch.code);
        }
      } else if (remaining.length > 0) {
        setActiveId(remaining[0]!.id);
        setOpenTabIds([remaining[0]!.id]);
        onCodeChange(remaining[0]!.code);
      } else {
        setActiveId("");
        onCodeChange("");
      }
    }
  };
  const startRenameSketch = (id: string) => {
    const target = sketches.find(s => s.id === id);
    if (!target) return;
    setEditingSketchId(id);
    setEditingSketchName(target.name);
    setEditingOriginalName(target.name);
  };

  const commitSketchRename = (id: string, name: string) => {
    setEditingSketchId(null);
    const trimmed = name.trim();
    if (!trimmed) {
      if (editingOriginalName) {
        setSketches(prev => prev.map(s => s.id === id ? { ...s, name: editingOriginalName } : s));
      }
      return;
    }
    const clean = trimmed.includes(".") ? trimmed : `${trimmed}.ino`;
    setSketches(prev => prev.map(s => s.id === id ? { ...s, name: clean } : s));
  };

  const cancelSketchRename = (id: string) => {
    if (editingOriginalName) {
      setSketches(prev => prev.map(s => s.id === id ? { ...s, name: editingOriginalName } : s));
    }
    setEditingSketchId(null);
  };

  const [aiError, setAiError] = useState<string | null>(null);

  const resolvedKey = () => geminiCodeService.resolveApiKey(settings.geminiApiKey);
  const handleStopAi = () => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiBusy(false);
  };

  const runAi = async (action: "generate" | "fix", overrideKey?: string) => {
    const key = overrideKey?.trim() || resolvedKey();
    if (!key) {
      setPendingAction(action);
      setApiKeyDialog(true);
      setApiKeyDraft(settings.geminiApiKey || "");
      return;
    }
    if (action === "generate" && !prompt.trim()) return;
    flushCodeSync();
    const { code: liveCode, name: liveName } = getFileOnScreen();
    if (action === "fix" && (!liveCode || liveCode.trim().length === 0)) {
      setAiError("No code in editor to fix. Create or open a sketch first.");
      setLogs(prev => [...prev, "> [Astronia] No code in editor to fix. Create a sketch first."]);
      return;
    }

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setAiError(null);
    setMode(action);
    setAiBusy(true);
    setStreamingPreview("");
    setAiResult(null);

    try {
      if (action === "generate") {
        const generated = await geminiCodeService.generateSketch({
          prompt: prompt.trim(),
          circuitContext: contextLines,
          apiKey: key,
          signal: controller.signal,
          onChunk: (partial) => {
            if (!controller.signal.aborted) {
              setStreamingPreview(partial);
            }
          },
        });
        if (controller.signal.aborted) return;
        setAiResult({
          code: generated,
          original: liveCode,
          explanation: `Generated Arduino sketch for: ${prompt.trim()}`,
          kind: "generate",
        });
      } else {
        // Automatically compile live code first if compiler diagnostics are empty
        let diagsToFix = [...diagnostics];
        if (diagsToFix.length === 0) {
          const checkRes = await compile(liveCode, liveName, { silentToast: true });
          if (controller.signal.aborted) return;
          if (checkRes?.diagnostics && checkRes.diagnostics.length > 0) {
            diagsToFix = [...checkRes.diagnostics];
          }
        }

        // Also surface hardware pin/wiring mismatches so Fix Diagnostics repairs pin assignments
        const wiringIssues = analyzeCodeWiringIssues(allComponents, connections, liveCode);
        wiringIssues.forEach((issue) => {
          diagsToFix.push({
            file: liveName,
            line: 1,
            column: 1,
            severity: issue.type === "info" ? "warning" : "error",
            message: `[Circuit Wiring] ${issue.title}: ${issue.message}`,
          });
        });

        const fixed = await geminiCodeService.fixCompilationErrors({
          code: liveCode,
          diagnostics: diagsToFix,
          circuitContext: contextLines,
          userNotes: prompt.trim() || undefined,
          allowAuditWhenClean: true,
          apiKey: key,
          signal: controller.signal,
          onChunk: (partial) => {
            if (!controller.signal.aborted) {
              setStreamingPreview(partial);
            }
          },
        });
        if (controller.signal.aborted) return;
        const normalizedOrig = liveCode.replace(/\r\n/g, "\n").trim();
        const normalizedFixed = fixed.fixedCode.replace(/\r\n/g, "\n").trim();
        if (fixed.unchanged || normalizedOrig === normalizedFixed) {
          const noChangeMsg =
            diagsToFix.length > 0 || prompt.trim().length > 0
              ? "Astronia AI returned the same code with 0 changes. Specify the exact fix or edit you want in the prompt box and click Send again."
              : "No syntax or wiring issues were found to change. Describe the modification you want in the prompt box and click Send.";
          setAiError(noChangeMsg);
          setLogs(prev => [...prev, `> [Astronia] ${noChangeMsg}`]);
          return;
        }
        setAiResult({
          code: fixed.fixedCode,
          original: liveCode,
          explanation: fixed.explanation,
          kind: "fix",
        });
      }
      setLogs(prev => [...prev, `> [Astronia] ${action === "generate" ? "Code generation" : "Diagnostic repair"} complete. Review the suggested diff.`]);
    } catch (error) {
      if (isGeminiAbortError(error) || controller.signal.aborted) {
        setLogs(prev => [...prev, "> [Astronia] Generation stopped."]);
        return;
      }
      const isKeyErr = isGeminiApiKeyError(error);
      const message = isKeyErr
        ? "Gemini API Key Error: Your API key is missing, invalid, or expired. Please generate a new key on Google AI Studio and insert it."
        : formatGeminiErrorMessage(error);

      setAiError(message);
      setLogs(prev => [...prev, `> [Astronia Error] ${message}`]);

      // If it's an API key error, automatically prompt user to generate and insert new key
      if (isKeyErr) {
        setPendingAction(action);
        setApiKeyDialog(true);
        setApiKeyDraft(settings.geminiApiKey || "");
      }
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
      }
      setAiBusy(false);
    }
  };
  const applyAi = async () => {
    if (!aiResult) return;
    updateActiveCode(aiResult.code, { immediate: true });
    const activeName = active?.name || "sketch.ino";
    setLogs(prev => [...prev, `> [Astronia] ${aiResult.kind === "fix" ? "Repaired" : "Generated"} code applied to ${activeName}.`]);
    const result = await compile(aiResult.code, activeName);
    if (result?.success) setLogs(prev => [...prev, `> [Astronia] Verification passed. Flash ${result.flashBytes} bytes; SRAM ${result.sramBytes} bytes.`]);
    setAiResult(null);
  };
  const saveApiKey = () => {
    const newKey = apiKeyDraft.trim();
    updateSettings({ geminiApiKey: newKey });
    setApiKeyDialog(false);
    setAiError(null);
    const action = pendingAction;
    setPendingAction(null);
    if (action && newKey) {
      window.setTimeout(() => {
        void runAi(action, newKey);
      }, 50);
    }
  };
  const sendSerial = (event: React.FormEvent) => {
    event.preventDefault();
    if (!serialInput.trim()) return;
    const textToSend = serialInput.trim();
    onSendSerial(textToSend);
    webSerialHardware.sendSerialText(textToSend).catch(() => { });
    setLogs(prev => [...prev, `[Serial TX] ${textToSend}`]);
    setSerialInput("");
  };
  const handleEditorKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) {
        redoCode();
      } else {
        undoCode();
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      event.stopPropagation();
      redoCode();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault(); const el = event.currentTarget; const start = el.selectionStart, end = el.selectionEnd;
      const next = activeCode.slice(0, start) + "  " + activeCode.slice(end); updateActiveCode(next, { immediate: true });
      requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = start + 2; });
      return;
    }
    if (event.key === "Enter") {
      lastSnapshotTimeRef.current = 0;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); void compile(); }
  };
  const hasBoard = useMemo(
    () => allComponents.some((comp) => comp.type === "astronics-alpha"),
    [allComponents]
  );

  const wiredPins = useMemo(() => {
    const boardIds = new Set(
      allComponents.filter((comp) => comp.type === "astronics-alpha").map((comp) => comp.id)
    );
    const pins = new Set<string>();
    for (const conn of connections) {
      if (boardIds.has(conn.from.componentId)) {
        const p = toCanonicalBoardPinId(conn.from.pinId);
        if (/^(D\d+|A[0-5])$/.test(p)) pins.add(p);
      }
      if (boardIds.has(conn.to.componentId)) {
        const p = toCanonicalBoardPinId(conn.to.pinId);
        if (/^(D\d+|A[0-5])$/.test(p)) pins.add(p);
      }
    }
    return Array.from(pins);
  }, [allComponents, connections]);

  const diff = useMemo(() => aiResult ? makeDiff(aiResult.original, aiResult.code) : [], [aiResult]);

  const sectionLabel: React.CSSProperties = { fontSize: 10, fontWeight: 700, letterSpacing: ".07em", color: c.muted };
  const smallText: React.CSSProperties = { fontSize: 11, color: c.muted };

  return (
    <DevelopPaletteContext.Provider value={paletteCtxValue}>
      <div style={{ width: "100%", height: "100%", minHeight: 0, display: "flex", overflow: "hidden", background: c.page, color: c.text, fontFamily: FONT, fontSize: 12, borderTop: `1px solid ${c.line}` }}>
        <style>{`
        .orbit-editor-tabs-scroll { scrollbar-width: none; }
        .orbit-editor-tabs-scroll::-webkit-scrollbar { display: none; }
      `}</style>
        {/* Develop Sidebar */}
        <aside style={{ width: leftPanelWidth, minWidth: 180, maxWidth: 420, flex: `0 0 ${leftPanelWidth}px`, display: "flex", flexDirection: "column", borderRight: `1px solid ${c.line}`, background: c.panel, minHeight: 0 }}>
          <div style={{ height: 42, flex: "0 0 42px", display: "flex", alignItems: "center", padding: "0 12px", borderBottom: `1px solid ${c.line}` }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".06em" }}>DEVELOP</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            <div data-tour="develop-sketches" style={{ padding: "13px 12px 6px", display: "flex", alignItems: "center", justifyContent: "space-between" }}><span style={sectionLabel}>SKETCHES</span><IconButton title="New sketch" onClick={createSketch}><Plus size={13} /></IconButton></div>
            <div data-tour="develop-sketches" style={{ padding: "0 7px 10px" }}>
              {sketches.length === 0 ? (
                <div style={{ padding: "8px 7px", fontSize: 11, color: c.muted, fontStyle: "italic" }}>No sketches open</div>
              ) : (
                sketches.map(sketch => <div key={sketch.id} onClick={() => selectSketch(sketch)} style={{ height: 29, display: "flex", alignItems: "center", gap: 7, padding: "0 7px", marginBottom: 2, cursor: "pointer", border: `1px solid ${activeId === sketch.id ? c.line : "transparent"}`, borderRadius: 2, background: activeId === sketch.id ? c.activeItem : "transparent", color: c.text }}>
                  <Pencil size={12} color={activeId === sketch.id ? c.green : c.muted} /><span style={{ flex: 1, fontSize: 11, fontWeight: activeId === sketch.id ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sketch.name}</span>
                  <IconButton title="Rename sketch" onClick={e => { e.stopPropagation(); startRenameSketch(sketch.id); }} style={{ width: 22, height: 22, border: "none", background: "transparent" }}><Pencil size={12} /></IconButton>
                  <IconButton title="Delete sketch" onClick={e => { e.stopPropagation(); deleteSketch(sketch.id); }} style={{ width: 22, height: 22, border: "none", background: "transparent" }}><Trash2 size={12} /></IconButton>
                  {activeId === sketch.id && <span style={{ width: 6, height: 6, borderRadius: 2, background: c.green }} />}
                </div>)
              )}
            </div>
            <div data-tour="develop-templates" style={{ padding: "2px 12px 7px" }}><span style={sectionLabel}>TEMPLATES</span></div>
            <div data-tour="develop-templates" style={{ padding: "0 7px 10px" }}>
              {TEMPLATES.map(template => <button key={template.id} onClick={() => chooseTemplate(template)} style={{ width: "100%", height: 25, display: "flex", alignItems: "center", gap: 7, border: 0, background: "transparent", padding: "0 10px", color: c.text, textAlign: "left", cursor: "pointer", font: `500 11px ${FONT}` }}><FileCode2 size={13} color={c.muted} /><span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{template.title}</span><span style={{ fontSize: 10.5, color: c.muted, whiteSpace: "nowrap" }}>{template.meta}</span></button>)}
            </div>

            {/* Libraries (Arduino IDE #include) */}
            <div data-tour="develop-libraries" style={{ borderTop: `1px solid ${c.line}`, padding: "10px 12px 6px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
              <button
                type="button"
                onClick={() => setShowLibraries((v) => !v)}
                style={{
                  border: 0,
                  background: "transparent",
                  padding: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                  cursor: "pointer",
                  color: c.muted,
                }}
              >
                {showLibraries ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span style={sectionLabel}>LIBRARIES ({sidebarLibraries.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setLibraryManagerOpen(true)}
                title="Open Arduino Library Manager"
                style={{
                  height: 20,
                  padding: "0 7px",
                  border: `1px solid ${c.line}`,
                  borderRadius: 3,
                  background: c.editor,
                  color: c.text,
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Manage
              </button>
            </div>
            {showLibraries && (
              <div data-tour="develop-libraries" style={{ padding: "0 7px 10px" }}>
                {sidebarLibraries.map((lib) => {
                  const included = isLibraryIncluded(activeCode, lib);
                  const inCircuit = lib.componentTypes.some((t) => circuitComponentTypes.has(t));
                  return (
                    <div
                      key={lib.id}
                      style={{
                        height: 27,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "0 8px",
                        marginBottom: 2,
                        borderRadius: 2,
                        border: `1px solid ${included ? c.line : "transparent"}`,
                        background: included ? c.activeItem : "transparent",
                      }}
                    >
                      <BookOpen size={12} color={included ? c.green : c.muted} style={{ flexShrink: 0 }} />
                      <span
                        title={`#include <${lib.header}> — ${lib.componentLabel}`}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 11,
                          fontWeight: included ? 700 : 500,
                          color: c.text,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {lib.header}
                      </span>
                      {inCircuit && (
                        <span
                          title={`Used by ${lib.componentLabel} in your Design workspace`}
                          style={{
                            fontSize: 9,
                            fontWeight: 700,
                            padding: "1px 4px",
                            borderRadius: 2,
                            border: `1px solid ${c.line}`,
                            color: c.green,
                            background: c.greenSoft,
                            flexShrink: 0,
                          }}
                        >
                          CIRCUIT
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleLibraryInclude(lib)}
                        title={included ? `Remove #include <${lib.header}>` : `Insert #include <${lib.header}>`}
                        style={{
                          height: 19,
                          padding: "0 6px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 3,
                          border: `1px solid ${c.line}`,
                          borderRadius: 2,
                          background: included ? c.greenSoft : c.editor,
                          color: included ? c.green : c.muted,
                          fontSize: 10,
                          fontWeight: 600,
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {included ? <Check size={10} /> : <Plus size={10} />}
                        <span>{included ? "Added" : "Include"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div style={{ marginTop: "auto", borderTop: `1px solid ${c.line}` }}>
            <button onClick={() => setShowOutline(v => !v)} style={{ width: "100%", height: 32, border: 0, borderBottom: `1px solid ${c.line}`, background: "transparent", display: "flex", alignItems: "center", gap: 7, padding: "0 12px", textAlign: "left", color: c.text, cursor: "pointer", font: `600 10px ${FONT}` }}>{showOutline ? <ChevronDown size={13} /> : <ChevronRight size={13} />} OUTLINE</button>
            {showOutline && <div style={{ padding: "7px 22px", ...smallText }}> {activeCode.includes("setup") && <div>setup()</div>}{activeCode.includes("loop") && <div>loop()</div>}</div>}
            <button onClick={() => setShowTimeline(v => !v)} style={{ width: "100%", height: 32, border: 0, background: "transparent", display: "flex", alignItems: "center", gap: 7, padding: "0 12px", textAlign: "left", color: c.text, cursor: "pointer", font: `600 10px ${FONT}` }}>{showTimeline ? <ChevronDown size={13} /> : <ChevronRight size={13} />} TIMELINE</button>
            {showTimeline && <div style={{ padding: "7px 22px", ...smallText }}>{active?.savedAt || savedAt}</div>}
          </div>
        </aside>

        {/* Draggable Divider for Left Sidebar */}
        <div
          onPointerDown={handleLeftResizeStart}
          className={`w-1.5 h-full cursor-col-resize transition-colors relative z-40 flex-shrink-0 select-none flex items-center justify-center group ${isDark ? "hover:bg-[#383838] active:bg-[#4a4a4a]" : "hover:bg-[#c9b7a4] active:bg-[#967d67]"}`}
          aria-label="Drag sideways to resize left panel"
        >
          <div className={`w-0.5 h-7 rounded-sm transition-all ${isDark ? "bg-[#262626] group-hover:bg-[#4a4a4a] group-hover:h-12" : "bg-[#baa692] group-hover:bg-[#705642] group-hover:h-12"}`} />
        </div>

        {/* Editor and console */}
        <main style={{ flex: "1 1 auto", minWidth: 360, display: "flex", flexDirection: "column", minHeight: 0, background: c.editor }}>
          {/* VS Code Editor Tabs Bar */}
          <div data-tour="develop-editor-tabs" style={{ height: 35, flex: "0 0 35px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${c.line}`, background: c.panel, overflow: "hidden" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                height: "100%",
                flex: "1 1 auto",
                minWidth: 0,
                overflowX: "auto",
                overflowY: "hidden",
              }}
              className="orbit-editor-tabs-scroll"
            >
              {openSketches.map((sketch) => {
                const isActive = sketch.id === (active?.id ?? activeId);
                const isEditingThis = editingSketchId === sketch.id;
                return (
                  <div
                    key={sketch.id}
                    onClick={() => selectSketch(sketch)}
                    title={isEditingThis ? undefined : `Click to switch, pencil to rename ${sketch.name}`}
                    style={{
                      height: "100%",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "0 8px 0 10px",
                      borderRight: `1px solid ${c.line}`,
                      borderTop: isActive ? `2px solid ${c.green}` : "2px solid transparent",
                      background: isActive ? c.editor : c.tabInactive,
                      color: isActive ? c.text : c.muted,
                      cursor: isEditingThis ? "text" : "pointer",
                      userSelect: "none",
                      flexShrink: 0,
                      maxWidth: 240,
                      minWidth: 90,
                      transition: "all 0.12s ease",
                    }}
                  >
                    {/* Pencil symbol (replaces FileCode2 symbol) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        selectSketch(sketch);
                        startRenameSketch(sketch.id);
                      }}
                      title="Rename code file"
                      style={{
                        background: "transparent",
                        border: "none",
                        padding: "2px",
                        borderRadius: 3,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: isActive ? c.green : c.muted,
                        flexShrink: 0,
                        opacity: isActive ? 0.95 : 0.6,
                        transition: "opacity 0.12s ease, background 0.12s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.opacity = "1";
                        e.currentTarget.style.background = isDark ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.06)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.opacity = isActive ? "0.95" : "0.6";
                        e.currentTarget.style.background = "transparent";
                      }}
                    >
                      <Pencil size={12} strokeWidth={2.2} style={{ flexShrink: 0 }} />
                    </button>

                    {/* Code File Title (Inline editable in real time similar to project title) */}
                    {isEditingThis ? (
                      <input
                        type="text"
                        value={editingSketchName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditingSketchName(val);
                          // Real-time update across tabs and workspace
                          setSketches((prev) =>
                            prev.map((s) => (s.id === sketch.id ? { ...s, name: val } : s))
                          );
                        }}
                        onBlur={() => commitSketchRename(sketch.id, editingSketchName)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === "Enter") {
                            commitSketchRename(sketch.id, editingSketchName);
                          } else if (e.key === "Escape") {
                            cancelSketchRename(sketch.id);
                          }
                        }}
                        onKeyUp={(e) => e.stopPropagation()}
                        onKeyPress={(e) => e.stopPropagation()}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          background: "transparent",
                          border: "none",
                          borderBottom: `1px solid ${c.text}`,
                          outline: "none",
                          color: c.text,
                          padding: "0 2px",
                          minWidth: 50,
                          width: `${Math.max(editingSketchName.length, 1) + 2}ch`,
                          fontFamily: FONT,
                        }}
                      />
                    ) : (
                      <span
                        onClick={(e) => {
                          if (isActive) {
                            e.stopPropagation();
                            startRenameSketch(sketch.id);
                          }
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          startRenameSketch(sketch.id);
                        }}
                        title="Click or double-click to rename"
                        style={{
                          fontSize: 11,
                          fontWeight: isActive ? 600 : 500,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          flex: 1,
                          borderBottom: isActive ? `1px solid ${isDark ? "rgba(255, 255, 255, 0.2)" : "rgba(0, 0, 0, 0.2)"}` : "1px solid transparent",
                        }}
                      >
                        {sketch.name}
                      </span>
                    )}

                    {isActive && !isEditingThis && (
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 2,
                          background: c.green,
                          flexShrink: 0,
                        }}
                      />
                    )}

                    {/* Close cross mark to exit or cut tab */}
                    <button
                      type="button"
                      onClick={(e) => closeTab(sketch.id, e)}
                      title={`Close ${sketch.name}`}
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 3,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: 0,
                        background: "transparent",
                        color: isActive ? c.text : c.muted,
                        cursor: "pointer",
                        padding: 0,
                        marginLeft: 2,
                        flexShrink: 0,
                        opacity: isActive ? 0.75 : 0.45,
                        transition: "all 0.12s ease",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.opacity = "1";
                        e.currentTarget.style.background = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(0, 0, 0, 0.08)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.opacity = isActive ? "0.75" : "0.45";
                        e.currentTarget.style.background = "transparent";
                      }}
                    >
                      <X size={12} strokeWidth={2.2} />
                    </button>
                  </div>
                );
              })}

              {/* Quick '+' button to open new tab like VS Code */}
              <button
                type="button"
                onClick={createSketch}
                title="New File / Tab"
                style={{
                  width: 24,
                  height: 24,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  border: 0,
                  background: "transparent",
                  color: c.muted,
                  cursor: "pointer",
                  borderRadius: 3,
                  marginLeft: 4,
                  marginRight: 8,
                  flexShrink: 0,
                  transition: "all 0.12s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = c.text;
                  e.currentTarget.style.background = isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.06)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = c.muted;
                  e.currentTarget.style.background = "transparent";
                }}
              >
                <Plus size={14} />
              </button>
            </div>

            {/* Right Status + Include Library + Board Selector */}
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px", flexShrink: 0 }}>
              <button
                type="button"
                data-tour="develop-include-library"
                onClick={() => setLibraryManagerOpen(true)}
                title="Browse component libraries and insert #include directives"
                style={{
                  height: 22,
                  padding: "0 8px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  border: `1px solid ${c.line}`,
                  borderRadius: 4,
                  background: c.editor,
                  color: c.text,
                  font: `600 10.5px ${FONT}`,
                  cursor: "pointer",
                }}
              >
                <BookOpen size={11} color={c.green} />
                <span>Include Library</span>
              </button>
              {boards.length > 0 && (
                <label style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 10, color: c.muted }}>
                  <span>Board</span>
                  <select
                    aria-label="Target Astronics Alpha Board"
                    value={activeBoardId ?? boards[0]?.id ?? ""}
                    onChange={(e) => onSelectBoard?.(e.target.value)}
                    style={{
                      height: 22,
                      border: `1px solid ${c.line}`,
                      borderRadius: 4,
                      background: c.editor,
                      color: c.text,
                      font: `10.5px ${MONO}`,
                      padding: "0 6px",
                      outline: "none",
                    }}
                  >
                    {boards.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} ({b.name})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <span style={{ ...smallText, marginLeft: 4 }}>{compiling ? "Verifying…" : savedAt}</span>
            </div>
          </div>
          {openSketches.length === 0 ? (
            <div
              data-tour="develop-editor"
              style={{
                flex: "1 1 auto",
                minHeight: 120,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: c.editor,
                color: c.muted,
                gap: 12,
                userSelect: "none",
              }}
            >
              <FileCode2 size={40} strokeWidth={1.5} style={{ opacity: 0.35 }} />
              <div style={{ textAlign: "center" }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: c.text, marginBottom: 4 }}>
                  {sketches.length === 0 ? "No sketches available" : "No open tabs"}
                </div>
                <div style={{ fontSize: 11, color: c.muted }}>
                  {sketches.length === 0
                    ? "Create a new sketch or choose a template from the sidebar"
                    : "Select a sketch from the SKETCHES sidebar to open, or click '+' to create a new file"}
                </div>
              </div>
              <button
                type="button"
                onClick={createSketch}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 14px",
                  background: isDark ? "#222222" : "#e9e1d5",
                  border: `1px solid ${c.line}`,
                  borderRadius: 4,
                  color: c.text,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <Plus size={13} />
                New Sketch
              </button>
            </div>
          ) : (
            <div data-tour="develop-editor" style={{ flex: "1 1 auto", minHeight: 120, position: "relative", display: "flex", overflow: "hidden", background: c.editor }}>
              <div
                ref={gutterRef}
                onWheel={(e) => {
                  if (editorRef.current) {
                    editorRef.current.scrollTop += e.deltaY;
                    syncScroll();
                  }
                }}
                style={{
                  width: 54,
                  flex: "0 0 54px",
                  overflow: "hidden",
                  paddingTop: 5,
                  paddingBottom: 40,
                  background: c.gutter,
                  borderRight: `1px solid ${c.line}`,
                  textAlign: "right",
                  color: c.muted,
                  font: `12px/20px ${MONO}`,
                  userSelect: "none",
                  boxSizing: "border-box",
                }}
              >
                {tokens.map((_, i) => (
                  <div key={i} style={{ height: 20, lineHeight: "20px", paddingRight: 9 }}>
                    {i + 1}
                  </div>
                ))}
              </div>
              <div style={{ flex: 1, minWidth: 0, position: "relative", overflow: "hidden" }}>
                <pre
                  ref={preRef}
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    inset: 0,
                    margin: 0,
                    padding: "5px 12px 40px",
                    overflow: "hidden",
                    pointerEvents: "none",
                    whiteSpace: "pre",
                    tabSize: 2,
                    font: `12px/20px ${MONO}`,
                    lineHeight: "20px",
                    color: c.code,
                    boxSizing: "border-box",
                  }}
                >
                  {tokens.map((line, i) => (
                    <div key={i} style={{ height: 20, lineHeight: "20px" }}>
                      <SyntaxLine tokens={line} />
                    </div>
                  ))}
                </pre>
                <textarea
                  ref={editorRef}
                  wrap="off"
                  value={activeCode}
                  onChange={(e) => updateActiveCode(e.target.value)}
                  onScroll={syncScroll}
                  onKeyDown={handleEditorKey}
                  spellCheck={false}
                  aria-label="Arduino code editor"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    resize: "none",
                    border: 0,
                    outline: 0,
                    padding: "5px 12px 40px",
                    margin: 0,
                    overflow: "auto",
                    whiteSpace: "pre",
                    tabSize: 2,
                    background: "transparent",
                    color: "transparent",
                    caretColor: c.text,
                    font: `12px/20px ${MONO}`,
                    lineHeight: "20px",
                    WebkitTextFillColor: "transparent",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
          )}

          {/* Draggable Console Handle (Slide Up or Down) */}
          <div
            onPointerDown={handleBottomResizeStart}
            className="w-full h-2.5 -mt-1 cursor-row-resize flex items-center justify-center group select-none relative z-30 flex-shrink-0"
            aria-label="Drag up or down to resize bottom console"
          >
            <div className={`w-12 h-1 rounded-sm transition-all duration-150 ${isDark ? "bg-white/20 group-hover:bg-white/50 group-hover:w-16" : "bg-black/20 group-hover:bg-black/50 group-hover:w-16"}`} />
          </div>

          {/* Bottom console */}
          <section data-tour="develop-console" style={{ height: isBottomCollapsed ? 35 : bottomHeight, minHeight: isBottomCollapsed ? 35 : 90, maxHeight: "80%", flex: "0 0 auto", display: "flex", flexDirection: "column", borderTop: `1px solid ${c.line}`, background: c.bottomBg, overflow: "hidden" }}>
            <div style={{ height: 35, flex: "0 0 35px", display: "flex", alignItems: "center", gap: 16, padding: "0 14px", borderBottom: isBottomCollapsed ? "none" : `1px solid ${c.line}` }}>
              {([["serial", Activity, "Serial Monitor"], ["scope", Activity, "Serial Plotter"]] as const).map(([id, Icon, label]) => (
                <button
                  key={id}
                  data-tour={`develop-tab-${id}`}
                  data-active={activeTab === id}
                  onClick={() => { setActiveTab(id); setIsBottomCollapsed(false); }}
                  style={{ height: "100%", display: "inline-flex", alignItems: "center", gap: 5, border: 0, borderBottom: activeTab === id ? `2px solid ${c.green}` : "2px solid transparent", background: "transparent", color: activeTab === id ? c.text : c.muted, font: `600 10px ${FONT}`, cursor: "pointer", padding: "0 1px" }}
                >
                  <Icon size={13} />{label}
                </button>
              ))}

              {/* The three buttons matching media_1794079678399_baecc32b.png */}
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }} className={isDark ? "text-gray-400" : "text-[#785c47]"}>
                {/* 1. Open Half Height */}
                <button
                  type="button"
                  onClick={() => {
                    setIsBottomCollapsed(false);
                    setBottomHeight(240);
                  }}
                  className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                  aria-label="Open half height"
                  title="Half height (240px)"
                >
                  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="12" height="12" rx="1.5" />
                    <line x1="2" y1="9" x2="14" y2="9" />
                    <rect x="3" y="10" width="10" height="3" fill="currentColor" fillOpacity="0.3" stroke="none" />
                  </svg>
                </button>

                {/* 2. Maximize / Full height */}
                <button
                  type="button"
                  onClick={() => {
                    setIsBottomCollapsed(false);
                    setBottomHeight(prev => prev > 380 ? 190 : 480);
                  }}
                  className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                  aria-label={bottomHeight > 380 ? "Restore height" : "Maximize height"}
                  title={bottomHeight > 380 ? "Restore height" : "Maximize height"}
                >
                  {bottomHeight > 380 ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </button>

                {/* 3. Toggle Open / Close */}
                <button
                  type="button"
                  onClick={() => {
                    setIsBottomCollapsed(prev => !prev);
                  }}
                  className={`p-1 transition cursor-pointer flex items-center justify-center bg-transparent border-none outline-none ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                  aria-label={isBottomCollapsed ? "Open console" : "Close console"}
                  title={isBottomCollapsed ? "Open console" : "Close console"}
                >
                  {isBottomCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>
            </div>
            {!isBottomCollapsed && activeTab === "serial" && <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}><div data-tour="develop-baud" style={{ padding: "5px 14px", display: "flex", alignItems: "center", gap: 8, borderBottom: `1px solid ${c.line}` }}><span style={smallText}>Baud rate</span><select value={baudRate} onChange={e => setBaudRate(e.target.value)} style={{ border: `1px solid ${c.line}`, borderRadius: 2, background: c.editor, padding: "2px 5px", color: c.text, font: `10px ${FONT}` }}>{["9600", "19200", "38400", "57600", "115200"].map(v => <option key={v}>{v}</option>)}</select><button onClick={onClearSerial} style={{ marginLeft: "auto", border: 0, background: "transparent", color: c.muted, cursor: "pointer", font: `10px ${FONT}` }}>Clear</button></div><div style={{ flex: 1, overflow: "auto", padding: "8px 14px", font: `11px/18px ${MONO}`, color: c.text }}>{serialLogs.map((line, i) => <div key={i}>{line}</div>)}<div ref={serialEndRef} /></div><form data-tour="develop-serial-input" onSubmit={sendSerial} style={{ display: "flex", gap: 6, padding: "6px 14px", borderTop: `1px solid ${c.line}` }}><input value={serialInput} onChange={e => setSerialInput(e.target.value)} placeholder="Send command to MCU…" style={{ flex: 1, minWidth: 0, height: 25, border: `1px solid ${c.line}`, background: c.editor, padding: "0 7px", font: `11px ${MONO}`, outline: "none", color: c.text }} /><ActionButton tone="neutral" type="submit">Send</ActionButton></form></div>}
            {!isBottomCollapsed && activeTab === "scope" && (
              <div style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
                <OscilloscopeView
                  pinStates={pinStates}
                  pwmValues={pwmValues}
                  isSimulating={isSimulating}
                  hasBoard={hasBoard}
                  wiredPins={wiredPins}
                  activeSketchPins={activeSketchPins}
                  isDark={isDark}
                />
              </div>
            )}
          </section>
        </main>

        {/* Draggable Divider for Right Assistant Panel */}
        {rightOpen && (
          <div
            onPointerDown={handleRightResizeStart}
            className={`w-1.5 h-full cursor-col-resize transition-colors relative z-40 flex-shrink-0 select-none flex items-center justify-center group ${isDark
              ? "bg-[#121212] border-l border-[#262626] hover:bg-[#2a2a2a] active:bg-[#333333]"
              : "bg-[#FBF9F5] border-l border-[#D9D0C2] hover:bg-[#c9b7a4] active:bg-[#967d67]"
              }`}
            aria-label="Drag sideways to resize Astronia assistant panel"
          >
            <div className={`w-0.5 h-7 rounded-sm transition-all ${isDark ? "bg-[#262626] group-hover:bg-[#4a4a4a] group-hover:h-12" : "bg-[#baa692] group-hover:bg-[#705642] group-hover:h-12"}`} />
          </div>
        )}

        {/* Astronia assistant */}
        {rightOpen && <aside data-tour="develop-ai" style={{ width: rightPanelWidth, flex: `0 0 ${rightPanelWidth}px`, minWidth: 280, maxWidth: 540, display: "flex", flexDirection: "column", minHeight: 0, borderLeft: `1px solid ${c.line}`, background: c.panel }}>
          <div style={{ height: 43, flex: "0 0 43px", display: "flex", alignItems: "center", gap: 8, padding: "0 11px", borderBottom: `1px solid ${c.line}` }}><strong style={{ fontSize: 11, letterSpacing: ".03em", flex: 1, color: c.text }}>ASTRONIA AI ASSISTANT</strong><span style={{ font: `10px ${MONO}`, color: c.green, border: `1px solid ${c.line}`, borderRadius: 4, padding: "3px 5px", background: c.badgeBg }}>{GEMINI_MODEL_CONFIG.primaryModel}</span>{onToggleRightPanel && <IconButton title="Close assistant" onClick={onToggleRightPanel} style={{ border: 0, background: "transparent" }}><X size={14} /></IconButton>}</div>
          <div data-tour="develop-ai-modes" style={{ display: "flex", padding: "9px 10px 0", gap: 0 }}><button onClick={() => setMode("generate")} style={{ flex: 1, height: 31, border: `1px solid ${c.line}`, background: mode === "generate" ? c.green : c.tabInactive, color: mode === "generate" ? "#FFFFFF" : c.text, font: `600 11px ${FONT}`, cursor: "pointer", borderRadius: "3px 0 0 3px" }}>Generate</button><button onClick={() => setMode("fix")} style={{ flex: 1, height: 31, border: `1px solid ${c.line}`, borderLeft: 0, background: mode === "fix" ? c.green : c.tabInactive, color: mode === "fix" ? "#FFFFFF" : c.text, font: `600 11px ${FONT}`, cursor: "pointer", borderRadius: "0 3px 3px 0" }}>Fix Diagnostics</button></div>
          <div data-tour="develop-ai-prompt" style={{ padding: "12px 11px 12px", display: "flex", flexDirection: "column", gap: 6 }}><div style={sectionLabel}>PROMPT</div><div style={{ position: "relative" }}><textarea id="astronia-prompt" value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
              e.preventDefault();
              e.stopPropagation();
              if (e.shiftKey) {
                redoCode();
              } else {
                undoCode();
              }
              return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
              e.preventDefault();
              e.stopPropagation();
              redoCode();
              return;
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (!aiBusy && (mode !== "generate" || prompt.trim())) {
                void runAi(mode);
              }
              return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
              e.preventDefault();
              if (!aiBusy && (mode !== "generate" || prompt.trim())) {
                void runAi(mode);
              }
              return;
            }
          }} placeholder={mode === "fix" ? "Describe the issue or let Astronia inspect compiler diagnostics…" : "Ask Astronia to generate code, explain a sketch, or add hardware support…"} style={{ display: "block", width: "100%", height: 260, resize: "none", boxSizing: "border-box", border: `1px solid ${c.line}`, borderRadius: 3, background: c.editor, color: c.text, outline: "none", padding: "10px 34px 10px 9px", font: `11px/17px ${FONT}` }} />{aiBusy ? (
            <button
              type="button"
              onClick={handleStopAi}
              title="Stop generation"
              aria-label="Stop generation"
              style={{ position: "absolute", right: 6, bottom: 6, height: 26, padding: "0 8px", border: `1px solid ${isDark ? "#ef4444" : "#b91c1c"}`, borderRadius: 4, background: isDark ? "#2a1215" : "#fef2f2", color: isDark ? "#fca5a5" : "#b91c1c", display: "inline-flex", alignItems: "center", gap: 4, font: `600 10px ${FONT}`, cursor: "pointer" }}
            >
              <Square size={10} fill="currentColor" />
              <span>Stop</span>
            </button>
          ) : (
            <button onClick={() => void runAi(mode)} disabled={mode === "generate" && !prompt.trim()} title={mode === "fix" ? "Fix diagnostics" : "Generate code"} style={{ position: "absolute", right: 6, bottom: 6, width: 27, height: 26, border: `1px solid ${c.line}`, borderRadius: 4, background: c.green, color: "white", display: "grid", placeItems: "center", cursor: mode === "generate" && !prompt.trim() ? "not-allowed" : "pointer", opacity: mode === "generate" && !prompt.trim() ? 0.5 : 1 }}>
              <Send size={13} />
            </button>
          )}</div><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", ...smallText }}><span>Enter to send · Shift+Enter for newline</span><button onClick={() => setPrompt("")} style={{ border: 0, background: "transparent", color: c.muted, cursor: "pointer", font: `10px ${FONT}` }}>Clear prompt</button></div></div>
          <div data-tour="develop-ai-output" style={{ flex: "1 1 auto", minHeight: 90, display: "flex", flexDirection: "column", borderTop: `1px solid ${c.line}`, marginTop: 1 }}>
            <div style={{ height: 37, flex: "0 0 37px", display: "flex", alignItems: "center", padding: "0 11px", gap: 7 }}><strong style={{ fontSize: 11, flex: 1, color: c.text }}>{(aiResult ? aiResult.kind : mode) === "generate" ? "Generated Code" : "Suggested Changes"}</strong>{aiBusy && <span style={{ ...smallText, display: "inline-flex", alignItems: "center", gap: 4, color: c.green }}><Loader2 size={11} className="animate-spin" />Streaming...</span>}{aiResult && <span style={smallText}>{diff.filter(d => d.kind === "add").length} additions · {diff.filter(d => d.kind === "remove").length} removals</span>}<IconButton title="Copy generated code" disabled={!aiResult} onClick={() => { if (aiResult) void navigator.clipboard?.writeText(aiResult.code); }}><Copy size={13} /></IconButton></div>
            {aiError ? (
              <div style={{ padding: 14, background: isDark ? "#201212" : "#fdf2f2", border: `1px solid ${isDark ? "#502020" : "#f5c2c2"}`, borderRadius: 6, margin: "8px 10px", color: isDark ? "#fca5a5" : "#b91c1c", fontSize: 11 }}>
                <div style={{ fontWeight: 700, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
                  <AlertCircle size={14} className="text-amber-500" />
                  <span>{isGeminiApiKeyError(aiError) ? "Gemini API Key Required" : "Astronia AI Error"}</span>
                </div>
                <div style={{ lineHeight: 1.45, marginBottom: 10 }}>{formatGeminiErrorMessage(aiError)}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {isGeminiApiKeyError(aiError) && (
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 10.5,
                        fontWeight: 600,
                        color: isDark ? "#93c5fd" : "#1d4ed8",
                        textDecoration: "underline",
                        textUnderlineOffset: 3,
                      }}
                    >
                      ↗ Generate Free API Key on Google AI Studio
                    </a>
                  )}
                  <div style={{ display: "flex", gap: 6 }}>
                    {!isGeminiApiKeyError(aiError) && (
                      <ActionButton
                        tone="green"
                        onClick={() => void runAi(mode)}
                        style={{ height: 28, fontSize: 10 }}
                      >
                        Retry
                      </ActionButton>
                    )}
                    <ActionButton
                      tone={isGeminiApiKeyError(aiError) ? "green" : "neutral"}
                      onClick={() => { setApiKeyDialog(true); setApiKeyDraft(settings.geminiApiKey || ""); }}
                      style={{ height: 28, fontSize: 10 }}
                    >
                      {isGeminiApiKeyError(aiError) ? "Insert New Key" : "Change API Key"}
                    </ActionButton>
                    <ActionButton
                      tone="neutral"
                      onClick={() => setAiError(null)}
                      style={{ height: 28, fontSize: 10 }}
                    >
                      Dismiss
                    </ActionButton>
                  </div>
                </div>
              </div>
            ) : aiResult ? (
              <>
                <div style={{ flex: 1, minHeight: 0, overflow: "auto", margin: "0 10px", border: `1px solid ${c.line}`, background: c.editor, font: `10px/18px ${MONO}` }}>
                  {diff.map((line, i) => (
                    <div key={i} style={{ display: "grid", gridTemplateColumns: "30px 15px 1fr", minHeight: 19, background: line.kind === "add" ? c.diffAdd : line.kind === "remove" ? c.diffRemove : c.editor, color: line.kind === "remove" ? c.diffRemoveText : line.kind === "add" ? c.diffAddText : c.text }}>
                      <span style={{ textAlign: "right", paddingRight: 5, color: c.muted, borderRight: `1px solid ${c.line}` }}>{line.kind === "remove" ? line.oldNo : line.newNo || ""}</span>
                      <span style={{ textAlign: "center" }}>{line.kind === "add" ? "+" : line.kind === "remove" ? "−" : " "}</span>
                      <span style={{ whiteSpace: "pre", overflow: "hidden", paddingRight: 6 }}>{line.text || " "}</span>
                    </div>
                  ))}
                </div>
                <div style={{ padding: "6px 11px", color: c.muted, font: `10px/15px ${FONT}` }}>{aiResult.explanation}</div>
                <div style={{ padding: "0 10px 10px", display: "flex", gap: 6 }}>
                  <ActionButton tone="green" onClick={() => void applyAi()} style={{ flex: 1, height: 32 }}>Apply to Editor</ActionButton>
                  <ActionButton tone="neutral" onClick={() => setAiResult(null)} style={{ height: 32 }}>Dismiss</ActionButton>
                </div>
              </>
            ) : aiBusy && streamingPreview ? (
              <pre style={{ flex: 1, minHeight: 0, overflow: "auto", margin: "0 10px 10px", padding: "10px", border: `1px solid ${c.line}`, borderRadius: 4, background: c.editor, font: `10.5px/17px ${MONO}`, color: c.text, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {streamingPreview}
              </pre>
            ) : !resolvedKey() && !aiBusy ? (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, padding: "16px 14px", color: c.muted, font: `10.5px/16px ${FONT}` }}>
                <div style={{ fontWeight: 700, fontSize: 11.5, color: c.text }}>
                  Gemini API Key Required ({GEMINI_MODEL_CONFIG.primaryModel})
                </div>
                <div>
                  Insert your Google AI Studio API key to generate Arduino code and fix diagnostics with the upgraded Gemini model.
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                  <ActionButton
                    tone="green"
                    onClick={() => {
                      setApiKeyDialog(true);
                      setApiKeyDraft(settings.geminiApiKey || "");
                    }}
                    style={{ height: 28, fontSize: 10 }}
                  >
                    Insert Gemini API Key
                  </ActionButton>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      color: isDark ? "#6ee7b7" : "#047857",
                      textDecoration: "underline",
                      textUnderlineOffset: 3,
                    }}
                  >
                    Get API Key on Google AI Studio
                  </a>
                </div>
              </div>
            ) : (
              <div style={{ flex: 1, display: "grid", placeItems: "center", padding: 16, textAlign: "center", color: c.muted, font: `10px/16px ${FONT}` }}>
                {aiBusy ? "Waiting for Gemini stream..." : "Astronia's code diff will appear here after generation."}
              </div>
            )}
          </div>
        </aside>}

        {apiKeyDialog && (
          <div style={{ position: "fixed", inset: 0, zIndex: 1000, display: "grid", placeItems: "center", background: isDark ? "rgba(0,0,0,.75)" : "rgba(39,31,23,.32)" }}>
            <div style={{ width: 440, maxWidth: "calc(100vw - 32px)", padding: 22, border: `1px solid ${c.line}`, borderRadius: 6, background: c.panel, boxShadow: isDark ? "0 20px 50px rgba(0,0,0,.8)" : "0 20px 40px rgba(0,0,0,.2)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                <strong style={{ fontSize: 14, flex: 1, color: c.text }}>Insert Gemini API Key</strong>
                <IconButton title="Close" onClick={() => setApiKeyDialog(false)}><X size={14} /></IconButton>
              </div>

              <p style={{ color: c.muted, fontSize: 11.5, lineHeight: 1.5, marginBottom: 12 }}>
                To write code and fix diagnostics using <code>{GEMINI_MODEL_CONFIG.primaryModel}</code>, ORBIT needs your Gemini API key. Generate a key from Google AI Studio and paste it below.
              </p>

              <div style={{ marginBottom: 14 }}>
                <a
                  href="https://aistudio.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    color: isDark ? "#6ee7b7" : "#047857",
                    textDecoration: "underline",
                    textUnderlineOffset: 3,
                  }}
                >
                  <span>↗ Generate new API key on Google AI Studio</span>
                </a>
              </div>

              <div style={{ position: "relative", marginBottom: 16 }}>
                <input
                  type={showApiKey ? "text" : "password"}
                  value={apiKeyDraft}
                  onChange={e => setApiKeyDraft(e.target.value)}
                  placeholder="Paste new Gemini API key here (AIzaSy...)"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    height: 38,
                    padding: "0 38px 0 10px",
                    border: `1px solid ${c.line}`,
                    borderRadius: 5,
                    background: c.editor,
                    color: c.text,
                    outline: "none",
                    font: `12px ${MONO}`,
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(v => !v)}
                  style={{ position: "absolute", right: 6, top: 6, width: 26, height: 26, border: 0, background: "transparent", color: c.muted, cursor: "pointer" }}
                >
                  {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <ActionButton tone="neutral" onClick={() => setApiKeyDialog(false)}>
                  Cancel
                </ActionButton>
                <ActionButton tone="green" onClick={saveApiKey} disabled={!apiKeyDraft.trim()}>
                  Save and Continue
                </ActionButton>
              </div>
            </div>
          </div>
        )}

        {/* Arduino IDE Library Manager Modal */}
        {libraryManagerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Arduino Library Manager"
            onClick={() => setLibraryManagerOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10000,
              background: "rgba(0, 0, 0, 0.58)",
              display: "grid",
              placeItems: "center",
              padding: 16,
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 680,
                maxWidth: "95vw",
                maxHeight: "82vh",
                display: "flex",
                flexDirection: "column",
                border: `1px solid ${c.line}`,
                borderRadius: 6,
                background: c.panel,
                color: c.text,
                boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)",
                overflow: "hidden",
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  padding: "14px 18px",
                  borderBottom: `1px solid ${c.line}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <BookOpen size={16} color={c.green} />
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: c.text }}>
                      Library Manager — Component Libraries
                    </div>
                    <div style={{ fontSize: 11, color: c.muted }}>
                      Include component headers into {active?.name ?? "your sketch"} just like Arduino IDE (#include &lt;...&gt;)
                    </div>
                  </div>
                </div>
                <IconButton title="Close Library Manager" onClick={() => setLibraryManagerOpen(false)}>
                  <X size={14} />
                </IconButton>
              </div>

              {/* Search & Category Filters */}
              <div
                style={{
                  padding: "12px 18px",
                  borderBottom: `1px solid ${c.line}`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  background: c.bottomBg,
                }}
              >
                <div style={{ position: "relative" }}>
                  <Search
                    size={13}
                    color={c.muted}
                    style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
                  />
                  <input
                    type="text"
                    value={librarySearch}
                    onChange={(e) => setLibrarySearch(e.target.value)}
                    placeholder="Filter libraries (e.g. TM1637Display, 7-segment, Servo, OLED, DHT, Keypad...)"
                    autoFocus
                    style={{
                      width: "100%",
                      boxSizing: "border-box",
                      height: 32,
                      padding: "0 10px 0 30px",
                      border: `1px solid ${c.line}`,
                      borderRadius: 4,
                      background: c.editor,
                      color: c.text,
                      font: `11.5px ${FONT}`,
                      outline: "none",
                    }}
                  />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {(
                    [
                      { key: "all", label: `All (${ARDUINO_LIBRARIES.length})` },
                      { key: "circuit", label: "In Your Circuit" },
                      { key: "Displays", label: "Displays" },
                      { key: "Sensors", label: "Sensors" },
                      { key: "Actuators & Motors", label: "Actuators" },
                      { key: "Inputs", label: "Inputs" },
                      { key: "Communication & Core", label: "Core / Bus" },
                    ] as const
                  ).map((cat) => {
                    const activeCat = libraryCategory === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setLibraryCategory(cat.key)}
                        style={{
                          height: 24,
                          padding: "0 9px",
                          border: `1px solid ${activeCat ? c.green : c.line}`,
                          borderRadius: 4,
                          background: activeCat ? c.greenSoft : c.editor,
                          color: activeCat ? c.green : c.muted,
                          font: `600 10.5px ${FONT}`,
                          cursor: "pointer",
                        }}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Library List */}
              <div style={{ flex: 1, minHeight: 220, overflowY: "auto", padding: "12px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
                {filteredManagerLibraries.length === 0 ? (
                  <div style={{ padding: "28px 12px", textAlign: "center", fontSize: 12, color: c.muted }}>
                    No libraries matched your filter. Try &ldquo;All&rdquo; or search by component name.
                  </div>
                ) : (
                  filteredManagerLibraries.map((lib) => {
                    const installed = installedLibrarySet.has(lib.id);
                    const included = isLibraryIncluded(activeCode, lib);
                    const inCircuit = lib.componentTypes.some((t) => circuitComponentTypes.has(t));
                    return (
                      <div
                        key={lib.id}
                        style={{
                          border: `1px solid ${included ? c.green : c.line}`,
                          borderRadius: 4,
                          background: c.editor,
                          padding: "11px 13px",
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                              <span style={{ fontSize: 13, fontWeight: 700, color: c.text }}>{lib.name}</span>
                              <span style={{ fontSize: 10.5, fontFamily: MONO, color: c.muted, fontVariantNumeric: "tabular-nums" }}>
                                v{lib.version}
                              </span>
                              <span style={{ fontSize: 10.5, color: c.muted }}>by {lib.author}</span>
                              {inCircuit && (
                                <span
                                  style={{
                                    fontSize: 9.5,
                                    fontWeight: 700,
                                    padding: "1px 5px",
                                    borderRadius: 3,
                                    border: `1px solid ${c.line}`,
                                    background: c.greenSoft,
                                    color: c.green,
                                  }}
                                >
                                  MATCHES CIRCUIT
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: c.muted, marginTop: 3, lineHeight: 1.45 }}>
                              {lib.description}
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                            <ActionButton
                              tone={included ? "neutral" : "green"}
                              onClick={() => handleToggleLibraryInclude(lib)}
                              style={{ height: 27, padding: "0 10px", fontSize: 11 }}
                            >
                              {included ? "✓ Included" : "+ #include"}
                            </ActionButton>
                            <ActionButton
                              tone="outline"
                              onClick={() => handleLoadLibraryExample(lib)}
                              style={{ height: 27, padding: "0 10px", fontSize: 11 }}
                            >
                              Example
                            </ActionButton>
                            <ActionButton
                              tone="outline"
                              onClick={() => handleToggleLibraryInstalled(lib.id)}
                              title={installed ? "Uninstall from workspace library list" : "Install library to workspace"}
                              style={{ height: 27, padding: "0 8px", fontSize: 10.5 }}
                            >
                              {installed ? "Installed" : "Install"}
                            </ActionButton>
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", paddingTop: 4, borderTop: `1px solid ${c.line}` }}>
                          <code
                            style={{
                              fontFamily: MONO,
                              fontSize: 10.5,
                              color: c.code,
                              background: c.chip,
                              padding: "2px 6px",
                              borderRadius: 3,
                              border: `1px solid ${c.line}`,
                            }}
                          >
                            #include &lt;{lib.header}&gt;
                          </code>
                          <span style={{ fontSize: 10.5, color: c.muted, fontVariantNumeric: "tabular-nums" }}>
                            Hardware: {lib.componentLabel} · ~{lib.flashFootprint} B Flash
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DevelopPaletteContext.Provider>
  );
};

export const DevelopWorkspace = React.memo(DevelopWorkspaceImpl);
export default DevelopWorkspace;
