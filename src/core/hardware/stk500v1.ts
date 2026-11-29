/**
 * Strict STK500v1 programmer (Optiboot / legacy ATmega328P bootloaders).
 *
 * Every command is framed `[cmd, ...args, 0x20]` and must be answered with
 * `0x14 (INSYNC) [data...] 0x10 (OK)`. Anything else aborts with an exact
 * diagnostic; nothing is retried silently or reported as success.
 */

import type { HexPage } from "./intelHex";
import { SerialTimeoutError } from "./serialByteBuffer";

export const STK = {
  OK: 0x10,
  FAILED: 0x11,
  UNKNOWN: 0x12,
  INSYNC: 0x14,
  NOSYNC: 0x15,
  CRC_EOP: 0x20,
  GET_SYNC: 0x30,
  ENTER_PROGMODE: 0x50,
  LEAVE_PROGMODE: 0x51,
  LOAD_ADDRESS: 0x55,
  PROG_PAGE: 0x64,
  READ_PAGE: 0x74,
  READ_SIGN: 0x75,
} as const;

export const FLASH_MEMTYPE = 0x46; // 'F'
export const ATMEGA328P_SIGNATURE: readonly number[] = [0x1e, 0x95, 0x0f];
/** Usable application flash on an Optiboot ATmega328P (32 KB minus 512 B bootloader). */
export const ATMEGA328P_APP_FLASH_BYTES = 32256;

export class Stk500Error extends Error {
  public readonly step: string;

  constructor(step: string, message: string) {
    super(`STK500v1 ${step}: ${message}`);
    this.name = "Stk500Error";
    this.step = step;
  }
}

export interface StkTransport {
  write(bytes: Uint8Array): Promise<void>;
  read(length: number, timeoutMs: number): Promise<Uint8Array>;
  /** Drops any bytes received but not yet consumed. */
  clear(): void;
}

export type StkProgress = (phase: "sync" | "signature" | "write" | "verify" | "finish", done: number, total: number) => void;

