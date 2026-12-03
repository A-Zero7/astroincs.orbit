import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import "./App.css";
import { AnimatePresence, motion } from "framer-motion";
import { Folder, Compass, Settings, RotateCcw, X, Volume2, VolumeX } from "lucide-react";

import type {
  CircuitComponent,
  CircuitConnection,
} from "./core/types/circuit";
import { solveCircuit } from "./core/simulation/circuitSimulationEngine";
import { projectStore } from "./core/project/projectStore";
import { runtimeController, type FirmwareIoSnapshot } from "./core/runtime/runtimeController";
import { signalBus } from "./core/signals/signalBus";

import TopControlCenter, { type StudioWorkspace } from "./components/studio/TopControlCenter";
import DesignWorkspace from "./components/studio/DesignWorkspace";
import DevelopWorkspace from "./components/studio/DevelopWorkspace";
import Explore3DWorkspace from "./components/3d/Explore3DWorkspace";
import AstroniaHomePage from "./components/home/AstroniaHomePage";
import { useTheme } from "./core/theme/ThemeContext";
import { useSettings } from "./core/settings/SettingsContext";
import SettingsModal from "./components/studio/SettingsModal";
import { PROJECT_PRESETS } from "./core/templates/projectTemplates";
import {
  importProjectFromJson,
  exportProjectToJson,
  exportCircuitOnlyToJson,
  saveProjectToStorage,
} from "./core/project/projectPersistence";
import { saveProjectEntryToStorage } from "./core/project/savedProjectsStore";
import type { OrbitProject } from "./core/project/projectTypes";
import { cinematicAudio } from "./core/audio/cinematicLaunchAudio";
import { orbitTour } from "./tour";

function getDefaultProperties(type: string): Record<string, string | number | boolean> {
  switch (type) {
    case "resistor":
      return { resistance: 220 };
    case "led":
      return { color: "red" };
    case "push-button":
      return { normallyOpen: true };
    case "potentiometer":
      return { resistance: 10000, position: 50 };
    case "capacitor":
      return { capacitance: 100, polarized: true };
    case "diode":
      return { forwardVoltage: 0.7 };
    case "rgb-led":
      return { commonType: "cathode" };
    case "slide-switch":
      return { state: "left" };
    case "photoresistor":
      return { lightLevel: 50 };
    case "transistor-npn":
      return { gain: 100 };
    case "dc-motor":
      return { ratedVoltage: 5 };
    case "battery-9v":
      return { voltage: 9 };
    case "lcd-16x2":
      return { textRow1: "ORBIT", textRow2: "Astronics Alpha" };
    case "oled":
      return {
        textRow1: "Astronics Alpha",
        textRow2: "OLED 128x64",
        textRow3: "System: Online",
        textColor: "cyan",
      };
    case "tm1637":
      return {
        displayText: "12:00",
        colon: true,
        brightness: 7,
      };
    case "pir-sensor":
      return { motionDetected: false };
    case "dht11":
      return { temperature: 24, humidity: 50 };
    case "keypad-4x4":
      return { pressedKey: "" };
    case "servo":
      return { angle: 90 };
    case "ultrasonic":
      return { distance: 32 };
    case "buzzer":
      return { frequency: 1000 };
    default:
      return {};
  }
}

export default function App() {
  const { isDark } = useTheme();
  const { settings, updateSettings } = useSettings();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isPropertiesPanelOpen, setIsPropertiesPanelOpen] = useState(true);
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(true);
  const [activeFileName, setActiveFileName] = useState("main.ino");
  const [autoSaveNotification, setAutoSaveNotification] = useState<string | null>(null);
  const [boardResetToast, setBoardResetToast] = useState(false);
  const resetToastTimerRef = useRef<number | null>(null);

  // Keyboard shortcut Ctrl + , / Cmd + , and custom event for Settings modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
      }
    };
    const handleOpenSettingsEvent = () => setIsSettingsOpen(true);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("astronia:open-settings", handleOpenSettingsEvent);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("astronia:open-settings", handleOpenSettingsEvent);
    };
  }, []);
  const [currentView, setCurrentView] = useState<"home" | "studio">("home");

  // View mode scroll locking: ONLY the home page is scrollable, studio is strictly 100% rigid locked
  useEffect(() => {
    if (currentView === "studio") {
      document.documentElement.classList.remove("orbit-home-mode");
      document.body.classList.remove("orbit-home-mode");
      document.documentElement.classList.add("orbit-studio-mode");
      document.body.classList.add("orbit-studio-mode");
      // Instant window scroll reset so studio is always anchored at (0, 0)
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } else {
      document.documentElement.classList.remove("orbit-studio-mode");
      document.body.classList.remove("orbit-studio-mode");
      document.documentElement.classList.add("orbit-home-mode");
      document.body.classList.add("orbit-home-mode");
    }
  }, [currentView]);

  const [activeWorkspace, setActiveWorkspace] = useState<StudioWorkspace>("design");
  const [projectName, setProjectName] = useState("Untitled Project");

  // Circuit Component & Wiring State (fresh launch always starts strictly blank)
  const [components, setComponents] = useState<CircuitComponent[]>(() => []);
  const [connections, setConnections] = useState<CircuitConnection[]>(() => []);

  const [selectedComponent, setSelectedComponent] = useState<CircuitComponent | null>(null);
  const selectedComponentRef = useRef<CircuitComponent | null>(selectedComponent);
  selectedComponentRef.current = selectedComponent;
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);

  const handleSelectComponent = useCallback((component: CircuitComponent | null) => {
    setSelectedComponent(component);
    if (component) {
      setSelectedWireId(null);
      setIsPropertiesPanelOpen(true);
    }
  }, []);

  const handleSelectWire = useCallback((wireId: string | null) => {
    setSelectedWireId(wireId);
    if (wireId) {
      setSelectedComponent(null);
      setIsPropertiesPanelOpen(true);
    }
  }, []);
  const [zoom, setZoom] = useState(100);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isTurntableActive, setIsTurntableActive] = useState(false);
  const [buttonStates, setButtonStates] = useState<Record<string, boolean>>({});

  // MCU Runtime State (driven solely by unified RuntimeController, supports multiple Astronics Alpha boards)
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [boardPinStates, setBoardPinStates] = useState<Record<string, Record<string, boolean>>>({});
  const [boardPwmValues, setBoardPwmValues] = useState<Record<string, Record<string, number>>>({});
  const [mcuPinStates, setMcuPinStates] = useState<Record<string, boolean>>({});
  const [mcuPwmValues, setMcuPwmValues] = useState<Record<string, number>>({});
  const [mcuLcdText, setMcuLcdText] = useState<{ row1: string; row2: string } | null>(null);
  const [mcuTm1637Output, setMcuTm1637Output] = useState<import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null>(null);
  const [boardTm1637Outputs, setBoardTm1637Outputs] = useState<Record<string, import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null>>({});
  const [activeSketchPins, setActiveSketchPins] = useState<string[]>([]);
  const [serialLogs, setSerialLogs] = useState<string[]>([
    "[Boot] ORBIT Hardware Core initialized.",
    "[Boot] Target: ATmega328P @ 16.0MHz (5.0V).",
    "[Serial] Stream online @ 115200 baud.",
  ]);

  // Code Firmware (default is empty until user creates or selects a sketch)
  const [code, setCode] = useState<string>("");
  // Firmware uploaded/flashed to the virtual MCU board
  const [uploadedCode, setUploadedCode] = useState<string>("");
  const [isUploading, setIsUploading] = useState<boolean>(false);

  // Global smooth windy hover and tactile button tap sound effects across the application
  useEffect(() => {
    const cleanupHover = cinematicAudio.attachGlobalButtonHoverListener();
    const cleanupTap = cinematicAudio.attachGlobalButtonTapListener();
    return () => {
      cleanupHover();
      cleanupTap();
    };
  }, []);

  // Automatically sync circuit and firmware to Project Store
  useEffect(() => {
    projectStore.updateCircuit(components, connections);
  }, [components, connections]);

  const alphaBoards = useMemo(
    () => components.filter((c) => c.type === "astronics-alpha").map((c) => ({ id: c.id, name: c.name })),
    [components]
  );

  const resolvedActiveBoardId = useMemo(() => {
    if (alphaBoards.length === 0) return null;
    if (activeBoardId && alphaBoards.some((b) => b.id === activeBoardId)) {
      return activeBoardId;
    }
    return alphaBoards[0]!.id;
  }, [activeBoardId, alphaBoards]);

  const resolvedActiveBoardIdRef = useRef<string | null>(resolvedActiveBoardId);
  resolvedActiveBoardIdRef.current = resolvedActiveBoardId;

  useEffect(() => {
    runtimeController.setPrimaryBoardId(resolvedActiveBoardId);
  }, [resolvedActiveBoardId]);

  useEffect(() => {
    projectStore.updateActiveSketchCode(code);
    if (resolvedActiveBoardIdRef.current) {
      projectStore.setBoardFirmware(resolvedActiveBoardIdRef.current, code);
    }
  }, [code]);

function areFlatMapsEqual<T>(a: Record<string, T>, b: Record<string, T>): boolean {
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i]!;
    if (a[k] !== b[k]) return false;
  }
  return true;
}

function areNestedMapsEqual<T>(
  a: Record<string, Record<string, T>>,
  b: Record<string, Record<string, T>>
): boolean {
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i]!;
    if (!b[k] || !areFlatMapsEqual(a[k]!, b[k]!)) return false;
  }
  return true;
}

