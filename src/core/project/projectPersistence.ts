import {
  type OrbitProject,
  PROJECT_SCHEMA_VERSION,
  DEFAULT_BOARD_CONFIG,
  DEFAULT_SIMULATION_SETTINGS,
} from "./projectTypes";
import { SKETCH_TEMPLATES } from "../simulation/arduinoRuntime";
import { stripEmojis } from "./savedProjectsStore";

export const PROJECT_STORAGE_KEY = "orbit_active_project_v2";
export const LEGACY_STORAGE_KEY = "orbit_project_state";

export function computeNextBoardSeq(
  components: { id: string; type: string }[],
  existingSeq = 1
): number {
  let maxSeq = Math.max(1, existingSeq);
  const boards = components.filter((c) => c.type === "astronics-alpha");
  if (boards.length + 1 > maxSeq) {
    maxSeq = boards.length + 1;
  }
  for (const board of boards) {
    const match = /^(?:alpha|astronics-alpha|alpha-board|board)-(\d+)$/i.exec(board.id.trim());
    if (match && match[1]) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed + 1 > maxSeq) {
        maxSeq = parsed + 1;
      }
    }
  }
  return maxSeq;
}

export function createBlankProject(name = "ORBIT Alpha Project"): OrbitProject {
  const defaultSketchId = "sketch_main";
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: `project_${Date.now()}`,
    name,
    boardConfig: { ...DEFAULT_BOARD_CONFIG },
    nextBoardSeq: 1,
    boardFirmware: {},
    circuit: {
      components: [],
      connections: [],
    },
    firmware: {
      sketches: [
        {
          id: defaultSketchId,
          name: "sketch.ino",
          code: "void setup() {\n}\n\nvoid loop() {\n}\n",
          updatedAt: Date.now(),
        },
      ],
      activeSketchId: defaultSketchId,
    },
    nodeFlow: {
      nodes: [],
      edges: [],
      generatedCode: "",
      isStale: false,
    },
    simulationSettings: { ...DEFAULT_SIMULATION_SETTINGS },
    metadata: {
      name: name || "ORBIT Project",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  };
}

export const DEFAULT_TEMPERATURE_FIRMWARE = `// ORBIT – Temperature Monitor Firmware
// Target: Alpha Board v1 (Microchip ATmega328P @ 16MHz)
#include <Alpha.h>
#include "sensor.h"

const int LED_PIN = 5;       // Output: Status indicator LED
const int SENSOR_PIN = 6;    // Input: DHT11 single-bus digital telemetry

AlphaTempSensor tempSensor(SENSOR_PIN);

void setup() {
  Alpha.begin(115200);
  pinMode(LED_PIN, OUTPUT);
  tempSensor.begin();

  Alpha.println("=========================================");
  Alpha.println("[ALPHA RTOS] Target: Alpha Board v1.0");
  Alpha.println("[ALPHA RTOS] ATmega328P @ 16.000 MHz");
  Alpha.println("[ALPHA RTOS] Hardware subsystems online.");
  Alpha.println("=========================================");
}

void loop() {
  float temp = tempSensor.readTemperature();
  float humidity = tempSensor.readHumidity();

  Alpha.print("[TELEMETRY] Temp: ");
  Alpha.print(temp, 1);
  Alpha.print(" C  |  Humidity: ");
  Alpha.print(humidity, 0);
  Alpha.println(" %");

  if (temp > 28.0) {
    digitalWrite(LED_PIN, HIGH);
    Alpha.println("[ALERT] High temperature warning! LED: HIGH");
  } else {
    bool pulse = (millis() / 500) % 2 == 0;
    digitalWrite(LED_PIN, pulse ? HIGH : LOW);
  }

  delay(1000);
}
`;

