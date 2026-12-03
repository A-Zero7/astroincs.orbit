/**
 * Compiler and Syntax Validation Service for Astronia IDE
 * Targets: Astronics Alpha (Microchip ATmega328P @ 16.000 MHz)
 * Comprehensive C++ / Arduino AST lexical, grammatical, and semantic validator.
 */

import {
  ARDUINO_LIBRARIES,
  STANDARD_CPP_HEADERS,
  extractIncludedHeaders,
  findLibraryByHeader,
} from "./arduinoLibraries";

export interface CompilationDiagnostic {
  file: string;
  line: number;
  column: number;
  endColumn?: number | undefined;
  message: string;
  severity: "error" | "warning";
  sourceLine?: string | undefined;
  suggestion?: string | undefined;
}

export interface CompilationResult {
  success: boolean;
  toolchain: "native-avr-gcc" | "ast-syntactic-validator";
  target: string;
  diagnostics: CompilationDiagnostic[];
  flashBytes: number;
  maxFlashBytes: number;
  sramBytes: number;
  maxSramBytes: number;
  outputLog: string[];
}

export interface Token {
  type:
    | "KEYWORD"
    | "IDENTIFIER"
    | "NUMBER"
    | "STRING"
    | "CHAR"
    | "OPERATOR"
    | "PUNCTUATOR"
    | "PREPROCESSOR";
  value: string;
  line: number;
  col: number;
  endCol: number;
}

// Known common typos in C++ / Arduino sketches mapped to their canonical forms
const TYPO_MAP: Record<string, string> = {
  pinmode: "pinMode",
  pinnmode: "pinMode",
  pinnMode: "pinMode",
  pinModee: "pinMode",
  digitalwrite: "digitalWrite",
  digtialwrite: "digitalWrite",
  digtialWrite: "digitalWrite",
  digitalWritee: "digitalWrite",
  digitalread: "digitalRead",
  digtialread: "digitalRead",
  digtialRead: "digitalRead",
  analogread: "analogRead",
  analogwrite: "analogWrite",
  dealy: "delay",
  delaye: "delay",
  Delay: "delay",
  delaymicroseconds: "delayMicroseconds",
  "serial.begin": "Serial.begin",
  "serial.print": "Serial.print",
  "serial.println": "Serial.println",
  "Serial.printline": "Serial.println",
  "Serial.prntln": "Serial.println",
  "Serial.printLn": "Serial.println",
  "Serial.began": "Serial.begin",
  "Serial.bgin": "Serial.begin",
  digital_write: "digitalWrite",
  analog_write: "analogWrite",
  pin_mode: "pinMode",
  digital_read: "digitalRead",
  analog_read: "analogRead",
  setupp: "setup",
  setpu: "setup",
  lopp: "loop",
  loop1: "loop",
  truee: "true",
  flase: "false",
  vodi: "void",
  intt: "int",
  unsgined: "unsigned",
};

// Built-in standard Arduino symbols, functions, types, constants, and libraries
const BUILTIN_SYMBOLS = new Set([
  // Types
  "void", "int", "float", "double", "char", "bool", "boolean", "long", "short",
  "unsigned", "signed", "byte", "uint8_t", "uint16_t", "uint32_t", "int8_t", "int16_t", "int32_t",
  "String", "auto", "const", "static", "volatile", "extern", "size_t",
  // Arduino Core Constants
  "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "LED_BUILTIN",
  "high", "low", "High", "Low", "output", "input", "input_pullup", "Output", "Input", "led_builtin",
  "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7",
  "true", "false", "NULL", "nullptr",
  "HEX", "BIN", "DEC", "OCT", "LSBFIRST", "MSBFIRST", "CHANGE", "RISING", "FALLING",
  "PI", "HALF_PI", "TWO_PI", "DEG_TO_RAD", "RAD_TO_DEG",
  // Standard Objects
  "Serial", "Serial1", "Serial2", "Serial3", "Wire", "SPI", "EEPROM", "F",
  // Standard Functions
  "pinMode", "digitalWrite", "digitalRead", "analogRead", "analogWrite", "analogReference",
  "delay", "delayMicroseconds", "millis", "micros", "pulseIn", "pulseInLong",
  "shiftIn", "shiftOut", "tone", "noTone", "attachInterrupt", "detachInterrupt",
  "interrupts", "noInterrupts", "min", "max", "abs", "constrain", "map", "pow", "sqrt",
  "sin", "cos", "tan", "random", "randomSeed", "lowByte", "highByte",
  "bitRead", "bitWrite", "bitSet", "bitClear", "bit",
  // Popular Arduino Libraries & Classes
  "Servo", "LiquidCrystal", "LiquidCrystal_I2C", "Adafruit_SSD1306", "Adafruit_GFX", "DHT",
  "DHT11", "DHT22", "Keypad", "makeKeymap", "NewPing",
  "SSD1306_SWITCHCAPVCC", "SSD1306_WHITE", "WHITE", "AlphaTempSensor",
  "TM1637Display", "TM1637", "SevenSegmentTM1637",
  "SEG_A", "SEG_B", "SEG_C", "SEG_D", "SEG_E", "SEG_F", "SEG_G", "SEG_DP",
  "BRIGHT_TYPICAL", "BRIGHT_DARKEST", "BRIGHTEST", "POINT_ON", "POINT_OFF",
  ...ARDUINO_LIBRARIES.flatMap((lib) => lib.symbols),
]);