function areStringArraysEqual(a: string[], b: string[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areLcdEqual(
  a: { row1: string; row2: string } | null,
  b: { row1: string; row2: string } | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.row1 === b.row1 && a.row2 === b.row2;
}

function areTm1637Equal(
  a: import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null,
  b: import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.clkPin === b.clkPin &&
    a.dioPin === b.dioPin &&
    a.colon === b.colon &&
    a.brightness === b.brightness &&
    a.text === b.text &&
    a.segments[0] === b.segments[0] &&
    a.segments[1] === b.segments[1] &&
    a.segments[2] === b.segments[2] &&
    a.segments[3] === b.segments[3]
  );
}

function areTm1637MapsEqual(
  a: Record<string, import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null>,
  b: Record<string, import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null>
): boolean {
  if (a === b) return true;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  for (let i = 0; i < aKeys.length; i++) {
    const k = aKeys[i]!;
    if (!areTm1637Equal(a[k] ?? null, b[k] ?? null)) return false;
  }
  return true;
}

  // Subscribe to Unified RuntimeController (single authoritative simulation pipeline)
  useEffect(() => {
    const unsubRuntime = runtimeController.addEventListener((event) => {
      if (event.type === "serial" && typeof event.payload === "string") {
        setSerialLogs((prev) => [...prev.slice(-150), event.payload]);
      } else if (event.type === "tick" && event.payload?.fwState) {
        const fw = event.payload.fwState as FirmwareIoSnapshot;
        const bStates = fw.boardStates;
        const focusId = resolvedActiveBoardIdRef.current;
        if (bStates) {
          const nextPins: Record<string, Record<string, boolean>> = {};
          const nextPwms: Record<string, Record<string, number>> = {};
          const nextTm1637s: Record<string, import("./core/simulation/arduinoRuntime").Tm1637RuntimeOutput | null> = {};
          for (const [bId, bState] of Object.entries(bStates)) {
            nextPins[bId] = bState.digitalOutputs;
            nextPwms[bId] = bState.pwmOutputs;
            nextTm1637s[bId] = bState.tm1637Output ?? null;
          }
          setBoardPinStates((prev) => (areNestedMapsEqual(prev, nextPins) ? prev : nextPins));
          setBoardPwmValues((prev) => (areNestedMapsEqual(prev, nextPwms) ? prev : nextPwms));
          setBoardTm1637Outputs((prev) => (areTm1637MapsEqual(prev, nextTm1637s) ? prev : nextTm1637s));
          const focusState = (focusId && bStates[focusId]) || Object.values(bStates)[0];
          if (focusState) {
            setMcuPinStates((prev) => (areFlatMapsEqual(prev, focusState.digitalOutputs) ? prev : focusState.digitalOutputs));
            setMcuPwmValues((prev) => (areFlatMapsEqual(prev, focusState.pwmOutputs) ? prev : focusState.pwmOutputs));
            const nextLcd = focusState.lcdText ?? null;
            setMcuLcdText((prev) => (areLcdEqual(prev, nextLcd) ? prev : nextLcd));
            const nextTm = focusState.tm1637Output ?? null;
            setMcuTm1637Output((prev) => (areTm1637Equal(prev, nextTm) ? prev : nextTm));
            setActiveSketchPins((prev) => (areStringArraysEqual(prev, focusState.activePins) ? prev : focusState.activePins));
            return;
          }
        }
        setMcuPinStates((prev) => (areFlatMapsEqual(prev, fw.digitalOutputs) ? prev : fw.digitalOutputs));
        setMcuPwmValues((prev) => (areFlatMapsEqual(prev, fw.pwmOutputs) ? prev : fw.pwmOutputs));
        const nextLcd = fw.lcdText ?? null;
        setMcuLcdText((prev) => (areLcdEqual(prev, nextLcd) ? prev : nextLcd));
        const nextTm = fw.tm1637Output ?? null;
        setMcuTm1637Output((prev) => (areTm1637Equal(prev, nextTm) ? prev : nextTm));
        if (Array.isArray(event.payload.activePins)) {
          const nextActivePins = event.payload.activePins;
          setActiveSketchPins((prev) => (areStringArraysEqual(prev, nextActivePins) ? prev : nextActivePins));
        }
      } else if (event.type === "stateChange") {
        if (event.state === "STOPPED") {
          setBoardPinStates({});
          setBoardPwmValues({});
          setMcuPinStates({});
          setMcuPwmValues({});
          setMcuLcdText(null);
          setMcuTm1637Output(null);
          setBoardTm1637Outputs({});
          setActiveSketchPins([]);
          setIsSimulating(false);
        } else if (event.state === "ERROR") {
          setIsSimulating(false);
        }
      } else if (event.type === "error") {
        const msg =
          typeof event.payload?.message === "string"
            ? event.payload.message
            : "Simulation failed to start.";
        setSerialLogs((prev) => [...prev.slice(-150), `[Runtime] ${msg}`]);
        setIsSimulating(false);
      }
    });

    const onHardwareSerial = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (text) {
        signalBus.publishSerialLine(text, Date.now());
      }
    };
    window.addEventListener("astronia:hardware-serial-data", onHardwareSerial);

    return () => {
      window.removeEventListener("astronia:hardware-serial-data", onHardwareSerial);
      runtimeController.stop();
      unsubRuntime();
    };
  }, []);

  // Sync simulation speed & button states dynamically to unified RuntimeController
  useEffect(() => {
    runtimeController.setSpeed(settings.simulationSpeed);
  }, [settings.simulationSpeed]);

  useEffect(() => {
    runtimeController.setButtonStates(buttonStates);
  }, [buttonStates]);

  // Electrical Solver - unified circuit state consumed by 2D & 3D workspaces
  const simulationState = useMemo(() => {
    return solveCircuit(
      components,
      connections,
      buttonStates,
      isSimulating,
      mcuPinStates,
      mcuPwmValues,
      mcuLcdText ?? undefined,
      boardPinStates,
      boardPwmValues,
      mcuTm1637Output,
      boardTm1637Outputs
    );
  }, [
    components,
    connections,
    buttonStates,
    isSimulating,
    mcuPinStates,
    mcuPwmValues,
    mcuLcdText,
    boardPinStates,
    boardPwmValues,
    mcuTm1637Output,
    boardTm1637Outputs,
  ]);

  // Pause on error when hazard or short circuit detected
  useEffect(() => {
    if (isSimulating && settings.pauseOnError) {
      if (
        simulationState.shortCircuitDetected ||
        simulationState.issues.some((iss) => iss.type === "hazard")
      ) {
        setIsSimulating(false);
        setSerialLogs((prev) => [
          ...prev,
          "[EMULATION PAUSED] Short circuit / hazard detected. Emulation automatically paused per settings.",
        ]);
      }
    }
  }, [isSimulating, simulationState.shortCircuitDetected, simulationState.issues, settings.pauseOnError]);

  // Component rating warnings filter
  const effectiveSimulationState = useMemo(() => {
    if (settings.componentRatingWarnings) return simulationState;
    return {
      ...simulationState,
      issues: simulationState.issues.filter((iss) => iss.type !== "warning"),
    };
  }, [simulationState, settings.componentRatingWarnings]);

  // Synchronized refs for callbacks
  const componentsRef = useRef<CircuitComponent[]>(components);
  componentsRef.current = components;

  const connectionsRef = useRef<CircuitConnection[]>(connections);
  connectionsRef.current = connections;

  // Auto-save project every 30 seconds
  useEffect(() => {
    if (!settings.autoSaveProject) return;

    const interval = setInterval(() => {
      try {
        projectStore.updateCircuit(componentsRef.current, connectionsRef.current);
        saveProjectToStorage(projectStore.getProject());
        const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setAutoSaveNotification(`Auto-saved at ${timeStr}`);
      } catch (err) {
        console.error("Auto-save failed:", err);
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [settings.autoSaveProject]);

  const codeRef = useRef<string>(code);
  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  // Undo / Redo System
  const historyRef = useRef<Array<{ components: CircuitComponent[]; connections: CircuitConnection[]; code: string }>>([
    {
      components: JSON.parse(JSON.stringify(components)),
      connections: JSON.parse(JSON.stringify(connections)),
      code,
    },
  ]);
  const historyIndexRef = useRef<number>(0);
  const isHistoryNavigatingRef = useRef<boolean>(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [canUndoCode, setCanUndoCode] = useState(false);
  const [canRedoCode, setCanRedoCode] = useState(false);
  const codeUndoHandlerRef = useRef<(() => void) | null>(null);
  const codeRedoHandlerRef = useRef<(() => void) | null>(null);

  const handleUndoCode = useCallback(() => {
    if (codeUndoHandlerRef.current) {
      codeUndoHandlerRef.current();
    } else {
      window.dispatchEvent(new CustomEvent("astronia:code-undo"));
    }
  }, []);

  const handleRedoCode = useCallback(() => {
    if (codeRedoHandlerRef.current) {
      codeRedoHandlerRef.current();
    } else {
      window.dispatchEvent(new CustomEvent("astronia:code-redo"));
    }
  }, []);

  const updateHistoryFlags = useCallback(() => {
    setCanUndo(historyIndexRef.current > 0);
    setCanRedo(historyIndexRef.current < historyRef.current.length - 1);
  }, []);

  const pushHistorySnapshot = useCallback(
    (newComps: CircuitComponent[], newConns: CircuitConnection[], newCode?: string) => {
      if (isHistoryNavigatingRef.current) return;
      const currentIdx = historyIndexRef.current;
      const truncated = historyRef.current.slice(0, currentIdx + 1);
      const newSnapshot = {
        components: JSON.parse(JSON.stringify(newComps)),
        connections: JSON.parse(JSON.stringify(newConns)),
        code: newCode ?? codeRef.current,
      };
      const updatedHistory = [...truncated, newSnapshot].slice(-50);
      historyRef.current = updatedHistory;
      historyIndexRef.current = updatedHistory.length - 1;
      updateHistoryFlags();
    },
    [updateHistoryFlags]
  );

  const handleUndo = useCallback(() => {
    const currentIdx = historyIndexRef.current;
    if (currentIdx <= 0) return;
    const targetIdx = currentIdx - 1;
    const target = historyRef.current[targetIdx];
    if (!target) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current = targetIdx;
    updateHistoryFlags();

    const restoredComps = JSON.parse(JSON.stringify(target.components));
    const restoredConns = JSON.parse(JSON.stringify(target.connections));
    setComponents(restoredComps);
    setConnections(restoredConns);
    if (target.code !== undefined && target.code !== codeRef.current) {
      setCode(target.code);
      setUploadedCode(target.code);
    }
    setSelectedComponent(null);

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 60);
  }, [updateHistoryFlags]);

  const handleRedo = useCallback(() => {
    const currentIdx = historyIndexRef.current;
    if (currentIdx >= historyRef.current.length - 1) return;
    const targetIdx = currentIdx + 1;
    const target = historyRef.current[targetIdx];
    if (!target) return;

    isHistoryNavigatingRef.current = true;
    historyIndexRef.current = targetIdx;
    updateHistoryFlags();

    const restoredComps = JSON.parse(JSON.stringify(target.components));
    const restoredConns = JSON.parse(JSON.stringify(target.connections));
    setComponents(restoredComps);
    setConnections(restoredConns);
    if (target.code !== undefined && target.code !== codeRef.current) {
      setCode(target.code);
      setUploadedCode(target.code);
    }
    setSelectedComponent(null);

    setTimeout(() => {
      isHistoryNavigatingRef.current = false;
    }, 60);
  }, [updateHistoryFlags]);

  // Re-run code on firmware reload / upload (Atomic Virtual Upload via RuntimeController)
  const handleUploadCode = useCallback(async (newCode: string, newFileName?: string, explicitBoardId?: string) => {
    const boards = componentsRef.current.filter((c) => c.type === "astronics-alpha");
    const hasBoard = boards.length > 0;
    const targetBoardId = explicitBoardId || resolvedActiveBoardIdRef.current || boards[0]?.id || null;
    setCode(newCode);
    setUploadedCode(newCode);
    if (newFileName) {
      setActiveFileName(newFileName);
    }
    if (!hasBoard || !targetBoardId) {
      setSerialLogs((prev) => [...prev, "Place an Astronics Alpha on the canvas first."]);
      setAutoSaveNotification("Place an Astronics Alpha on the canvas first.");
      setTimeout(() => setAutoSaveNotification(null), 3500);
      setIsSimulating(false);
      return;
    }

    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
    }, 600);
    pushHistorySnapshot(componentsRef.current, connectionsRef.current, newCode);

    projectStore.updateCircuit(componentsRef.current, connectionsRef.current);
    projectStore.updateActiveSketchCode(newCode);
    projectStore.setBoardFirmware(targetBoardId, newCode);

    const targetLabel = newFileName ? `'${newFileName}'` : "firmware";
    setSerialLogs((prev) => [
      ...prev,
      `[Virtual MCU:${targetBoardId}] Loading ${targetLabel} (${newCode.length} bytes). Resetting ATmega328P...`,
    ]);

    if (runtimeController.getState() === "RUNNING" || runtimeController.getState() === "PAUSED") {
      runtimeController.reloadBoardFirmware(targetBoardId, newCode);
      setIsSimulating(true);
    } else {
      const ok = await runtimeController.start({
        sketchCode: newCode,
        speed: settings.simulationSpeed,
      });
      setIsSimulating(ok);
    }
  }, [settings.simulationSpeed, pushHistorySnapshot]);

  const handleComponentsChange = useCallback(
    (newComps: CircuitComponent[], skipHistory?: boolean) => {
      setComponents(newComps);
      if (!skipHistory) {
        pushHistorySnapshot(newComps, connectionsRef.current);
      }
    },
    [pushHistorySnapshot]
  );

  const handleConnectionsChange = useCallback(
    (newConns: CircuitConnection[], skipHistory?: boolean) => {
      if (newConns.length > connectionsRef.current.length) {
        cinematicAudio.unlockOnUserInteraction();
        cinematicAudio.playButtonTap();
      }
      setConnections(newConns);
      if (!skipHistory) {
        pushHistorySnapshot(componentsRef.current, newConns);
      }
    },
    [pushHistorySnapshot]
  );

  const handlePropertyChange = useCallback(
    (
      componentId: string,
      propertyKey: string,
      value: string | number | boolean,
      skipHistory?: boolean
    ) => {
      const updated = componentsRef.current.map((c) => {
        if (c.id !== componentId) return c;
        const isName = propertyKey === "name";
        const isRotation = propertyKey === "rotation";
        return {
          ...c,
          name: isName ? String(value) : c.name,
          rotation: isRotation ? Number(value) % 360 : c.rotation,
          properties: {
            ...c.properties,
            [propertyKey]: value,
          },
        };
      });
      setComponents(updated);
      if (!skipHistory) {
        pushHistorySnapshot(updated, connectionsRef.current);
      }
      setSelectedComponent((curr) => {
        if (!curr || curr.id !== componentId) return curr;
        const isName = propertyKey === "name";
        const isRotation = propertyKey === "rotation";
        return {
          ...curr,
          name: isName ? String(value) : curr.name,
          rotation: isRotation ? Number(value) % 360 : curr.rotation,
          properties: {
            ...curr.properties,
            [propertyKey]: value,
          },
        };
      });
    },
    [pushHistorySnapshot]
  );

  const handleButtonToggle = useCallback((componentId: string, isPressed: boolean) => {
    cinematicAudio.unlockOnUserInteraction();
    cinematicAudio.playButtonTap();
    setButtonStates((prev) => ({
      ...prev,
      [componentId]: isPressed,
    }));
  }, []);

  const handleAddComponent = useCallback(
    (type: string, name: string) => {
      const count = componentsRef.current.length;
      const initialX = 240 + (count % 6) * 40;
      const initialY = 140 + (count % 6) * 35;
      const finalX = settings.snapToGrid ? Math.round(initialX / 12) * 12 : initialX;
      const finalY = settings.snapToGrid ? Math.round(initialY / 12) * 12 : initialY;

      const boardIdentity =
        type === "astronics-alpha" ? projectStore.allocateBoardIdentity() : null;

      const newComponent: CircuitComponent = {
        id: boardIdentity ? boardIdentity.id : `${type}-${Date.now()}`,
        type,
        name: boardIdentity ? boardIdentity.name : name,
        x: finalX,
        y: finalY,
        rotation: 0,
        properties: getDefaultProperties(type),
      };
      const updated = [...componentsRef.current, newComponent];
      setComponents(updated);
      projectStore.updateCircuit(updated, connectionsRef.current);
      if (boardIdentity && !resolvedActiveBoardIdRef.current) {
        setActiveBoardId(boardIdentity.id);
      }
      pushHistorySnapshot(updated, connectionsRef.current);
      setSelectedComponent(newComponent);
    },
    [pushHistorySnapshot, settings.snapToGrid]
  );

  const handleDropComponent = useCallback(
    (type: string, name: string, rawX: number, rawY: number) => {
      const x = settings.snapToGrid ? Math.round(rawX / 12) * 12 : rawX;
      const y = settings.snapToGrid ? Math.round(rawY / 12) * 12 : rawY;

      const boardIdentity =
        type === "astronics-alpha" ? projectStore.allocateBoardIdentity() : null;

      const newComponent: CircuitComponent = {
        id: boardIdentity ? boardIdentity.id : `${type}-${Date.now()}`,
        type,
        name: boardIdentity ? boardIdentity.name : name,
        x,
        y,
        rotation: 0,
        properties: getDefaultProperties(type),
      };
      const updated = [...componentsRef.current, newComponent];
      setComponents(updated);
      projectStore.updateCircuit(updated, connectionsRef.current);
      if (boardIdentity && !resolvedActiveBoardIdRef.current) {
        setActiveBoardId(boardIdentity.id);
      }
      pushHistorySnapshot(updated, connectionsRef.current);
      setSelectedComponent(newComponent);
    },
    [pushHistorySnapshot, settings.snapToGrid]
  );

  const handleRotateComponent = useCallback(
    (componentId: string) => {
      const updated = componentsRef.current.map((c) => {
        if (c.id !== componentId) return c;
        return { ...c, rotation: (c.rotation + 90) % 360 };
      });
      setComponents(updated);
      pushHistorySnapshot(updated, connectionsRef.current);
      setSelectedComponent((curr) => {
        if (!curr || curr.id !== componentId) return curr;
        return { ...curr, rotation: (curr.rotation + 90) % 360 };
      });
    },
    [pushHistorySnapshot]
  );

  const handleDeleteComponent = useCallback(
    (componentId: string) => {
      const updatedComps = componentsRef.current.filter((c) => c.id !== componentId);
      const updatedConns = connectionsRef.current.filter(
        (conn) =>
          conn.from.componentId !== componentId &&
          conn.to.componentId !== componentId
      );
      setComponents(updatedComps);
      setConnections(updatedConns);
      pushHistorySnapshot(updatedComps, updatedConns);
      setSelectedComponent((curr) => (curr?.id === componentId ? null : curr));
    },
    [pushHistorySnapshot]
  );

  const handleWorkspaceChange = useCallback((nextWorkspace: StudioWorkspace) => {
    // Save previous workspace's state and history snapshot every time
    projectStore.updateCircuit(componentsRef.current, connectionsRef.current);
    projectStore.updateActiveSketchCode(codeRef.current);

    setActiveWorkspace(nextWorkspace);

    if (nextWorkspace === "explore") {
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
    }
  }, []);

  // ---- Guided tour wiring (independent layer: see src/tour) ----
  // Set only by the Home Screen's Open Studio button, so the tour is never offered by other entry paths.
  const openStudioTourPendingRef = useRef(false);
  const activeWorkspaceRef = useRef(activeWorkspace);
  activeWorkspaceRef.current = activeWorkspace;

  useEffect(() => {
    orbitTour.setHost({
      getWorkspace: () => activeWorkspaceRef.current,
      setWorkspace: (ws) => handleWorkspaceChange(ws),
      isDark,
    });
  }, [handleWorkspaceChange, isDark]);

  useEffect(() => {
    if (currentView !== "studio" || !openStudioTourPendingRef.current) return;
    // Wait a frame so all three workspaces have mounted before offering the tour.
    const id = requestAnimationFrame(() => {
      openStudioTourPendingRef.current = false;
      orbitTour.onStudioEntered({ source: "open-studio" });
    });
    return () => cancelAnimationFrame(id);
  }, [currentView]);

  // Reference to hold any active FileSystemFileHandle if the user has already picked a file
  const fileHandleRef = useRef<any>(null);
  const directoryHandleRef = useRef<any>(null);

  const notifyStatus = useCallback((message: string, durationMs = 3500) => {
    setAutoSaveNotification(message);
    setTimeout(() => setAutoSaveNotification(null), durationMs);
  }, []);

  const persistWorkspaceProjectSnapshot = useCallback((): {
    project: OrbitProject;
    sanitizedBaseName: string;
    jsonContent: string;
  } => {
    const currentProj = projectStore.getProject();
    const latestCode = codeRef.current ?? code;
    const latestSketches =
      currentProj.firmware.sketches && currentProj.firmware.sketches.length > 0
        ? currentProj.firmware.sketches.map((s) =>
            s.name === activeFileName || s.id === currentProj.firmware.activeSketchId
              ? { ...s, code: latestCode, updatedAt: Date.now() }
              : s
          )
        : [
            {
              id: currentProj.firmware.activeSketchId || "sketch_main",
              name: activeFileName || "main.ino",
              code: latestCode,
              updatedAt: Date.now(),
            },
          ];

    const updatedProject: OrbitProject = {
      ...currentProj,
      name: projectName,
      circuit: {
        components: componentsRef.current,
        connections: connectionsRef.current,
      },
      firmware: {
        ...currentProj.firmware,
        sketches: latestSketches,
      },
      metadata: {
        ...currentProj.metadata,
        name: projectName,
        updatedAt: Date.now(),
      },
    };

    projectStore.setProject(updatedProject);
    saveProjectToStorage(updatedProject);
    saveProjectEntryToStorage({
      id: updatedProject.id,
      name: projectName || "Untitled Project",
      updatedAt: Date.now(),
      description: `${componentsRef.current.length} components, ${connectionsRef.current.length} wires`,
      badge: "SAVED PROJECT",
      componentCount: componentsRef.current.length,
      wireCount: connectionsRef.current.length,
      components: componentsRef.current,
      connections: connectionsRef.current,
      code: latestCode,
      boardFirmware: updatedProject.boardFirmware,
      nextBoardSeq: updatedProject.nextBoardSeq,
    });

    const sanitizedBaseName =
      projectName
        .trim()
        .replace(/[/\\?%*:|"<>]/g, "-")
        .replace(/\s+/g, "_") || "ORBIT_Project";

    return {
      project: updatedProject,
      sanitizedBaseName,
      jsonContent: exportProjectToJson(updatedProject),
    };
  }, [projectName, code, activeFileName]);

  const downloadBlobFile = useCallback((filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const saveContentWithPickerOrDownload = useCallback(
    async (
      suggestedName: string,
      content: string,
      mimeType: string,
      pickerTypes: Array<{ description: string; accept: Record<string, string[]> }>,
      existingHandle?: any
    ): Promise<{ status: "saved" | "cancelled"; fileName: string; handle?: any }> => {
      if (existingHandle) {
        try {
          const writable = await existingHandle.createWritable();
          await writable.write(content);
          await writable.close();
          return { status: "saved", fileName: existingHandle.name, handle: existingHandle };
        } catch {
          // Existing handle lost permission; fall through to picker/download
        }
      }

      if ("showSaveFilePicker" in window) {
        try {
          const handle = await (window as any).showSaveFilePicker({
            suggestedName,
            types: pickerTypes,
          });
          const writable = await handle.createWritable();
          await writable.write(content);
          await writable.close();
          return { status: "saved", fileName: handle.name, handle };
        } catch (err: any) {
          if (err?.name === "AbortError") {
            return { status: "cancelled", fileName: suggestedName };
          }
          console.warn("showSaveFilePicker failed, using direct download:", err);
        }
      }

      downloadBlobFile(suggestedName, content, mimeType);
      return { status: "saved", fileName: suggestedName };
    },
    [downloadBlobFile]
  );

  const writeAllWorkspaceFilesToDirectory = useCallback(
    async (dirHandle: any, updatedProject: OrbitProject, sanitizedBaseName: string, jsonContent: string) => {
      const writeToFile = async (filename: string, data: string) => {
        const file = await dirHandle.getFileHandle(filename, { create: true });
        const writable = await file.createWritable();
        await writable.write(data);
        await writable.close();
      };

      await writeToFile(
        "circuit.json",
        exportCircuitOnlyToJson(projectName, componentsRef.current, connectionsRef.current)
      );

      for (const sk of updatedProject.firmware.sketches) {
        const skName = sk.name.endsWith(".ino") || sk.name.endsWith(".cpp") ? sk.name : `${sk.name}.ino`;
        await writeToFile(skName, sk.code);
      }

      await writeToFile(
        "workspace.json",
        JSON.stringify(
          {
            projectName,
            activeWorkspace,
            explore3D: {
              turntable: isTurntableActive,
              theme: isDark ? "dark" : "studio",
              boardName: "ASTRONICS ALPHA",
            },
            updatedAt: Date.now(),
          },
          null,
          2
        )
      );

      await writeToFile(`${sanitizedBaseName}.orbit`, jsonContent);
    },
    [projectName, activeWorkspace, isTurntableActive, isDark]
  );

  // Save Button & Ctrl+S:
  // Always persists workspace & Recents immediately, updates any bound handle, or saves/exports .orbit file cleanly.
  const handleSaveToSystem = useCallback(async () => {
    const { project: updatedProject, sanitizedBaseName, jsonContent } = persistWorkspaceProjectSnapshot();
    const defaultFileName = `${sanitizedBaseName}.orbit`;

    if (directoryHandleRef.current) {
      try {
        await writeAllWorkspaceFilesToDirectory(
          directoryHandleRef.current,
          updatedProject,
          sanitizedBaseName,
          jsonContent
        );
        notifyStatus(`Saved project & folder: ${directoryHandleRef.current.name}`);
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") {
          notifyStatus(`Saved "${projectName}" to workspace`);
          return;
        }
        directoryHandleRef.current = null;
      }
    }

    const activeHandle = fileHandleRef.current;
    const isBoundSketch =
      Boolean(activeHandle?.name) &&
      (activeHandle.name.toLowerCase().endsWith(".ino") ||
        activeHandle.name.toLowerCase().endsWith(".cpp"));
    const contentToWrite = isBoundSketch ? (codeRef.current ?? code) : jsonContent;

    try {
      const result = await saveContentWithPickerOrDownload(
        defaultFileName,
        contentToWrite,
        "application/json;charset=utf-8",
        [
          {
            description: "ORBIT Project (*.orbit, *.json)",
            accept: { "application/json": [".orbit", ".astronia", ".circuit", ".json"] },
          },
          {
            description: "Arduino Firmware Sketch (*.ino)",
            accept: { "text/plain": [".ino", ".cpp"] },
          },
        ],
        activeHandle
      );

      if (result.status === "cancelled") {
        notifyStatus(`Saved "${projectName}" to workspace & Recents`);
        return;
      }

      if (result.handle) {
        fileHandleRef.current = result.handle;
      }
      const cleanSavedName = result.fileName.replace(/\.(orbit|astronia|circuit|json|ino|cpp)$/i, "");
      if (cleanSavedName && !isBoundSketch && projectName === "Untitled Project") {
        setProjectName(cleanSavedName);
      }
      notifyStatus(`Saved: ${result.fileName}`);
    } catch (err) {
      console.error("Save failed:", err);
      notifyStatus(`Saved "${projectName}" to workspace (file download blocked)`);
    }
  }, [
    persistWorkspaceProjectSnapshot,
    writeAllWorkspaceFilesToDirectory,
    saveContentWithPickerOrDownload,
    code,
    projectName,
    notifyStatus,
  ]);

  const handleExportProject = useCallback(async () => {
    const { sanitizedBaseName, jsonContent } = persistWorkspaceProjectSnapshot();
    const res = await saveContentWithPickerOrDownload(
      `${sanitizedBaseName}.orbit`,
      jsonContent,
      "application/json;charset=utf-8",
      [
        {
          description: "ORBIT Project (*.orbit, *.json)",
          accept: { "application/json": [".orbit", ".astronia", ".json"] },
        },
      ]
    );
    if (res.status === "saved") {
      notifyStatus(`Exported project: ${res.fileName}`);
    }
  }, [persistWorkspaceProjectSnapshot, saveContentWithPickerOrDownload, notifyStatus]);

  const handleExportCircuit = useCallback(async () => {
    const { sanitizedBaseName } = persistWorkspaceProjectSnapshot();
    const circuitJson = exportCircuitOnlyToJson(
      projectName,
      componentsRef.current,
      connectionsRef.current
    );
    const res = await saveContentWithPickerOrDownload(
      `${sanitizedBaseName}.circuit.json`,
      circuitJson,
      "application/json;charset=utf-8",
      [
        {
          description: "Circuit Schematic JSON (*.circuit.json, *.json)",
          accept: { "application/json": [".circuit", ".json"] },
        },
      ]
    );
    if (res.status === "saved") {
      notifyStatus(`Exported circuit: ${res.fileName}`);
    }
  }, [persistWorkspaceProjectSnapshot, projectName, saveContentWithPickerOrDownload, notifyStatus]);

  const handleExportSketch = useCallback(async () => {
    const { project: updatedProject } = persistWorkspaceProjectSnapshot();
    const activeSketch =
      updatedProject.firmware.sketches.find((s) => s.id === updatedProject.firmware.activeSketchId) ||
      updatedProject.firmware.sketches[0];
    const sketchNameRaw = activeSketch?.name || activeFileName || "sketch.ino";
    const sketchFileName =
      sketchNameRaw.endsWith(".ino") || sketchNameRaw.endsWith(".cpp")
        ? sketchNameRaw
        : `${sketchNameRaw}.ino`;
    const sketchCode = activeSketch?.code ?? codeRef.current ?? code;
    const res = await saveContentWithPickerOrDownload(
      sketchFileName,
      sketchCode,
      "text/plain;charset=utf-8",
      [
        {
          description: "Arduino Sketch (*.ino, *.cpp)",
          accept: { "text/plain": [".ino", ".cpp", ".c", ".h"] },
        },
      ]
    );
    if (res.status === "saved") {
      notifyStatus(`Exported sketch: ${res.fileName}`);
    }
  }, [persistWorkspaceProjectSnapshot, activeFileName, code, saveContentWithPickerOrDownload, notifyStatus]);

  const handleExportFolder = useCallback(async () => {
    const { project: updatedProject, sanitizedBaseName, jsonContent } = persistWorkspaceProjectSnapshot();
    if (!("showDirectoryPicker" in window)) {
      downloadBlobFile(`${sanitizedBaseName}.orbit`, jsonContent, "application/json;charset=utf-8");
      notifyStatus(`Downloaded ${sanitizedBaseName}.orbit (folder picker unavailable)`);
      return;
    }
    try {
      const dirHandle = await (window as any).showDirectoryPicker({ mode: "readwrite" });
      directoryHandleRef.current = dirHandle;
      await writeAllWorkspaceFilesToDirectory(dirHandle, updatedProject, sanitizedBaseName, jsonContent);
      notifyStatus(`Exported all workspace files to folder: ${dirHandle.name}`, 4000);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.warn("Folder export failed:", err);
      downloadBlobFile(`${sanitizedBaseName}.orbit`, jsonContent, "application/json;charset=utf-8");
      notifyStatus(`Exported ${sanitizedBaseName}.orbit`);
    }
  }, [persistWorkspaceProjectSnapshot, downloadBlobFile, writeAllWorkspaceFilesToDirectory, notifyStatus]);

  // Open New Fresh Canvas (redirects directly to fresh canvas workspace)
  const handleNewCanvas = useCallback(() => {
    fileHandleRef.current = null;
    directoryHandleRef.current = null;
    if (isSimulating) {
      setIsSimulating(false);
    }
    runtimeController.stop();

    const freshComponents: CircuitComponent[] = [];
    const freshConnections: CircuitConnection[] = [];

    projectStore.resetToBlank("Untitled Project");
    setComponents(freshComponents);
    setConnections(freshConnections);
    setSelectedComponent(null);
    pushHistorySnapshot(freshComponents, freshConnections);

    setCode("");
    setUploadedCode("");
    setActiveFileName("");
    setProjectName("Untitled Project");
    setZoom(100);

    // Redirect directly to the fresh blank canvas workspace
    setCurrentView("studio");
    handleWorkspaceChange("design");

    setAutoSaveNotification("Opened new blank canvas");
    setTimeout(() => setAutoSaveNotification(null), 3500);
  }, [isSimulating, pushHistorySnapshot]);

  // Global Keyboard Shortcuts (Ctrl+Enter, Ctrl+S, Ctrl+N, Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, R, Del, ⌘1, ⌘2, ⌘3)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Emulation toggle (Ctrl+Enter / Cmd+Enter)
      // Placed FIRST so it fires globally anywhere in the app (including firmware code editor)
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter")
      ) {
        e.preventDefault();
        e.stopPropagation();
        handleToggleSimulation();
        return;
      }

      // 2. Direct Save into system (Ctrl+S / Cmd+S)
      // Placed before activeEl check so it intercepts Ctrl+S even inside code editors
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        handleSaveToSystem();
        return;
      }

      // 3. New Canvas (Ctrl+N / Cmd+N)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        handleNewCanvas();
        return;
      }

      const activeEl = document.activeElement;
      const target = e.target as HTMLElement | null;
      const isInput =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        (activeEl as HTMLElement)?.isContentEditable ||
        activeEl?.getAttribute("contenteditable") === "true" ||
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable ||
        target?.getAttribute("contenteditable") === "true";

      if (isInput) {
        if (
          activeWorkspace === "develop" &&
          (e.ctrlKey || e.metaKey) &&
          (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y") &&
          target &&
          target.closest?.(".develop-code-editor")
        ) {
          // Route undo/redo shortcuts in Develop workspace to code editor, preventing prompt/input undo
        } else {
          return;
        }
      }

      // Workspace tabs (⌘1, ⌘2, ⌘3)
      if ((e.ctrlKey || e.metaKey) && e.key === "1") {
        e.preventDefault();
        handleWorkspaceChange("design");
        return;
      } else if ((e.ctrlKey || e.metaKey) && e.key === "2") {
        e.preventDefault();
        handleWorkspaceChange("develop");
        return;
      } else if ((e.ctrlKey || e.metaKey) && e.key === "3") {
        e.preventDefault();
        handleWorkspaceChange("explore");
        return;
      }

      // Undo (Ctrl+Z)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        if (activeWorkspace === "develop") {
          handleUndoCode();
        } else {
          handleUndo();
        }
        return;
      }

      // Redo (Ctrl+Y or Ctrl+Shift+Z)
      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") ||
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && e.shiftKey)
      ) {
        e.preventDefault();
        if (activeWorkspace === "develop") {
          handleRedoCode();
        } else {
          handleRedo();
        }
        return;
      }

      // Rotate selected component (R)
      if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const compToRotate =
          selectedComponentRef.current ??
          (componentsRef.current.length === 1 ? componentsRef.current[0] : null);

        if (compToRotate) {
          e.preventDefault();
          handleRotateComponent(compToRotate.id);
          return;
        }
      }

      // Delete selected component (Del / Backspace)
      if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (selectedComponentRef.current) {
          e.preventDefault();
          handleDeleteComponent(selectedComponentRef.current.id);
          return;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleRedo, handleUndoCode, handleRedoCode, activeWorkspace, handleRotateComponent, handleDeleteComponent, handleWorkspaceChange]);

  const handleAddBoard = useCallback(() => {
    const existingBoards = componentsRef.current.filter((c) => c.type === "astronics-alpha").length;
    const identity = projectStore.allocateBoardIdentity();
    const boardComponent: CircuitComponent = {
      id: identity.id,
      type: "astronics-alpha",
      name: identity.name,
      x: 320 + existingBoards * 460,
      y: 200,
      rotation: 0,
      properties: {},
    };
    const updated = [...componentsRef.current, boardComponent];
    setComponents(updated);
    projectStore.updateCircuit(updated, connectionsRef.current);
    setActiveBoardId(identity.id);
    pushHistorySnapshot(updated, connectionsRef.current);
    setSelectedComponent(boardComponent);
  }, [pushHistorySnapshot]);

  const handleToggleSimulation = useCallback(() => {
    if (isSimulating) {
      cinematicAudio.unlockOnUserInteraction();
      cinematicAudio.playUsbUnplug();
      runtimeController.stop();
      setIsSimulating(false);
      return;
    }

    const hasBoard = componentsRef.current.some((c) => c.type === "astronics-alpha");
    if (!hasBoard) {
      setSerialLogs((prev) => [...prev, "Place an Astronics Alpha on the canvas first."]);
      setAutoSaveNotification("Place an Astronics Alpha on the canvas first.");
      setTimeout(() => setAutoSaveNotification(null), 3500);
      setIsSimulating(false);
      return;
    }

    cinematicAudio.unlockOnUserInteraction();
    cinematicAudio.playUsbPlugIn();
    projectStore.updateCircuit(componentsRef.current, connectionsRef.current);
    const sketchToRun = uploadedCode || codeRef.current;
    void runtimeController
      .start({ sketchCode: sketchToRun, speed: settings.simulationSpeed })
      .then((ok) => {
        if (ok) {
          setIsSimulating(true);
        } else {
          setIsSimulating(false);
          const diags = runtimeController.getLastDiagnostics();
          const firstErr = diags.find((d) => d.severity === "error");
          const msg = firstErr
            ? `Compile error (Line ${firstErr.line}): ${firstErr.message}`
            : "Place an Astronics Alpha on the canvas first.";
          setAutoSaveNotification(msg);
          setTimeout(() => setAutoSaveNotification(null), 3500);
        }
      });
  }, [isSimulating, uploadedCode, settings.simulationSpeed]);

  const handleResetBoard = useCallback(() => {
    cinematicAudio.unlockOnUserInteraction();
    cinematicAudio.playTelemetryStep(1);
    // 1. Reset MCU runtime execution and firmware hardware state (Canvas components & wires stay intact)
    runtimeController.stop();
    setMcuPinStates({});
    setMcuPwmValues({});
    setMcuLcdText(null);
    setActiveSketchPins([]);

    // 2. Reset the firmware code in the board
    setCode("");
    setUploadedCode("");
    projectStore.updateActiveSketchCode("");

    const hasBoard = componentsRef.current.some((c) => c.type === "astronics-alpha");
    if (hasBoard) {
      void runtimeController
        .start({ sketchCode: "", speed: settings.simulationSpeed, skipCompile: true })
        .then((ok) => setIsSimulating(ok));
    } else {
      setIsSimulating(false);
    }

    setSerialLogs((prev) => [
      ...prev,
      "[RST] Board MCU firmware reset. Hardware memory cleared. Board is ready to accept new code.",
    ]);

    // 3. Trigger right corner slide-in notification
    if (resetToastTimerRef.current) {
      window.clearTimeout(resetToastTimerRef.current);
    }
    setBoardResetToast(true);
    resetToastTimerRef.current = window.setTimeout(() => {
      setBoardResetToast(false);
    }, 4500);
  }, []);

  const handleSelectBoard = useCallback((boardId: string) => {
    if (resolvedActiveBoardIdRef.current) {
      projectStore.setBoardFirmware(resolvedActiveBoardIdRef.current, codeRef.current);
    }
    setActiveBoardId(boardId);
    runtimeController.setPrimaryBoardId(boardId);
    const storedCode = projectStore.getBoardFirmware(boardId);
    if (storedCode !== undefined) {
      setCode(storedCode);
    }
  }, []);

  const handleLoadDemo = useCallback(() => {
    const boardIdentity = projectStore.allocateBoardIdentity();
    const boardId = boardIdentity.id;
    const ledId = `led-${Date.now() + 1}`;
    const resistorId = `resistor-${Date.now() + 2}`;

    const demoComponents: CircuitComponent[] = [
      {
        id: boardId,
        type: "astronics-alpha",
        name: boardIdentity.name,
        x: 280,
        y: 180,
        rotation: 0,
        properties: {},
      },
      {
        id: ledId,
        type: "led",
        name: "Red LED",
        x: 520,
        y: 120,
        rotation: 0,
        properties: { color: "red" },
      },
      {
        id: resistorId,
        type: "resistor",
        name: "220Ω Resistor",
        x: 420,
        y: 120,
        rotation: 0,
        properties: { resistance: 220 },
      },
    ];

    const demoConnections: CircuitConnection[] = [
      {
        id: `wire-${Date.now()}-1`,
        from: { componentId: boardId, pinId: "D13" },
        to: { componentId: resistorId, pinId: "pin1" },
        color: "#10b981",
      },
      {
        id: `wire-${Date.now()}-2`,
        from: { componentId: resistorId, pinId: "pin2" },
        to: { componentId: ledId, pinId: "anode" },
        color: "#10b981",
      },
      {
        id: `wire-${Date.now()}-3`,
        from: { componentId: ledId, pinId: "cathode" },
        to: { componentId: boardId, pinId: "GND_DIGITAL" },
        color: "#1e293b",
      },
    ];

    cinematicAudio.unlockOnUserInteraction();
    cinematicAudio.playUsbPlugIn();
    setComponents(demoComponents);
    setConnections(demoConnections);
    pushHistorySnapshot(demoComponents, demoConnections);
  }, [pushHistorySnapshot]);

  const handleLoadTemplate = useCallback(
    (templateId: string) => {
      fileHandleRef.current = null;
      cinematicAudio.unlockOnUserInteraction();
      cinematicAudio.playUsbPlugIn();
      const canonicalId =
        templateId === "template-traffic"
          ? "template-traffic-light"
          : templateId === "template-weather"
            ? "template-sensor"
            : templateId === "template-rover"
              ? "template-smart"
              : templateId;
      const template = PROJECT_PRESETS[canonicalId] ?? PROJECT_PRESETS[templateId];
      if (template) {
        const clonedComponents: CircuitComponent[] = JSON.parse(JSON.stringify(template.components));
        const clonedConnections: CircuitConnection[] = JSON.parse(JSON.stringify(template.connections));
        setComponents(clonedComponents);
        setConnections(clonedConnections);
        setCode(template.code);
        setUploadedCode(template.code);
        setProjectName(template.name);
        setActiveFileName("main.ino");
        projectStore.setCircuit(clonedComponents, clonedConnections);
        projectStore.setSketches(
          [{ id: "sketch_main", name: "main.ino", code: template.code, updatedAt: Date.now() }],
          "sketch_main"
        );
        projectStore.updateProjectName(template.name);
        pushHistorySnapshot(clonedComponents, clonedConnections);
        runtimeController.stop();
        void runtimeController
          .start({ sketchCode: template.code, speed: settings.simulationSpeed })
          .then((ok) => setIsSimulating(ok));
        setCurrentView("studio");
        handleWorkspaceChange("design");
        setAutoSaveNotification(`Loaded template: ${template.name}`);
        setTimeout(() => setAutoSaveNotification(null), 3500);
        window.dispatchEvent(
          new CustomEvent("astronia:template-loaded", {
            detail: { code: template.code, name: template.name, fileName: "main.ino" },
          })
        );
      }
    },
    [pushHistorySnapshot, settings.simulationSpeed]
  );

  // VS Code File Menu Import & Management Handlers
  const handleImportCode = useCallback((codeText: string, fileName?: string) => {
    fileHandleRef.current = null;
    const name = fileName || "sketch.ino";
    setCode(codeText);
    setUploadedCode(codeText);
    setActiveFileName(name);

    const currProj = projectStore.getProject();
    const existing = currProj.firmware.sketches.find(
      (s) => s.name.toLowerCase() === name.toLowerCase()
    );
    const updatedSketches = existing
      ? currProj.firmware.sketches.map((s) =>
          s.id === existing.id ? { ...s, code: codeText, updatedAt: Date.now() } : s
        )
      : [
          ...currProj.firmware.sketches,
          { id: `imported-${Date.now()}`, name, code: codeText, updatedAt: Date.now() },
        ];
    const nextActiveId =
      existing?.id ?? updatedSketches[updatedSketches.length - 1]?.id ?? "sketch_main";
    projectStore.setSketches(updatedSketches, nextActiveId);
    saveProjectToStorage(projectStore.getProject());

    window.dispatchEvent(
      new CustomEvent("astronia:import-code", {
        detail: { code: codeText, fileName: name },
      })
    );

    handleWorkspaceChange("develop");
    const lineCount = codeText.split("\n").length;
    notifyStatus(`Imported file: ${name} (${lineCount} lines)`);
  }, [notifyStatus]);

  const handleImportProject = useCallback((projectJson: string, fileName?: string) => {
    fileHandleRef.current = null;
    directoryHandleRef.current = null;
    const { project, error } = importProjectFromJson(projectJson);
    if (error) {
      notifyStatus(`Import failed: ${error}`, 4000);
      return;
    }

    const clonedComponents: CircuitComponent[] = JSON.parse(
      JSON.stringify(project.circuit?.components || [])
    );
    const clonedConnections: CircuitConnection[] = JSON.parse(
      JSON.stringify(project.circuit?.connections || [])
    );
    const importedSketches =
      project.firmware?.sketches && project.firmware.sketches.length > 0
        ? project.firmware.sketches
        : [
            {
              id: "sketch_main",
              name: "main.ino",
              code: codeRef.current || "void setup() {}\nvoid loop() {}\n",
              updatedAt: Date.now(),
            },
          ];
    const activeSk =
      importedSketches.find((s) => s.id === project.firmware?.activeSketchId) ??
      importedSketches[0]!;
    const pCode = activeSk.code ?? "";
    const pFileName = activeSk.name || "main.ino";
    const cleanName = (project.name || fileName || "Imported Project").replace(
      /\.(orbit|json|circuit|astronia)$/i,
      ""
    );

    setComponents(clonedComponents);
    setConnections(clonedConnections);
    setCode(pCode);
    setUploadedCode(pCode);
    setProjectName(cleanName);
    setActiveFileName(pFileName);

    const hydratedProject: OrbitProject = {
      ...project,
      name: cleanName,
      circuit: {
        components: clonedComponents,
        connections: clonedConnections,
      },
      firmware: {
        sketches: importedSketches,
        activeSketchId: activeSk.id,
      },
    };
    projectStore.setProject(hydratedProject);
    saveProjectToStorage(hydratedProject);
    pushHistorySnapshot(clonedComponents, clonedConnections);

    runtimeController.stop();
    if (clonedComponents.some((c) => c.type === "astronics-alpha")) {
      void runtimeController
        .start({ sketchCode: pCode, speed: settings.simulationSpeed })
        .then((ok) => setIsSimulating(ok));
    } else {
      setIsSimulating(false);
    }

    window.dispatchEvent(
      new CustomEvent("astronia:template-loaded", {
        detail: {
          code: pCode,
          name: cleanName,
          fileName: pFileName,
          sketches: importedSketches,
          activeSketchId: activeSk.id,
        },
      })
    );

    setCurrentView("studio");
    handleWorkspaceChange("design");
    notifyStatus(`Imported project: ${cleanName}`);
  }, [pushHistorySnapshot, settings.simulationSpeed, notifyStatus]);

  const handleNewFile = useCallback((fileName?: string) => {
    fileHandleRef.current = null;
    const name = fileName || "untitled.ino";
    const initialCode = `// File: ${name}\n// Target: Astronics Alpha (ATmega328P)\n\nvoid setup() {\n  // put your setup code here, to run once:\n  pinMode(LED_BUILTIN, OUTPUT);\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n  digitalWrite(LED_BUILTIN, HIGH);\n  delay(1000);\n  digitalWrite(LED_BUILTIN, LOW);\n  delay(1000);\n}\n`;
    setCode(initialCode);
    setActiveFileName(name);
    handleWorkspaceChange("develop");
    setAutoSaveNotification(`Created file: ${name}`);
    setTimeout(() => setAutoSaveNotification(null), 3000);
  }, []);

  const handleLoadRecentProject = useCallback(
    (presetId: string) => {
      fileHandleRef.current = null;
      cinematicAudio.unlockOnUserInteraction();
      cinematicAudio.playUsbPlugIn();
      const preset = PROJECT_PRESETS[presetId];
      if (preset) {
        const clonedComponents: CircuitComponent[] = JSON.parse(JSON.stringify(preset.components));
        const clonedConnections: CircuitConnection[] = JSON.parse(JSON.stringify(preset.connections));
        setComponents(clonedComponents);
        setConnections(clonedConnections);
        setCode(preset.code);
        setUploadedCode(preset.code);
        setProjectName(preset.name);
        setActiveFileName("main.ino");
        projectStore.setCircuit(clonedComponents, clonedConnections);
        projectStore.setSketches(
          [{ id: "sketch_main", name: "main.ino", code: preset.code, updatedAt: Date.now() }],
          "sketch_main"
        );
        projectStore.updateProjectName(preset.name);
        pushHistorySnapshot(clonedComponents, clonedConnections);
        runtimeController.stop();
        void runtimeController
          .start({ sketchCode: preset.code, speed: settings.simulationSpeed })
          .then((ok) => setIsSimulating(ok));
        setAutoSaveNotification(`Loaded template: ${preset.name}`);
        setTimeout(() => setAutoSaveNotification(null), 3500);
        window.dispatchEvent(
          new CustomEvent("astronia:template-loaded", {
            detail: { code: preset.code, name: preset.name, fileName: "main.ino" },
          })
        );
      }
    },
    [pushHistorySnapshot, settings.simulationSpeed]
  );

  const handleShowNotification = useCallback((message: string) => {
    setAutoSaveNotification(message);
    setTimeout(() => setAutoSaveNotification(null), 3500);
  }, []);

  const handleOpenProjectFromFileExplorer = useCallback(async () => {
    const loadJsonText = (rawText: string, fileName?: string) => {
      const { project, error } = importProjectFromJson(rawText);
      if (error) {
        setAutoSaveNotification(`Open failed: ${error}`);
        setTimeout(() => setAutoSaveNotification(null), 4000);
        return;
      }
      const clonedComponents: CircuitComponent[] = JSON.parse(JSON.stringify(project.circuit?.components || []));
      const clonedConnections: CircuitConnection[] = JSON.parse(JSON.stringify(project.circuit?.connections || []));
      const pCode = project.firmware?.sketches?.[0]?.code || "";
      const cleanName = (project.name || fileName || "Imported Project").replace(/\.(orbit|json|circuit|astronia)$/i, "");
      setComponents(clonedComponents);
      setConnections(clonedConnections);
      setCode(pCode);
      setUploadedCode(pCode);
      setProjectName(cleanName);
      setActiveFileName(project.firmware?.sketches?.[0]?.name || "main.ino");
      projectStore.setCircuit(clonedComponents, clonedConnections);
      projectStore.setSketches(
        [{ id: "sketch_main", name: project.firmware?.sketches?.[0]?.name || "main.ino", code: pCode, updatedAt: Date.now() }],
        "sketch_main"
      );
      projectStore.updateProjectName(cleanName);
      pushHistorySnapshot(clonedComponents, clonedConnections);
      runtimeController.stop();
      if (clonedComponents.some((c) => c.type === "astronics-alpha")) {
        void runtimeController
          .start({ sketchCode: pCode, speed: settings.simulationSpeed })
          .then((ok) => setIsSimulating(ok));
      } else {
        setIsSimulating(false);
      }
      setCurrentView("studio");
      handleWorkspaceChange("design");
      setAutoSaveNotification(`Opened project: ${cleanName}`);
      setTimeout(() => setAutoSaveNotification(null), 3500);
      window.dispatchEvent(
        new CustomEvent("astronia:template-loaded", {
          detail: { code: pCode, name: cleanName, fileName: project.firmware?.sketches?.[0]?.name || "main.ino" },
        })
      );
    };

    if ("showOpenFilePicker" in window) {
      try {
        const [handle] = await (window as any).showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: "ORBIT Project (*.orbit, *.astronia, *.circuit, *.json)",
              accept: { "application/json": [".orbit", ".astronia", ".circuit", ".json"] },
            },
          ],
        });
        if (!handle) return;
        fileHandleRef.current = handle;
        const file = await handle.getFile();
        const rawText = await file.text();
        loadJsonText(rawText, file.name);
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".orbit,.astronia,.circuit,.json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      fileHandleRef.current = null;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          loadJsonText(reader.result, file.name);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }, [pushHistorySnapshot, settings.simulationSpeed]);

  const handleOpenSettingsModal = useCallback(() => setIsSettingsOpen(true), []);
  const handleNavigateToDevelop = useCallback(() => handleWorkspaceChange("develop"), [handleWorkspaceChange]);
  const handleTogglePropertiesPanel = useCallback(() => setIsPropertiesPanelOpen((prev) => !prev), []);
  const handleToggleAiPanel = useCallback(() => setIsAiPanelOpen((prev) => !prev), []);
  const handleOpenDevelopFile = useCallback(() => {
    const inp = document.querySelector('input[type="file"]') as HTMLInputElement;
    inp?.click();
  }, []);
  const handleClearSerialLogs = useCallback(() => setSerialLogs([]), []);
  const handleSendSerialLog = useCallback((text: string) => {
    setSerialLogs((prev) => [...prev, `[TX] > ${text}`]);
    runtimeController.sendSerialInput(text, resolvedActiveBoardIdRef.current ?? undefined);
  }, []);
  const handleUndoRedoStateChange = useCallback((u: boolean, r: boolean) => {
    setCanUndoCode(u);
    setCanRedoCode(r);
  }, []);
  const handleRegisterUndoRedo = useCallback((handlers: { undo: () => void; redo: () => void }) => {
    codeUndoHandlerRef.current = handlers.undo;
    codeRedoHandlerRef.current = handlers.redo;
  }, []);
  const handleSwitchMode = useCallback((mode: 'design' | 'explore' | 'develop') => handleWorkspaceChange(mode), [handleWorkspaceChange]);
  const handleGoHome = useCallback(() => setCurrentView("home"), []);
  const handleToggleAutoRotate = useCallback(() => setIsTurntableActive((prev) => !prev), []);

  if (currentView === "home") {
    return (
      <AstroniaHomePage
        onLaunchStudio={() => {
          openStudioTourPendingRef.current = true;
          setCurrentView("studio");
        }}
        onLoadTemplate={handleLoadTemplate}
        onOpenFromFileExplorer={() => void handleOpenProjectFromFileExplorer()}
      />
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden font-sans tracking-tight select-none">
      {/* App Workspace Shell (Blurred with 5px blur & pointer-events disabled when Settings is open) */}
      <div
        className={`w-full h-full flex flex-col ${isDark ? "bg-[#070d12] text-gray-200" : "bg-[#ece3d6] text-[#2d1d14]"} overflow-hidden transition-[filter] duration-150`}
        style={
          isSettingsOpen
            ? {
              filter: "blur(5px)",
              pointerEvents: "none",
              userSelect: "none",
            }
            : undefined
        }
      >
        {/* Top Global Control Center */}
        <TopControlCenter
          activeWorkspace={activeWorkspace}
          onWorkspaceChange={handleWorkspaceChange}
          projectName={projectName}
          onProjectNameChange={setProjectName}
          isSimulating={isSimulating}
          onToggleSimulation={handleToggleSimulation}
          canUndo={activeWorkspace === "develop" ? canUndoCode : canUndo}
          canRedo={activeWorkspace === "develop" ? canRedoCode : canRedo}
          onUndo={activeWorkspace === "develop" ? handleUndoCode : handleUndo}
          onRedo={activeWorkspace === "develop" ? handleRedoCode : handleRedo}
          onGoHome={() => setCurrentView("home")}
          onSaveAs={handleSaveToSystem}
          onExportProject={handleExportProject}
          onExportCircuit={handleExportCircuit}
          onExportSketch={handleExportSketch}
          onExportFolder={handleExportFolder}
          isTurntableActive={isTurntableActive}
          onToggleTurntable={() => setIsTurntableActive((prev) => !prev)}
          isAiPanelOpen={activeWorkspace === "develop" ? isAiPanelOpen : isPropertiesPanelOpen}
          onToggleAiPanel={() => {
            if (activeWorkspace === "develop") {
              setIsAiPanelOpen((prev) => !prev);
            } else {
              setIsPropertiesPanelOpen((prev) => !prev);
            }
          }}
          onImportCode={handleImportCode}
          onImportProject={handleImportProject}
          onNewFile={handleNewFile}
          onNewCanvas={handleNewCanvas}
          onLoadRecentProject={handleLoadRecentProject}
          onLoadTemplate={handleLoadTemplate}
          onShowNotification={handleShowNotification}
        />

        {/* Main Studio Body: Left Primary Tab Rail + Workspace Transition Area */}
        <div className="flex-1 w-full flex overflow-hidden min-h-0">
          {/* Left Primary Tab Rail (Vertical Activity Bar for Studio) */}
          <nav
            className={`w-14 h-full flex flex-col justify-between py-3 items-center z-40 select-none flex-shrink-0 border-r transition-colors ${isDark ? "bg-[#181818] border-[#262626]" : "bg-[#e6d6c6] border-[#decbc0]"
              }`}
            aria-label="Primary Workspaces Navigation"
          >
            {/* Top 3 Workspace Switchers — Pure symbols without outer shape */}
            <div className="flex flex-col gap-3 items-center w-full px-1.5">
              {/* 1. Design */}
              <button
                type="button"
                onClick={() => handleWorkspaceChange("design")}
                className={`w-10 h-10 flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${activeWorkspace === "design"
                  ? isDark
                    ? "text-white"
                    : "text-[#1f140e]"
                  : isDark
                    ? "text-gray-400 hover:text-white"
                    : "text-[#725743] hover:text-[#1f140e]"
                  }`}
                aria-label="Design Workspace"
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 9V6a2 2 0 0 1 2-2h3" />
                    <rect x="15" y="4" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.15" />
                    <circle cx="8" cy="18" r="2.5" />
                    <path d="M8 15.5V11" />
                    <path d="M14 20h4a2 2 0 0 0 2-2v-3" />
                  </svg>
                </div>
              </button>

              {/* 2. Develop */}
              <button
                type="button"
                onClick={() => handleWorkspaceChange("develop")}
                className={`w-10 h-10 flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${activeWorkspace === "develop"
                  ? isDark
                    ? "text-white"
                    : "text-[#1f140e]"
                  : isDark
                    ? "text-gray-400 hover:text-white"
                    : "text-[#725743] hover:text-[#1f140e]"
                  }`}
                aria-label="Develop Workspace"
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  <Folder className="w-5.5 h-5.5" strokeWidth={1.9} />
                </div>
              </button>

              {/* 3. Explore */}
              <button
                type="button"
                onClick={() => handleWorkspaceChange("explore")}
                className={`w-10 h-10 flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${activeWorkspace === "explore"
                  ? isDark
                    ? "text-white"
                    : "text-[#1f140e]"
                  : isDark
                    ? "text-gray-400 hover:text-white"
                    : "text-[#725743] hover:text-[#1f140e]"
                  }`}
                aria-label="Explore Workspace"
              >
                <div className="w-6 h-6 flex items-center justify-center">
                  <Compass className="w-5.5 h-5.5" strokeWidth={1.9} />
                </div>
              </button>
            </div>

            {/* Bottom sound/voice toggle & settings — Pure symbols without outer shape */}
            <div className="flex flex-col gap-2 items-center">
              <button
                type="button"
                data-no-sound
                onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`w-8 h-8 flex items-center justify-center transition cursor-pointer ${settings.soundEnabled
                  ? isDark
                    ? "text-gray-400 hover:text-white"
                    : "text-[#725743] hover:text-[#1f140e]"
                  : isDark
                    ? "text-rose-400 hover:text-rose-300"
                    : "text-[#9f1239] hover:text-[#881337]"
                  }`}
                aria-label={settings.soundEnabled ? "Turn off system sounds & voice" : "Turn on system sounds & voice"}
                title={settings.soundEnabled ? "Sounds & Voice: On" : "Sounds & Voice: Off"}
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4.5 h-4.5" strokeWidth={1.8} />
                ) : (
                  <VolumeX className="w-4.5 h-4.5" strokeWidth={1.8} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className={`w-8 h-8 flex items-center justify-center transition cursor-pointer ${isSettingsOpen
                  ? isDark
                    ? "text-white"
                    : "text-[#1f140e]"
                  : isDark
                    ? "text-gray-400 hover:text-white"
                    : "text-[#725743] hover:text-[#1f140e]"
                  }`}
                aria-label="Settings (Theme & Workspace)"
              >
                <Settings className="w-4.5 h-4.5" strokeWidth={1.8} />
              </button>
            </div>
          </nav>

          {/* Workspaces Display Area */}
          <div className="flex-1 h-full overflow-hidden relative">
            <div
              className="w-full h-full absolute inset-0"
              style={{
                visibility: activeWorkspace === "design" ? "visible" : "hidden",
                pointerEvents: activeWorkspace === "design" ? "auto" : "none",
                zIndex: activeWorkspace === "design" ? 10 : 0,
              }}
            >
              <DesignWorkspace
                isActive={activeWorkspace === "design"}
                onOpenSettings={handleOpenSettingsModal}
                components={components}
                connections={connections}
                zoom={zoom}
                onZoomChange={setZoom}
                simulationState={effectiveSimulationState}
                onComponentsChange={handleComponentsChange}
                onConnectionsChange={handleConnectionsChange}
                selectedComponent={selectedComponent}
                onSelectComponent={handleSelectComponent}
                selectedWireId={selectedWireId}
                onSelectWire={handleSelectWire}
                onPropertyChange={handlePropertyChange}
                buttonStates={buttonStates}
                onButtonToggle={handleButtonToggle}
                onDropComponent={handleDropComponent}
                onAddBoard={handleAddBoard}
                onResetBoard={handleResetBoard}
                onLoadDemo={handleLoadDemo}
                onAddComponent={handleAddComponent}
                onRotateComponent={handleRotateComponent}
                onDeleteComponent={handleDeleteComponent}
                code={code}
                onCodeChange={setCode}
                onNavigateToDevelop={handleNavigateToDevelop}
                isRightPanelOpen={isPropertiesPanelOpen}
                onToggleRightPanel={handleTogglePropertiesPanel}
                onToggleSimulation={handleToggleSimulation}
                isUploading={isUploading}
              />
            </div>

            <div
              className="w-full h-full absolute inset-0"
              style={{
                visibility: activeWorkspace === "develop" ? "visible" : "hidden",
                pointerEvents: activeWorkspace === "develop" ? "auto" : "none",
                zIndex: activeWorkspace === "develop" ? 10 : 0,
              }}
            >
              <DevelopWorkspace
                isActive={activeWorkspace === "develop"}
                fileName={activeFileName}
                onOpenFile={handleOpenDevelopFile}
                code={code}
                onCodeChange={setCode}
                onUploadCode={handleUploadCode}
                boards={alphaBoards}
                activeBoardId={resolvedActiveBoardId}
                onSelectBoard={handleSelectBoard}
                serialLogs={serialLogs}
                onClearSerial={handleClearSerialLogs}
                onSendSerial={handleSendSerialLog}
                pinStates={mcuPinStates}
                pwmValues={mcuPwmValues}
                activeSketchPins={activeSketchPins}
                isSimulating={isSimulating}
                allComponents={components}
                connections={connections}
                selectedComponent={selectedComponent}
                onSelectComponent={handleSelectComponent}
                selectedWireId={selectedWireId}
                onSelectWire={handleSelectWire}
                onPropertyChange={handlePropertyChange}
                onRotateComponent={handleRotateComponent}
                onDeleteComponent={handleDeleteComponent}
                isRightPanelOpen={isAiPanelOpen}
                onToggleRightPanel={handleToggleAiPanel}
                onUndoRedoStateChange={handleUndoRedoStateChange}
                onRegisterUndoRedo={handleRegisterUndoRedo}
              />
            </div>

            <div
              className="w-full h-full absolute inset-0"
              style={{
                visibility: activeWorkspace === "explore" ? "visible" : "hidden",
                pointerEvents: activeWorkspace === "explore" ? "auto" : "none",
                zIndex: activeWorkspace === "explore" ? 10 : 0,
              }}
            >
              <Explore3DWorkspace
                isActive={activeWorkspace === "explore"}
                isDark={isDark}
                projectName={projectName}
                onProjectNameChange={setProjectName}
                onSaveAs={handleSaveToSystem}
                onSwitchMode={handleSwitchMode}
                onGoHome={handleGoHome}
                components={components}
                connections={connections}
                simulationState={effectiveSimulationState}
                isSimulating={isSimulating}
                mcuPinStates={mcuPinStates}
                mcuPwmValues={mcuPwmValues}
                boardPinStates={boardPinStates}
                boardPwmValues={boardPwmValues}
                mcuLcdText={mcuLcdText}
                isAutoRotate={isTurntableActive}
                onToggleAutoRotate={handleToggleAutoRotate}
                buttonStates={buttonStates}
                onButtonToggle={handleButtonToggle}
                isUploading={isUploading}
              />
            </div>
          </div>
        </div>

        {/* =========================================================
          FULL-WIDTH BOTTOM STATUS BAR (Matching Reference 1:1)
      ========================================================= */}
        <footer className={`h-7 w-full flex items-center justify-between px-3 text-[11px] font-medium flex-shrink-0 border-t z-40 select-none transition-colors ${isDark
          ? "bg-[#181818] border-[#262626] text-gray-400"
          : "bg-[#e7ded4] border-[#d8c8b6] text-[#785c47]"
          }`}>
          <div className="flex items-center gap-2.5">
            <div className={`flex items-center gap-1.5 border rounded-[4px] px-2 py-0.5 font-semibold shadow-2xs ${isDark
              ? "bg-[#262626] border-[#383838] text-gray-200"
              : "bg-[#dfcebd] border-[#cfbea9] text-[#2d1d14]"
              }`}>
              <span className={`w-2 h-2 rounded-[2px] ${isDark ? "bg-emerald-500 animate-pulse" : "bg-[#15803d]"}`} />
              <span>Ready</span>
            </div>
            <span className={isDark ? "text-gray-400" : "text-[#6d5543]"}>
              {isSimulating ? "Simulation running" : "Emulation stopped"}
            </span>
            {autoSaveNotification && (
              <span className={`text-[10px] font-mono ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>
                • {autoSaveNotification}
              </span>
            )}
          </div>
        </footer>

      </div>

      {/* Right Corner Slide-In Notification: Board Code Reset */}
      <AnimatePresence>
        {boardResetToast && (
          <motion.div
            initial={{ opacity: 0, x: 120, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className={`fixed top-16 right-5 z-[9999] w-92 max-w-[calc(100vw-2.5rem)] rounded-lg p-3.5 shadow-2xl flex items-start gap-3 border ${isDark
              ? "bg-[#0f1626] border-white/10 text-gray-200"
              : "bg-[#f9f3eb] border-[#cfbea9] text-[#2d1d14]"
              }`}
            role="alert"
          >
            <div
              className={`p-1.5 rounded-md flex-shrink-0 mt-0.5 ${isDark ? "bg-cyan-500/10 text-cyan-400" : "bg-[#ebdccb] text-[#785c47]"
                }`}
            >
              <RotateCcw className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0 pr-1">
              <div className="text-xs font-semibold tracking-tight">
                Board Code Memory Reset
              </div>
              <div
                className={`text-[11.5px] mt-0.5 leading-relaxed ${isDark ? "text-gray-400" : "text-[#785c47]"
                  }`}
              >
                The code in the board is reset and is ready to accept new code.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBoardResetToast(false)}
              className={`p-1 rounded transition cursor-pointer flex-shrink-0 ${isDark
                ? "text-gray-400 hover:text-white hover:bg-white/5"
                : "text-[#785c47] hover:text-[#2d1d14] hover:bg-[#ebdccb]/60"
                }`}
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Modal (Centered in Viewport with overlay rgba(22, 40, 32, 0.42)) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
    </div>
  );
}
