import type { SimulationState, RuntimeStats, RuntimeEvent, RuntimeEventListener } from './runtimeTypes';
import { projectStore } from '../project/projectStore';
import { compilerService, type CompilationDiagnostic } from '../firmware/compilerService';
import { ArduinoSimulationRunner, toCanonicalBoardPinId, type Tm1637RuntimeOutput } from '../simulation/arduinoRuntime';
import { solveCircuitElectrically } from '../simulation/electricalSolver';
import { solveCircuit, type CircuitSimulationState } from '../simulation/circuitSimulationEngine';
import { signalBus } from '../signals/signalBus';
import type { CircuitComponent } from '../types/circuit';

export interface FirmwareIoSnapshot {
  digitalOutputs: Record<string, boolean>;
  digitalInputs: Record<string, boolean>;
  pwmOutputs: Record<string, number>;
  analogInputs: Record<string, number>;
  lcdText: { row1: string; row2: string } | null;
  tm1637Output?: Tm1637RuntimeOutput | null;
  boardStates?: Record<
    string,
    {
      digitalOutputs: Record<string, boolean>;
      digitalInputs: Record<string, boolean>;
      pwmOutputs: Record<string, number>;
      analogInputs: Record<string, number>;
      lcdText: { row1: string; row2: string } | null;
      tm1637Output?: Tm1637RuntimeOutput | null;
      activePins: string[];
    }
  >;
}

/**
 * Shared Central Runtime Execution Controller for ORBIT.
 * Supports independent ATmega328P virtual MCUs per placed Astronics Alpha board
 * connected across a shared MNA/SPICE electrical netlist.
 */
export class RuntimeController {
  private static instance: RuntimeController | null = null;

  private state: SimulationState = 'STOPPED';
  private listeners: Set<RuntimeEventListener> = new Set();

  private timerId: ReturnType<typeof setInterval> | null = null;
  private isProcessingTick: boolean = false;

  private virtualTimeUs: number = 0;
  private startRealTimeMs: number = 0;
  private stepCount: number = 0;
  private fpsCounter: number = 0;
  private lastFpsCalcMs: number = 0;
  private currentFps: number = 60;

  private buttonStates: Record<string, boolean> = {};
  private speed: '0.5x' | '1x' | '2x' | '4x' = '1x';
  private lastDiagnostics: CompilationDiagnostic[] = [];
  private latestSimulationState: CircuitSimulationState | null = null;
  private primaryBoardId: string | null = null;

  // Virtual time step per tick (16ms = 16,000 microseconds)
  private readonly stepUs: number = 16_000;

  private runners: Map<string, ArduinoSimulationRunner> = new Map();

  private constructor() {}

  public static getInstance(): RuntimeController {
    if (!RuntimeController.instance) {
      RuntimeController.instance = new RuntimeController();
    }
    return RuntimeController.instance;
  }

  private getOrCreateRunner(boardId: string, multiBoard: boolean): ArduinoSimulationRunner {
    const existing = this.runners.get(boardId);
    if (existing) return existing;

    const runner = new ArduinoSimulationRunner(
      undefined,
      (line: string) => {
        const prefix = multiBoard ? `[${boardId}] ` : '';
        this.emitEvent({
          type: 'serial',
          state: this.state,
          timestampUs: this.virtualTimeUs,
          payload: `${prefix}${line}`,
        });
      },
      undefined,
      undefined
    );
    runner.setSpeed(this.speed);
    this.runners.set(boardId, runner);
    return runner;
  }

  public getState(): SimulationState {
    return this.state;
  }

  public getLastDiagnostics(): CompilationDiagnostic[] {
    return [...this.lastDiagnostics];
  }

  public getLatestSimulationState(): CircuitSimulationState | null {
    return this.latestSimulationState;
  }

  public getPrimaryBoardId(): string | null {
    return this.primaryBoardId;
  }

  public setPrimaryBoardId(boardId: string | null): void {
    this.primaryBoardId = boardId;
  }

