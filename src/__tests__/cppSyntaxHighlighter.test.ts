import { describe, it, expect } from "vitest";
import {
  tokenizeCppLine,
  tokenizeCppDocument,
  VSCODE_COLORS,
} from "../core/firmware/cppSyntaxHighlighter";

describe("C++ Syntax Highlighter (VS Code Dark+ Palette)", () => {
  it("defines exact VS Code Dark+ color palette values", () => {
    expect(VSCODE_COLORS.comment).toBe("#6A9955");
    expect(VSCODE_COLORS.function).toBe("#DCDCAA");
    expect(VSCODE_COLORS.control).toBe("#C586C0");
    expect(VSCODE_COLORS.type).toBe("#569CD6");
    expect(VSCODE_COLORS.string).toBe("#CE9178");
    expect(VSCODE_COLORS.number).toBe("#B5CEA8");
    expect(VSCODE_COLORS.object).toBe("#4EC9B0");
    expect(VSCODE_COLORS.constant).toBe("#4FC1FF");
    expect(VSCODE_COLORS.variable).toBe("#9CDCFE");
  });

  it("tokenizes comments, functions, keywords, strings, and numbers correctly", () => {
    const line = '  pinMode(13, OUTPUT); // setup pin';
    const res = tokenizeCppLine(line, false);
    
    const types = res.tokens.map((t) => t.type);
    expect(types).toContain("function"); // pinMode
    expect(types).toContain("number"); // 13
    expect(types).toContain("constant"); // OUTPUT
    expect(types).toContain("comment"); // // setup pin
  });

  it("tokenizes Arduino control flow, types, and library objects", () => {
    const doc = [
      '#include <Servo.h>',
      'Servo myservo;',
      'void setup() {',
      '  Serial.begin(115200);',
      '}',
      'void loop() {',
      '  if (x > 0) return;',
      '}',
    ].join("\n");

    const tokenLines = tokenizeCppDocument(doc);
    expect(tokenLines.length).toBe(8);

    // Line 0: preprocessor
    expect(tokenLines[0]?.some((t) => t.type === "preprocessor")).toBe(true);
    // Line 1: object Servo
    expect(tokenLines[1]?.some((t) => t.type === "object" && t.text === "Servo")).toBe(true);
    // Line 2: type void, function setup
    expect(tokenLines[2]?.some((t) => t.type === "type" && t.text === "void")).toBe(true);
    expect(tokenLines[2]?.some((t) => t.type === "function" && t.text === "setup")).toBe(true);
    // Line 3: object Serial, function begin, number 115200
    expect(tokenLines[3]?.some((t) => t.type === "object" && t.text === "Serial")).toBe(true);
    expect(tokenLines[3]?.some((t) => t.type === "function" && t.text === "begin")).toBe(true);
    expect(tokenLines[3]?.some((t) => t.type === "number" && t.text === "115200")).toBe(true);
    // Line 6: control if, return
    expect(tokenLines[6]?.some((t) => t.type === "control" && t.text === "if")).toBe(true);
    expect(tokenLines[6]?.some((t) => t.type === "control" && t.text === "return")).toBe(true);
  });
});

