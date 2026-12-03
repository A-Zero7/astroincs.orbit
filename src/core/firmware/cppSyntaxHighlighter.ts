/**
 * C++ & Arduino Syntax Highlighter using VS Code Dark+ Theme Palette
 */

export type TokenType =
  | "comment"
  | "string"
  | "number"
  | "control"
  | "type"
  | "object"
  | "constant"
  | "function"
  | "variable"
  | "preprocessor"
  | "punctuation"
  | "whitespace";

export interface CodeToken {
  type: TokenType;
  text: string;
}

// Exact VS Code Dark+ Theme Palette
export const VSCODE_COLORS: Record<TokenType, string> = {
  comment: "#6A9955", // Forest Green comments
  string: "#CE9178", // Warm terra cotta strings and chars
  number: "#B5CEA8", // Mint / Sage Green numbers
  control: "#C586C0", // Magenta / Purple control flow (if, for, while, return)
  type: "#569CD6", // Classic VS Code Blue types (void, int, float, bool)
  object: "#4EC9B0", // Mint / Teal classes & libraries (Serial, Wire, Servo)
  constant: "#4FC1FF", // Sky Blue constants (HIGH, LOW, OUTPUT, true)
  function: "#DCDCAA", // Warm Gold / Yellow functions (setup, loop, pinMode, delay)
  variable: "#9CDCFE", // Light Blue variables & parameters
  preprocessor: "#C586C0", // Purple directives (#include, #define)
  punctuation: "#D4D4D4", // Neutral light gray for braces, operators, commas
  whitespace: "transparent",
};

// Exact VS Code Light Theme Palette
export const VSCODE_LIGHT_COLORS: Record<TokenType, string> = {
  comment: "#008000", // Green comments
  string: "#A31515", // Dark red strings and chars
  number: "#098658", // Dark mint / green numbers
  control: "#AF00DB", // Purple control flow (if, for, while, return)
  type: "#0000FF", // Classic VS Code Light Blue types (void, int, float, bool)
  object: "#267F99", // Teal classes & libraries (Serial, Wire, Servo)
  constant: "#0070C1", // Blue constants (HIGH, LOW, OUTPUT, true)
  function: "#795E26", // Brown / Ochre functions (setup, loop, pinMode, delay)
  variable: "#001080", // Navy Blue variables & parameters
  preprocessor: "#AF00DB", // Purple directives (#include, #define)
  punctuation: "#000000", // Dark neutral gray/black for braces, semicolons
  whitespace: "transparent",
};

const CONTROL_KEYWORDS = new Set([
  "if",
  "else",
  "for",
  "while",
  "do",
  "switch",
  "case",
  "default",
  "return",
  "break",
  "continue",
  "goto",
]);

const TYPE_KEYWORDS = new Set([
  "void",
  "int",
  "float",
  "double",
  "char",
  "bool",
  "boolean",
  "long",
  "short",
  "unsigned",
  "signed",
  "const",
  "static",
  "volatile",
  "auto",
  "uint8_t",
  "uint16_t",
  "uint32_t",
  "int8_t",
  "int16_t",
  "int32_t",
  "size_t",
  "byte",
  "word",
  "String",
  "struct",
  "class",
  "enum",
  "typedef",
  "new",
  "delete",
  "sizeof",
]);

const BUILTIN_OBJECTS = new Set([
  "Serial",
  "Wire",
  "SPI",
  "EEPROM",
  "Servo",
  "LiquidCrystal",
  "LiquidCrystal_I2C",
  "Adafruit_SSD1306",
  "Adafruit_GFX",
  "DHT",
  "TM1637Display",
  "TM1637",
  "SevenSegmentTM1637",
  "Keypad",
  "NewPing",
  "SoftwareSerial",
]);

const BUILTIN_CONSTANTS = new Set([
  "HIGH",
  "LOW",
  "INPUT",
  "OUTPUT",
  "INPUT_PULLUP",
  "LED_BUILTIN",
  "SEG_A",
  "SEG_B",
  "SEG_C",
  "SEG_D",
  "SEG_E",
  "SEG_F",
  "SEG_G",
  "SEG_DP",
  "BRIGHT_TYPICAL",
  "BRIGHT_DARKEST",
  "BRIGHTEST",
  "POINT_ON",
  "POINT_OFF",
  "DHT11",
  "DHT22",
  "SSD1306_WHITE",
  "SSD1306_SWITCHCAPVCC",
  "true",
  "false",
  "NULL",
  "nullptr",
  "HEX",
  "BIN",
  "DEC",
  "OCT",
  "A0",
  "A1",
  "A2",
  "A3",
  "A4",
  "A5",
  "D0",
  "D1",
  "D2",
  "D3",
  "D4",
  "D5",
  "D6",
  "D7",
  "D8",
  "D9",
  "D10",
  "D11",
  "D12",
  "D13",
]);

const KNOWN_FUNCTIONS = new Set([
  "setup",
  "loop",
  "pinMode",
  "digitalWrite",
  "digitalRead",
  "analogRead",
  "analogWrite",
  "delay",
  "delayMicroseconds",
  "millis",
  "micros",
  "pulseIn",
  "map",
  "constrain",
  "min",
  "max",
  "abs",
  "random",
  "randomSeed",
  "attachInterrupt",
  "detachInterrupt",
  "println",
  "print",
  "write",
  "available",
  "read",
  "begin",
  "attach",
  "detach",
  "writeMicroseconds",
]);

