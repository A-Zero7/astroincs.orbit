/**
 * Authentic TM1637 / 3642BH 4-Digit 7-Segment Display Font & Encoder.
 * Segment bit order matches Avishorp TM1637Display & Grove TM1637 conventions:
 *   bit 0 (0x01) = A (top)
 *   bit 1 (0x02) = B (top-right)
 *   bit 2 (0x04) = C (bottom-right)
 *   bit 3 (0x08) = D (bottom)
 *   bit 4 (0x10) = E (bottom-left)
 *   bit 5 (0x20) = F (top-left)
 *   bit 6 (0x40) = G (middle)
 *   bit 7 (0x80) = DP / Colon on digit index 1 (second digit)
 */

export interface Tm1637DisplayData {
  segments: [number, number, number, number];
  colon: boolean;
  brightness: number; // 0..7
  text: string;
}

export const TM1637_CHAR_SEGMENTS: Record<string, number> = {
  "0": 0x3f,
  "1": 0x06,
  "2": 0x5b,
  "3": 0x4f,
  "4": 0x66,
  "5": 0x6d,
  "6": 0x7d,
  "7": 0x07,
  "8": 0x7f,
  "9": 0x6f,
  A: 0x77,
  a: 0x5f,
  B: 0x7c,
  b: 0x7c,
  C: 0x39,
  c: 0x58,
  D: 0x5e,
  d: 0x5e,
  E: 0x79,
  e: 0x79,
  F: 0x71,
  f: 0x71,
  G: 0x3d,
  g: 0x6f,
  H: 0x76,
  h: 0x74,
  I: 0x06,
  i: 0x04,
  J: 0x1e,
  j: 0x0e,
  K: 0x75,
  k: 0x75,
  L: 0x38,
  l: 0x30,
  M: 0x37,
  m: 0x54,
  N: 0x54,
  n: 0x54,
  O: 0x3f,
  o: 0x5c,
  P: 0x73,
  p: 0x73,
  Q: 0x67,
  q: 0x67,
  R: 0x50,
  r: 0x50,
  S: 0x6d,
  s: 0x6d,
  T: 0x78,
  t: 0x78,
  U: 0x3e,
  u: 0x1c,
  V: 0x3e,
  v: 0x1c,
  W: 0x2a,
  w: 0x2a,
  X: 0x76,
  x: 0x76,
  Y: 0x6e,
  y: 0x6e,
  Z: 0x5b,
  z: 0x5b,
  "-": 0x40,
  "_": 0x08,
  "=": 0x48,
  "*": 0x63, // degree symbol
  "°": 0x63,
  " ": 0x00,
};

const REVERSE_SEG_MAP: Map<number, string> = (() => {
  const m = new Map<number, string>();
  const preferredOrder = "0123456789AbCdEFGHJLnoPrStUy-_=* ";
  for (const ch of preferredOrder) {
    const mask = TM1637_CHAR_SEGMENTS[ch];
    if (mask !== undefined && !m.has(mask)) {
      m.set(mask, ch);
    }
  }
  return m;
})();

/**
 * Encodes an ASCII clock/alphanumeric string (e.g. "12:45", "1234", "PLAY", "24*C")
 * into 4 TM1637 7-segment digit masks and colon state.
 */
export function encodeTm1637Text(
  rawText: string,
  colonOverride?: boolean,
  brightness = 7
): Tm1637DisplayData {
  const clean = (rawText ?? "").replace(/\r?\n/g, "");
  const hasColonChar = clean.includes(":");
  const stripped = clean.replace(/:/g, "");
  const padded = stripped.slice(0, 4).padStart(stripped.length < 4 && /^\d+$/.test(stripped) ? 0 : 0);

  const chars: string[] = [];
  if (padded.length >= 4) {
    chars.push(padded[0]!, padded[1]!, padded[2]!, padded[3]!);
  } else {
    // Left-pad spaces for right-aligned short values like numbers, or keep centered
    const leftSpaces = 4 - padded.length;
    for (let i = 0; i < leftSpaces; i++) chars.push(" ");
    for (let i = 0; i < padded.length; i++) chars.push(padded[i]!);
  }

  const segments: [number, number, number, number] = [
    TM1637_CHAR_SEGMENTS[chars[0]!] ?? 0,
    TM1637_CHAR_SEGMENTS[chars[1]!] ?? 0,
    TM1637_CHAR_SEGMENTS[chars[2]!] ?? 0,
    TM1637_CHAR_SEGMENTS[chars[3]!] ?? 0,
  ];
  const colon = colonOverride !== undefined ? colonOverride : hasColonChar;

  return {
    segments,
    colon,
    brightness: Math.max(0, Math.min(7, Math.round(brightness))),
    text: formatTm1637Text(segments, colon),
  };
}

export function formatTm1637Text(
  segments: readonly [number, number, number, number],
  colon: boolean
): string {
  const d0 = REVERSE_SEG_MAP.get(segments[0] & 0x7f) ?? "?";
  const d1 = REVERSE_SEG_MAP.get(segments[1] & 0x7f) ?? "?";
  const d2 = REVERSE_SEG_MAP.get(segments[2] & 0x7f) ?? "?";
  const d3 = REVERSE_SEG_MAP.get(segments[3] & 0x7f) ?? "?";
  return colon ? `${d0}${d1}:${d2}${d3}` : `${d0}${d1}${d2}${d3}`;
}