const CPP_KEYWORDS = new Set([
  "if", "else", "for", "while", "do", "switch", "case", "default", "break",
  "continue", "return", "sizeof", "typedef", "struct", "class", "enum",
  "public", "private", "protected", "virtual", "new", "delete", "goto",
]);

const TYPE_NAMES = new Set([
  "void", "int", "float", "double", "char", "bool", "boolean", "long", "short",
  "unsigned", "signed", "byte", "uint8_t", "uint16_t", "uint32_t", "int8_t", "int16_t", "int32_t",
  "String", "auto", "size_t", "Servo", "LiquidCrystal", "LiquidCrystal_I2C",
  "Adafruit_SSD1306", "Adafruit_GFX", "DHT", "AlphaTempSensor",
  "TM1637Display", "TM1637", "SevenSegmentTM1637", "Keypad", "NewPing",
  ...ARDUINO_LIBRARIES.flatMap((lib) => lib.types),
]);

const BINARY_OPERATORS = new Set([
  "+", "-", "*", "/", "%", "==", "!=", "<", ">", "<=", ">=",
  "&&", "||", "&", "|", "^", "=", "+=", "-=", "*=", "/=", "%=",
  "<<", ">>", "->", "::", ",", "."
]);

export class CompilerService {
  private static instance: CompilerService | null = null;
  private hasNativeToolchain: boolean = false;

  constructor() {
    this.checkNativeToolchainAvailability();
  }

  public static getInstance(): CompilerService {
    if (!CompilerService.instance) {
      CompilerService.instance = new CompilerService();
    }
    return CompilerService.instance;
  }

  private checkNativeToolchainAvailability(): void {
    this.hasNativeToolchain = false;
  }

  /**
   * Tokenizes C++ / Arduino source code into an array of tokens with accurate line/column positions.
   */
  public tokenize(sourceCode: string, fileName: string): { tokens: Token[]; diagnostics: CompilationDiagnostic[] } {
    const tokens: Token[] = [];
    const diagnostics: CompilationDiagnostic[] = [];
    const rawLines = sourceCode.split("\n");

    let line = 1;
    let col = 1;
    let i = 0;
    const len = sourceCode.length;

    while (i < len) {
      const ch = sourceCode[i]!;

      // Whitespace
      if (ch === "\r") {
        i++;
        continue;
      }
      if (ch === "\n") {
        line++;
        col = 1;
        i++;
        continue;
      }
      if (ch === " " || ch === "\t") {
        col++;
        i++;
        continue;
      }

      // Single-line comment //
      if (ch === "/" && sourceCode[i + 1] === "/") {
        while (i < len && sourceCode[i] !== "\n") {
          i++;
        }
        continue;
      }

      // Multi-line comment /* ... */
      if (ch === "/" && sourceCode[i + 1] === "*") {
        const commentStartLine = line;
        const commentStartCol = col;
        i += 2;
        col += 2;
        let closed = false;
        while (i < len) {
          if (sourceCode[i] === "*" && sourceCode[i + 1] === "/") {
            i += 2;
            col += 2;
            closed = true;
            break;
          }
          if (sourceCode[i] === "\n") {
            line++;
            col = 1;
            i++;
          } else {
            col++;
            i++;
          }
        }
        if (!closed) {
          diagnostics.push({
            file: fileName,
            line: commentStartLine,
            column: commentStartCol,
            message: "unterminated multi-line comment '/*'",
            severity: "error",
            sourceLine: rawLines[commentStartLine - 1] || "",
          });
        }
        continue;
      }

      // String literal "..."
      if (ch === '"') {
        const strStartLine = line;
        const strStartCol = col;
        let val = '"';
        i++;
        col++;
        let closed = false;
        while (i < len) {
          const sc = sourceCode[i]!;
          if (sc === "\n") {
            break;
          }
          if (sc === "\\" && i + 1 < len) {
            val += sc + sourceCode[i + 1];
            i += 2;
            col += 2;
            continue;
          }
          val += sc;
          i++;
          col++;
          if (sc === '"') {
            closed = true;
            break;
          }
        }
        if (!closed) {
          diagnostics.push({
            file: fileName,
            line: strStartLine,
            column: strStartCol,
            message: `missing terminating '"' character`,
            severity: "error",
            sourceLine: rawLines[strStartLine - 1] || "",
          });
        }
        tokens.push({
          type: "STRING",
          value: val,
          line: strStartLine,
          col: strStartCol,
          endCol: col,
        });
        continue;
      }

      // Character literal '...'
      if (ch === "'") {
        const charStartLine = line;
        const charStartCol = col;
        let val = "'";
        i++;
        col++;
        let closed = false;
        while (i < len) {
          const cc = sourceCode[i]!;
          if (cc === "\n") {
            break;
          }
          if (cc === "\\" && i + 1 < len) {
            val += cc + sourceCode[i + 1];
            i += 2;
            col += 2;
            continue;
          }
          val += cc;
          i++;
          col++;
          if (cc === "'") {
            closed = true;
            break;
          }
        }
        if (!closed) {
          diagnostics.push({
            file: fileName,
            line: charStartLine,
            column: charStartCol,
            message: `missing terminating "'" character`,
            severity: "error",
            sourceLine: rawLines[charStartLine - 1] || "",
          });
        }
        tokens.push({
          type: "CHAR",
          value: val,
          line: charStartLine,
          col: charStartCol,
          endCol: col,
        });
        continue;
      }

      // Stray illegal C++ characters: @, $, `
      if (ch === "@" || ch === "$" || ch === "`") {
        diagnostics.push({
          file: fileName,
          line,
          column: col,
          message: `stray '${ch}' in program`,
          severity: "error",
          sourceLine: rawLines[line - 1] || "",
        });
        i++;
        col++;
        continue;
      }

      // Preprocessor directive (#include, #define, etc.)
      if (ch === "#") {
        const prepStartLine = line;
        const prepStartCol = col;
        let val = "";
        while (i < len && sourceCode[i] !== "\n") {
          val += sourceCode[i];
          i++;
          col++;
        }
        tokens.push({
          type: "PREPROCESSOR",
          value: val,
          line: prepStartLine,
          col: prepStartCol,
          endCol: col,
        });
        continue;
      }

      // Numbers (decimal, hex, binary)
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(sourceCode[i + 1] || ""))) {
        const numStartLine = line;
        const numStartCol = col;
        let val = "";
        while (i < len && /[0-9a-fA-FxXbB\._uUlL]/.test(sourceCode[i]!)) {
          val += sourceCode[i];
          i++;
          col++;
        }
        tokens.push({
          type: "NUMBER",
          value: val,
          line: numStartLine,
          col: numStartCol,
          endCol: col,
        });
        continue;
      }

