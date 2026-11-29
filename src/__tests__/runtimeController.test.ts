import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runtimeController } from '../core/runtime/runtimeController';
import { projectStore } from '../core/project/projectStore';

describe('RuntimeController - Unified Execution Lifecycle', () => {
  beforeEach(() => {
    runtimeController.stop();
    projectStore.resetToBlank('Test Project');
    projectStore.setCircuit(
      [
        {
          id: 'board-1',
          type: 'astronics-alpha',
          name: 'Astronics Alpha',
          x: 280,
          y: 80,
          rotation: 0,
          properties: {},
        },
      ],
      []
    );
  });

  afterEach(() => {
    runtimeController.stop();
  });

  it('starts stopped and enters RUNNING state with valid sketch', async () => {
    expect(runtimeController.getState()).toBe('STOPPED');

    const validSketch = `
void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(10);
  digitalWrite(13, LOW);
  delay(10);
}
`;
    projectStore.updateActiveSketchCode(validSketch);
    const ok = await runtimeController.start();

    expect(ok).toBe(true);
    expect(runtimeController.getState()).toBe('RUNNING');
  });

  it('fails to start and enters ERROR state with invalid sketch syntax', async () => {
    const invalidSketch = `
void loop() {
  // missing setup()
}
`;
    projectStore.updateActiveSketchCode(invalidSketch);
    const ok = await runtimeController.start();

    expect(ok).toBe(false);
    expect(runtimeController.getState()).toBe('ERROR');
  });

  it('pauses and resumes simulation', async () => {
    const validSketch = `void setup() {} void loop() { delay(100); }`;
    projectStore.updateActiveSketchCode(validSketch);
    await runtimeController.start();

    expect(runtimeController.getState()).toBe('RUNNING');

    runtimeController.pause();
    expect(runtimeController.getState()).toBe('PAUSED');

    runtimeController.resume();
    expect(runtimeController.getState()).toBe('RUNNING');

    runtimeController.stop();
    expect(runtimeController.getState()).toBe('STOPPED');
  });

  it('handles stepping execution in discrete increments', async () => {
    const validSketch = `void setup() {} void loop() { delay(10); }`;
    projectStore.updateActiveSketchCode(validSketch);
    await runtimeController.start();
    runtimeController.pause();

    const statsBefore = runtimeController.getStats();
    runtimeController.step();
    const statsAfter = runtimeController.getStats();

    expect(statsAfter.stepCount).toBeGreaterThanOrEqual(statsBefore.stepCount);
  });

  it('aborts with explicit error when zero Astronics Alpha boards exist on canvas', async () => {
    projectStore.setCircuit([], []);
    projectStore.updateActiveSketchCode('void setup() {} void loop() {}');
    const errors: string[] = [];
    const unsub = runtimeController.addEventListener((ev) => {
      if (ev.type === 'error' && typeof ev.payload?.message === 'string') {
        errors.push(ev.payload.message);
      }
    });

    const ok = await runtimeController.start();
    unsub();

    expect(ok).toBe(false);
    expect(runtimeController.getState()).toBe('STOPPED');
    expect(errors.some((m) => m.includes('Place an Astronics Alpha on the canvas first.'))).toBe(true);
  });

  it('executes multiple placed Astronics Alpha boards with independent firmware and isolated GPIO states', async () => {
    projectStore.setCircuit(
      [
        { id: 'alpha-1', type: 'astronics-alpha', name: 'Astronics Alpha 1', x: 100, y: 100, rotation: 0, properties: {} },
        { id: 'alpha-2', type: 'astronics-alpha', name: 'Astronics Alpha 2', x: 600, y: 100, rotation: 0, properties: {} },
        { id: 'led-a1', type: 'led', name: 'LED 1', x: 100, y: 500, rotation: 0, properties: { color: 'red' } },
        { id: 'res-a1', type: 'resistor', name: 'R1', x: 200, y: 500, rotation: 0, properties: { resistance: 220 } },
        { id: 'led-a2', type: 'led', name: 'LED 2', x: 600, y: 500, rotation: 0, properties: { color: 'green' } },
        { id: 'res-a2', type: 'resistor', name: 'R2', x: 700, y: 500, rotation: 0, properties: { resistance: 220 } },
      ],
      [
        { id: 'w1', from: { componentId: 'alpha-1', pinId: 'D13' }, to: { componentId: 'res-a1', pinId: 'pin1' }, color: '#ef4444' },
        { id: 'w2', from: { componentId: 'res-a1', pinId: 'pin2' }, to: { componentId: 'led-a1', pinId: 'anode' }, color: '#ef4444' },
        { id: 'w3', from: { componentId: 'led-a1', pinId: 'cathode' }, to: { componentId: 'alpha-1', pinId: 'GND_BOT' }, color: '#1e293b' },
        { id: 'w4', from: { componentId: 'alpha-2', pinId: 'D13' }, to: { componentId: 'res-a2', pinId: 'pin1' }, color: '#ef4444' },
        { id: 'w5', from: { componentId: 'res-a2', pinId: 'pin2' }, to: { componentId: 'led-a2', pinId: 'anode' }, color: '#ef4444' },
        { id: 'w6', from: { componentId: 'led-a2', pinId: 'cathode' }, to: { componentId: 'alpha-2', pinId: 'GND_BOT' }, color: '#1e293b' },
      ]
    );

    const sketchBoard1 = 'void setup() { pinMode(13, OUTPUT); digitalWrite(13, HIGH); }\nvoid loop() {}';
    const sketchBoard2 = 'void setup() { pinMode(13, OUTPUT); digitalWrite(13, LOW); }\nvoid loop() {}';
    projectStore.setBoardFirmware('alpha-1', sketchBoard1);
    projectStore.setBoardFirmware('alpha-2', sketchBoard2);

    let lastBoardStates: Record<string, { digitalOutputs: Record<string, boolean> }> | undefined;
    const unsub = runtimeController.addEventListener((ev) => {
      if (ev.type === 'tick' && ev.payload?.fwState?.boardStates) {
        lastBoardStates = ev.payload.fwState.boardStates;
      }
    });

    const ok = await runtimeController.start({
      sketchByBoardId: {
        'alpha-1': sketchBoard1,
        'alpha-2': sketchBoard2,
      },
    });
    runtimeController.step();
    unsub();

    expect(ok).toBe(true);
    expect(lastBoardStates?.['alpha-1']?.digitalOutputs['13']).toBe(true);
    expect(lastBoardStates?.['alpha-2']?.digitalOutputs['13']).toBe(false);

    const simState = runtimeController.getLatestSimulationState();
    expect(simState?.activeLeds.has('led-a1')).toBe(true);
    expect(simState?.activeLeds.has('led-a2')).toBe(false);
  });
});
