import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseIntelHex } from "../core/hardware/intelHex";
import { SerialByteBuffer, SerialTimeoutError } from "../core/hardware/serialByteBuffer";
import { STK, Stk500Error, Stk500v1Programmer } from "../core/hardware/stk500v1";
import type { StkTransport } from "../core/hardware/stk500v1";
import { candidateBaudRates, getWebSerialCompatibility } from "../core/hardware/webSerialHardware";

// ─── Test doubles ────────────────────────────────────────────────────────────

function record(type: number, address: number, data: number[] = []): string {
  const bytes = [data.length, (address >> 8) & 0xff, address & 0xff, type, ...data];
  const checksum = (0x100 - (bytes.reduce((a, b) => a + b, 0) & 0xff)) & 0xff;
  return ":" + [...bytes, checksum].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** 300 deterministic bytes => 3 pages. */
function sampleHex(): string {
  const bytes = Array.from({ length: 300 }, (_, i) => (i * 7 + 3) & 0xff);
  const lines: string[] = [];
  for (let off = 0; off < bytes.length; off += 16) lines.push(record(0, off, bytes.slice(off, off + 16)));
  lines.push(":00000001FF");
  return lines.join("\n");
}

interface BootOptions {
  signature?: number[];
  failProgPage?: boolean;
  corruptReadBack?: boolean;
  dropOkOnEnterProgmode?: boolean;
}

/** Minimal Optiboot emulation that records every frame it receives. */
class FakeBootloader {
  public flash = new Uint8Array(32256).fill(0xff);
  public frames: number[][] = [];
  public reply: (bytes: number[]) => void = () => {};
  public active = true;
  private pending: number[] = [];
  private address = 0;
  private options: BootOptions;

  constructor(options: BootOptions = {}) {
    this.options = options;
  }

  public receive(chunk: Uint8Array): void {
    if (!this.active) return;
    this.pending.push(...chunk);
    for (;;) {
      const cmd = this.pending[0];
      if (cmd === undefined) return;
      let length: number;
      if (cmd === STK.LOAD_ADDRESS) length = 4;
      else if (cmd === STK.READ_PAGE) length = 5;
      else if (cmd === STK.PROG_PAGE) {
        if (this.pending.length < 4) return;
        length = 4 + ((this.pending[1]! << 8) | this.pending[2]!) + 1;
      } else length = 2;
      if (this.pending.length < length) return;
      const frame = this.pending.splice(0, length);
      this.frames.push(frame);
      this.handle(frame);
    }
  }

  private handle(frame: number[]): void {
    const ok = [STK.INSYNC, STK.OK];
    switch (frame[0]) {
      case STK.GET_SYNC:
        return this.reply(ok);
      case STK.ENTER_PROGMODE:
        return this.reply(this.options.dropOkOnEnterProgmode ? [STK.INSYNC] : ok);
      case STK.LEAVE_PROGMODE:
        return this.reply(ok);
      case STK.READ_SIGN:
        return this.reply([STK.INSYNC, ...(this.options.signature ?? [0x1e, 0x95, 0x0f]), STK.OK]);
      case STK.LOAD_ADDRESS:
        this.address = (frame[1]! | (frame[2]! << 8)) * 2;
        return this.reply(ok);
      case STK.PROG_PAGE: {
        if (this.options.failProgPage) return this.reply([STK.NOSYNC]);
        const size = (frame[1]! << 8) | frame[2]!;
        this.flash.set(frame.slice(4, 4 + size), this.address);
        return this.reply(ok);
      }
      case STK.READ_PAGE: {
        const size = (frame[1]! << 8) | frame[2]!;
        const data = Array.from(this.flash.slice(this.address, this.address + size));
        if (this.options.corruptReadBack) data[5] = (data[5]! ^ 0xff) & 0xff;
        return this.reply([STK.INSYNC, ...data, STK.OK]);
      }
      default:
        return this.reply([STK.NOSYNC]);
    }
  }
}

class MemoryTransport implements StkTransport {
  private rx: number[] = [];
  private boot: FakeBootloader;

  constructor(boot: FakeBootloader) {
    this.boot = boot;
    boot.reply = (bytes) => {
      this.rx.push(...bytes);
    };
  }
  public async write(bytes: Uint8Array): Promise<void> {
    this.boot.receive(bytes);
  }
  public async read(length: number, timeoutMs: number): Promise<Uint8Array> {
    if (this.rx.length < length) {
      const got = this.rx.length;
      this.rx = [];
      throw new SerialTimeoutError(length, got, timeoutMs);
    }
    return Uint8Array.from(this.rx.splice(0, length));
  }
  public clear(): void {
    this.rx = [];
  }
}

/** Web Serial port whose streams enforce the real lock rules (close() throws while a reader/writer is held). */
class FakePort {
  public readable: ReadableStream<Uint8Array> | null = null;
  public writable: WritableStream<Uint8Array> | null = null;
  public openBauds: number[] = [];
  public signals: Array<{ dataTerminalReady?: boolean | undefined; requestToSend?: boolean | undefined }> = [];
  public bootBaud: number;
  public fragment: boolean;
  public boot: FakeBootloader;
  private controller: ReadableStreamDefaultController<Uint8Array> | null = null;

  constructor(boot: FakeBootloader, bootBaud: number, fragment = false) {
    this.boot = boot;
    this.bootBaud = bootBaud;
    this.fragment = fragment;
  }

  public getInfo() {
    return { usbVendorId: 0x1a86, usbProductId: 0x7523 };
  }

  public async open(options: { baudRate: number }): Promise<void> {
    this.openBauds.push(options.baudRate);
    this.boot.active = options.baudRate === this.bootBaud;
    this.readable = new ReadableStream<Uint8Array>({
      start: (controller) => {
        this.controller = controller;
      },
    });
    this.boot.reply = (bytes) => {
      if (!this.controller) return;
      if (this.fragment) bytes.forEach((b) => this.controller?.enqueue(Uint8Array.of(b)));
      else this.controller.enqueue(Uint8Array.from(bytes));
    };
    this.writable = new WritableStream<Uint8Array>({
      write: (chunk) => {
        this.boot.receive(chunk);
      },
    });
  }

  public async setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void> {
    this.signals.push(signals);
  }

  public async close(): Promise<void> {
    if (!this.readable && !this.writable) throw new Error("port is not open");
    if (this.readable?.locked || this.writable?.locked) {
      throw new TypeError("Cannot close a port while its streams are locked");
    }
    this.controller = null;
    this.readable = null;
    this.writable = null;
  }
}

// ─── Unit tests: helpers ─────────────────────────────────────────────────────

describe("candidateBaudRates", () => {
  it("tries the board baud first and de-duplicates", () => {
    expect(candidateBaudRates(115200)).toEqual([115200, 57600]);
    expect(candidateBaudRates(57600)).toEqual([57600, 115200]);
    expect(candidateBaudRates(9600)).toEqual([9600, 115200, 57600]);
  });

  it("blocks Web Serial on insecure contexts or missing navigator.serial", () => {
    vi.stubGlobal("window", { isSecureContext: false });
    vi.stubGlobal("navigator", { serial: {} });
    expect(getWebSerialCompatibility().supported).toBe(false);
    expect(getWebSerialCompatibility().reason).toMatch(/HTTPS or localhost/);
    vi.unstubAllGlobals();
  });
});

describe("SerialByteBuffer", () => {
  function sourceOf(chunks: number[][]) {
    let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
        chunks.forEach((chunk) => c.enqueue(Uint8Array.from(chunk)));
      },
    });
    return { stream, push: (bytes: number[]) => controller?.enqueue(Uint8Array.from(bytes)) };
  }

  it("reassembles fragmented packets and keeps leftover bytes for the next read", async () => {
    const { stream } = sourceOf([[1], [2, 3], [4, 5, 6]]);
    const buf = new SerialByteBuffer(stream);
    expect(Array.from(await buf.read(2, 500))).toEqual([1, 2]);
    expect(Array.from(await buf.read(4, 500))).toEqual([3, 4, 5, 6]);
    await buf.close();
  });

  it("times out without corrupting the stream: late bytes are still delivered", async () => {
    const { stream, push } = sourceOf([[9]]);
    const buf = new SerialByteBuffer(stream);
    await expect(buf.read(2, 30)).rejects.toBeInstanceOf(SerialTimeoutError);
    push([8]);
    expect(Array.from(await buf.read(2, 500))).toEqual([9, 8]);
    await buf.close();
  });

  it("releases the reader lock on close", async () => {
    const { stream } = sourceOf([]);
    const buf = new SerialByteBuffer(stream);
    await buf.close();
    expect(stream.locked).toBe(false);
  });
});

