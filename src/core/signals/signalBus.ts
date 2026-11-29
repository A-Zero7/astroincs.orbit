import type {
  SignalSample,
  SignalListener,
  SignalBatchListener,
  SignalTelemetry,
  SerialPlotPoint,
  SerialPlotListener,
} from './signalTypes';
import { SignalHistoryRingBuffer } from './signalHistory';

/**
 * Parses a line emitted by Serial.print/println() or a physical Web Serial port
 * into numeric plotter series. Supports:
 * - single number: "512" -> [{ label: "Series 1", value: 512 }]
 * - delimited multi-series: "10, 20, 30" or "10\t20" or "10 20"
 * - label:value pairs: "Temp:24.5, Hum:50" or "A0: 512"
 * Returns [] for non-numeric status/boot text.
 */
export function parseSerialPlotterLine(rawLine: string): Array<{ label: string; value: number }> {
  let line = rawLine.trim();
  if (!line) return [];

  // Strip optional timestamp prefix like "[12:34:56] " or "[12:34:56 PM] "
  line = line.replace(/^\[[^\]]+\]\s*/, '').trim();
  if (!line) return [];

  // Ignore known internal diagnostic prefixes
  if (/^\[(Boot|Flash|Core|Virtual MCU|WebSerial|Upload|TX|RX|RST|EMULATION)/i.test(line)) {
    return [];
  }

  // Case 1: label:value or label=value pairs (separated by comma, tab, or whitespace)
  const pairRegex = /([A-Za-z_][A-Za-z0-9_ .-]{0,24}?)\s*[:=]\s*(-?\d+(?:\.\d+)?)/g;
  const pairs: Array<{ label: string; value: number }> = [];
  let remainder = line;
  let match: RegExpExecArray | null;
  while ((match = pairRegex.exec(line)) !== null) {
    const label = match[1]?.trim();
    const num = Number(match[2]);
    if (label && Number.isFinite(num)) {
      pairs.push({ label, value: num });
      remainder = remainder.replace(match[0], '');
    }
  }
  if (pairs.length > 0 && /^[\s,;\t|]*$/.test(remainder)) {
    return pairs;
  }

  // Case 2: Pure numeric single or delimited multi-series (comma, tab, or whitespace separated)
  const parts = line.split(/[\s,\t;]+/).filter(Boolean);
  if (parts.length > 0 && parts.every((p) => /^-?\d+(?:\.\d+)?$/.test(p))) {
    return parts.map((p, idx) => ({
      label: `Series ${idx + 1}`,
      value: Number(p),
    }));
  }

  return [];
}

/**
 * Central Real-Time Signal Bus for Astronia IDE.
 * Decouples electrical solvers and firmware execution from visualizers (oscilloscope, multimeter, pins).
 */
export class SignalBus {
  private static instance: SignalBus | null = null;

  private histories: Map<string, SignalHistoryRingBuffer> = new Map();
  private listeners: Map<string, Set<SignalListener>> = new Map();
  private globalListeners: Set<SignalBatchListener> = new Set();
  private latestSamples: Map<string, SignalSample> = new Map();

  private serialSeries: string[] = [];
  private serialPoints: SerialPlotPoint[] = [];
  private serialListeners: Set<SerialPlotListener> = new Set();
  private readonly maxSerialPoints = 600;

  constructor(private bufferCapacity: number = 4096) {}

  public static getInstance(): SignalBus {
    if (!SignalBus.instance) {
      SignalBus.instance = new SignalBus();
    }
    return SignalBus.instance;
  }

  /**
   * Publishes a single sample for a given signal source (e.g. pin ID or net ID).
   */
  public publishSample(sourceId: string, sample: SignalSample): void {
    let history = this.histories.get(sourceId);
    if (!history) {
      history = new SignalHistoryRingBuffer(this.bufferCapacity);
      this.histories.set(sourceId, history);
    }

    history.push(sample);
    this.latestSamples.set(sourceId, sample);

    const sourceListeners = this.listeners.get(sourceId);
    if (sourceListeners && sourceListeners.size > 0) {
      sourceListeners.forEach(fn => fn(sourceId, sample));
    }
  }