export function createDefaultTemperatureMonitorProject(): OrbitProject {
  const defaultSketchId = "sketch_main";
  return {
    schemaVersion: PROJECT_SCHEMA_VERSION,
    id: "proj_temperature_monitor",
    name: "Temperature Monitor",
    boardConfig: { ...DEFAULT_BOARD_CONFIG },
    circuit: {
      components: [
        {
          id: "alpha-board-1",
          type: "astronics-alpha",
          name: "Alpha Board",
          x: 120,
          y: 110,
          rotation: 0,
          properties: {},
        },
        {
          id: "breadboard-1",
          type: "breadboard",
          name: "Breadboard",
          x: 600,
          y: 90,
          rotation: 0,
          properties: {},
        },
        {
          id: "led-1",
          type: "led",
          name: "LED",
          x: 720,
          y: 190,
          rotation: 0,
          properties: {
            color: "red",
          },
        },
        {
          id: "resistor-1",
          type: "resistor",
          name: "Resistor",
          x: 650,
          y: 310,
          rotation: 0,
          properties: {
            resistance: 220,
          },
        },
        {
          id: "dht11-1",
          type: "dht11",
          name: "DHT11 Sensor",
          x: 810,
          y: 200,
          rotation: 0,
          properties: {
            temperature: 24.5,
            humidity: 50,
          },
        },
      ],
      connections: [
        {
          id: "conn-5v",
          from: { componentId: "alpha-board-1", pinId: "5v" },
          to: { componentId: "breadboard-1", pinId: "power-top-1" },
          color: "#ef4444",
        },
        {
          id: "conn-gnd",
          from: { componentId: "alpha-board-1", pinId: "gnd1" },
          to: { componentId: "breadboard-1", pinId: "ground-top-1" },
          color: "#1e293b",
        },
        {
          id: "conn-d5-led",
          from: { componentId: "alpha-board-1", pinId: "d5" },
          to: { componentId: "led-1", pinId: "anode" },
          color: "#eab308",
        },
        {
          id: "conn-d6-dht",
          from: { componentId: "alpha-board-1", pinId: "d6" },
          to: { componentId: "dht11-1", pinId: "data" },
          color: "#10b981",
        },
      ],
    },
    firmware: {
      sketches: [
        {
          id: defaultSketchId,
          name: "main.cpp",
          code: DEFAULT_TEMPERATURE_FIRMWARE,
          updatedAt: Date.now(),
        },
      ],
      activeSketchId: defaultSketchId,
    },
    nodeFlow: {
      nodes: [],
      edges: [],
      generatedCode: "",
      isStale: false,
    },
    simulationSettings: { ...DEFAULT_SIMULATION_SETTINGS },
    metadata: {
      name: "Temperature Monitor",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      description: "Alpha Board wired to DHT11 & status LED with real-time serial telemetry",
    },
  };
}

