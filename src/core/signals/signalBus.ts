import type { SignalSample, SignalListener, SignalBatchListener, SignalTelemetry } from './signalTypes';
import { SignalHistoryRingBuffer } from './signalHistory';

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
  }

  /**
   * Returns all active signal source identifiers.
   */
  public getAvailableSources(): string[] {
    return Array.from(this.histories.keys());
  }
}

export const signalBus = SignalBus.getInstance();
