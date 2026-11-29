import { describe, expect, it } from "vitest";
import { ATMEGA328P_BOOTLOADER_BOUNDARY, IntelHexError, parseIntelHex } from "../core/hardware/intelHex";

/** Builds a valid record with the correct checksum. */
function record(type: number, address: number, data: number[] = []): string {
  const bytes = [data.length, (address >> 8) & 0xff, address & 0xff, type, ...data];
  const sum = bytes.reduce((a, b) => a + b, 0);
  const checksum = (0x100 - (sum & 0xff)) & 0xff;
  return ":" + [...bytes, checksum].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}
const EOF_RECORD = ":00000001FF";

describe("parseIntelHex", () => {
  it("parses data records and reports the covered address range", () => {
    const hex = [record(0, 0x0000, [1, 2, 3, 4]), record(0, 0x0004, [5, 6]), EOF_RECORD].join("\n");
    const parsed = parseIntelHex(hex);
    expect(parsed.startAddress).toBe(0);
    expect(parsed.endAddress).toBe(6);
    expect(parsed.dataBytes).toBe(6);
    expect(Array.from(parsed.image.slice(0, 6))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("pads to a 128-byte page boundary with 0xFF and aligns every page", () => {
    const parsed = parseIntelHex([record(0, 0, [0xaa, 0xbb]), record(0, 0x0090, [0xcc]), EOF_RECORD].join("\r\n"));
    expect(parsed.image.length % 128).toBe(0);
    expect(parsed.pages).toHaveLength(2);
    expect(parsed.pages.map((p) => p.byteOffset)).toEqual([0, 128]);
    expect(parsed.pages.every((p) => p.data.length === 128)).toBe(true);
    expect(parsed.pages[0]!.data[2]).toBe(0xff); // erased flash padding
    expect(parsed.pages[0]!.data[127]).toBe(0xff);
    expect(parsed.pages[1]!.data[0x90 - 128]).toBe(0xcc);
    expect(parsed.pages[1]!.data[0]).toBe(0xff); // gap filled with 0xFF
  });

  it("starts the page list at the page containing the lowest address", () => {
    const parsed = parseIntelHex([record(0, 0x0100, [1]), EOF_RECORD].join("\n"));
    expect(parsed.pageBase).toBe(256);
    expect(parsed.pages[0]!.byteOffset).toBe(256);
  });

  it("honours extended segment (02) and extended linear (04) address records", () => {
    const seg = parseIntelHex([record(2, 0, [0x00, 0x10]), record(0, 0x0000, [7]), EOF_RECORD].join("\n"));
    expect(seg.startAddress).toBe(0x100); // 0x0010 << 4
    const lin = parseIntelHex([record(4, 0, [0x00, 0x00]), record(0, 0x0002, [9]), EOF_RECORD].join("\n"));
    expect(lin.startAddress).toBe(2);
  });

  it("rejects a bad checksum and names the line", () => {
    const good = record(0, 0, [1, 2, 3]);
    const bad = good.slice(0, -2) + (good.endsWith("00") ? "01" : "00");
    expect(() => parseIntelHex([bad, EOF_RECORD].join("\n"))).toThrow(/line 1.*checksum mismatch/);
    expect(() => parseIntelHex([record(0, 0, [1]), bad, EOF_RECORD].join("\n"))).toThrow(IntelHexError);
  });

  it("rejects truncated files, bad framing, bad digits and unknown record types", () => {
    expect(() => parseIntelHex(record(0, 0, [1]))).toThrow(/missing end-of-file/);
    expect(() => parseIntelHex("00000001FF")).toThrow(/must start with ":"/);
    expect(() => parseIntelHex([":0400000001020304", EOF_RECORD].join("\n"))).toThrow(/truncated|byte count/);
    expect(() => parseIntelHex([":0200000ZXX", EOF_RECORD].join("\n"))).toThrow(IntelHexError);
    expect(() => parseIntelHex([record(0x07, 0, []), EOF_RECORD].join("\n"))).toThrow(/unsupported record type 0x07/);
    expect(() => parseIntelHex([EOF_RECORD, record(0, 0, [1])].join("\n"))).toThrow(/after the end-of-file/);
    expect(() => parseIntelHex(EOF_RECORD)).toThrow(/no program data/);
  });

  it("rejects images exceeding the ATmega328P bootloader boundary (32256 bytes)", () => {
    const overLimit = [record(0, ATMEGA328P_BOOTLOADER_BOUNDARY, [0x01]), EOF_RECORD].join("\n");
    expect(() => parseIntelHex(overLimit)).toThrow(/bootloader boundary \(32256 bytes\)/);
  });
});