  /**
   * Publishes a batch of samples simultaneously (e.g. at the end of a simulation tick).
   */
  public publishBatch(batch: Record<string, SignalSample> | Map<string, SignalSample>): void {
    const entries = batch instanceof Map ? Array.from(batch.entries()) : Object.entries(batch);
    const batchMap = new Map<string, SignalSample>();

    for (const [sourceId, sample] of entries) {
      this.publishSample(sourceId, sample);
      batchMap.set(sourceId, sample);
    }

    if (this.globalListeners.size > 0) {
      this.globalListeners.forEach(fn => fn(batchMap));
    }
  }

  /**
   * Parses and publishes a serial line for the Serial Plotter if it contains numeric series.
   */
  public publishSerialLine(line: string, timestampMs: number = Date.now()): boolean {
    const parsed = parseSerialPlotterLine(line);
    if (parsed.length === 0) return false;

    const values: Record<string, number> = {};
    for (const entry of parsed) {
      values[entry.label] = entry.value;
      if (!this.serialSeries.includes(entry.label)) {
        this.serialSeries = [...this.serialSeries, entry.label];
      }
    }

    const point: SerialPlotPoint = { timestampMs, values };
    this.serialPoints.push(point);
    if (this.serialPoints.length > this.maxSerialPoints) {
      this.serialPoints.shift();
    }

    this.serialListeners.forEach((fn) => fn(point));
    return true;
  }

  public getSerialSeriesNames(): string[] {
    return [...this.serialSeries];
  }

  public getSerialPlotPoints(): SerialPlotPoint[] {
    return [...this.serialPoints];
  }

  public subscribeSerial(listener: SerialPlotListener): () => void {
    this.serialListeners.add(listener);
    return () => {
      this.serialListeners.delete(listener);
    };
  }

  public clearSerialPlotter(): void {
    this.serialSeries = [];
    this.serialPoints = [];
  }

  /**
   * Retrieves the ring buffer for a given source.
   */
  public getHistory(sourceId: string): SignalHistoryRingBuffer {
    let history = this.histories.get(sourceId);
    if (!history) {
      history = new SignalHistoryRingBuffer(this.bufferCapacity);
      this.histories.set(sourceId, history);
    }
    return history;
  }

  /**
   * Returns latest sample for a source.
   */
  public getLatestSample(sourceId: string): SignalSample | undefined {
    return this.latestSamples.get(sourceId);
  }

  /**
   * Retrieves telemetry metrics for a source.
   */
  public getTelemetry(sourceId: string, recentWindow: number = 500): SignalTelemetry {
    const history = this.histories.get(sourceId);
    if (!history) {
      return { min: 0, max: 0, avg: 0, pkpk: 0 };
    }
    return history.getTelemetry(recentWindow);
  }

  /**
   * Subscribes to samples for a specific signal source.
   * Returns unsubscribe function.
   */
  public subscribe(sourceId: string, listener: SignalListener): () => void {
    let set = this.listeners.get(sourceId);
    if (!set) {
      set = new Set();
      this.listeners.set(sourceId, set);
    }
    set.add(listener);

    return () => {
      set?.delete(listener);
      if (set && set.size === 0) {
        this.listeners.delete(sourceId);
      }
    };
  }

  /**
   * Subscribes to all batch sample updates.
   */
  public subscribeAll(listener: SignalBatchListener): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  /**
   * Clears all historical data and sample maps (e.g. on simulation restart).
   */
  public reset(): void {
    this.histories.forEach(h => h.clear());
    this.latestSamples.clear();
    this.clearSerialPlotter();
  }

  /**
   * Returns all active signal source identifiers.
   */
  public getAvailableSources(): string[] {
    return Array.from(this.histories.keys());
  }
}

export const signalBus = SignalBus.getInstance();
