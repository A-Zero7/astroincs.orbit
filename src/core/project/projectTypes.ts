import type { CircuitComponent, CircuitConnection } from "../types/circuit";
import type { UserSketch } from "../types/firmware";
import type { FlowNode, FlowEdge } from "../types/flow";

export const PROJECT_SCHEMA_VERSION = 2;

export interface BoardConfig {
  id: string;
  name: string;
  mcu: string;
  clockSpeed: string;
  operatingVoltage: string;
  verified: boolean;
}

export interface SimulationSettings {
  timeStepMs: number;
  virtualClockSpeedHz: number;
  enableFaultDetection: boolean;
  maxSignalBufferSamples: number;
}

export interface NodeFlowGraphData {
  nodes: FlowNode[];
  edges: FlowEdge[];
  generatedCode?: string;
  isStale?: boolean;
  lastGeneratedAt?: number;
}

export interface ProjectMetadata {
  name?: string;
  createdAt: number;
  updatedAt: number;
  author?: string;
  description?: string;
}

export interface OrbitProject {
  schemaVersion: number;
  id: string;
  name: string;
  boardConfig: BoardConfig;
  nextBoardSeq?: number;
  boardFirmware?: Record<string, string>;
  circuit: {
    components: CircuitComponent[];
    connections: CircuitConnection[];
  };
  firmware: {
    sketches: UserSketch[];
    activeSketchId: string;
  };
  nodeFlow: NodeFlowGraphData;
  simulationSettings: SimulationSettings;
  metadata: ProjectMetadata;
}

export const DEFAULT_BOARD_CONFIG: BoardConfig = {
  id: "astronics-alpha",
  name: "Astronics Alpha",
  mcu: "ATmega328P (DIP-28)",
  clockSpeed: "16 MHz",
  operatingVoltage: "5V",
  verified: true,
};

export const DEFAULT_SIMULATION_SETTINGS: SimulationSettings = {
  timeStepMs: 16,
  virtualClockSpeedHz: 16_000_000,
  enableFaultDetection: true,
  maxSignalBufferSamples: 4096,
};
