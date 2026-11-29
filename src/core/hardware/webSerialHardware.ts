/**
 * ORBIT Web Serial Hardware Bridge & Board Identifier
 * Provides direct physical microcontroller hardware flashing and real-time UART serial communication.
 * Detects USB Vendor/Product IDs to identify manufacturer and board model, defaulting to Astronics Alpha if unknown.
 */

import { compileSketchToHex } from "./avrCompileClient";
import { parseIntelHex } from "./intelHex";
import { SerialByteBuffer } from "./serialByteBuffer";
import { Stk500v1Programmer } from "./stk500v1";

export type FlashProtocol = "stk500v1" | "stk500v2" | "avr109" | "esptool" | "uf2" | "bossac";

export interface DetectedBoardInfo {
  company: string;
  model: string;
  mcu: string;
  vendorId?: number | undefined;
  productId?: number | undefined;
  portLabel: string;
  baudRate: number;
  protocol: FlashProtocol;
}

export interface HardwareFlashStatus {
  status: "idle" | "connecting" | "syncing" | "erasing" | "flashing" | "verifying" | "done" | "error";
  progress: number; // 0 - 100
  message: string;
}

// Known Hardware Vendor & Product ID Catalog
interface KnownDeviceEntry {
  company: string;
  model: string;
  mcu: string;
  protocol: FlashProtocol;
  baudRate: number;
}

const KNOWN_BOARDS_MAP: Record<string, KnownDeviceEntry> = {
  // Official Arduino LLC (VID: 0x2341)
  "2341:0043": { company: "Arduino", model: "Arduino Uno R3", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },
  "2341:0001": { company: "Arduino", model: "Arduino Uno", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },
  "2341:0042": { company: "Arduino", model: "Arduino Mega 2560 R3", mcu: "ATmega2560", protocol: "stk500v2", baudRate: 115200 },
  "2341:0010": { company: "Arduino", model: "Arduino Mega 2560", mcu: "ATmega2560", protocol: "stk500v2", baudRate: 115200 },
  "2341:0041": { company: "Arduino", model: "Arduino Nano", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },
  "2341:8036": { company: "Arduino", model: "Arduino Leonardo", mcu: "ATmega32U4", protocol: "avr109", baudRate: 57600 },
  "2341:0058": { company: "Arduino", model: "Arduino Nano Every", mcu: "ATmega4809", protocol: "stk500v1", baudRate: 115200 },
  "2341:005e": { company: "Arduino", model: "Arduino Nano 33 BLE", mcu: "nRF52840", protocol: "bossac", baudRate: 115200 },

  // Raspberry Pi Foundation (VID: 0x2e8a)
  "2e8a:0003": { company: "Raspberry Pi", model: "Raspberry Pi Pico (RP2040)", mcu: "RP2040", protocol: "uf2", baudRate: 115200 },
  "2e8a:0005": { company: "Raspberry Pi", model: "Raspberry Pi Pico W", mcu: "RP2040", protocol: "uf2", baudRate: 115200 },

  // Espressif Systems (VID: 0x303a)
  "303a:1001": { company: "Espressif", model: "ESP32-S3 Dev Module", mcu: "ESP32-S3", protocol: "esptool", baudRate: 921600 },
  "303a:0002": { company: "Espressif", model: "ESP32-S2 Dev Module", mcu: "ESP32-S2", protocol: "esptool", baudRate: 921600 },

  // Adafruit (VID: 0x239a)
  "239a:800b": { company: "Adafruit", model: "Adafruit Feather M0", mcu: "SAMD21G18", protocol: "stk500v1", baudRate: 115200 },
  "239a:801b": { company: "Adafruit", model: "Adafruit Circuit Playground Express", mcu: "SAMD21G18", protocol: "stk500v1", baudRate: 115200 },

  // Seeed Studio (VID: 0x2886)
  "2886:802f": { company: "Seeed Studio", model: "Seeed Seeeduino XIAO", mcu: "SAMD21G18", protocol: "stk500v1", baudRate: 115200 },

  // Microchip / Atmel (VID: 0x03eb)
  "03eb:2104": { company: "Microchip", model: "ATmega328P Xplained Mini", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },

  // QinHeng Electronics CH340 / CH341 (Standard on Astronics Alpha and popular maker hardware)
  "1a86:7523": { company: "Astronics", model: "Astronics Alpha", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },
  "1a86:5523": { company: "Astronics", model: "Astronics Alpha", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },

  // Silicon Labs CP210x (VID: 0x10c4)
  "10c4:ea60": { company: "Astronics", model: "Astronics Alpha (CP2102)", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },

  // FTDI FT232R (VID: 0x0403)
  "0403:6001": { company: "Astronics", model: "Astronics Alpha (FTDI)", mcu: "ATmega328P", protocol: "stk500v1", baudRate: 115200 },
};

