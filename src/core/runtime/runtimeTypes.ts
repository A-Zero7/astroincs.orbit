/**
 * Runtime execution controller types for Astronia IDE.
 */

export type SimulationState =
  | 'STOPPED'
  | 'COMPILING'
  | 'STARTING'
  | 'RUNNING'
  | 'PAUSED'
  | 'STOPPING'
  | 'ERROR';

export type ExecutionMode = 'CONTINUOUS' | 'STEP' | 'BENCHMARK';

export interface RuntimeStats {
  virtualTimeUs: number;
  realTimeMs: number;
  speedRatio: number;
  stepCount: number;
  fps: number;
  cpuLoadPercent?: number;
}

export interface RuntimeEvent {
  type: 'stateChange' | 'tick' | 'serial' | 'pinChange' | 'error' | 'metrics';
  state: SimulationState;
  timestampUs: number;
  payload?: any;
}

export type RuntimeEventListener = (event: RuntimeEvent) => void;