/**
 * Tokenizes a single line of C++ code, maintaining multi-line block comment state.
 */
export function tokenizeCppLine(
  line: string,
  inBlockComment: boolean
): { tokens: CodeToken[]; inBlockComment: boolean } {
  let pos = 0;
  const tokens: CodeToken[] = [];

  // Handle existing multi-line block comment continuing onto this line
  if (inBlockComment) {
    const end = line.indexOf("*/");
    if (end === -1) {
      tokens.push({ type: "comment", text: line });
      return { tokens, inBlockComment: true };
    } else {
      tokens.push({ type: "comment", text: line.substring(0, end + 2) });
      pos = end + 2;
      inBlockComment = false;
    }
  }

  while (pos < line.length) {
    // 1. Whitespace
    const wsMatch = line.substring(pos).match(/^\s+/);
    if (wsMatch) {
      tokens.push({ type: "whitespace", text: wsMatch[0] });
      pos += wsMatch[0].length;
      continue;
    }

    // 2. Single-line comment // ...
    if (line.substring(pos, pos + 2) === "//") {
      tokens.push({ type: "comment", text: line.substring(pos) });
      break;
    }

    // 3. Multi-line comment /* ... */
    if (line.substring(pos, pos + 2) === "/*") {
      const end = line.indexOf("*/", pos + 2);
      if (end === -1) {
        tokens.push({ type: "comment", text: line.substring(pos) });
        return { tokens, inBlockComment: true };
      } else {
        tokens.push({ type: "comment", text: line.substring(pos, end + 2) });
        pos = end + 2;
        continue;
      }
    }

    // 4. Preprocessor directive (#include, #define, etc.)
    if (line[pos] === "#") {
      const prepMatch = line.substring(pos).match(/^#[a-zA-Z0-9_]+/);
      if (prepMatch) {
        tokens.push({ type: "preprocessor", text: prepMatch[0] });
        pos += prepMatch[0].length;

        // If it's #include followed by <header.h>, format the header nicely
        const headerMatch = line.substring(pos).match(/^\s*(<[^>]+>|"[^"]+")/);
        if (headerMatch) {
          const leadSpace = headerMatch[0].match(/^\s*/)?.[0] || "";
          if (leadSpace) {
            tokens.push({ type: "whitespace", text: leadSpace });
          }
          const headerText = headerMatch[1] || "";
          tokens.push({ type: "string", text: headerText });
          pos += headerMatch[0].length;
        }
        continue;
      }
    }

    // 5. String literal "..."
    if (line[pos] === '"') {
      let strEnd = pos + 1;
      while (strEnd < line.length) {
        if (line[strEnd] === '"' && line[strEnd - 1] !== "\\") {
          strEnd++;
          break;
        }
        strEnd++;
      }
      tokens.push({ type: "string", text: line.substring(pos, strEnd) });
      pos = strEnd;
      continue;
    }

    // 6. Character literal '...'
    if (line[pos] === "'") {
      let charEnd = pos + 1;
      while (charEnd < line.length) {
        if (line[charEnd] === "'" && line[charEnd - 1] !== "\\") {
          charEnd++;
          break;
        }
        charEnd++;
      }
      tokens.push({ type: "string", text: line.substring(pos, charEnd) });
      pos = charEnd;
      continue;
    }

    // 7. Numbers (hexadecimal 0x..., float 3.14, integer 1000)
    const numMatch = line.substring(pos).match(/^(0x[0-9a-fA-F]+|\b\d+(\.\d+)?([eE][+-]?\d+)?[fF]?\b)/);
    if (numMatch) {
      tokens.push({ type: "number", text: numMatch[0] });
      pos += numMatch[0].length;
      continue;
    }

    // 8. Word tokens (identifiers, keywords, functions)
    const wordMatch = line.substring(pos).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
    if (wordMatch) {
      const word = wordMatch[0];
      const afterPos = pos + word.length;
      const isCall = /^\s*\(/.test(line.substring(afterPos));

      if (CONTROL_KEYWORDS.has(word)) {
        tokens.push({ type: "control", text: word });
      } else if (TYPE_KEYWORDS.has(word)) {
        tokens.push({ type: "type", text: word });
      } else if (BUILTIN_OBJECTS.has(word)) {
        tokens.push({ type: "object", text: word });
      } else if (BUILTIN_CONSTANTS.has(word)) {
        tokens.push({ type: "constant", text: word });
      } else if (isCall || KNOWN_FUNCTIONS.has(word)) {
        tokens.push({ type: "function", text: word });
      } else {
        tokens.push({ type: "variable", text: word });
      }
      pos += word.length;
      continue;
    }

    // 9. Punctuation, operators, brackets
    tokens.push({ type: "punctuation", text: line[pos] || "" });
    pos++;
  }

  return { tokens, inBlockComment: false };
}

/**
 * Tokenizes entire C++ document into lines of CodeToken arrays.
 */
export function tokenizeCppDocument(code: string): CodeToken[][] {
  const lines = code.split("\n");
  let inBlock = false;
  const result: CodeToken[][] = [];

  for (const line of lines) {
    const res = tokenizeCppLine(line, inBlock);
    inBlock = res.inBlockComment;
    result.push(res.tokens);
  }

  return result;
}