// ─── Unit tests: strict STK500v1 ─────────────────────────────────────────────

describe("Stk500v1Programmer", () => {
  it("syncs, programs with word addresses and 'F' memtype, verifies and leaves progmode", async () => {
    const boot = new FakeBootloader();
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    const parsed = parseIntelHex(sampleHex());
    expect(await prog.sync()).toBe(1);
    await prog.upload(parsed.pages, { verify: true });

    expect(Array.from(boot.flash.slice(0, parsed.image.length))).toEqual(Array.from(parsed.image));
    const loads = boot.frames.filter((f) => f[0] === STK.LOAD_ADDRESS);
    expect(loads[0]).toEqual([STK.LOAD_ADDRESS, 0x00, 0x00, 0x20]);
    expect(loads[1]).toEqual([STK.LOAD_ADDRESS, 0x40, 0x00, 0x20]); // byte 128 -> word 0x0040
    expect(loads[2]).toEqual([STK.LOAD_ADDRESS, 0x80, 0x00, 0x20]); // byte 256 -> word 0x0080
    const progFrame = boot.frames.find((f) => f[0] === STK.PROG_PAGE)!;
    expect(progFrame.slice(0, 4)).toEqual([STK.PROG_PAGE, 0x00, 0x80, 0x46]);
    expect(progFrame).toHaveLength(1 + 2 + 1 + 128 + 1);
    expect(progFrame[progFrame.length - 1]).toBe(STK.CRC_EOP);
    expect(boot.frames[boot.frames.length - 1]).toEqual([STK.LEAVE_PROGMODE, STK.CRC_EOP]);
    expect(boot.frames.some((f) => f[0] === STK.READ_PAGE)).toBe(true);
  });

  it("skips read-back when verify is false", async () => {
    const boot = new FakeBootloader();
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    await prog.upload(parseIntelHex(sampleHex()).pages, { verify: false });
    expect(boot.frames.some((f) => f[0] === STK.READ_PAGE)).toBe(false);
  });

  it("fails sync with a diagnostic when the bootloader is silent", async () => {
    const boot = new FakeBootloader();
    boot.active = false;
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await expect(prog.sync(2, 10)).rejects.toThrow(/STK_GET_SYNC.*did not answer 0x14 0x10 after 2 attempts/);
  });

  it("aborts on a wrong device signature before writing anything", async () => {
    const boot = new FakeBootloader({ signature: [0x1e, 0x95, 0x14] });
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    await expect(prog.upload(parseIntelHex(sampleHex()).pages, { verify: true })).rejects.toThrow(/signature is 0x1e 0x95 0x14/);
    expect(boot.frames.some((f) => f[0] === STK.PROG_PAGE)).toBe(false);
  });

  it("aborts when a command is answered NOSYNC instead of INSYNC", async () => {
    const boot = new FakeBootloader({ failProgPage: true });
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    const err = await prog.upload(parseIntelHex(sampleHex()).pages, { verify: true }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Stk500Error);
    expect((err as Error).message).toMatch(/STK_PROG_PAGE.*expected INSYNC 0x14.*NOSYNC/);
  });

  it("aborts when the trailing OK byte is missing", async () => {
    const boot = new FakeBootloader({ dropOkOnEnterProgmode: true });
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    await expect(prog.upload(parseIntelHex(sampleHex()).pages, { verify: true })).rejects.toThrow(/STK_ENTER_PROGMODE.*no complete reply/);
  });

  it("reports the exact address of a verify mismatch", async () => {
    const boot = new FakeBootloader({ corruptReadBack: true });
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    await expect(prog.upload(parseIntelHex(sampleHex()).pages, { verify: true })).rejects.toThrow(/flash mismatch at byte 0x0005/);
  });

  it("refuses images that would overwrite the bootloader", async () => {
    const boot = new FakeBootloader();
    const prog = new Stk500v1Programmer(new MemoryTransport(boot));
    await prog.sync();
    const pages = [{ byteOffset: 32256, data: new Uint8Array(128).fill(1) }];
    await expect(prog.upload(pages, { verify: false })).rejects.toThrow(/only 32256 bytes of application flash/);
    expect(boot.frames.some((f) => f[0] === STK.PROG_PAGE)).toBe(false);
  });
});

