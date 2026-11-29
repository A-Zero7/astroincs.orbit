/**
 * Intel HEX parser for AVR flash images.
 *
 * Record layout: `:LLAAAATTDD...CC`
 *   LL   byte count        AAAA 16-bit offset      TT record type
 *   DD   data bytes        CC   two's-complement checksum of every preceding byte
 *
 * Supported record types: 00 (data), 01 (EOF), 02 (extended segment address),
 * 04 (extended linear address). Types 03 and 05 (start addresses) are validated
 * for checksum and then ignored, because they do not affect flash contents.
 */

export const ATMEGA328P_PAGE_SIZE = 128;
/** Usable application flash on Optiboot ATmega328P (32 KB minus 512 B bootloader). */
export const ATMEGA328P_BOOTLOADER_BOUNDARY = 32256;

export class IntelHexError extends Error {
  public readonly line: number;

  constructor(line: number, message: string) {
    super(line > 0 ? `Intel HEX line ${line}: ${message}` : `Intel HEX: ${message}`);
    this.name = "IntelHexError";
    this.line = line;
  }
}

export interface HexPage {
  /** Byte offset of this page in flash (always a multiple of the page size). */
  byteOffset: number;
  /** Exactly `pageSize` bytes; unused bytes are 0xFF (erased flash). */
  data: Uint8Array;
}

export interface ParsedIntelHex {
  pageSize: number;
  /** Lowest byte address that contains program data. */
  startAddress: number;
  /** One past the highest byte address that contains program data. */
  endAddress: number;
  /** Number of program bytes actually described by data records. */
  dataBytes: number;
  /** Page-aligned image beginning at `pageBase`, padded with 0xFF. */
  image: Uint8Array;
  /** Byte address of image[0] (page aligned). */
  pageBase: number;
  pages: HexPage[];
}

function hexByte(text: string, index: number, line: number): number {
  const pair = text.slice(index, index + 2);
  if (pair.length !== 2 || !/^[0-9a-fA-F]{2}$/.test(pair)) {
    throw new IntelHexError(line, `invalid hexadecimal digits "${pair}" at column ${index + 1}`);
  }
  return parseInt(pair, 16);
}

export function parseIntelHex(
  intelHex: string,
  pageSize: number = ATMEGA328P_PAGE_SIZE,
  maxFlashBytes: number = ATMEGA328P_BOOTLOADER_BOUNDARY
): ParsedIntelHex {
  if (!Number.isInteger(pageSize) || pageSize <= 0) {
    throw new IntelHexError(0, `invalid page size ${pageSize}`);
  }

  const segments: Array<{ address: number; bytes: number[] }> = [];
  let upperBase = 0; // set by record types 02 / 04
  let sawEof = false;
  let dataBytes = 0;

  const lines = intelHex.split(/\r\n|\n|\r/);
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const text = (lines[i] ?? "").trim();
    if (text === "") continue;

    if (sawEof) {
      throw new IntelHexError(lineNo, "data found after the end-of-file record (:00000001FF)");
    }
    if (text[0] !== ":") {
      throw new IntelHexError(lineNo, 'record must start with ":"');
    }
    const body = text.slice(1);
    if (body.length < 10 || body.length % 2 !== 0) {
      throw new IntelHexError(lineNo, "record is truncated or has an odd number of hex digits");
    }

    const count = hexByte(body, 0, lineNo);
    const offset = (hexByte(body, 2, lineNo) << 8) | hexByte(body, 4, lineNo);
    const type = hexByte(body, 6, lineNo);
    const expectedLength = (4 + count + 1) * 2;
    if (body.length !== expectedLength) {
      throw new IntelHexError(
        lineNo,
        `byte count ${count} implies ${expectedLength / 2} bytes but the record holds ${body.length / 2}`
      );
    }

    const data: number[] = [];
    let sum = count + (offset >> 8) + (offset & 0xff) + type;
    for (let b = 0; b < count; b++) {
      const value = hexByte(body, 8 + b * 2, lineNo);
      data.push(value);
      sum += value;
    }
    const checksum = hexByte(body, 8 + count * 2, lineNo);
    const expectedChecksum = (0x100 - (sum & 0xff)) & 0xff;
    if (checksum !== expectedChecksum) {
      throw new IntelHexError(
        lineNo,
        `checksum mismatch: record says 0x${checksum.toString(16).padStart(2, "0")}, ` +
          `computed 0x${expectedChecksum.toString(16).padStart(2, "0")}`
      );
    }

    switch (type) {
      case 0x00: {
        const address = upperBase + offset;
        if (address + count > maxFlashBytes) {
          throw new IntelHexError(
            lineNo,
            `address range 0x${address.toString(16)}..0x${(address + count).toString(16)} exceeds the ATmega328P bootloader boundary (${maxFlashBytes} bytes)`
          );
        }
        if (count > 0) {
          segments.push({ address, bytes: data });
          dataBytes += count;
        }
        break;
      }
      case 0x01:
        if (count !== 0) throw new IntelHexError(lineNo, "end-of-file record must have a byte count of 0");
        sawEof = true;
        break;
      case 0x02:
        if (count !== 2) throw new IntelHexError(lineNo, "extended segment address record must carry 2 data bytes");
        upperBase = (((data[0] ?? 0) << 8) | (data[1] ?? 0)) * 16;
        break;
      case 0x04:
        if (count !== 2) throw new IntelHexError(lineNo, "extended linear address record must carry 2 data bytes");
        upperBase = (((data[0] ?? 0) << 8) | (data[1] ?? 0)) * 0x10000;
        break;
      case 0x03:
      case 0x05:
        break; // start address records: irrelevant for flash contents
      default:
        throw new IntelHexError(lineNo, `unsupported record type 0x${type.toString(16).padStart(2, "0")}`);
    }
  }

  if (!sawEof) {
    throw new IntelHexError(0, "missing end-of-file record (:00000001FF); the file looks truncated");
  }
  if (segments.length === 0) {
    throw new IntelHexError(0, "file contains no program data");
  }

  let startAddress = Number.POSITIVE_INFINITY;
  let endAddress = 0;
  for (const seg of segments) {
    startAddress = Math.min(startAddress, seg.address);
    endAddress = Math.max(endAddress, seg.address + seg.bytes.length);
  }

  const pageBase = Math.floor(startAddress / pageSize) * pageSize;
  const pageEnd = Math.ceil(endAddress / pageSize) * pageSize;
  if (pageEnd > maxFlashBytes) {
    throw new IntelHexError(
      0,
      `padded image ends at byte ${pageEnd}, exceeding ATmega328P bootloader boundary (${maxFlashBytes} bytes)`
    );
  }

  const image = new Uint8Array(pageEnd - pageBase).fill(0xff);
  for (const seg of segments) {
    image.set(seg.bytes, seg.address - pageBase);
  }

  const pages: HexPage[] = [];
  for (let off = 0; off < image.length; off += pageSize) {
    pages.push({ byteOffset: pageBase + off, data: image.slice(off, off + pageSize) });
  }

  return { pageSize, startAddress, endAddress, dataBytes, image, pageBase, pages };
}
