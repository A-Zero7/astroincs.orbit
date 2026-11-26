import type { SignalSample, SignalTelemetry } from './signalTypes';

/**
 * High-performance circular ring buffer for real-time signal time-series.
 * Bounded to prevent memory bloat during continuous embedded simulations.
 */
export class SignalHistoryRingBuffer {
  private buffer: (SignalSample | undefined)[];
  private capacity: number;
  private head: number = 0;
  private count: number = 0;

  constructor(capacity: number = 4096) {
    this.capacity = Math.max(64, capacity);
    this.buffer = new Array<SignalSample | undefined>(this.capacity);
  }

  /**
   * Pushes a new sample into the circular buffer.
   */
  public push(sample: SignalSample): void {
    this.buffer[this.head] = sample;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) {
      this.count++;
    }
  }

  /**
   * Returns total number of samples currently stored.
   */
  public getCount(): number {
    return this.count;
  }

  /**
   * Returns the capacity limit of the ring buffer.
   */
  public getCapacity(): number {
    return this.capacity;
  }

  /**
   * Clears all samples.
   */
  public clear(): void {
    this.head = 0;
    this.count = 0;
    this.buffer.fill(undefined);
  }

  /**
   * Gets the most recent sample, or undefined if empty.
   */
  public getLatest(): SignalSample | undefined {
    if (this.count === 0) return undefined;
    const idx = (this.head - 1 + this.capacity) % this.capacity;
    return this.buffer[idx];
  }

  /**
   * Returns all stored samples in chronological order (oldest to newest).
   */
  public toArray(): SignalSample[] {
    if (this.count === 0) return [];
    const result: SignalSample[] = [];
    const startIdx = this.count < this.capacity ? 0 : this.head;
    for (let i = 0; i < this.count; i++) {
      const s = this.buffer[(startIdx + i) % this.capacity];
      if (s) result.push(s);
    }
    return result;
  }

  /**
   * Retrieves the most recent N samples in chronological order.
   */
  public getRecent(n: number): SignalSample[] {
    const k = Math.min(n, this.count);
    if (k <= 0) return [];
    const result: SignalSample[] = [];
    const startIdx = (this.head - k + this.capacity) % this.capacity;
    for (let i = 0; i < k; i++) {
      const s = this.buffer[(startIdx + i) % this.capacity];
      if (s) result.push(s);
    }
    return result;
  }

  /**
   * Calculates telemetry metrics (min, max, avg, pkpk, freq) across the latest samples.
   */
  public getTelemetry(recentWindow: number = 500): SignalTelemetry {
    const samples = this.getRecent(recentWindow);
    const first = samples[0];
    if (!first || samples.length === 0) {
      return { min: 0, max: 0, avg: 0, pkpk: 0 };
    }

    const last = samples[samples.length - 1] ?? first;
    let min = first.value;
    let max = first.value;
    let sum = 0;

    // Edge crossing detection for frequency calculation
    const crossings: number[] = [];
    const midVal = (first.value + last.value) / 2;

    for (let i = 0; i < samples.length; i++) {
      const curr = samples[i];
      if (!curr) continue;
      const v = curr.value;
      if (v < min) min = v;
      if (v > max) max = v;
      sum += v;

      if (i > 0) {
        const prev = samples[i - 1];
        if (prev && prev.value < midVal && v >= midVal) {
          crossings.push(curr.timestampUs);
        }
      }
    }

    let frequency: number | undefined = undefined;
    if (crossings.length >= 2) {
      const firstCross = crossings[0] ?? 0;
      const lastCross = crossings[crossings.length - 1] ?? 0;
      const totalPeriodUs = lastCross - firstCross;
      const avgPeriodUs = totalPeriodUs / (crossings.length - 1);
      if (avgPeriodUs > 0) {
        frequency = 1_000_000 / avgPeriodUs;
      }
    }

    const avg = sum / samples.length;
    const pkpk = max - min;

    return { min, max, avg, pkpk, frequency };
  }
}
