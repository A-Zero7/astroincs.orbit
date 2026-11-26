import { describe, it, expect, vi, beforeEach } from "vitest";
import { GeminiCodeService, formatGeminiErrorMessage, isGeminiApiKeyError } from "../core/ai/geminiCodeService";
import type { CompilationDiagnostic } from "../core/firmware/compilerService";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: mockGenerateContent,
      };
    },
  };
});

describe("GeminiCodeService", () => {
  let service: GeminiCodeService;
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage = {};
    const storageObj = {
      getItem: (key: string) => mockStorage[key] ?? null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      },
      clear: () => {
        mockStorage = {};
      },
    };
    vi.stubGlobal("window", {
      localStorage: storageObj,
    });
    vi.stubGlobal("localStorage", storageObj);
    service = GeminiCodeService.getInstance();
  });

  describe("resolveApiKey", () => {
    it("returns explicit key when provided", () => {
      const key = service.resolveApiKey("custom-api-key-123");
      expect(key).toBe("custom-api-key-123");
    });

    it("resolves key from localStorage astronia.settings", () => {
      window.localStorage.setItem(
        "astronia.settings",
        JSON.stringify({ geminiApiKey: "stored-storage-key-456" })
      );
      const key = service.resolveApiKey();
      expect(key).toBe("stored-storage-key-456");
    });

    it("returns empty string when no key is configured", () => {
      const key = service.resolveApiKey();
      expect(key).toBe("");
    });
  });

  describe("extractCodeBlock", () => {
    it("extracts code from ```cpp markdown fences", () => {
      const raw = "Here is the code:\n```cpp\nvoid setup() {\n  pinMode(13, OUTPUT);\n}\n```\nHope this helps!";
      const code = service.extractCodeBlock(raw);
      expect(code).toBe("void setup() {\n  pinMode(13, OUTPUT);\n}");
    });

    it("extracts code from ```arduino markdown fences", () => {
      const raw = "```arduino\nvoid loop() {\n  digitalWrite(13, HIGH);\n}\n```";
      const code = service.extractCodeBlock(raw);
      expect(code).toBe("void loop() {\n  digitalWrite(13, HIGH);\n}");
    });

    it("extracts code from untagged ``` fences", () => {
      const raw = "```\nint x = 42;\n```";
      const code = service.extractCodeBlock(raw);
      expect(code).toBe("int x = 42;");
    });

    it("returns trimmed raw string if no fences are found", () => {
      const raw = "  void setup() {}  ";
      const code = service.extractCodeBlock(raw);
      expect(code).toBe("void setup() {}");
    });

    it("handles empty string gracefully", () => {
      expect(service.extractCodeBlock("")).toBe("");
    });
  });

  describe("generateSketch", () => {
    it("throws error if no API key is provided or found", async () => {
      await expect(
        service.generateSketch({ prompt: "Blink an LED on pin 13" })
      ).rejects.toThrow(/Gemini API Key missing/i);
    });

    it("generates sketch using gemini-3.8-flash and returns clean code", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: "```cpp\nvoid setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n}\n```",
      });

      const result = await service.generateSketch({
        prompt: "Blink LED",
        circuitContext: ["Red LED (Pin 13)"],
        apiKey: "test-valid-key",
      });

      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
      const firstCall = mockGenerateContent.mock.calls[0];
      expect(firstCall).toBeDefined();
      const callArgs = firstCall![0] as { model: string; contents: string };
      expect(callArgs.model).toBe("gemini-3.8-flash");
      expect(callArgs.contents).toContain("Blink LED");
      expect(callArgs.contents).toContain("Red LED (Pin 13)");
      expect(result).toBe("void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n}");
    });
  });

  describe("fixCompilationErrors", () => {
    it("throws error if no API key is provided or found", async () => {
      const diags: CompilationDiagnostic[] = [
        { line: 2, column: 10, message: "expected ';'", severity: "error", file: "sketch.ino" },
      ];
      await expect(
        service.fixCompilationErrors({
          code: "void setup() { int x = 1 }",
          diagnostics: diags,
        })
      ).rejects.toThrow(/Gemini API Key missing/i);
    });

    it("returns original code without calling API if diagnostics array is empty", async () => {
      const code = "void setup() {} void loop() {}";
      const result = await service.fixCompilationErrors({
        code,
        diagnostics: [],
        apiKey: "test-key",
      });

      expect(mockGenerateContent).not.toHaveBeenCalled();
      expect(result.fixedCode).toBe(code);
      expect(result.explanation).toContain("No compilation errors");
    });

    it("fixes errors and returns explanation using gemini-3.8-flash", async () => {
      const badCode = "void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}";
      const fixedCode = "void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {}";

      mockGenerateContent.mockResolvedValueOnce({
        text: `EXPLANATION: Added missing semicolon to statement on line 2.\nCODE:\n\`\`\`cpp\n${fixedCode}\n\`\`\``,
      });

      const diags: CompilationDiagnostic[] = [
        { line: 2, column: 22, message: "expected ';'", severity: "error", file: "sketch.ino" },
      ];

      const res = await service.fixCompilationErrors({
        code: badCode,
        diagnostics: diags,
        apiKey: "test-key",
      });

      expect(mockGenerateContent).toHaveBeenCalledTimes(1);
      const fixCall = mockGenerateContent.mock.calls[0];
      expect(fixCall).toBeDefined();
      const callArgs = fixCall![0] as { model: string; contents: string };
      expect(callArgs.model).toBe("gemini-3.8-flash");
      expect(callArgs.contents).toContain("expected ';'");
      expect(callArgs.contents).toContain("Line 2, Column 22");
      expect(res.fixedCode).toBe(fixedCode);
      expect(res.explanation).toContain("Added missing semicolon");
    });

    it("configures maxOutputTokens: 2048 and candidate model for fast low-latency generation", async () => {
      mockGenerateContent.mockResolvedValueOnce({
        text: "```cpp\nvoid setup() {}\nvoid loop() {}\n```",
      });

      await service.generateSketch({
        prompt: "Simple test",
        apiKey: "test-key",
      });

      const firstCall = mockGenerateContent.mock.calls[0];
      const callArgs = firstCall![0] as any;
      expect(callArgs.config?.maxOutputTokens).toBe(2048);
      expect(callArgs.model).toBe("gemini-3.8-flash");
    });
  });

  describe("formatGeminiErrorMessage & isGeminiApiKeyError", () => {
    it("extracts clean message from Google JSON error format", () => {
      const googleJson = JSON.stringify({
        error: {
          code: 404,
          message: "This model models/gemini-2.0-flash is no longer available.",
          status: "NOT_FOUND",
        },
      });

      const formatted = formatGeminiErrorMessage(googleJson);
      expect(formatted).toBe("This model models/gemini-2.0-flash is no longer available.");
    });

    it("identifies true API key errors correctly", () => {
      expect(isGeminiApiKeyError("API key not valid")).toBe(true);
      expect(isGeminiApiKeyError("401 Unauthorized")).toBe(true);
      expect(isGeminiApiKeyError("403 Forbidden")).toBe(true);
      expect(isGeminiApiKeyError("RESOURCE_EXHAUSTED")).toBe(true);
      expect(isGeminiApiKeyError("404 Model not found")).toBe(false);
      expect(isGeminiApiKeyError("Network connection reset")).toBe(false);
    });
  });
});
