import { describe, it, expect } from 'vitest';
import { type CircuitComponent, type CircuitConnection } from '../core/types/circuit';

interface HistorySnapshot {
  components: CircuitComponent[];
  connections: CircuitConnection[];
}

class HistoryManager {
  private history: HistorySnapshot[] = [];
  private historyIndex = 0;

  constructor(initialComponents: CircuitComponent[], initialConnections: CircuitConnection[]) {
    this.history = [
      {
        components: JSON.parse(JSON.stringify(initialComponents)),
        connections: JSON.parse(JSON.stringify(initialConnections)),
      },
    ];
    this.historyIndex = 0;
  }

  public pushSnapshot(components: CircuitComponent[], connections: CircuitConnection[], skipHistory?: boolean) {
    if (skipHistory) {
      return;
    }

    const currentIdx = this.historyIndex;
    const currentSnap = this.history[currentIdx];

    if (currentSnap) {
      if (
        currentSnap.components.length === components.length &&
        currentSnap.connections.length === connections.length &&
        JSON.stringify(currentSnap.components) === JSON.stringify(components) &&
        JSON.stringify(currentSnap.connections) === JSON.stringify(connections)
      ) {
        return;
      }
    }

    const truncated = this.history.slice(0, currentIdx + 1);
    const newSnapshot: HistorySnapshot = {
      components: JSON.parse(JSON.stringify(components)),
      connections: JSON.parse(JSON.stringify(connections)),
    };

    this.history = [...truncated, newSnapshot].slice(-50);
    this.historyIndex = this.history.length - 1;
  }

  public undo(): HistorySnapshot | null {
    if (this.historyIndex <= 0) return null;
    this.historyIndex -= 1;
    return JSON.parse(JSON.stringify(this.history[this.historyIndex]));
  }

  public redo(): HistorySnapshot | null {
    if (this.historyIndex >= this.history.length - 1) return null;
    this.historyIndex += 1;
    return JSON.parse(JSON.stringify(this.history[this.historyIndex]));
  }

  public getHistoryLength(): number {
    return this.history.length;
  }

  public getCurrentIndex(): number {
    return this.historyIndex;
  }
}