/**
 * Formats an integer/hex value into 4 TM1637 7-segment digit bitmasks matching
 * Avishorp TM1637Display::showNumberDec / showNumberDecEx / showNumberHexEx.
 */
export function encodeTm1637Number(
  value: number,
  options: {
    base?: 10 | 16;
    leadingZero?: boolean;
    length?: number;
    pos?: number;
    dotsMask?: number;
    brightness?: number;
    prevSegments?: readonly [number, number, number, number];
  } = {}
): Tm1637DisplayData {
  const base = options.base ?? 10;
  const leadingZero = options.leadingZero ?? false;
  const length = Math.max(1, Math.min(4, options.length ?? 4));
  const pos = Math.max(0, Math.min(3, options.pos ?? 0));
  const dotsMask = options.dotsMask ?? 0;

  const segments: [number, number, number, number] = options.prevSegments
    ? [options.prevSegments[0], options.prevSegments[1], options.prevSegments[2], options.prevSegments[3]]
    : [0, 0, 0, 0];

  const isNeg = base === 10 && value < 0;
  let n = Math.abs(Math.trunc(Number.isFinite(value) ? value : 0));

  for (let i = length - 1; i >= 0; i--) {
    const targetIdx = pos + i;
    if (targetIdx < 0 || targetIdx > 3) continue;
    const digit = n % base;
    n = Math.floor(n / base);

    if (digit === 0 && n === 0 && i < length - 1 && !leadingZero) {
      if (isNeg && i === length - 2 && Math.abs(Math.trunc(value)) < Math.pow(base, length - 1)) {
        segments[targetIdx] = TM1637_CHAR_SEGMENTS["-"]!;
      } else {
        segments[targetIdx] = 0;
      }
    } else {
      const ch = digit.toString(base).toUpperCase();
      segments[targetIdx] = TM1637_CHAR_SEGMENTS[ch] ?? 0;
    }
  }

  if (isNeg) {
    // Place minus sign in the leftmost slot of the active window if not already placed
    const absVal = Math.abs(Math.trunc(value));
    const numDigits = absVal === 0 ? 1 : Math.floor(Math.log10(absVal)) + 1;
    const minusIdx = pos + Math.max(0, length - numDigits - 1);
    if (!leadingZero && minusIdx >= 0 && minusIdx < 4 && segments[minusIdx] === 0) {
      segments[minusIdx] = TM1637_CHAR_SEGMENTS["-"]!;
    }
  }

  // Avishorp TM1637Display uses 0b01000000 (0x40) for the center colon on 4-digit clock modules
  const colon = (dotsMask & 0x40) !== 0;

  return {
    segments,
    colon,
    brightness: Math.max(0, Math.min(7, Math.round(options.brightness ?? 7))),
    text: formatTm1637Text(segments, colon),
  };
}

/**
 * Shared 2D beveled 7-segment polygon geometry in a normalized [0..42] x [0..66] digit cell.
 * Matches the real 3642BH 7-segment LED font (chamfered hexagonal bars with ~8.5 deg forward slant).
 */
export const TM1637_SEGMENT_POLYGONS: ReadonlyArray<{
  key: "A" | "B" | "C" | "D" | "E" | "F" | "G";
  bit: number;
  points: ReadonlyArray<readonly [number, number]>;
}> = [
    {
      key: "A",
      bit: 0x01,
      points: [
        [8.5, 4],
        [33.5, 4],
        [36.5, 7],
        [32.5, 11],
        [9.5, 11],
        [5.5, 7],
      ],
    },
    {
      key: "B",
      bit: 0x02,
      points: [
        [37.2, 8],
        [40, 11],
        [40, 29],
        [36.5, 32.2],
        [33, 28.8],
        [33, 12],
      ],
    },
    {
      key: "C",
      bit: 0x04,
      points: [
        [36.5, 33.8],
        [40, 37],
        [40, 55],
        [37.2, 58],
        [33, 54],
        [33, 37.2],
      ],
    },
    {
      key: "D",
      bit: 0x08,
      points: [
        [9.5, 55],
        [32.5, 55],
        [36.5, 59],
        [33.5, 62],
        [8.5, 62],
        [5.5, 59],
      ],
    },
    {
      key: "E",
      bit: 0x10,
      points: [
        [5.5, 33.8],
        [9, 37.2],
        [9, 54],
        [4.8, 58],
        [2, 55],
        [2, 37],
      ],
    },
    {
      key: "F",
      bit: 0x20,
      points: [
        [4.8, 8],
        [9, 12],
        [9, 28.8],
        [5.5, 32.2],
        [2, 29],
        [2, 11],
      ],
    },
    {
      key: "G",
      bit: 0x40,
      points: [
        [9.5, 29.5],
        [32.5, 29.5],
        [35.8, 33],
        [32.5, 36.5],
        [9.5, 36.5],
        [6.2, 33],
      ],
    },
  ];