export function migrateProject(raw: any): OrbitProject {
  if (!raw || typeof raw !== "object") {
    return createBlankProject();
  }

  // Already at current version
  if (raw.schemaVersion === PROJECT_SCHEMA_VERSION && raw.circuit && raw.firmware) {
    const comps = Array.isArray(raw.circuit.components) ? raw.circuit.components : [];
    const conns = Array.isArray(raw.circuit.connections) ? raw.circuit.connections : [];
    const sketches =
      Array.isArray(raw.firmware.sketches) && raw.firmware.sketches.length > 0
        ? raw.firmware.sketches
        : [
            {
              id: "sketch_main",
              name: "sketch.ino",
              code: typeof raw.code === "string" ? raw.code : SKETCH_TEMPLATES[0]?.code || "",
              updatedAt: Date.now(),
            },
          ];
    const activeSketchId = raw.firmware.activeSketchId || "sketch_main";
    const activeCode =
      sketches.find((s: { id: string; code: string }) => s.id === activeSketchId)?.code ??
      sketches[0]?.code ??
      "";
    const migratedBoardFirmware: Record<string, string> =
      raw.boardFirmware && typeof raw.boardFirmware === "object"
        ? { ...raw.boardFirmware }
        : {};
    for (const c of comps) {
      if (c?.type === "astronics-alpha" && typeof c.id === "string" && migratedBoardFirmware[c.id] === undefined) {
        migratedBoardFirmware[c.id] = activeCode;
      }
    }

    return {
      schemaVersion: PROJECT_SCHEMA_VERSION,
      id: raw.id || `project_${Date.now()}`,
      name: raw.name || "ORBIT Alpha Project",
      boardConfig: raw.boardConfig || { ...DEFAULT_BOARD_CONFIG },
      nextBoardSeq: computeNextBoardSeq(comps, typeof raw.nextBoardSeq === "number" ? raw.nextBoardSeq : 1),
      boardFirmware: migratedBoardFirmware,
      circuit: {
        components: comps,
        connections: conns,
      },
      firmware: {
        sketches,
        activeSketchId,
      },
      nodeFlow: raw.nodeFlow || {
        nodes: [],
        edges: [],
        generatedCode: "",
        isStale: false,
      },
      simulationSettings: raw.simulationSettings || { ...DEFAULT_SIMULATION_SETTINGS },
      metadata: raw.metadata || {
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    };
  }

  // Migrate from partial, unversioned, or circuit-only JSON structure
  const rawName =
    (typeof raw.name === "string" && raw.name.trim()) ||
    (typeof raw.metadata?.name === "string" && raw.metadata.name.trim()) ||
    "Imported Project";
  const blank = createBlankProject(rawName);
  const resolvedComponents = Array.isArray(raw.circuit?.components)
    ? raw.circuit.components
    : Array.isArray(raw.components)
    ? raw.components
    : [];
  const resolvedConnections = Array.isArray(raw.circuit?.connections)
    ? raw.circuit.connections
    : Array.isArray(raw.connections)
    ? raw.connections
    : [];
  blank.circuit.components = resolvedComponents;
  blank.circuit.connections = resolvedConnections;

  if (Array.isArray(raw.firmware?.sketches) && raw.firmware.sketches.length > 0) {
    blank.firmware.sketches = raw.firmware.sketches;
    blank.firmware.activeSketchId = raw.firmware.activeSketchId || raw.firmware.sketches[0].id;
  } else if (typeof raw.code === "string" && blank.firmware.sketches[0]) {
    blank.firmware.sketches[0].code = raw.code;
  }

  if (raw.boardConfig && typeof raw.boardConfig === "object") {
    blank.boardConfig = { ...blank.boardConfig, ...raw.boardConfig };
  }
  if (raw.boardFirmware && typeof raw.boardFirmware === "object") {
    blank.boardFirmware = { ...raw.boardFirmware };
  }
  const fallbackCode =
    blank.firmware.sketches.find((s) => s.id === blank.firmware.activeSketchId)?.code ??
    blank.firmware.sketches[0]?.code ??
    "";
  for (const c of blank.circuit.components) {
    if (c.type === "astronics-alpha" && blank.boardFirmware && blank.boardFirmware[c.id] === undefined) {
      blank.boardFirmware[c.id] = fallbackCode;
    }
  }
  blank.nextBoardSeq = computeNextBoardSeq(
    blank.circuit.components,
    typeof raw.nextBoardSeq === "number" ? raw.nextBoardSeq : 1
  );
  if (raw.nodeFlow && typeof raw.nodeFlow === "object") {
    blank.nodeFlow = {
      nodes: Array.isArray(raw.nodeFlow.nodes) ? raw.nodeFlow.nodes : [],
      edges: Array.isArray(raw.nodeFlow.edges) ? raw.nodeFlow.edges : [],
      generatedCode: typeof raw.nodeFlow.generatedCode === "string" ? raw.nodeFlow.generatedCode : "",
      isStale: Boolean(raw.nodeFlow.isStale),
    };
  } else {
    if (Array.isArray(raw.flowNodes)) {
      blank.nodeFlow.nodes = raw.flowNodes;
    }
    if (Array.isArray(raw.flowEdges)) {
      blank.nodeFlow.edges = raw.flowEdges;
    }
  }

  return blank;
}

export function saveProjectToStorage(project: OrbitProject): boolean {
  if (typeof localStorage === "undefined") {
    return false;
  }
  try {
    const payload = JSON.stringify({
      ...project,
      name: stripEmojis(project.name || "") || "ORBIT Project",
      metadata: {
        ...project.metadata,
        name: stripEmojis(project.metadata.name || "") || "ORBIT Project",
        description: project.metadata.description ? stripEmojis(project.metadata.description) : undefined,
        updatedAt: Date.now(),
      },
    });
    localStorage.setItem(PROJECT_STORAGE_KEY, payload);
    return true;
  } catch (error) {
    console.warn("Failed to save project to localStorage (quota or disabled):", error);
    return false;
  }
}

export function loadProjectFromStorage(): OrbitProject {
  if (typeof localStorage === "undefined") {
    return createBlankProject();
  }
  try {
    const stored = localStorage.getItem(PROJECT_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return migrateProject(parsed);
    }

    // Fallback: check legacy storage key
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      const migrated = migrateProject(parsed);
      saveProjectToStorage(migrated);
      return migrated;
    }
  } catch (error) {
    console.warn("Failed to load project from localStorage, using blank project:", error);
  }

  return createBlankProject();
}

export function exportProjectToJson(project: OrbitProject): string {
  return JSON.stringify(project, null, 2);
}

export function exportCircuitOnlyToJson(
  name: string,
  components: OrbitProject["circuit"]["components"],
  connections: OrbitProject["circuit"]["connections"]
): string {
  return JSON.stringify(
    {
      name,
      workspace: "design",
      schemaVersion: PROJECT_SCHEMA_VERSION,
      components,
      connections,
      updatedAt: Date.now(),
    },
    null,
    2
  );
}

export function importProjectFromJson(jsonString: string): { project: OrbitProject; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    const migrated = migrateProject(parsed);
    return { project: migrated };
  } catch (error: any) {
    return {
      project: createBlankProject(),
      error: `Invalid project JSON: ${error?.message || String(error)}`,
    };
  }
}