// ─── Integration: WebSerialHardwareService with a lock-enforcing fake port ───

describe("webSerialHardware.flashHexToHardware", () => {
  type Service = typeof import("../core/hardware/webSerialHardware").webSerialHardware;
  let service: Service;
  let port: FakePort;

  async function connect(boot: FakeBootloader, bootBaud: number, fragment = false): Promise<void> {
    port = new FakePort(boot, bootBaud, fragment);
    vi.stubGlobal("window", { dispatchEvent: vi.fn() });
    vi.stubGlobal("navigator", {
      serial: {
        requestPort: async () => port,
        getPorts: async () => [],
        addEventListener: () => {},
      },
    });
    await service.requestAndConnect();
  }

  beforeEach(async () => {
    service = (await import("../core/hardware/webSerialHardware")).webSerialHardware;
  });

  afterEach(async () => {
    await service.disconnect();
    vi.unstubAllGlobals();
  });

  it("flashes real HEX bytes (not placeholder data) and re-arms the monitor", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 115200);
    const ok = await service.flashHexToHardware(sampleHex(), true);
    expect(service.getFlashStatus().message).toMatch(/flashed and verified/);
    expect(ok).toBe(true);
    expect(Array.from(boot.flash.slice(0, 300))).toEqual(Array.from(parseIntelHex(sampleHex()).image.slice(0, 300)));
    expect(boot.flash[300]).toBe(0xff); // page padding
    expect(port.signals[0]).toEqual({ dataTerminalReady: false, requestToSend: false });
    expect(port.signals[1]).toEqual({ dataTerminalReady: true, requestToSend: true });
    expect(port.openBauds.slice(0, 2)).toEqual([115200, 115200]); // monitor open, then flasher open
    expect(port.readable?.locked).toBe(true); // monitor re-armed after flashing
  }, 20_000);

  it("survives USB packet fragmentation (one byte per packet)", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 115200, true);
    expect(await service.flashHexToHardware(sampleHex(), true)).toBe(true);
  }, 20_000);

  it("falls back from 115200 to 57600 for legacy bootloaders", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 57600);
    expect(await service.flashHexToHardware(sampleHex(), true)).toBe(true);
    expect(port.openBauds).toContain(57600);
    expect(port.openBauds.indexOf(115200)).toBeLessThan(port.openBauds.indexOf(57600));
  }, 30_000);

  it("fails explicitly when no bootloader answers, and writes nothing", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 9600); // answers at neither candidate rate
    expect(await service.flashHexToHardware(sampleHex(), true)).toBe(false);
    expect(service.getFlashStatus().status).toBe("error");
    expect(service.getFlashStatus().message).toMatch(/No STK500v1 bootloader answered at 115200 \/ 57600 baud/);
    expect(boot.flash.every((b) => b === 0xff)).toBe(true);
  }, 30_000);

  it("reports STK_PROG_PAGE failures instead of claiming success", async () => {
    await connect(new FakeBootloader({ failProgPage: true }), 115200);
    expect(await service.flashHexToHardware(sampleHex(), true)).toBe(false);
    expect(service.getFlashStatus().message).toMatch(/Hardware upload failed: STK500v1 STK_PROG_PAGE/);
  }, 20_000);

  it("reports a verify mismatch as an error", async () => {
    await connect(new FakeBootloader({ corruptReadBack: true }), 115200);
    expect(await service.flashHexToHardware(sampleHex(), true)).toBe(false);
    expect(service.getFlashStatus().message).toMatch(/flash mismatch/);
  }, 20_000);

  it("rejects a corrupt HEX file before touching the port", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 115200);
    const opensBefore = port.openBauds.length;
    const corrupt = sampleHex().replace(/^(:10000000)(..)/, "$1FF");
    expect(await service.flashHexToHardware(corrupt, true)).toBe(false);
    expect(service.getFlashStatus().message).toMatch(/Invalid firmware image.*checksum mismatch/);
    expect(port.openBauds.length).toBe(opensBefore);
  }, 20_000);

  it("never flashes fake bytes when the compiler service is not configured", async () => {
    const boot = new FakeBootloader();
    await connect(boot, 115200);
    const opensBefore = port.openBauds.length;
    expect(await service.flashSketchToHardware("void setup() {}\nvoid loop() {}\n")).toBe(false);
    expect(service.getFlashStatus().message).toMatch(/VITE_AVR_COMPILER_URL/);
    expect(boot.frames).toHaveLength(0);
    expect(port.openBauds.length).toBe(opensBefore);
  }, 20_000);
});
