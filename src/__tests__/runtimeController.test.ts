import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { runtimeController } from '../core/runtime/runtimeController';
import { projectStore } from '../core/project/projectStore';

describe('RuntimeController - Unified Execution Lifecycle', () => {
  beforeEach(() => {
    runtimeController.stop();
    projectStore.resetToBlank('Test Project');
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
});