/**
 * Analyzes port metadata and resolves the connected board.
 * Per user instructions: If unknown or cannot be uniquely identified, defaults to Astronics Alpha!
 */
export function identifyBoardFromPort(vendorId?: number, productId?: number, portIndex: number = 1): DetectedBoardInfo {
  const portLabel = `COM${portIndex + 2}`;

  if (vendorId !== undefined && productId !== undefined) {
    const key = `${vendorId.toString(16).padStart(4, "0").toLowerCase()}:${productId.toString(16).padStart(4, "0").toLowerCase()}`;
    const match = KNOWN_BOARDS_MAP[key];
    if (match) {
      return {
        company: match.company,
        model: match.model,
        mcu: match.mcu,
        vendorId,
        productId,
        portLabel,
        baudRate: match.baudRate,
        protocol: match.protocol,
      };
    }

    // Check by Vendor ID if specific Product ID is an uncatalogued variant
    const vidHex = vendorId.toString(16).padStart(4, "0").toLowerCase();
    if (vidHex === "2341") {
      return {
        company: "Arduino",
        model: "Arduino (Generic)",
        mcu: "ATmega328P",
        vendorId,
        productId,
        portLabel,
        baudRate: 115200,
        protocol: "stk500v1",
      };
    }
    if (vidHex === "2e8a") {
      return {
        company: "Raspberry Pi",
        model: "Raspberry Pi Pico",
        mcu: "RP2040",
        vendorId,
        productId,
        portLabel,
        baudRate: 115200,
        protocol: "uf2",
      };
    }
    if (vidHex === "303a") {
      return {
        company: "Espressif",
        model: "ESP32 Board",
        mcu: "ESP32",
        vendorId,
        productId,
        portLabel,
        baudRate: 921600,
        protocol: "esptool",
      };
    }
  }

  // Fallback: Default to Astronics Alpha if it can't find what board is connected!
  return {
    company: "Astronics",
    model: "Astronics Alpha",
    mcu: "ATmega328P",
    vendorId,
    productId,
    portLabel,
    baudRate: 115200,
    protocol: "stk500v1",
  };
}

// ─── Minimal Web Serial typings (the DOM lib does not ship them) ─────────────
export interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number; dataBits?: number; stopBits?: number; parity?: "none" | "even" | "odd"; bufferSize?: number }): Promise<void>;
  close(): Promise<void>;
  setSignals(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  getInfo(): { usbVendorId?: number | undefined; usbProductId?: number | undefined };
}

interface SerialLike {
  requestPort(): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
  addEventListener(type: "connect" | "disconnect", listener: (event: Event) => void): void;
}

export function getWebSerialCompatibility(): { supported: boolean; reason: string | null } {
  if (typeof window !== "undefined" && window.isSecureContext === false) {
    return {
      supported: false,
      reason: "Web Serial requires a secure context (HTTPS or localhost) in a Chromium browser.",
    };
  }
  if (typeof navigator === "undefined" || !("serial" in navigator)) {
    return {
      supported: false,
      reason: "Physical USB flashing requires a Chromium browser (Chrome, Edge, or Opera) over HTTPS or localhost.",
    };
  }
  return { supported: true, reason: null };
}