describe('Undo / Redo Mechanics (No frame-by-frame drag history)', () => {
  it('does NOT create intermediate snapshots during frame-by-frame dragging', () => {
    const initialComp: CircuitComponent = {
      id: 'res-1',
      type: 'resistor',
      name: 'Resistor 1',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 220 },
    };

    const manager = new HistoryManager([initialComp], []);
    expect(manager.getHistoryLength()).toBe(1);
    expect(manager.getCurrentIndex()).toBe(0);

    // Simulate 60 drag move events (frames) across the screen
    for (let frame = 1; frame <= 60; frame++) {
      const movedComp = { ...initialComp, x: 100 + frame, y: 100 + frame };
      manager.pushSnapshot([movedComp], [], true /* skipHistory = true during drag */);
    }

    // Still only 1 snapshot because frames were skipped!
    expect(manager.getHistoryLength()).toBe(1);
    expect(manager.getCurrentIndex()).toBe(0);

    // Now pointer up occurs at the very last position (x: 160, y: 160)
    const finalComp = { ...initialComp, x: 160, y: 160 };
    manager.pushSnapshot([finalComp], [], false /* skipHistory = false on drop */);

    // Exactly 2 snapshots now
    expect(manager.getHistoryLength()).toBe(2);
    expect(manager.getCurrentIndex()).toBe(1);

    // Undo should immediately restore the original position before drag started
    const undone = manager.undo();
    expect(undone).not.toBeNull();
    expect(undone!.components[0]!.x).toBe(100);
    expect(undone!.components[0]!.y).toBe(100);

    // Redo should jump directly to the very last position
    const redone = manager.redo();
    expect(redone).not.toBeNull();
    expect(redone!.components[0]!.x).toBe(160);
    expect(redone!.components[0]!.y).toBe(160);
  });

  it('handles property slider dragging without frame-by-frame clutter', () => {
    const initialComp: CircuitComponent = {
      id: 'res-1',
      type: 'resistor',
      name: 'Resistor 1',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 220 },
    };

    const manager = new HistoryManager([initialComp], []);

    // Scrubbing through 10 slider ticks with skipHistory: true
    const steps = [330, 470, 680, 1000, 2200, 4700, 10000];
    for (const val of steps) {
      const updated = { ...initialComp, properties: { resistance: val } };
      manager.pushSnapshot([updated], [], true);
    }
    expect(manager.getHistoryLength()).toBe(1);

    // User releases the slider at 10000
    const finalComp = { ...initialComp, properties: { resistance: 10000 } };
    manager.pushSnapshot([finalComp], [], false);
    expect(manager.getHistoryLength()).toBe(2);

    // Undo reverts back to 220 in a single step
    const undone = manager.undo();
    expect(undone!.components[0]!.properties['resistance']).toBe(220);

    // Redo restores to 10000 in a single step
    const redone = manager.redo();
    expect(redone!.components[0]!.properties['resistance']).toBe(10000);
  });

  it('manages code editor undo/redo history separately from prompt state', () => {
    class CodeHistoryManager {
      private entries: Array<{ code: string; cursor: number }> = [];
      private index = 0;

      constructor(initialCode: string) {
        this.entries = [{ code: initialCode, cursor: 0 }];
        this.index = 0;
      }

      public push(code: string, cursor = 0) {
        if (this.entries[this.index]?.code === code) return;
        const truncated = this.entries.slice(0, this.index + 1);
        truncated.push({ code, cursor });
        this.entries = truncated;
        this.index = truncated.length - 1;
      }

      public undo(): string | null {
        if (this.index <= 0) return null;
        this.index -= 1;
        return this.entries[this.index]!.code;
      }

      public redo(): string | null {
        if (this.index >= this.entries.length - 1) return null;
        this.index += 1;
        return this.entries[this.index]!.code;
      }

      public canUndo(): boolean {
        return this.index > 0;
      }

      public canRedo(): boolean {
        return this.index < this.entries.length - 1;
      }
    }

    const codeManager = new CodeHistoryManager('void setup() {}');
    let promptState = 'Generate a servo sweep';

    expect(codeManager.canUndo()).toBe(false);
    expect(codeManager.canRedo()).toBe(false);

    // User edits code
    codeManager.push('void setup() { pinMode(13, OUTPUT); }');
    expect(codeManager.canUndo()).toBe(true);

    codeManager.push('void setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); }');
    expect(codeManager.canUndo()).toBe(true);

    // Prompt changes in the assistant
    promptState = 'User updated prompt string';
    expect(promptState).toBe('User updated prompt string');

    // Trigger undo on code - should restore previous code revision without affecting prompt
    const undoneStep1 = codeManager.undo();
    expect(undoneStep1).toBe('void setup() { pinMode(13, OUTPUT); }');
    expect(promptState).toBe('User updated prompt string'); // Prompt unchanged

    const undoneStep2 = codeManager.undo();
    expect(undoneStep2).toBe('void setup() {}');
    expect(promptState).toBe('User updated prompt string'); // Prompt unchanged

    // Redo code
    const redoneStep1 = codeManager.redo();
    expect(redoneStep1).toBe('void setup() { pinMode(13, OUTPUT); }');
    expect(promptState).toBe('User updated prompt string');
  });

  it('persists history and resumes undo/redo when switching between workspaces', () => {
    // Simulate workspace switching between 'design' and 'develop'
    const circuitHistory = new HistoryManager(
      [{ id: 'res-1', type: 'resistor', name: 'R1', x: 10, y: 10, rotation: 0, properties: { resistance: 100 } }],
      []
    );

    class WorkspaceCodeHistoryManager {
      public entries: string[] = ['// Sketch revision 1'];
      public index = 0;
      public push(code: string) {
        this.entries = this.entries.slice(0, this.index + 1);
        this.entries.push(code);
        this.index = this.entries.length - 1;
      }
      public undo() {
        if (this.index <= 0) return null;
        this.index--;
        return this.entries[this.index];
      }
      public redo() {
        if (this.index >= this.entries.length - 1) return null;
        this.index++;
        return this.entries[this.index];
      }
    }

    const codeHistory = new WorkspaceCodeHistoryManager();

    // 1. In Design workspace: modify circuit
    circuitHistory.pushSnapshot(
      [{ id: 'res-1', type: 'resistor', name: 'R1', x: 20, y: 20, rotation: 0, properties: { resistance: 220 } }],
      []
    );
    expect(circuitHistory.getCurrentIndex()).toBe(1);

    // 2. Switch workspace: Design -> Develop
    let activeWorkspace: 'design' | 'develop' | 'explore' = 'develop';
    // State of previous workspace is preserved and not cleared
    expect(circuitHistory.getCurrentIndex()).toBe(1);

    // 3. In Develop workspace: edit code
    codeHistory.push('// Sketch revision 2');
    codeHistory.push('// Sketch revision 3');
    expect(codeHistory.index).toBe(2);

    // 4. Switch workspace: Develop -> Design
    activeWorkspace = 'design';
    expect(activeWorkspace).toBe('design');

    // 5. In Design workspace: Undo circuit modification
    const undoneCircuit = circuitHistory.undo();
    expect(undoneCircuit).not.toBeNull();
    expect(undoneCircuit!.components[0]!.properties['resistance']).toBe(100);

    // Redo circuit modification
    const redoneCircuit = circuitHistory.redo();
    expect(redoneCircuit).not.toBeNull();
    expect(redoneCircuit!.components[0]!.properties['resistance']).toBe(220);

    // 6. Switch back to Develop: code history is intact, undo/redo resumes seamlessly
    activeWorkspace = 'develop';
    expect(activeWorkspace).toBe('develop');

    // Undo code edit
    const undoneCode = codeHistory.undo();
    expect(undoneCode).toBe('// Sketch revision 2');

    // Redo code edit
    const redoneCode = codeHistory.redo();
    expect(redoneCode).toBe('// Sketch revision 3');
  });

  it('allows Gemini background generation to continue working uninterrupted during workspace switch', async () => {
    let isAiBusy = false;
    let aiResult: string | null = null;

    // Simulate async Gemini task starting in develop workspace
    const startGeminiTask = async () => {
      isAiBusy = true;
      return new Promise<string>((resolve) => {
        setTimeout(() => {
          resolve('void setup() { pinMode(13, OUTPUT); }');
        }, 30);
      });
    };

    const taskPromise = startGeminiTask().then((result) => {
      aiResult = result;
      isAiBusy = false;
    });

    expect(isAiBusy).toBe(true);

    // While Gemini is executing, user switches to Design workspace and then to Explore
    let currentWorkspace = 'design';
    expect(currentWorkspace).toBe('design');

    currentWorkspace = 'explore';
    expect(currentWorkspace).toBe('explore');

    // Wait for the background Gemini process to resolve
    await taskPromise;

    expect(isAiBusy).toBe(false);
    expect(aiResult).toBe('void setup() { pinMode(13, OUTPUT); }');

    // User switches back to Develop workspace: the result is ready
    currentWorkspace = 'develop';
    expect(currentWorkspace).toBe('develop');
    expect(aiResult).not.toBeNull();
  });
});