  public setSpeed(speed: '0.5x' | '1x' | '2x' | '4x'): void {
    this.speed = speed;
    this.runners.forEach((runner) => runner.setSpeed(speed));
  }

  public setButtonStates(buttonStates: Record<string, boolean>): void {
    this.buttonStates = { ...buttonStates };
  }

  public sendSerialInput(text: string, boardId?: string): void {
    if (boardId) {
      this.runners.get(boardId)?.sendSerialInput(text);
      return;
    }
    if (this.primaryBoardId && this.runners.has(this.primaryBoardId)) {
      this.runners.get(this.primaryBoardId)!.sendSerialInput(text);
      return;
    }
    const first = this.runners.values().next().value;
    first?.sendSerialInput(text);
  }

  public reloadBoardFirmware(boardId: string, sketchCode: string): void {
    const project = projectStore.getProject();
    const boards = project.circuit.components.filter((c: CircuitComponent) => c.type === 'astronics-alpha');
    const runner = this.getOrCreateRunner(boardId, boards.length > 1);
    const source = sketchCode.trim().length > 0 ? sketchCode : 'void setup() {}\nvoid loop() {}\n';
    runner.loadProgram(source, this.speed);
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

  private setState(newState: SimulationState, payload?: unknown): void {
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
   * Starts simulation: checks board existence, validates/compiles sketches per board,
   * hard-resets MCU instances, and starts unified execution loop.
   */
  public async start(options?: {
    sketchCode?: string;
    sketchByBoardId?: Record<string, string>;
    speed?: '0.5x' | '1x' | '2x' | '4x';
    skipCompile?: boolean;
  }): Promise<boolean> {
    if (this.state === 'RUNNING' || this.state === 'STARTING') {
      return true;
    }

    const project = projectStore.getProject();
    const boards = project.circuit.components.filter((c: CircuitComponent) => c.type === 'astronics-alpha');
    if (boards.length === 0) {
      const msg = 'Place an Astronics Alpha on the canvas first.';
      this.emitEvent({
        type: 'error',
        state: this.state,
        timestampUs: this.virtualTimeUs,
        payload: { message: msg },
      });
      return false;
    }

    if (options?.speed) {
      this.speed = options.speed;
    }

    this.setState('COMPILING');

    const activeSketch = projectStore.getActiveSketch();
    const defaultRaw = options?.sketchCode !== undefined ? options.sketchCode : (activeSketch?.code ?? '');

    const boardCodes: Record<string, string> = {};
    for (const board of boards) {
      const explicitForBoard = options?.sketchByBoardId?.[board.id];
      const storedForBoard = project.boardFirmware?.[board.id];
      const raw =
        explicitForBoard !== undefined
          ? explicitForBoard
          : storedForBoard !== undefined
            ? storedForBoard
            : defaultRaw;
      boardCodes[board.id] = raw.trim().length > 0 ? raw : 'void setup() {}\nvoid loop() {}\n';
    }

    // 1. Compile / validate non-empty unique board sketches
    this.lastDiagnostics = [];
    if (!options?.skipCompile) {
      const compiledCache = new Map<string, Awaited<ReturnType<typeof compilerService.compile>>>();
      for (const board of boards) {
        const src = boardCodes[board.id] ?? '';
        const hasUserCode =
          src.trim().length > 0 &&
          src.trim() !== 'void setup() {}\nvoid loop() {}';
        if (!hasUserCode) continue;

        let compilation = compiledCache.get(src);
        if (!compilation) {
          compilation = await compilerService.compile(src);
          compiledCache.set(src, compilation);
        }
        if (!compilation.success) {
          this.lastDiagnostics = compilation.diagnostics;
          this.setState('ERROR', compilation);
          this.emitEvent({
            type: 'error',
            state: 'ERROR',
            timestampUs: this.virtualTimeUs,
            payload: { ...compilation, boardId: board.id },
          });
          return false;
        }
      }
    }

    this.setState('STARTING');

    // 2. Hard-reset virtual ATmega328P instances & signal bus
    this.virtualTimeUs = 0;
    this.stepCount = 0;
    this.startRealTimeMs = performance.now();
    this.lastFpsCalcMs = this.startRealTimeMs;
    this.fpsCounter = 0;

    if (!this.primaryBoardId || !boards.some((b) => b.id === this.primaryBoardId)) {
      this.primaryBoardId = boards[0]!.id;
    }

    signalBus.reset();
    // Recreate runners cleanly for current board set so serial callbacks reflect current board count
    this.runners.forEach((r) => r.stop());
    this.runners.clear();
    const multiBoard = boards.length > 1;
    for (const board of boards) {
      const runner = this.getOrCreateRunner(board.id, multiBoard);
      runner.loadProgram(boardCodes[board.id] ?? 'void setup() {}\nvoid loop() {}\n', this.speed);
    }

    // 3. Clear any existing timer loops to prevent concurrency bugs
    this.cleanupLoop();

    this.setState('RUNNING');

    // 4. Execute initial tick immediately so UI reflects setup() outputs right away
    this.tick();

    // 5. Start unified 60 Hz execution loop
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
      void this.start().then(ok => {
        if (ok) this.pause();
      });
      return;
    }
    this.tick(true);
  }

  /**
   * Stops simulation and resets MCU pin voltages across all boards.
   */
  public stop(): void {
    if (this.state === 'STOPPED') return;

    this.setState('STOPPING');
    this.cleanupLoop();

    this.runners.forEach((runner) => runner.stop());
    this.latestSimulationState = null;

    const components = projectStore.getProject().circuit.components;
    const boards = components.filter((c: CircuitComponent) => c.type === 'astronics-alpha');
    const targetBoardIds = boards.length > 0 ? boards.map(b => b.id) : Array.from(this.runners.keys());

    for (const bId of targetBoardIds) {
      for (let i = 0; i <= 13; i++) {
        signalBus.publishSample(`${bId}_D${i}`, {
          timestampUs: this.virtualTimeUs,
          value: 0.0,
          rawState: 'LOW',
        });
      }
      for (let a = 0; a <= 5; a++) {
        signalBus.publishSample(`${bId}_A${a}`, {
          timestampUs: this.virtualTimeUs,
          value: 0.0,
          rawState: 'LOW',
        });
      }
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
    this.isProcessingTick = false;
  }

  /**
   * Core simulation tick: steps every board's virtual MCU independently,
   * solves the shared MNA netlist across all boards and components, and
   * feeds solved node voltages back into each MCU's closed-loop inputs.
   */
  private tick(force: boolean = false): void {
    if (!force && this.state !== 'RUNNING') return;
    if (this.isProcessingTick) return;

    this.isProcessingTick = true;
    try {
      const project = projectStore.getProject();
      const components = project.circuit.components;
      const connections = project.circuit.connections;
      const boards = components.filter((c: CircuitComponent) => c.type === 'astronics-alpha');
      const multiBoard = boards.length > 1;

      if (boards.length === 0) {
        return;
      }

      if (!this.primaryBoardId || !boards.some((b) => b.id === this.primaryBoardId)) {
        this.primaryBoardId = boards[0]!.id;
      }

      // 1. Step every board runner independently and collect outputs
      const boardPinStates: Record<string, Record<string, boolean>> = {};
      const boardPwmValues: Record<string, Record<string, number>> = {};
      const boardLcdTexts: Record<string, { row1: string; row2: string } | null> = {};
      const boardTm1637Outputs: Record<string, Tm1637RuntimeOutput | null> = {};
      const boardActivePins: Record<string, string[]> = {};

      let maxVirtualTimeUs = this.virtualTimeUs;

      for (const board of boards) {
        const hadRunner = this.runners.has(board.id);
        const runner = this.getOrCreateRunner(board.id, multiBoard);
        if (!hadRunner) {
          const fw = project.boardFirmware?.[board.id] ?? projectStore.getActiveSketch()?.code ?? '';
          runner.loadProgram(fw.trim().length > 0 ? fw : 'void setup() {}\nvoid loop() {}\n', this.speed);
        }
        if (this.stepCount > 0 || force) {
          runner.stepBy(this.stepUs);
        }
        maxVirtualTimeUs = Math.max(maxVirtualTimeUs, runner.getVirtualTimeUs());
        boardPinStates[board.id] = runner.getPinStates();
        boardPwmValues[board.id] = runner.getPwmValues();
        boardLcdTexts[board.id] = runner.getLcdText();
        boardTm1637Outputs[board.id] = runner.getTm1637Output();
        boardActivePins[board.id] = runner.getActivePins();
      }

      this.virtualTimeUs = maxVirtualTimeUs;
      this.stepCount++;

      const focusBoardId = this.primaryBoardId ?? boards[0]!.id;
      const focusPinStates = boardPinStates[focusBoardId] ?? {};
      const focusPwmValues = boardPwmValues[focusBoardId] ?? {};
      const focusLcdText = boardLcdTexts[focusBoardId] ?? null;
      const focusTm1637Output = boardTm1637Outputs[focusBoardId] ?? null;
      const focusActivePins = boardActivePins[focusBoardId] ?? [];

      // 2. Solve shared circuit nodal equations across all placed boards
      const electricalResult = solveCircuitElectrically(
        components,
        connections,
        focusPinStates,
        this.buttonStates,
        focusPwmValues,
        boardPinStates,
        boardPwmValues
      );

      // 3. Solve component-level electrical/behavioral state
      const anyLcd =
        focusLcdText ??
        Object.values(boardLcdTexts).find((t) => t !== null) ??
        undefined;
      const anyTm1637 =
        focusTm1637Output ??
        Object.values(boardTm1637Outputs).find((t) => t !== null) ??
        null;

      const simulationState = solveCircuit(
        components,
        connections,
        this.buttonStates,
        true,
        focusPinStates,
        focusPwmValues,
        anyLcd,
        boardPinStates,
        boardPwmValues,
        anyTm1637,
        boardTm1637Outputs
      );
      this.latestSimulationState = simulationState;

      // 4. Feed solved node voltages back into EACH board independently and stream signalBus telemetry
      const ultrasonicComp = components.find((c: CircuitComponent) => c.type === 'ultrasonic');
      const ultrasonicDist =
        typeof ultrasonicComp?.properties?.distance === 'number'
          ? ultrasonicComp.properties.distance
          : 32;

      const boardStates: FirmwareIoSnapshot['boardStates'] = {};

      for (const board of boards) {
        const bPins = boardPinStates[board.id] ?? {};
        const bPwms = boardPwmValues[board.id] ?? {};
        const bDigitalInputs: Record<string, boolean> = {};
        const bAnalogInputs: Record<string, number> = {};

        for (let i = 0; i <= 13; i++) {
          const dPin = `D${i}`;
          const pinKey = `${board.id}:${dPin}`;
          const netId = electricalResult.pinToNetMap.get(pinKey);
          const solvedV = netId ? electricalResult.nodeVoltages.get(netId) : undefined;
          const fallbackHigh = Boolean(simulationState.mcuDigitalInputs[dPin] ?? simulationState.mcuDigitalInputs[String(i)]);
          const isHigh = solvedV !== undefined ? solvedV >= 2.5 : fallbackHigh;
          bDigitalInputs[String(i)] = isHigh;
          bDigitalInputs[dPin] = isHigh;

          const pwm = bPwms[dPin] ?? bPwms[String(i)];
          const drivenDigital = bPins[dPin] ?? bPins[String(i)];

          let sampleVal = solvedV ?? 0;
          let rawState: 'HIGH' | 'LOW' | 'PWM' = sampleVal >= 2.5 ? 'HIGH' : 'LOW';
          let dutyCycle: number | undefined;

          if (pwm !== undefined && pwm > 0 && pwm < 255) {
            dutyCycle = (pwm / 255) * 100;
            sampleVal = (pwm / 255) * 5.0;
            rawState = 'PWM';
          } else if (drivenDigital !== undefined) {
            sampleVal = drivenDigital ? 5.0 : 0.0;
            rawState = drivenDigital ? 'HIGH' : 'LOW';
          }

          signalBus.publishSample(`${board.id}_${dPin}`, {
            timestampUs: this.virtualTimeUs,
            value: sampleVal,
            rawState,
            dutyCycle,
          });
          if (board.id === focusBoardId) {
            signalBus.publishSample(dPin, {
              timestampUs: this.virtualTimeUs,
              value: sampleVal,
              rawState,
              dutyCycle,
            });
          }
        }

        for (let a = 0; a <= 5; a++) {
          const aPin = `A${a}`;
          const pinKey = `${board.id}:${aPin}`;
          const netId = electricalResult.pinToNetMap.get(pinKey);
          const solvedV = netId ? electricalResult.nodeVoltages.get(netId) : undefined;
          const simAdc = simulationState.mcuAnalogInputs[aPin];
          const v =
            solvedV !== undefined
              ? solvedV
              : simAdc !== undefined && simAdc > 0
                ? (simAdc / 1023) * 5.0
                : 0;
          const adcVal = Math.max(0, Math.min(1023, Math.round((v / 5.0) * 1023)));
          bAnalogInputs[aPin] = adcVal;
          bAnalogInputs[String(a)] = adcVal;
          bDigitalInputs[aPin] = v >= 2.5;

          signalBus.publishSample(`${board.id}_${aPin}`, {
            timestampUs: this.virtualTimeUs,
            value: v,
            rawState: v >= 2.5 ? 'HIGH' : 'LOW',
          });
          if (board.id === focusBoardId) {
            signalBus.publishSample(aPin, {
              timestampUs: this.virtualTimeUs,
              value: v,
              rawState: v >= 2.5 ? 'HIGH' : 'LOW',
            });
          }
        }

        this.runners.get(board.id)?.setCircuitInputs(bDigitalInputs, bAnalogInputs, ultrasonicDist);

        boardStates[board.id] = {
          digitalOutputs: bPins,
          digitalInputs: bDigitalInputs,
          pwmOutputs: bPwms,
          analogInputs: bAnalogInputs,
          lcdText: boardLcdTexts[board.id] ?? null,
          tm1637Output: boardTm1637Outputs[board.id] ?? null,
          activePins: (boardActivePins[board.id] ?? []).map(toCanonicalBoardPinId),
        };
      }

      // 5. Update FPS telemetry
      this.fpsCounter++;
      const now = performance.now();
      if (now - this.lastFpsCalcMs >= 1000) {
        this.currentFps = Math.round((this.fpsCounter * 1000) / (now - this.lastFpsCalcMs));
        this.fpsCounter = 0;
        this.lastFpsCalcMs = now;
      }

      const focusState = boardStates[focusBoardId];
      const fwState: FirmwareIoSnapshot = {
        digitalOutputs: focusPinStates,
        digitalInputs: focusState?.digitalInputs ?? {},
        pwmOutputs: focusPwmValues,
        analogInputs: focusState?.analogInputs ?? {},
        lcdText: focusLcdText,
        tm1637Output: focusTm1637Output,
        boardStates,
      };

      // 6. Notify subscribers of tick completion
      this.emitEvent({
        type: 'tick',
        state: this.state,
        timestampUs: this.virtualTimeUs,
        payload: {
          fwState,
          electricalResult,
          simulationState,
          activePins: focusActivePins.map(toCanonicalBoardPinId),
          stats: this.getStats(),
        },
      });
    } finally {
      this.isProcessingTick = false;
    }
  }
}

export const runtimeController = RuntimeController.getInstance();