function getSerial(): SerialLike | null {
  if (!getWebSerialCompatibility().supported) return null;
  return (navigator as Navigator & { serial: SerialLike }).serial;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export type WebSerialHardwareListener = (state: {
  isSupported: boolean;
  unsupportedReason: string | null;
  isConnected: boolean;
  board: DetectedBoardInfo | null;
  flashStatus: HardwareFlashStatus;
  logs: string[];
}) => void;

/** Unique baud rates to try, board default first: Optiboot is 115200, legacy Nano bootloaders are 57600. */
export function candidateBaudRates(boardBaud: number): number[] {
  return Array.from(new Set([boardBaud, 115200, 57600].filter((b) => Number.isFinite(b) && b > 0)));
}

class WebSerialHardwareService {
  private static instance: WebSerialHardwareService;

  private activePort: SerialPortLike | null = null;
  private monitorReader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private monitorTask: Promise<void> | null = null;
  private isListening = false;
  private isFlashing = false;
  private detectedBoard: DetectedBoardInfo | null = null;
  private listeners = new Set<WebSerialHardwareListener>();

  private flashStatus: HardwareFlashStatus = { status: "idle", progress: 0, message: "Ready" };
  private logs: string[] = [];

  private constructor() {
    void this.initSerialListeners();
  }

  public static getInstance(): WebSerialHardwareService {
    if (!WebSerialHardwareService.instance) {
      WebSerialHardwareService.instance = new WebSerialHardwareService();
    }
    return WebSerialHardwareService.instance;
  }

  public isSupported(): boolean {
    return getWebSerialCompatibility().supported;
  }

  public getUnsupportedReason(): string | null {
    return getWebSerialCompatibility().reason;
  }

  public subscribe(listener: WebSerialHardwareListener): () => void {
    this.listeners.add(listener);
    this.emitState();
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitState(): void {
    const compat = getWebSerialCompatibility();
    const payload = {
      isSupported: compat.supported,
      unsupportedReason: compat.reason,
      isConnected: Boolean(this.activePort),
      board: this.detectedBoard,
      flashStatus: this.flashStatus,
      logs: this.logs,
    };
    this.listeners.forEach((fn) => fn(payload));
  }

  private appendLog(msg: string): void {
    const formatted = `[${new Date().toLocaleTimeString()}] ${msg}`;
    this.logs = [...this.logs.slice(-200), formatted];
    this.emitState();
  }

  private setStatus(status: HardwareFlashStatus["status"], progress: number, message: string): void {
    this.flashStatus = { status, progress, message };
    this.appendLog(`> ${message}`);
    this.emitState();
  }

  private async initSerialListeners(): Promise<void> {
    const serial = getSerial();
    if (!serial) return;
    try {
      const paired = await serial.getPorts();
      const first = paired[0];
      if (first) {
        const info = first.getInfo();
        this.detectedBoard = identifyBoardFromPort(info.usbVendorId, info.usbProductId, 1);
        this.emitState();
      }
      serial.addEventListener("connect", (event) => {
        const target = event.target as Partial<SerialPortLike> | null;
        const info = target?.getInfo?.() ?? {};
        this.detectedBoard = identifyBoardFromPort(info.usbVendorId, info.usbProductId, 1);
        this.appendLog(`Hardware board plugged in: ${this.detectedBoard.company} ${this.detectedBoard.model} on ${this.detectedBoard.portLabel}`);
        this.emitState();
      });
      serial.addEventListener("disconnect", () => {
        this.appendLog("Hardware board disconnected from USB port.");
        void this.disconnect();
      });
    } catch {
      // Background permission lookups may legitimately fail; the user can still connect manually.
    }
  }

  /** Prompts for a port and starts the serial monitor (awaited, so nothing races the flasher). */
  public async requestAndConnect(): Promise<DetectedBoardInfo | null> {
    const serial = getSerial();
    if (!serial) {
      throw new Error("Web Serial API is not supported in this browser. Please use Google Chrome, Microsoft Edge, or another Chromium-based browser.");
    }
    try {
      const port = await serial.requestPort();
      this.activePort = port;
      const info = port.getInfo();
      this.detectedBoard = identifyBoardFromPort(info.usbVendorId, info.usbProductId, 1);
      this.setStatus("idle", 0, `Connected to ${this.detectedBoard.company} ${this.detectedBoard.model} (${this.detectedBoard.portLabel})`);
      await this.startSerialMonitoring();
      return this.detectedBoard;
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotFoundError" || name === "AbortError") return null; // user dismissed the prompt
      this.setStatus("error", 0, `Connection failed: ${errorMessage(err)}`);
      throw err;
    }
  }

  public async disconnect(): Promise<void> {
    await this.stopSerialMonitoring();
    const port = this.activePort;
    this.activePort = null;
    if (port) {
      try {
        await port.close();
      } catch {
        // Already closed or unplugged.
      }
    }
    this.detectedBoard = null;
    this.setStatus("idle", 0, "Hardware board disconnected.");
  }

  // ─── Serial monitor ────────────────────────────────────────────────────────
  private async startSerialMonitoring(): Promise<void> {
    const port = this.activePort;
    if (!port || this.isListening || this.isFlashing) return;
    try {
      if (!port.readable) {
        await port.open({ baudRate: this.detectedBoard?.baudRate || 115200 });
      }
      if (!port.readable) throw new Error("port opened without a readable stream");
      const reader = port.readable.getReader();
      this.monitorReader = reader;
      this.isListening = true;
      const decoder = new TextDecoder();
      this.monitorTask = (async () => {
        try {
          while (this.isListening) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) {
              window.dispatchEvent(new CustomEvent("astronia:hardware-serial-data", { detail: decoder.decode(value, { stream: true }) }));
            }
          }
        } catch {
          // Reader cancelled or device unplugged: the loop simply ends.
        }
      })();
    } catch (err) {
      this.isListening = false;
      this.appendLog(`[UART] Serial monitor setup: ${errorMessage(err)}`);
    }
  }

  /** Cancels the monitor reader, waits for its loop to finish and releases the lock. */
  private async stopSerialMonitoring(): Promise<void> {
    this.isListening = false;
    const reader = this.monitorReader;
    const task = this.monitorTask;
    this.monitorReader = null;
    this.monitorTask = null;
    if (reader) {
      try {
        await reader.cancel();
      } catch {
        // Stream already errored/closed.
      }
    }
    if (task) await task;
    if (reader) {
      try {
        reader.releaseLock();
      } catch {
        // Already released.
      }
    }
  }

  public async sendSerialText(text: string): Promise<void> {
    const port = this.activePort;
    if (!port) throw new Error("No physical board connected.");
    if (this.isFlashing) throw new Error("The board is being flashed; wait for the upload to finish before sending serial data.");
    const writable = port.writable;
    if (!writable) throw new Error("The serial port is not open for writing.");
    const writer = writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(text.endsWith("\n") ? text : `${text}\n`));
    } catch (err) {
      this.appendLog(`[UART Send Error] ${errorMessage(err)}`);
    } finally {
      writer.releaseLock();
    }
  }

  // ─── Flashing ──────────────────────────────────────────────────────────────

  /** Compiles with the arduino-cli service, then flashes the resulting Intel HEX. */
  public async flashSketchToHardware(code: string, fileName: string = "sketch.ino"): Promise<boolean> {
    if (this.isFlashing) {
      this.setStatus("error", 0, "A flash operation is already in progress.");
      return false;
    }
    this.setStatus("connecting", 5, "Compiling sketch for arduino:avr:uno via the AVR compiler service...");
    let hex: string;
    try {
      const out = await compileSketchToHex(code, fileName);
      hex = out.hex;
      out.log.forEach((line) => this.appendLog(`[arduino-cli] ${line}`));
    } catch (err) {
      const log = err instanceof Error && "log" in err && Array.isArray((err as { log: unknown }).log) ? ((err as { log: string[] }).log) : [];
      log.forEach((line) => this.appendLog(`[arduino-cli] ${line}`));
      this.setStatus("error", 0, `Compilation failed: ${errorMessage(err)}`);
      return false;
    }
    return this.flashHexToHardware(hex, true);
  }

  /** Flashes an Intel HEX image to the connected ATmega328P bootloader. Returns false and reports the exact error on any failure. */
  public async flashHexToHardware(intelHex: string, verifyFlash: boolean = true): Promise<boolean> {
    if (this.isFlashing) {
      this.setStatus("error", 0, "A flash operation is already in progress.");
      return false;
    }

    let parsed: ReturnType<typeof parseIntelHex>;
    try {
      parsed = parseIntelHex(intelHex);
    } catch (err) {
      this.setStatus("error", 0, `Invalid firmware image: ${errorMessage(err)}`);
      return false;
    }

    if (!this.activePort) {
      this.setStatus("connecting", 10, "Prompting for hardware port connection...");
      try {
        const connected = await this.requestAndConnect();
        if (!connected || !this.activePort) {
          this.setStatus("error", 0, "Flashing cancelled: no physical hardware port selected.");
          return false;
        }
      } catch {
        return false; // requestAndConnect already reported the reason
      }
    }

    const port = this.activePort;
    if (!port) return false;
    const board = this.detectedBoard ?? identifyBoardFromPort();
    if (board.protocol !== "stk500v1" || !board.mcu.toUpperCase().startsWith("ATMEGA328P")) {
      this.setStatus("error", 0, `Flashing ${board.company} ${board.model} (${board.mcu}, ${board.protocol}) is not supported. Only STK500v1 ATmega328P boards can be flashed.`);
      return false;
    }

    this.isFlashing = true;
    let buffer: SerialByteBuffer | null = null;
    let writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
    try {
      // 1. Quiesce the monitor and fully close the port so we own both streams.
      this.setStatus("connecting", 15, "Stopping serial monitor and releasing the port...");
      await this.stopSerialMonitoring();
      if (port.readable || port.writable) {
        await port.close();
      }

      // 2. Find a baud rate at which the bootloader answers STK_GET_SYNC.
      const bauds = candidateBaudRates(board.baudRate);
      let programmer: Stk500v1Programmer | null = null;
      const syncFailures: string[] = [];

      for (const baud of bauds) {
        this.setStatus("syncing", 25, `Opening ${board.portLabel} at ${baud} baud...`);
        await port.open({ baudRate: baud, dataBits: 8, stopBits: 1, parity: "none", bufferSize: 4096 });
        if (!port.readable || !port.writable) throw new Error("port opened without readable/writable streams");
        buffer = new SerialByteBuffer(port.readable);
        writer = port.writable.getWriter();
        const activeBuffer = buffer;
        const activeWriter = writer;

        this.setStatus("syncing", 35, "Pulsing DTR/RTS to reset the MCU into its bootloader...");
        try {
          await port.setSignals({ dataTerminalReady: false, requestToSend: false });
          await sleep(80);
          await port.setSignals({ dataTerminalReady: true, requestToSend: true });
          await sleep(220);
        } catch (err) {
          this.appendLog(`[flash] DTR/RTS toggle failed (${errorMessage(err)}); trying bootloader sync anyway.`);
        }
        activeBuffer.clear();

        const candidate = new Stk500v1Programmer({
          write: (bytes) => activeWriter.write(bytes),
          read: (length, timeoutMs) => activeBuffer.read(length, timeoutMs),
          clear: () => activeBuffer.clear(),
        });
        this.setStatus("syncing", 45, `Sending STK_GET_SYNC (0x30 0x20) at ${baud} baud...`);
        try {
          const attempt = await candidate.sync();
          this.appendLog(`[flash] Bootloader in sync at ${baud} baud (attempt ${attempt}).`);
          programmer = candidate;
          break;
        } catch (err) {
          syncFailures.push(`${baud} baud: ${errorMessage(err)}`);
          await this.releaseFlashStreams(buffer, writer);
          buffer = null;
          writer = null;
          await port.close();
        }
      }

      if (!programmer) {
        throw new Error(`No STK500v1 bootloader answered at ${bauds.join(" / ")} baud. ${syncFailures.join(" | ")}`);
      }

      // 3. Program and verify.
      const totalPages = parsed.pages.length;
      this.setStatus("erasing", 55, `Entering programming mode; image is ${parsed.dataBytes} bytes in ${totalPages} pages...`);
      await programmer.upload(parsed.pages, {
        verify: verifyFlash,
        onProgress: (phase, done, total) => {
          if (phase === "signature" && done === 1) this.setStatus("flashing", 62, "Device signature 0x1e 0x95 0x0f (ATmega328P) confirmed.");
          if (phase === "write") {
            const pct = Math.round(65 + (done / total) * 20);
            if (done === total || done % 8 === 0) this.setStatus("flashing", pct, `Writing flash: page ${done} / ${total}`);
          }
          if (phase === "verify") {
            const pct = Math.round(85 + (done / total) * 12);
            if (done === total || done % 8 === 0) this.setStatus("verifying", pct, `Verifying flash: page ${done} / ${total}`);
          }
        },
      });

      this.setStatus("done", 100, `Firmware flashed${verifyFlash ? " and verified" : ""} on ${board.model} (${board.portLabel}): ${parsed.dataBytes} bytes.`);
      return true;
    } catch (err) {
      this.setStatus("error", 0, `Hardware upload failed: ${errorMessage(err)}`);
      return false;
    } finally {
      await this.releaseFlashStreams(buffer, writer);
      try {
        await port.close();
      } catch {
        // Not open, or the device disappeared.
      }
      this.isFlashing = false;
      await sleep(300); // let the freshly flashed sketch boot before re-arming the monitor
      if (this.activePort === port) {
        await this.startSerialMonitoring();
      }
    }
  }

  private async releaseFlashStreams(buffer: SerialByteBuffer | null, writer: WritableStreamDefaultWriter<Uint8Array> | null): Promise<void> {
    if (writer) {
      try {
        writer.releaseLock();
      } catch {
        // Already released.
      }
    }
    if (buffer) await buffer.close();
  }

  public isConnected(): boolean {
    return Boolean(this.activePort);
  }

  public getFlashStatus(): HardwareFlashStatus {
    return this.flashStatus;
  }

  public getBoard(): DetectedBoardInfo | null {
    return this.detectedBoard;
  }

  public setBoardOverride(board: DetectedBoardInfo): void {
    this.detectedBoard = board;
    this.emitState();
  }
}

export const webSerialHardware = WebSerialHardwareService.getInstance();
