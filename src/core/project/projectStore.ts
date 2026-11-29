import type { OrbitProject } from "./projectTypes";
import {
  computeNextBoardSeq,
  createBlankProject,
  saveProjectToStorage,
} from "./projectPersistence";
import type { CircuitComponent, CircuitConnection } from "../types/circuit";
import type { UserSketch } from "../types/firmware";
import type { FlowNode, FlowEdge } from "../types/flow";

export type ProjectListener = (project: OrbitProject) => void;

export class ProjectStore {
  private project: OrbitProject;
  private listeners: Set<ProjectListener> = new Set();
  private autoSaveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.project = createBlankProject();
  }

  public getProject(): OrbitProject {
    return this.project;
  }

  public subscribe(listener: ProjectListener): () => void {
    this.listeners.add(listener);
    listener(this.project);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.project.metadata.updatedAt = Date.now();
    for (const listener of this.listeners) {
      try {
        listener(this.project);
      } catch (err) {
        console.error("Error in project store listener:", err);
      }
    }
    this.scheduleAutoSave();
  }

  private scheduleAutoSave() {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }
    this.autoSaveTimer = setTimeout(() => {
      saveProjectToStorage(this.project);
    }, 400);
  }

  public setProject(project: OrbitProject) {
    this.project = project;
    this.notify();
    saveProjectToStorage(this.project);
  }

  public updateProjectName(name: string) {
    this.project.name = name;
    this.notify();
  }

  // --- Circuit Subsystem ---
  public allocateBoardIdentity(): { id: string; name: string } {
    const seq = computeNextBoardSeq(
      this.project.circuit.components,
      this.project.nextBoardSeq ?? 1
    );
    const id = `alpha-${seq}`;
    const name = `Astronics Alpha ${seq}`;
    this.project.nextBoardSeq = seq + 1;
    this.notify();
    return { id, name };
  }

  public getBoardFirmware(boardId: string): string {
    const map = this.project.boardFirmware;
    if (map && typeof map[boardId] === "string") {
      return map[boardId]!;
    }
    return this.getActiveSketch()?.code ?? "";
  }

  public setBoardFirmware(boardId: string, newCode: string) {
    if (!this.project.boardFirmware) {
      this.project.boardFirmware = {};
    }
    this.project.boardFirmware[boardId] = newCode;
    this.notify();
  }

  public setCircuit(components: CircuitComponent[], connections: CircuitConnection[]) {
    this.project.circuit.components = components;
    this.project.circuit.connections = connections;
    this.project.nextBoardSeq = computeNextBoardSeq(
      components,
      this.project.nextBoardSeq ?? 1
    );
    if (!this.project.boardFirmware) {
      this.project.boardFirmware = {};
    }
    this.notify();
  }

  public updateCircuit(components: CircuitComponent[], connections: CircuitConnection[]) {
    this.setCircuit(components, connections);
  }

  public updateComponents(components: CircuitComponent[]) {
    this.project.circuit.components = components;
    this.notify();
  }

  public updateConnections(connections: CircuitConnection[]) {
    this.project.circuit.connections = connections;
    this.notify();
  }

  // --- Firmware Subsystem ---
  public getActiveSketch(): UserSketch | undefined {
    return (
      this.project.firmware.sketches.find(
        (s: UserSketch) => s.id === this.project.firmware.activeSketchId
      ) ?? this.project.firmware.sketches[0]
    );
  }

  public setSketches(sketches: UserSketch[], activeId?: string) {
    this.project.firmware.sketches = sketches;
    if (activeId) {
      this.project.firmware.activeSketchId = activeId;
    }
    this.notify();
  }

  public setActiveSketchId(activeId: string) {
    this.project.firmware.activeSketchId = activeId;
    this.notify();
  }

  public updateActiveSketchCode(newCode: string) {
    const active = this.getActiveSketch();
    if (active) {
      active.code = newCode;
      active.updatedAt = Date.now();
      this.notify();
    }
  }

  public addSketch(name: string, code: string): UserSketch {
    const newSketch: UserSketch = {
      id: `sketch_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      code,
      updatedAt: Date.now(),
    };
    this.project.firmware.sketches.unshift(newSketch);
    this.project.firmware.activeSketchId = newSketch.id;
    this.notify();
    return newSketch;
  }

  public removeSketch(id: string) {
    if (this.project.firmware.sketches.length <= 1) return;
    this.project.firmware.sketches = this.project.firmware.sketches.filter(
      (s: UserSketch) => s.id !== id
    );
    if (this.project.firmware.activeSketchId === id) {
      this.project.firmware.activeSketchId =
        this.project.firmware.sketches[0]?.id ?? "sketch_default";
    }
    this.notify();
  }

  // --- Node Flow Subsystem ---
  public setNodeFlowGraph(nodes: FlowNode[], edges: FlowEdge[], generatedCode?: string) {
    this.project.nodeFlow.nodes = nodes;
    this.project.nodeFlow.edges = edges;
    if (generatedCode !== undefined) {
      this.project.nodeFlow.generatedCode = generatedCode;
      this.project.nodeFlow.lastGeneratedAt = Date.now();
      this.project.nodeFlow.isStale = false;
    } else {
      this.project.nodeFlow.isStale = true;
    }
    this.notify();
  }

  public updateNodeFlowGraph(nodes: FlowNode[], edges: FlowEdge[], generatedCode?: string) {
    this.setNodeFlowGraph(nodes, edges, generatedCode);
  }

  public markNodeFlowStale() {
    this.project.nodeFlow.isStale = true;
    this.notify();
  }

  public applyGeneratedCodeToSketch(sketchId?: string) {
    const targetId = sketchId || this.project.firmware.activeSketchId;
    const sketch = this.project.firmware.sketches.find((s: UserSketch) => s.id === targetId);
    if (sketch && this.project.nodeFlow.generatedCode) {
      sketch.code = this.project.nodeFlow.generatedCode;
      sketch.updatedAt = Date.now();
      this.project.nodeFlow.isStale = false;
      this.notify();
    }
  }

  public resetToBlank(name = "New ORBIT Project") {
    this.setProject(createBlankProject(name));
  }
}

export const projectStore = new ProjectStore();