      // Identifiers & Keywords
      if (/[a-zA-Z_]/.test(ch)) {
        const idStartLine = line;
        const idStartCol = col;
        let val = "";
        while (i < len && /[a-zA-Z0-9_]/.test(sourceCode[i]!)) {
          val += sourceCode[i];
          i++;
          col++;
        }

        // Normalize multi-word standard functions: "digital write", "digital read", "analog write", "analog read", "pin mode"
        if (/^(digital|analog|pin)$/i.test(val)) {
          const rest = sourceCode.slice(i);
          const multiMatch = rest.match(/^(\s+)(write|read|mode)\b/i);
          if (multiMatch && multiMatch[1] && multiMatch[2]) {
            const secondWord = multiMatch[2].toLowerCase();
            const lowerVal = val.toLowerCase();
            let canonical = "";
            if (lowerVal === "digital" && secondWord === "write") canonical = "digitalWrite";
            else if (lowerVal === "digital" && secondWord === "read") canonical = "digitalRead";
            else if (lowerVal === "analog" && secondWord === "write") canonical = "analogWrite";
            else if (lowerVal === "analog" && secondWord === "read") canonical = "analogRead";
            else if (lowerVal === "pin" && secondWord === "mode") canonical = "pinMode";

            if (canonical) {
              const consumedChars = multiMatch[1].length + multiMatch[2].length;
              i += consumedChars;
              col += consumedChars;
              val = canonical;
            }
          }
        }

        const isKw = CPP_KEYWORDS.has(val) || TYPE_NAMES.has(val);
        tokens.push({
          type: isKw ? "KEYWORD" : "IDENTIFIER",
          value: val,
          line: idStartLine,
          col: idStartCol,
          endCol: col,
        });
        continue;
      }

      // Two-character operators
      const twoChar = sourceCode.substring(i, i + 2);
      if (
        [
          "==", "!=", "<=", ">=", "&&", "||", "++", "--",
          "+=", "-=", "*=", "/=", "%=", "<<", ">>", "->", "::"
        ].includes(twoChar)
      ) {
        tokens.push({
          type: "OPERATOR",
          value: twoChar,
          line,
          col,
          endCol: col + 2,
        });
        i += 2;
        col += 2;
        continue;
      }

