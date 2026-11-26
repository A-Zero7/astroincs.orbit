import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProjectStore } from '../core/project/projectStore';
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

  it('initializes with a valid default schema v2 project', () => {
    const proj = store.getProject();
    expect(proj.schemaVersion).toBe(2);
    expect(proj.metadata.name).toBe('ORBIT Alpha Project');
    expect(proj.boardConfig.mcu).toContain('ATmega328P');
    expect(proj.boardConfig.clockSpeed).toBe('16 MHz');
    expect(proj.firmware.sketches.length).toBeGreaterThan(0);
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
});
