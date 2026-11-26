import type { SimulationState, RuntimeStats, RuntimeEvent, RuntimeEventListener } from './runtimeTypes';
import { projectStore } from '../project/projectStore';
import { compilerService } from '../firmware/compilerService';
import { firmwareAdapter } from '../firmware/firmwareAdapter';
import type { FirmwareIoState } from '../firmware/firmwareAdapter';
import { solveCircuitElectrically } from '../simulation/electricalSolver';
import { signalBus } from '../signals/signalBus';
import type { CircuitComponent } from '../types/circuit';

/**
 * Shared Central Runtime Execution Controller for Astronia IDE.
 * Unifies firmware execution, electrical circuit solving, and signal telemetry across all workspaces.
 */
export class RuntimeController {
  private static instance: RuntimeController | null = null;

  private state: SimulationState = 'STOPPED';
  private listeners: Set<RuntimeEventListener> = new Set();

  private timerId: ReturnType<typeof setInterval> | null = null;
  private animFrameId: number | null = null;
  private isProcessingTick: boolean = false;

  private virtualTimeUs: number = 0;
  private startRealTimeMs: number = 0;
  private stepCount: number = 0;
  private fpsCounter: number = 0;
  private lastFpsCalcMs: number = 0;
  private currentFps: number = 60;

  // Virtual time step per tick (10ms = 10,000 microseconds)
  private readonly stepUs: number = 10_000;

  constructor() {
    firmwareAdapter.setSerialHandler((line: string) => {
      this.emitEvent({
        type: 'serial',
        state: this.state,
        timestampUs: this.virtualTimeUs,
        payload: line,
      });
    });
  }

  public static getInstance(): RuntimeController {
    if (!RuntimeController.instance) {
      RuntimeController.instance = new RuntimeController();
    }
    return RuntimeController.instance;
  }

  public getState(): SimulationState {
    return this.state;
  }

  public getStats(): RuntimeStats {
    const elapsedReal = this.startRealTimeMs > 0 ? performance.now() - this.startRealTimeMs : 0;
    const speedRatio = elapsedReal > 0 ? (this.virtualTimeUs / 1000) / elapsedReal : 1.0;

    return {
      virtualTimeUs: this.virtualTimeUs,
      realTimeMs: elapsedReal,
      speedRatio: Math.round(speedRatio * 100) / 100,
      stepCount: this.stepCount,
      fps: this.currentFps,
    };
  }

