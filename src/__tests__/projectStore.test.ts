import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProjectStore } from '../core/project/projectStore';
import {
  exportCircuitOnlyToJson,
  exportProjectToJson,
  importProjectFromJson,
  migrateProject,
} from '../core/project/projectPersistence';
import {
  stripEmojis,
  saveProjectEntryToStorage,
  getSavedProjectsFromStorage,
} from '../core/project/savedProjectsStore';

describe('ProjectStore & Persistence', () => {
  let store: ProjectStore;

  beforeEach(() => {
    store = new ProjectStore();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('initializes with a valid blank default schema v2 project (zero auto-spawned components)', () => {
    const proj = store.getProject();
    expect(proj.schemaVersion).toBe(2);
    expect(proj.metadata.name).toBe('ORBIT Alpha Project');
    expect(proj.boardConfig.mcu).toContain('ATmega328P');
    expect(proj.boardConfig.clockSpeed).toBe('16 MHz');
    expect(proj.circuit.components).toEqual([]);
    expect(proj.circuit.connections).toEqual([]);
    expect(proj.firmware.sketches.length).toBeGreaterThan(0);
    expect(proj.firmware.sketches[0]?.code).toContain('void setup()');
  });

  it('updates circuit components and connections without losing firmware or nodeflow data', () => {
    const originalSketch = store.getActiveSketch()?.code;
    expect(originalSketch).toBeDefined();

    store.updateCircuit(
      [
        {
          id: 'test-led',
          type: 'led',
          name: 'LED 1',
          x: 50,
          y: 50,
          rotation: 0,
          properties: {},
        },
      ],
      [
        {
          id: 'conn-1',
          from: { componentId: 'test-led', pinId: 'anode' },
          to: { componentId: 'board-1', pinId: 'D13' },
          color: '#ef4444',
        },
      ]
    );

    const updated = store.getProject();
    expect(updated.circuit.components.length).toBe(1);
    expect(updated.circuit.connections.length).toBe(1);
    expect(store.getActiveSketch()?.code).toBe(originalSketch);
  });

  it('updates active sketch code and dispatches change notification', () => {
    let notified = false;
    const unsub = store.subscribe(() => {
      notified = true;
    });

    const newCode = `void setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); }`;
    store.updateActiveSketchCode(newCode);

    expect(notified).toBe(true);
    expect(store.getActiveSketch()?.code).toBe(newCode);
    unsub();
  });

  it('updates Node Flow graph nodes and edges', () => {
    store.updateNodeFlowGraph(
      [
        {
          id: 'n1',
          type: 'led',
          title: 'Digital LED',
          category: 'actuator',
          x: 10,
          y: 10,
          data: { pin: 'D13', state: 'HIGH' },
        },
      ],
      []
    );

    const proj = store.getProject();
    expect(proj.nodeFlow.nodes.length).toBe(1);
    expect(proj.nodeFlow.nodes[0]?.id).toBe('n1');
  });

  it('strictly strips emojis from saved project titles and descriptions', () => {
    const mockStorage: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mockStorage[k] ?? null,
      setItem: (k: string, v: string) => {
        mockStorage[k] = v;
      },
      removeItem: (k: string) => {
        delete mockStorage[k];
      },
      clear: () => {
        for (const k in mockStorage) delete mockStorage[k];
      },
    });

    expect(stripEmojis('🚀 Space Rover ⚡')).toBe('Space Rover');
    expect(stripEmojis('⚡ 5 Components & 12 Wires 🔌')).toBe('5 Components & 12 Wires');
    expect(stripEmojis('Clean Project')).toBe('Clean Project');

    saveProjectEntryToStorage({
      id: 'test-emoji-proj',
      name: '🔥 Fire Alarm System 🚨',
      updatedAt: Date.now(),
      description: '⚡ Smart smoke and temperature detector 🌡️',
      badge: '✨ EXPERIMENT',
      tagline: '📡 Telemetry',
      componentCount: 3,
      wireCount: 4,
      components: [],
      connections: [],
      code: '// Test code',
    });

    const saved = getSavedProjectsFromStorage();
    const stored = saved.find((p) => p.id === 'test-emoji-proj');
    expect(stored).toBeDefined();
    expect(stored?.name).toBe('Fire Alarm System');
    expect(stored?.description).toBe('Smart smoke and temperature detector');
    expect(stored?.badge).toBe('EXPERIMENT');
    expect(stored?.tagline).toBe('Telemetry');
  });

  it('allocates monotonic non-reused board IDs (alpha-1, alpha-2, ...)', () => {
    const b1 = store.allocateBoardIdentity();
    const b2 = store.allocateBoardIdentity();
    expect(b1).toEqual({ id: 'alpha-1', name: 'Astronics Alpha 1' });
    expect(b2).toEqual({ id: 'alpha-2', name: 'Astronics Alpha 2' });

    // Deleting alpha-1 must never cause alpha-1 to be reused
    store.setCircuit(
      [
        {
          id: b2.id,
          type: 'astronics-alpha',
          name: b2.name,
          x: 400,
          y: 200,
          rotation: 0,
          properties: {},
        },
      ],
      []
    );
    const b3 = store.allocateBoardIdentity();
    expect(b3).toEqual({ id: 'alpha-3', name: 'Astronics Alpha 3' });
  });

  it('migrates legacy single-board projects into per-board boardFirmware and updates nextBoardSeq', () => {
    const legacyRaw = {
      schemaVersion: 1,
      name: 'Legacy Blink',
      components: [
        { id: 'board-1', type: 'astronics-alpha', name: 'Astronics Alpha', x: 100, y: 100, rotation: 0, properties: {} },
      ],
      connections: [],
      code: 'void setup() { pinMode(13, OUTPUT); }\nvoid loop() {}',
    };

    const migrated = migrateProject(legacyRaw);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.boardFirmware?.['board-1']).toContain('pinMode(13, OUTPUT);');
    expect(migrated.nextBoardSeq).toBeGreaterThanOrEqual(2);
  });

  it('exports and re-imports full .orbit projects and circuit-only .circuit.json files cleanly', () => {
    store.updateProjectName('TM1637 Clock');
    store.updateCircuit(
      [
        { id: 'alpha-1', type: 'astronics-alpha', name: 'Alpha', x: 80, y: 120, rotation: 0, properties: {} },
        { id: 'tm-1', type: 'tm1637', name: 'TM1637', x: 420, y: 120, rotation: 0, properties: { displayText: '12:00' } },
      ],
      [
        { id: 'w-1', from: { componentId: 'tm-1', pinId: 'vcc' }, to: { componentId: 'alpha-1', pinId: '5V' }, color: '#ef4444' },
      ]
    );
    store.updateActiveSketchCode('#include <TM1637Display.h>\nvoid setup(){}\nvoid loop(){}');

    // Full .orbit project JSON round-trip
    const fullJson = exportProjectToJson(store.getProject());
    const { project: reimported, error } = importProjectFromJson(fullJson);
    expect(error).toBeUndefined();
    expect(reimported.name).toBe('TM1637 Clock');
    expect(reimported.circuit.components).toHaveLength(2);
    expect(reimported.circuit.connections).toHaveLength(1);
    expect(reimported.firmware.sketches[0]?.code).toContain('#include <TM1637Display.h>');

    // Circuit-only .circuit.json round-trip
    const circuitJson = exportCircuitOnlyToJson(
      'TM1637 Schematic',
      store.getProject().circuit.components,
      store.getProject().circuit.connections
    );
    const { project: circuitReimported, error: circuitErr } = importProjectFromJson(circuitJson);
    expect(circuitErr).toBeUndefined();
    expect(circuitReimported.name).toBe('TM1637 Schematic');
    expect(circuitReimported.circuit.components).toHaveLength(2);
    expect(circuitReimported.circuit.connections).toHaveLength(1);
  });
});
