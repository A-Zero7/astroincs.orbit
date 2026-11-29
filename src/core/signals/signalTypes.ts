/**
 * Signal and Event System Types for Astronia IDE
 * Provides real-time electrical signal telemetry, sampling, and bus decoupling.
 */

export type SignalSourceType = 'pin' | 'net' | 'component' | 'virtual' | 'serial';

export type SignalUnit = 'V' | 'A' | 'state' | 'Hz' | 'percent' | 'raw';

export interface SignalSample {
  timestampUs: number; // Virtual simulation microsecond timestamp
  value: number;       // Analog value (Volts or Amperes or state 0/1)
  rawState?: 'HIGH' | 'LOW' | 'HIGH_IMPEDANCE' | 'PWM' | undefined;
  dutyCycle?: number | undefined;  // 0 - 100 for PWM
}

export interface SerialPlotPoint {
  timestampMs: number;
  values: Record<string, number>;
}

export interface SignalTelemetry {
  min: number;
  max: number;
  avg: number;
  pkpk: number;
  frequency?: number | undefined;
  dutyCycle?: number | undefined;
}

export interface SignalTraceConfig {
  id: string;
  name: string;
  sourceType: SignalSourceType;
  unit: SignalUnit;
  color?: string | undefined;
}

export interface TriggerConfig {
  sourceId: string;
  level: number;
  edge: 'RISING' | 'FALLING';
  mode: 'AUTO' | 'NORMAL' | 'SINGLE';
}

export type SignalListener = (sourceId: string, sample: SignalSample) => void;
export type SignalBatchListener = (batch: Map<string, SignalSample>) => void;
export type SerialPlotListener = (point: SerialPlotPoint) => void;