const hex = (bytes: ArrayLike<number>): string =>
  Array.from(bytes, (b) => `0x${b.toString(16).padStart(2, "0")}`).join(" ") || "(none)";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Stk500v1Programmer {
  private readonly transport: StkTransport;

  constructor(transport: StkTransport) {
    this.transport = transport;
  }

  /** Sends one framed command and returns the payload between INSYNC and OK. */
  private async command(step: string, frame: number[], responseBytes: number, timeoutMs: number): Promise<Uint8Array> {
    await this.transport.write(Uint8Array.from(frame));

    // The first byte alone decides whether the bootloader accepted the frame (INSYNC) or not (NOSYNC etc.).
    let first: Uint8Array;
    try {
      first = await this.transport.read(1, timeoutMs);
    } catch (err) {
      if (err instanceof SerialTimeoutError) {
        throw new Stk500Error(
          step,
          `no reply within ${timeoutMs} ms (expected INSYNC 0x14). The bootloader stopped answering; re-plug the board and try again.`
        );
      }
      throw err;
    }
    if (first[0] !== STK.INSYNC) {
      const code = (first[0] ?? 0).toString(16).padStart(2, "0");
      const hint = first[0] === STK.NOSYNC ? " (bootloader reported NOSYNC: the command frame was not accepted)" : "";
      this.transport.clear();
      throw new Stk500Error(step, `expected INSYNC 0x14 but received 0x${code}${hint}.`);
    }

    let rest: Uint8Array;
    try {
      rest = await this.transport.read(responseBytes + 1, timeoutMs);
    } catch (err) {
      if (err instanceof SerialTimeoutError) {
        throw new Stk500Error(
          step,
          `no complete reply within ${timeoutMs} ms: INSYNC arrived but only ${err.received} of ${responseBytes + 1} following byte(s) did.`
        );
      }
      throw err;
    }
    const last = rest[rest.length - 1];
    if (last !== STK.OK) {
      const hint = last === STK.FAILED ? " (bootloader reported FAILED)" : "";
      throw new Stk500Error(step, `expected OK 0x10 after the reply but received 0x${(last ?? 0).toString(16).padStart(2, "0")}${hint}.`);
    }
    return rest.subarray(0, rest.length - 1);
  }

  /** STK_GET_SYNC until the bootloader answers 0x14 0x10. Returns the attempt number that succeeded. */
  public async sync(attempts = 8, perAttemptTimeoutMs = 250): Promise<number> {
    let lastSeen = "no bytes received";
    for (let attempt = 1; attempt <= attempts; attempt++) {
      this.transport.clear();
      await this.transport.write(Uint8Array.from([STK.GET_SYNC, STK.CRC_EOP]));
      try {
        const reply = await this.transport.read(2, perAttemptTimeoutMs);
        if (reply[0] === STK.INSYNC && reply[1] === STK.OK) {
          await sleep(10);
          this.transport.clear(); // some bootloaders answer a burst of syncs
          return attempt;
        }
        lastSeen = hex(reply);
      } catch (err) {
        if (!(err instanceof SerialTimeoutError)) throw err;
        lastSeen = err.received > 0 ? `${err.received} stray byte(s)` : "no bytes received";
      }
    }
    throw new Stk500Error(
      "STK_GET_SYNC (0x30 0x20)",
      `bootloader did not answer 0x14 0x10 after ${attempts} attempts (${lastSeen}).`
    );
  }

  public async enterProgrammingMode(): Promise<void> {
    await this.command("STK_ENTER_PROGMODE (0x50)", [STK.ENTER_PROGMODE, STK.CRC_EOP], 0, 500);
  }

  public async readSignature(): Promise<number[]> {
    const sig = await this.command("STK_READ_SIGN (0x75)", [STK.READ_SIGN, STK.CRC_EOP], 3, 500);
    return Array.from(sig);
  }

  /** `byteOffset` is converted to the 16-bit word address STK500 expects, little-endian. */
  public async loadAddress(byteOffset: number): Promise<void> {
    if (byteOffset < 0 || byteOffset % 2 !== 0 || byteOffset >> 1 > 0xffff) {
      throw new Stk500Error("STK_LOAD_ADDRESS (0x55)", `byte offset ${byteOffset} cannot be expressed as a 16-bit word address.`);
    }
    const word = byteOffset >> 1;
    await this.command(`STK_LOAD_ADDRESS (0x55) @ byte 0x${byteOffset.toString(16)}`, [STK.LOAD_ADDRESS, word & 0xff, (word >> 8) & 0xff, STK.CRC_EOP], 0, 500);
  }

  public async programPage(data: Uint8Array): Promise<void> {
    const size = data.length;
    const frame = [STK.PROG_PAGE, (size >> 8) & 0xff, size & 0xff, FLASH_MEMTYPE, ...data, STK.CRC_EOP];
    await this.command("STK_PROG_PAGE (0x64)", frame, 0, 1000);
  }

  public async readPage(size: number): Promise<Uint8Array> {
    const frame = [STK.READ_PAGE, (size >> 8) & 0xff, size & 0xff, FLASH_MEMTYPE, STK.CRC_EOP];
    return this.command("STK_READ_PAGE (0x74)", frame, size, 1000);
  }

  public async leaveProgrammingMode(): Promise<void> {
    await this.command("STK_LEAVE_PROGMODE (0x51)", [STK.LEAVE_PROGMODE, STK.CRC_EOP], 0, 500);
  }

  /**
   * Full upload: enter progmode, check signature, write every page, optionally read
   * each page back and compare, leave progmode. Call `sync()` first.
   */
  public async upload(pages: HexPage[], options: { verify: boolean; onProgress?: StkProgress }): Promise<void> {
    const report = options.onProgress ?? (() => {});
    const lastPage = pages[pages.length - 1];
    if (!lastPage) throw new Stk500Error("upload", "there are no flash pages to write.");
    const endOffset = lastPage.byteOffset + lastPage.data.length;
    if (endOffset > ATMEGA328P_APP_FLASH_BYTES) {
      throw new Stk500Error(
        "upload",
        `image ends at byte ${endOffset} but only ${ATMEGA328P_APP_FLASH_BYTES} bytes of application flash exist ` +
          `(the top 512 bytes hold the bootloader). Reduce the sketch size.`
      );
    }

    await this.enterProgrammingMode();

    report("signature", 0, 1);
    const sig = await this.readSignature();
    if (sig.length !== 3 || sig.some((b, i) => b !== ATMEGA328P_SIGNATURE[i])) {
      throw new Stk500Error(
        "STK_READ_SIGN (0x75)",
        `device signature is ${hex(sig)} but ATmega328P is ${hex(ATMEGA328P_SIGNATURE)}. ` +
          `This is a different chip; refusing to write flash.`
      );
    }
    report("signature", 1, 1);

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]!;
      await this.loadAddress(page.byteOffset);
      await this.programPage(page.data);
      report("write", i + 1, pages.length);
    }

    if (options.verify) {
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i]!;
        await this.loadAddress(page.byteOffset);
        const readBack = await this.readPage(page.data.length);
        for (let b = 0; b < page.data.length; b++) {
          if (readBack[b] !== page.data[b]) {
            const addr = page.byteOffset + b;
            throw new Stk500Error(
              "verify (STK_READ_PAGE 0x74)",
              `flash mismatch at byte 0x${addr.toString(16).padStart(4, "0")}: wrote 0x${page.data[b]!.toString(16).padStart(2, "0")}, ` +
                `read back 0x${(readBack[b] ?? 0).toString(16).padStart(2, "0")} (page ${i + 1}/${pages.length}).`
            );
          }
        }
        report("verify", i + 1, pages.length);
      }
    }

    await this.leaveProgrammingMode();
    report("finish", 1, 1);
  }
}
