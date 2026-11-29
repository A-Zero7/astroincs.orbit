/**
 * Single-reader FIFO over a Web Serial `ReadableStream<Uint8Array>`.
 *
 * One pump loop owns the stream's only reader and appends every chunk to an
 * internal queue. Consumers ask for an exact number of bytes with a timeout.
 * Because nobody else calls `reader.read()`, a timeout never leaves a dangling
 * read behind, and bytes that arrive in fragments or ahead of time are kept.
 */

export interface ByteSource {
  getReader(): {
    read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>;
    cancel(reason?: unknown): Promise<void>;
    releaseLock(): void;
  };
}

export class SerialTimeoutError extends Error {
  public readonly wanted: number;
  public readonly received: number;

  constructor(wanted: number, received: number, timeoutMs: number) {
    super(`Timed out after ${timeoutMs} ms waiting for ${wanted} byte(s); received ${received}.`);
    this.name = "SerialTimeoutError";
    this.wanted = wanted;
    this.received = received;
  }
}

export class SerialByteBuffer {
  private readonly reader: ReturnType<ByteSource["getReader"]>;
  private chunks: Uint8Array[] = [];
  private available = 0;
  private wakeups: Array<() => void> = [];
  private ended = false;
  private closing = false;
  private failure: Error | null = null;
  private readonly pumpDone: Promise<void>;

  constructor(source: ByteSource) {
    this.reader = source.getReader();
    this.pumpDone = this.pump();
  }

  private async pump(): Promise<void> {
    try {
      for (;;) {
        const { done, value } = await this.reader.read();
        if (done) break;
        if (value && value.length > 0) {
          this.chunks.push(value);
          this.available += value.length;
          this.notify();
        }
      }
    } catch (err) {
      if (!this.closing) {
        this.failure = err instanceof Error ? err : new Error(String(err));
      }
    } finally {
      this.ended = true;
      this.notify();
    }
  }

  private notify(): void {
    const pending = this.wakeups;
    this.wakeups = [];
    for (const wake of pending) wake();
  }

  private waitForActivity(ms: number): Promise<void> {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, ms);
      const wake = () => done();
      function done() {
        clearTimeout(timer);
        resolve();
      }
      this.wakeups.push(wake);
    });
  }

  /** Number of bytes currently queued. */
  public get length(): number {
    return this.available;
  }

  /** Reads exactly `length` bytes, or throws `SerialTimeoutError` / port-closed errors. */
  public async read(length: number, timeoutMs: number): Promise<Uint8Array> {
    const deadline = Date.now() + timeoutMs;
    while (this.available < length) {
      if (this.failure) throw this.failure;
      if (this.ended) throw new Error("Serial port closed while waiting for data from the board.");
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new SerialTimeoutError(length, this.available, timeoutMs);
      await this.waitForActivity(remaining);
    }
    return this.take(length);
  }

  private take(length: number): Uint8Array {
    const out = new Uint8Array(length);
    let filled = 0;
    while (filled < length) {
      const head = this.chunks[0];
      if (!head) break;
      const need = length - filled;
      if (head.length <= need) {
        out.set(head, filled);
        filled += head.length;
        this.chunks.shift();
      } else {
        out.set(head.subarray(0, need), filled);
        this.chunks[0] = head.subarray(need);
        filled += need;
      }
    }
    this.available -= length;
    return out;
  }

  /** Discards everything queued so far (stale bootloader chatter, noise). */
  public clear(): void {
    this.chunks = [];
    this.available = 0;
  }

  /** Stops the pump, cancels the stream and releases the reader lock. Safe to call twice. */
  public async close(): Promise<void> {
    this.closing = true;
    try {
      await this.reader.cancel();
    } catch {
      // The stream may already be errored or closed (USB unplugged); nothing to cancel.
    }
    await this.pumpDone;
    try {
      this.reader.releaseLock();
    } catch {
      // Already released.
    }
    this.clear();
  }
}