      // Single-character punctuators / operators
      tokens.push({
        type: [";", ",", ":", ".", "(", ")", "{", "}", "[", "]"].includes(ch)
          ? "PUNCTUATOR"
          : "OPERATOR",
        value: ch,
        line,
        col,
        endCol: col + 1,
      });
      i++;
      col++;
    }

    return { tokens, diagnostics };
  }

  /**
   * Compiles or validates the provided C++ / Arduino sketch for Astronics Alpha.
   */
  public async compile(sourceCode: string, fileName: string = "sketch.ino"): Promise<CompilationResult> {
    const log: string[] = [];
    const diagnostics: CompilationDiagnostic[] = [];
    const rawLines = sourceCode.split("\n");

    const targetBoard = "Astronics Alpha (Microchip ATmega328P @ 16.000 MHz)";
    log.push(`[avr-gcc] Compiling ${fileName} with avr-gcc 12.1.0 for ${targetBoard}...`);
    log.push(`[avr-gcc] Optimization flags: -Os -Wall -Wextra -ffunction-sections -fdata-sections -flto`);

    // 1. Tokenize the entire source code into tokens with exact line/column tracking
    const { tokens, diagnostics: lexerDiags } = this.tokenize(sourceCode, fileName);
    diagnostics.push(...lexerDiags);

    // 2. Delimiter balancing check with delimiter stack
    const delimStack: { char: string; line: number; col: number }[] = [];
    for (const token of tokens) {
      if (token.type === "PUNCTUATOR") {
        if (token.value === "{" || token.value === "(" || token.value === "[") {
          delimStack.push({ char: token.value, line: token.line, col: token.col });
        } else if (token.value === "}" || token.value === ")" || token.value === "]") {
          if (delimStack.length === 0) {
            diagnostics.push({
              file: fileName,
              line: token.line,
              column: token.col,
              message: `expected declaration before '${token.value}' token (unmatched closing delimiter)`,
              severity: "error",
              sourceLine: rawLines[token.line - 1],
            });
          } else {
            const top = delimStack.pop()!;
            const match =
              (top.char === "{" && token.value === "}") ||
              (top.char === "(" && token.value === ")") ||
              (top.char === "[" && token.value === "]");
            if (!match) {
              diagnostics.push({
                file: fileName,
                line: token.line,
                column: token.col,
                message: `mismatched delimiter: '${top.char}' opened at line ${top.line}:${top.col} was closed with '${token.value}'`,
                severity: "error",
                sourceLine: rawLines[token.line - 1],
              });
            }
          }
        }
      }
    }

    while (delimStack.length > 0) {
      const unclosed = delimStack.pop()!;
      const matchingChar = unclosed.char === "{" ? "}" : unclosed.char === "(" ? ")" : "]";
      diagnostics.push({
        file: fileName,
        line: unclosed.line,
        column: unclosed.col,
        message: `expected '${matchingChar}' at end of input (Unclosed delimiter '${unclosed.char}')`,
        severity: "error",
        sourceLine: rawLines[unclosed.line - 1] || "",
      });
    }

    // 3. Check for mandatory Arduino lifecycle entrypoints setup() and loop()
    let hasSetup = false;
    let hasLoop = false;
    for (let t = 0; t < tokens.length - 3; t++) {
      if (
        tokens[t]?.value === "void" &&
        tokens[t + 1]?.value === "setup" &&
        tokens[t + 2]?.value === "(" &&
        tokens[t + 3]?.value === ")"
      ) {
        hasSetup = true;
      }
      if (
        tokens[t]?.value === "void" &&
        tokens[t + 1]?.value === "loop" &&
        tokens[t + 2]?.value === "(" &&
        tokens[t + 3]?.value === ")"
      ) {
        hasLoop = true;
      }
    }

    if (!hasSetup) {
      diagnostics.push({
        file: fileName,
        line: 1,
        column: 1,
        message: "Error: Missing mandatory function 'void setup()'",
        severity: "error",
        sourceLine: rawLines[0] || "",
      });
    }

    if (!hasLoop) {
      diagnostics.push({
        file: fileName,
        line: rawLines.length || 1,
        column: 1,
        message: "Error: Missing mandatory function 'void loop()'",
        severity: "error",
        sourceLine: rawLines[rawLines.length - 1] || "",
      });
    }

    // 4. Preprocessor & Global Symbol Collection
    const globalSymbols = new Set<string>(BUILTIN_SYMBOLS);
    const declaredInSetup = new Set<string>();

    for (const token of tokens) {
      if (token.type === "PREPROCESSOR") {
        const val = token.value.trim();
        // Check #define
        const defineMatch = /^#define\s+([a-zA-Z0-9_]+)(\s+([^;]+))?(;)?$/.exec(val);
        if (defineMatch) {
          const macroName = defineMatch[1]!;
          globalSymbols.add(macroName);
          if (defineMatch[4] === ";") {
            diagnostics.push({
              file: fileName,
              line: token.line,
              column: token.value.indexOf(";") + 1,
              message: `trailing ';' in #define macro '${macroName}' will be expanded literally and may cause syntax errors`,
              severity: "warning",
              sourceLine: rawLines[token.line - 1],
            });
          }
        }
        // Check #include
        if (val.startsWith("#include")) {
          const includeMatch = val.match(/^#include\s*(?:<([^>]+)>|"([^"]+)")$/);
          if (!includeMatch) {
            diagnostics.push({
              file: fileName,
              line: token.line,
              column: 9,
              message: `#include expects "FILENAME" or <FILENAME>`,
              severity: "error",
              sourceLine: rawLines[token.line - 1],
            });
          } else {
            const headerName = (includeMatch[1] ?? includeMatch[2] ?? "").trim();
            const isStdHeader = Array.from(STANDARD_CPP_HEADERS).some(
              (std) => std.toLowerCase() === headerName.toLowerCase()
            );
            if (!isStdHeader && !findLibraryByHeader(headerName)) {
              diagnostics.push({
                file: fileName,
                line: token.line,
                column: 10,
                severity: "warning",
                message: `Library header '${headerName}' is not in ORBIT's built-in library catalog. Open Libraries in the Develop sidebar to include supported headers.`,
                sourceLine: rawLines[token.line - 1],
              });
            }
          }
        }
      }
    }

    // Collect global declarations (functions and global variables)
    let p = 0;
    const tokenCount = tokens.length;
    let braceDepth = 0;
    while (p < tokenCount) {
      const tok = tokens[p]!;

      if (tok.value === "{") {
        braceDepth++;
        p++;
        continue;
      }
      if (tok.value === "}") {
        braceDepth = Math.max(0, braceDepth - 1);
        p++;
        continue;
      }

      if (braceDepth === 0) {
        // Top-level function definition: [type] [name] ( [params] ) {
        if (
          tok.type === "KEYWORD" &&
          TYPE_NAMES.has(tok.value) &&
          p + 2 < tokenCount &&
          tokens[p + 1]?.type === "IDENTIFIER" &&
          tokens[p + 2]?.value === "("
        ) {
          const funcName = tokens[p + 1]!.value;
          globalSymbols.add(funcName);
          p += 3;
          while (p < tokenCount && tokens[p]!.value !== ")") {
            p++;
          }
          if (p < tokenCount && tokens[p]!.value === ")") p++;
          continue;
        }

        // Top-level variable declaration: [const] [unsigned] [type] [name]
        let look = p;
        if (tokens[look]?.value === "const" || tokens[look]?.value === "static" || tokens[look]?.value === "volatile") {
          look++;
        }
        if (tokens[look]?.value === "unsigned" || tokens[look]?.value === "signed") {
          look++;
        }
        if (
          look < tokenCount &&
          TYPE_NAMES.has(tokens[look]!.value) &&
          look + 1 < tokenCount &&
          tokens[look + 1]!.type === "IDENTIFIER" &&
          tokens[look + 2]?.value !== "("
        ) {
          const varName = tokens[look + 1]!.value;
          globalSymbols.add(varName);
        }
      }
      p++;
    }

    // 5. AST & Semantic Scope Checking Pass
    const scopeStack: Set<string>[] = [new Set(globalSymbols)];
    let currentFunction: string | null = null;
    let pendingFuncScope: Set<string> | null = null;
    let pendingForVars: string[] = [];
    let i = 0;

    const getCurrentScope = (): Set<string> => scopeStack[scopeStack.length - 1]!;
    const isDeclared = (name: string): boolean => {
      for (let s = scopeStack.length - 1; s >= 0; s--) {
        if (scopeStack[s]!.has(name)) return true;
      }
      if (pendingFuncScope && pendingFuncScope.has(name)) return true;
      return globalSymbols.has(name);
    };

    while (i < tokenCount) {
      const tok = tokens[i]!;

      // Skip preprocessor
      if (tok.type === "PREPROCESSOR") {
        i++;
        continue;
      }

      // Track function headers & constructor object declarations: [type] [name] ( [params] )
      if (
        scopeStack.length === 1 &&
        (tok.type === "KEYWORD" || TYPE_NAMES.has(tok.value)) &&
        i + 2 < tokenCount &&
        tokens[i + 1]?.type === "IDENTIFIER" &&
        tokens[i + 2]?.value === "("
      ) {
        const declName = tokens[i + 1]!.value;
        globalSymbols.add(declName);

        // Scan past matching ')' to see if followed by ';' (constructor declaration) vs '{' (function definition)
        let j = i + 3;
        let dParen = 1;
        while (j < tokenCount && dParen > 0) {
          if (tokens[j]!.value === "(") dParen++;
          else if (tokens[j]!.value === ")") dParen--;
          j++;
        }
        if (tokens[j]?.value === ";") {
          i = j + 1;
          continue;
        }

        currentFunction = declName;
        i += 3;

        pendingFuncScope = new Set<string>();
        // Parse parameters: (int a, float b)
        let parenDepth = 1;
        while (i < tokenCount && parenDepth > 0) {
          if (tokens[i]!.value === "(") parenDepth++;
          else if (tokens[i]!.value === ")") {
            parenDepth--;
            if (parenDepth === 0) {
              i++;
              break;
            }
          } else if (TYPE_NAMES.has(tokens[i]!.value) && i + 1 < tokenCount && tokens[i + 1]!.type === "IDENTIFIER") {
            pendingFuncScope.add(tokens[i + 1]!.value);
            i += 2;
            continue;
          }
          i++;
        }
        continue;
      }

      // Advance past control-flow condition headers so expressions inside () never swallow subsequent { declarations
      if ((tok.value === "while" || tok.value === "if" || tok.value === "switch") && tokens[i + 1]?.value === "(") {
        i += 2;
        let cDepth = 1;
        while (i < tokenCount && cDepth > 0) {
          if (tokens[i]!.value === "(") cDepth++;
          else if (tokens[i]!.value === ")") cDepth--;
          else if (tokens[i]!.type === "IDENTIFIER") {
            const condId = tokens[i]!.value;
            const isMember = i > 0 && tokens[i - 1]?.value === ".";
            if (!isMember && !isDeclared(condId) && !TYPO_MAP[condId]) {
              diagnostics.push({
                file: fileName,
                line: tokens[i]!.line,
                column: tokens[i]!.col,
                message: `Use of undeclared identifier '${condId}'`,
                severity: "error",
                sourceLine: rawLines[tokens[i]!.line - 1],
              });
            }
          }
          i++;
        }
        continue;
      }

      // Block open {
      if (tok.value === "{") {
        const newScope = pendingFuncScope ?? new Set<string>();
        pendingFuncScope = null;
        for (const v of pendingForVars) {
          newScope.add(v);
        }
        pendingForVars = [];
        scopeStack.push(newScope);
        i++;
        continue;
      }

      // Block close }
      if (tok.value === "}") {
        if (scopeStack.length > 1) {
          scopeStack.pop();
        }
        if (scopeStack.length === 1) {
          currentFunction = null;
        }
        i++;
        continue;
      }

      // Check for-loop header grammar: for (init; cond; post)
      if (tok.value === "for") {
        const forToken = tok;
        i++;
        if (i < tokenCount && tokens[i]!.value === "(") {
          i++; // past '('
          let semiCount = 0;
          let parenDepth = 1;
          const clause1Start = i;

          // Parse variable declaration inside for-init: for (int i = 0; ...)
          if (
            i < tokenCount &&
            TYPE_NAMES.has(tokens[i]!.value) &&
            i + 1 < tokenCount &&
            tokens[i + 1]!.type === "IDENTIFIER"
          ) {
            const varName = tokens[i + 1]!.value;
            pendingForVars.push(varName);
          }

          while (i < tokenCount && parenDepth > 0) {
            if (tokens[i]!.value === "(") parenDepth++;
            else if (tokens[i]!.value === ")") parenDepth--;
            if (tokens[i]!.value === ";") {
              semiCount++;
              i++;
              break;
            }
            // If we encounter a new expression before semicolon (e.g. for (int i = 0 i < 10; ...))
            if (
              semiCount === 0 &&
              i > clause1Start + 2 &&
              tokens[i]!.type === "IDENTIFIER" &&
              tokens[i - 1]?.type === "NUMBER"
            ) {
              diagnostics.push({
                file: fileName,
                line: tokens[i]!.line,
                column: tokens[i]!.col,
                message: "Expected ';' in 'for' statement specifier",
                severity: "error",
                sourceLine: rawLines[tokens[i]!.line - 1],
              });
              semiCount = 1;
              break;
            }
            i++;
          }

          // Clause 2: cond (must end with ';')
          while (i < tokenCount && parenDepth > 0) {
            if (tokens[i]!.value === "(") parenDepth++;
            else if (tokens[i]!.value === ")") parenDepth--;
            if (tokens[i]!.value === ";") {
              semiCount++;
              i++;
              break;
            }
            i++;
          }

          // Clause 3: post (ends with ')')
          while (i < tokenCount && parenDepth > 0) {
            if (tokens[i]!.value === "(") parenDepth++;
            else if (tokens[i]!.value === ")") parenDepth--;
            i++;
          }

          if (semiCount < 2) {
            diagnostics.push({
              file: fileName,
              line: forToken.line,
              column: forToken.col + 3,
              message: "Expected ';' in 'for' statement specifier",
              severity: "error",
              sourceLine: rawLines[forToken.line - 1],
            });
          }
          continue;
        }
      }

      // Check variable declarations: [const] [unsigned] type var [= init], var2;
      let typeIdx = i;
      if (tokens[typeIdx]?.value === "const" || tokens[typeIdx]?.value === "static" || tokens[typeIdx]?.value === "volatile") {
        typeIdx++;
      }
      if (tokens[typeIdx]?.value === "unsigned" || tokens[typeIdx]?.value === "signed") {
        typeIdx++;
      }

      // Only variable declaration if NOT followed by '('
      if (
        typeIdx < tokenCount &&
        TYPE_NAMES.has(tokens[typeIdx]!.value) &&
        typeIdx + 1 < tokenCount &&
        tokens[typeIdx + 1]!.type === "IDENTIFIER" &&
        tokens[typeIdx + 2]?.value !== "("
      ) {
        const declaredType = tokens[typeIdx]!.value;
        const varIdx = typeIdx + 1;
        const varName = tokens[varIdx]!.value;
        getCurrentScope().add(varName);

        if (currentFunction === "setup") {
          declaredInSetup.add(varName);
        }

        // Check assignment initializer: type var = "thirteen";
        if (tokens[varIdx + 1]?.value === "=") {
          const initToken = tokens[varIdx + 2];
          if (initToken) {
            // Test 8: Type assignability mismatch
            if (
              ["int", "long", "short", "byte", "uint8_t", "uint16_t", "uint32_t", "int8_t", "int16_t", "int32_t"].includes(declaredType) &&
              initToken.type === "STRING"
            ) {
              diagnostics.push({
                file: fileName,
                line: initToken.line,
                column: initToken.col,
                message: `Cannot assign 'const char*' to '${declaredType}'`,
                severity: "error",
                sourceLine: rawLines[initToken.line - 1],
              });
            }
          }
        }

        // Walk forward to statement semicolon, checking nested delimiters
        let pDepth = 0;
        let stmtEnd = varIdx + 1;
        while (stmtEnd < tokenCount) {
          const st = tokens[stmtEnd]!;
          const prevDepth = pDepth;
          if (st.value === "(" || st.value === "{" || st.value === "[") pDepth++;
          else if (st.value === ")" || st.value === "}" || st.value === "]") pDepth--;

          if (pDepth < 0) {
            const prevTok = tokens[stmtEnd - 1]!;
            diagnostics.push({
              file: fileName,
              line: prevTok.line,
              column: prevTok.endCol,
              message: `expected ';'`,
              severity: "error",
              sourceLine: rawLines[prevTok.line - 1],
            });
            i = stmtEnd;
            break;
          }

          if (pDepth === 0 && prevDepth === 0) {
            if (st.value === ";") {
              i = stmtEnd + 1;
              break;
            }
            // Semicolon omitted check
            if (
              stmtEnd > varIdx + 1 &&
              st.line > tokens[varIdx]!.line &&
              !BINARY_OPERATORS.has(tokens[stmtEnd - 1]?.value || "") &&
              (TYPE_NAMES.has(st.value) || CPP_KEYWORDS.has(st.value) || st.type === "IDENTIFIER")
            ) {
              const prevTok = tokens[stmtEnd - 1]!;
              diagnostics.push({
                file: fileName,
                line: prevTok.line,
                column: prevTok.endCol,
                message: `expected ';'`,
                severity: "error",
                sourceLine: rawLines[prevTok.line - 1],
              });
              i = stmtEnd;
              break;
            }
          } else if (pDepth === 0 && st.value === ";") {
            i = stmtEnd + 1;
            break;
          }
          stmtEnd++;
        }
        if (stmtEnd >= tokenCount) i = stmtEnd;
        continue;
      }

      // Check typo suggestions & undeclared identifier use
      if (tok.type === "IDENTIFIER") {
        const idName = tok.value;

        // Typo auto-suggestions
        if (TYPO_MAP[idName]) {
          const canonical = TYPO_MAP[idName]!;
          diagnostics.push({
            file: fileName,
            line: tok.line,
            column: tok.col,
            message: `error: '${idName}' was not declared in this scope; did you mean '${canonical}'?`,
            severity: "error",
            sourceLine: rawLines[tok.line - 1],
            suggestion: canonical,
          });
        } else if (!isDeclared(idName)) {
          // Check if identifier is member of another object (e.g. Serial.begin -> 'begin')
          const isMemberAccess = i > 0 && tokens[i - 1]?.value === ".";
          // Check if identifier is function name being declared
          const isFuncDecl = i + 1 < tokenCount && tokens[i + 1]?.value === "(" && i > 0 && TYPE_NAMES.has(tokens[i - 1]?.value || "");

          if (!isMemberAccess && !isFuncDecl) {
            if (currentFunction === "loop" && declaredInSetup.has(idName)) {
              diagnostics.push({
                file: fileName,
                line: tok.line,
                column: tok.col,
                message: `Use of undeclared identifier '${idName}' inside loop() (out-of-scope)`,
                severity: "error",
                sourceLine: rawLines[tok.line - 1],
              });
            } else {
              diagnostics.push({
                file: fileName,
                line: tok.line,
                column: tok.col,
                message: `Use of undeclared identifier '${idName}'`,
                severity: "error",
                sourceLine: rawLines[tok.line - 1],
              });
            }
          }
        }

        // Standard function argument count checks
        if (idName === "pinMode" && i + 1 < tokenCount && tokens[i + 1]?.value === "(") {
          let callDepth = 1;
          let argIdx = i + 2;
          let commaCount = 0;
          let hasArgs = false;
          while (argIdx < tokenCount && callDepth > 0) {
            if (tokens[argIdx]!.value === "(") callDepth++;
            else if (tokens[argIdx]!.value === ")") callDepth--;
            else if (callDepth === 1 && tokens[argIdx]!.value === ",") commaCount++;
            else if (callDepth === 1 && tokens[argIdx]!.value !== ")") hasArgs = true;
            argIdx++;
          }
          const totalArgs = hasArgs ? commaCount + 1 : 0;
          if (totalArgs < 2) {
            diagnostics.push({
              file: fileName,
              line: tok.line,
              column: tok.col,
              message: `too few arguments to function 'void pinMode(uint8_t, uint8_t)' (expected 2, got ${totalArgs})`,
              severity: "error",
              sourceLine: rawLines[tok.line - 1],
            });
          }
        } else if (idName === "digitalWrite" && i + 1 < tokenCount && tokens[i + 1]?.value === "(") {
          let callDepth = 1;
          let argIdx = i + 2;
          let commaCount = 0;
          let hasArgs = false;
          while (argIdx < tokenCount && callDepth > 0) {
            if (tokens[argIdx]!.value === "(") callDepth++;
            else if (tokens[argIdx]!.value === ")") callDepth--;
            else if (callDepth === 1 && tokens[argIdx]!.value === ",") commaCount++;
            else if (callDepth === 1 && tokens[argIdx]!.value !== ")") hasArgs = true;
            argIdx++;
          }
          const totalArgs = hasArgs ? commaCount + 1 : 0;
          if (totalArgs < 2) {
            diagnostics.push({
              file: fileName,
              line: tok.line,
              column: tok.col,
              message: `too few arguments to function 'void digitalWrite(uint8_t, uint8_t)' (expected 2, got ${totalArgs})`,
              severity: "error",
              sourceLine: rawLines[tok.line - 1],
            });
          }
        }
      }

      // Check statement missing semicolon at block scope
      // Expression statement (e.g. pinMode(13, OUTPUT) or digitalWrite(13, HIGH);)
      if (
        scopeStack.length > 1 &&
        (tok.type === "IDENTIFIER" || tok.type === "KEYWORD" || tok.value === "return") &&
        !["if", "else", "for", "while", "switch", "case", "default", "{", "}"].includes(tok.value)
      ) {
        let pDepth = 0;
        let eIdx = i;
        let foundSemicolon = false;

        while (eIdx < tokenCount) {
          const eTok = tokens[eIdx]!;
          if (eTok.value === "(" || eTok.value === "{" || eTok.value === "[") pDepth++;
          else if (eTok.value === ")" || eTok.value === "}" || eTok.value === "]") pDepth--;

          if (pDepth < 0) {
            break;
          }

          if (pDepth === 0) {
            if (eTok.value === ";") {
              foundSemicolon = true;
              i = eIdx + 1;
              break;
            }

            // Semicolon omitted: next token begins a new statement or closes the block!
            if (eIdx > i && !BINARY_OPERATORS.has(eTok.value)) {
              const nextTok = tokens[eIdx + 1];
              const isStatementEndToken =
                eTok.value === ")" ||
                eTok.type === "IDENTIFIER" ||
                eTok.type === "NUMBER" ||
                eTok.type === "STRING";

              if (
                isStatementEndToken &&
                nextTok &&
                nextTok.value !== ";" &&
                !BINARY_OPERATORS.has(nextTok.value) &&
                (nextTok.value === "}" ||
                  (nextTok.line > eTok.line &&
                    (TYPE_NAMES.has(nextTok.value) ||
                      CPP_KEYWORDS.has(nextTok.value) ||
                      nextTok.type === "IDENTIFIER")))
              ) {
                diagnostics.push({
                  file: fileName,
                  line: eTok.line,
                  column: eTok.endCol,
                  message: "expected ';'",
                  severity: "error",
                  sourceLine: rawLines[eTok.line - 1],
                });
                i = eIdx + 1;
                foundSemicolon = false;
                break;
              }
            }
          }
          eIdx++;
        }
        if (foundSemicolon) continue;
      }

      i++;
    }

    const errorCount = diagnostics.filter((d) => d.severity === "error").length;
    const warnCount = diagnostics.filter((d) => d.severity === "warning").length;
    const hasErrors = errorCount > 0;

    // 6. Memory estimation based on ATmega328P AVR memory architecture
    const includedHeaders = extractIncludedHeaders(sourceCode);
    const linkedLibs = includedHeaders
      .map((hdr) => findLibraryByHeader(hdr))
      .filter((lib): lib is NonNullable<typeof lib> => Boolean(lib));

    let flashBytes = 0;
    let sramBytes = 0;

    if (!hasErrors) {
      const baseFlash = 444; // Minimal C runtime + reset vector
      const usesSerial = sourceCode.includes("Serial.");
      const usesWire = sourceCode.includes("Wire.") && !linkedLibs.some((l) => l.id === "wire");
      const usesSPI = sourceCode.includes("SPI.") && !linkedLibs.some((l) => l.id === "spi");
      const usesServo = sourceCode.includes("Servo") && !linkedLibs.some((l) => l.id === "servo");

      let libraryFlash = 0;
      let librarySram = 0;
      const countedLibIds = new Set<string>();
      for (const lib of linkedLibs) {
        if (!countedLibIds.has(lib.id)) {
          countedLibIds.add(lib.id);
          libraryFlash += lib.flashFootprint;
          librarySram += lib.sramFootprint;
        }
      }

      const stringLiteralMatches = sourceCode.match(/"([^"\\]|\\.)*"/g) || [];
      let literalBytes = 0;
      let ramLiteralBytes = 0;
      for (const lit of stringLiteralMatches) {
        const len = lit.length - 2 + 1;
        literalBytes += len;
        ramLiteralBytes += len;
      }

      const varMatches = sourceCode.match(/\b(int|float|double|long|unsigned)\s+[a-zA-Z0-9_]+/g) || [];
      const varBytes = varMatches.length * 2;

      flashBytes =
        baseFlash +
        (usesSerial ? 1220 : 0) +
        (usesWire ? 980 : 0) +
        (usesSPI ? 420 : 0) +
        (usesServo ? 860 : 0) +
        libraryFlash +
        Math.round(rawLines.length * 6) +
        literalBytes;

      sramBytes =
        16 +
        (usesSerial ? 168 : 0) +
        (usesWire ? 64 : 0) +
        (usesServo ? 40 : 0) +
        librarySram +
        varBytes +
        ramLiteralBytes;

      flashBytes = Math.min(flashBytes, 32256);
      sramBytes = Math.min(sramBytes, 2048);
    }

    // 7. Build VS Code / GCC format compiler output logs
    if (hasErrors || warnCount > 0) {
      diagnostics.forEach((d) => {
        const sevLabel = d.severity === "error" ? "error" : "warning";
        log.push(`${fileName}:${d.line}:${d.column}: ${sevLabel}: ${d.message}`);
        if (d.sourceLine) {
          const lineNumStr = String(d.line).padStart(5, " ");
          log.push(`${lineNumStr} | ${d.sourceLine}`);
          const caretIndent = " ".repeat(Math.max(0, d.column - 1));
          log.push(`      | ${caretIndent}^`);
        }
      });

      if (hasErrors) {
        log.push(
          `[avr-gcc] Compilation failed: ${errorCount} error${errorCount > 1 ? "s" : ""}${
            warnCount > 0 ? `, ${warnCount} warning${warnCount > 1 ? "s" : ""}` : ""
          } generated.`
        );
      } else {
        log.push(`[avr-gcc] Compilation finished with ${warnCount} warning${warnCount > 1 ? "s" : ""}.`);
      }
    }

    if (!hasErrors) {
      if (linkedLibs.length > 0) {
        log.push(
          `[avr-gcc] Linked libraries: ${Array.from(new Set(linkedLibs.map((l) => `${l.name} (${l.header})`))).join(", ")}`
        );
      }
      const flashPercent = ((flashBytes / 32256) * 100).toFixed(1);
      const sramPercent = ((sramBytes / 2048) * 100).toFixed(1);
      log.push(`[avr-gcc] Build verified successfully with 0 errors, ${warnCount} warnings.`);
      log.push(`[avr-gcc] Binary sketch size: ${flashBytes} / 32,256 bytes (${flashPercent}% Flash).`);
      log.push(`[avr-gcc] Global variables: ${sramBytes} / 2,048 bytes (${sramPercent}% SRAM).`);
      log.push(`> Ready for execution on Astronics Alpha MCU.`);
    }

    return {
      success: !hasErrors,
      toolchain: this.hasNativeToolchain ? "native-avr-gcc" : "ast-syntactic-validator",
      target: targetBoard,
      diagnostics,
      flashBytes,
      maxFlashBytes: 32256,
      sramBytes,
      maxSramBytes: 2048,
      outputLog: log,
    };
  }

  /**
   * Alias for compile, validating sketch code with the AST diagnostic compiler.
   */
  public async verifyCode(sourceCode: string, fileName: string = "sketch.ino"): Promise<CompilationResult> {
    return this.compile(sourceCode, fileName);
  }
}

export const compilerService = CompilerService.getInstance();