  public addEventListener(listener: RuntimeEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(newState: SimulationState, payload?: any): void {
    if (this.state === newState) return;
    this.state = newState;
    this.emitEvent({
      type: 'stateChange',
      state: this.state,
      timestampUs: this.virtualTimeUs,
      payload,
    });
  }

  private emitEvent(event: RuntimeEvent): void {
    this.listeners.forEach(listener => {
      try {
        listener(event);
      } catch (err) {
        console.error('Error in RuntimeEventListener:', err);
      }
    });
  }

  /**
   * Starts simulation: validates/compiles active sketch and starts synchronized execution loop.
   */
  public async start(options?: { sketchCode?: string }): Promise<boolean> {
    if (this.state === 'RUNNING' || this.state === 'STARTING') {
      return true;
    }

    this.setState('COMPILING');

    const activeSketch = projectStore.getActiveSketch();
    const sourceCode = options?.sketchCode ?? activeSketch?.code ?? '';

    // 1. Static validation / compilation check
    const compilation = await compilerService.compile(sourceCode);
    if (!compilation.success) {
      this.setState('ERROR', compilation);
      return false;
    }

    this.setState('STARTING', compilation);

    // 2. Initialize runtime states
    this.virtualTimeUs = 0;
    this.stepCount = 0;
    this.startRealTimeMs = performance.now();
    this.lastFpsCalcMs = this.startRealTimeMs;
    this.fpsCounter = 0;

    signalBus.reset();
    firmwareAdapter.reset();
    firmwareAdapter.loadSketch(sourceCode);

    // 3. Clear any existing timer loops to prevent concurrency bugs
    this.cleanupLoop();

    this.setState('RUNNING');

    // 4. Start high-precision execution loop (approx 60 Hz)
    this.timerId = setInterval(() => {
      this.tick();
    }, 16);

    return true;
  }

  /**
   * Pauses simulation.
   */
  public pause(): void {
    if (this.state !== 'RUNNING') return;
    this.setState('PAUSED');
  }

  /**
   * Resumes simulation from paused state.
   */
  public resume(): void {
    if (this.state !== 'PAUSED') return;
    this.setState('RUNNING');
  }

  /**
   * Performs a single discrete step (useful for debugging).
   */
  public step(): void {
    if (this.state === 'STOPPED' || this.state === 'ERROR') {
      this.start().then(ok => {
        if (ok) this.pause();
      });
      return;
    }
    this.tick(true);
  }

  /**
   * Stops simulation and resets MCU pin voltages.
   */
  public stop(): void {
    if (this.state === 'STOPPED') return;

    this.setState('STOPPING');
    this.cleanupLoop();

    firmwareAdapter.reset();

    // Reset pin states on alpha board
    for (let i = 0; i <= 13; i++) {
      signalBus.publishSample(`alpha-board-1_d${i}`, {
        timestampUs: this.virtualTimeUs,
        value: 0.0,
        rawState: 'LOW',
      });
    }

    this.setState('STOPPED');
  }

  /**
   * Resets entire runtime and signal history.
   */
  public reset(): void {
    this.stop();
    signalBus.reset();
    this.virtualTimeUs = 0;
    this.stepCount = 0;
  }

  private cleanupLoop(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.isProcessingTick = false;
  }

  /**
   * Core simulation tick: coordinates firmware execution with electrical solver.
   */
  private tick(force: boolean = false): void {
    if (!force && this.state !== 'RUNNING') return;
    if (this.isProcessingTick) return;

    this.isProcessingTick = true;
    try {
      const project = projectStore.getProject();
      const components = project.circuit.components;
      const connections = project.circuit.connections;

      // 1. Advance Firmware virtual time and execute instructions
      const fwState: FirmwareIoState = firmwareAdapter.step(this.stepUs);
      this.virtualTimeUs = firmwareAdapter.getVirtualTimeUs();
      this.stepCount++;

      // 2. Prepare pin states for Electrical Solver
      const mcuPinStates: Record<string, boolean> = { ...fwState.digitalOutputs };

      // 3. Solve circuit nodal equations
      const electricalResult = solveCircuitElectrically(
        components,
        connections,
        mcuPinStates
      );

      // 4. Update firmware with electrical sensor / analog inputs
      const digitalInputs: Record<string, boolean> = {};
      const analogInputs: Record<string, number> = {};

      electricalResult.nodeVoltages.forEach((voltage, netId) => {
        signalBus.publishSample(netId, {
          timestampUs: this.virtualTimeUs,
          value: voltage,
        });
      });

      // Map solved voltages back to MCU input pins
      components
        .filter((c: CircuitComponent) => c.type === 'astronics-alpha')
        .forEach((board: CircuitComponent) => {
          for (let i = 0; i <= 13; i++) {
            const pinKey = `${board.id}:d${i}`;
            const netId = electricalResult.pinToNetMap.get(pinKey);
            if (netId) {
              const v = electricalResult.nodeVoltages.get(netId) ?? 0;
              digitalInputs[`${i}`] = v >= 2.5;
              digitalInputs[`D${i}`] = v >= 2.5;
            }
          }

          for (let a = 0; a <= 5; a++) {
            const pinKey = `${board.id}:a${a}`;
            const netId = electricalResult.pinToNetMap.get(pinKey);
            const v = netId ? (electricalResult.nodeVoltages.get(netId) ?? 0) : 0;
            const adcVal = Math.max(0, Math.min(1023, Math.round((v / 5.0) * 1023)));
            analogInputs[`A${a}`] = adcVal;
            digitalInputs[`A${a}`] = v >= 2.5;

            signalBus.publishSample(`alpha-board-1_a${a}`, {
              timestampUs: this.virtualTimeUs,
              value: v,
            });
          }
        });

      firmwareAdapter.updateInputs(digitalInputs, analogInputs);

      // 5. Update FPS telemetry
      this.fpsCounter++;
      const now = performance.now();
      if (now - this.lastFpsCalcMs >= 1000) {
        this.currentFps = Math.round((this.fpsCounter * 1000) / (now - this.lastFpsCalcMs));
        this.fpsCounter = 0;
        this.lastFpsCalcMs = now;
      }

      // 6. Notify subscribers of tick completion
      this.emitEvent({
        type: 'tick',
        state: this.state,
        timestampUs: this.virtualTimeUs,
        payload: {
          fwState,
          electricalResult,
          stats: this.getStats(),
        },
      });

    } finally {
      this.isProcessingTick = false;
    }
  }
}

export const runtimeController = RuntimeController.getInstance();
