import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  GeminiCodeService,
  formatGeminiErrorMessage,
  isGeminiAbortError,
  isGeminiApiKeyError,
} from "../core/ai/geminiCodeService";
import { GEMINI_MODEL_CONFIG, getGeminiModelCandidates } from "../core/ai/modelConfig";
import type { CompilationDiagnostic } from "../core/firmware/compilerService";

const mockGenerateContentStream = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContentStream: mockGenerateContentStream,
      };
    },
  };
});

async function* chunksOf(parts: string[]): AsyncGenerator<{ text: string }> {
  for (const text of parts) {
    yield { text };
  }
}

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

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("centralized modelConfig", () => {
    it("uses upgraded Gemini 4 Hydrogen primary and 3.8/3.5 fallbacks without deprecated IDs", () => {
      expect(GEMINI_MODEL_CONFIG.primaryModel).toBe("gemini-4-hydrogen");
      expect(GEMINI_MODEL_CONFIG.fallbackModels).toEqual([
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
      ]);
      expect(GEMINI_MODEL_CONFIG.maxOutputTokens).toBe(16_384);
      expect(GEMINI_MODEL_CONFIG.firstTokenTimeoutMs).toBe(20_000);
      const candidates = getGeminiModelCandidates();
      expect(candidates[0]).toBe("gemini-4-hydrogen");
      expect(candidates).toContain("gemini-3.8-flash");
      expect(candidates).toContain("gemini-3.5-flash-lite");
      for (const id of candidates) {
        expect(id).not.toMatch(/gemini-1\.0|gemini-1\.5|gemini-2\.0|gemini-2\.5/);
      }
    });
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

  describe("generateSketch (streaming)", () => {
    it("throws error if no API key is provided or found", async () => {
      await expect(
        service.generateSketch({ prompt: "Blink an LED on pin 13" })
      ).rejects.toThrow(/Gemini API Key missing/i);
    });

    it("streams chunks with onChunk using configured primary model and returns clean code", async () => {
      mockGenerateContentStream.mockResolvedValueOnce(
        chunksOf([
          "```cpp\nvoid setup() {\n",
          "  pinMode(13, OUTPUT);\n}\n",
          "void loop() {\n  digitalWrite(13, HIGH);\n}\n```",
        ])
      );

      const seenPartials: string[] = [];
      const result = await service.generateSketch({
        prompt: "Blink LED",
        circuitContext: ["Red LED (Pin 13)"],
        apiKey: "test-valid-key",
        onChunk: (partial) => seenPartials.push(partial),
      });

      expect(mockGenerateContentStream).toHaveBeenCalledTimes(1);
      const firstCall = mockGenerateContentStream.mock.calls[0];
      expect(firstCall).toBeDefined();
      const callArgs = firstCall![0] as {
        model: string;
        contents: string;
        config: { maxOutputTokens: number; abortSignal: AbortSignal };
      };
      expect(callArgs.model).toBe(GEMINI_MODEL_CONFIG.primaryModel);
      expect(callArgs.config.maxOutputTokens).toBe(16_384);
      expect((callArgs.config as Record<string, unknown>).temperature).toBeUndefined();
      expect(callArgs.config.abortSignal).toBeInstanceOf(AbortSignal);
      expect(callArgs.contents).toContain("Blink LED");
      expect(callArgs.contents).toContain("Red LED (Pin 13)");
      expect(seenPartials.length).toBe(3);
      expect(seenPartials[2]).toContain("digitalWrite(13, HIGH);");
      expect(result).toBe(
        "void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {\n  digitalWrite(13, HIGH);\n}"
      );
    });

    it("falls back to secondary model if primary stream fails with transient error", async () => {
      mockGenerateContentStream
        .mockRejectedValueOnce(new Error("Service unavailable 503"))
        .mockResolvedValueOnce(chunksOf(["```cpp\nvoid setup() {}\nvoid loop() {}\n```"]));

      const result = await service.generateSketch({
        prompt: "Simple blink",
        apiKey: "test-key",
      });

      expect(mockGenerateContentStream).toHaveBeenCalledTimes(2);
      expect(mockGenerateContentStream.mock.calls[0]![0].model).toBe("gemini-4-hydrogen");
      expect(mockGenerateContentStream.mock.calls[1]![0].model).toBe("gemini-3.8-flash");
      expect(result).toBe("void setup() {}\nvoid loop() {}");
    });

    it("aborts immediately when user stops generation via AbortSignal without trying fallback", async () => {
      const controller = new AbortController();
      mockGenerateContentStream.mockImplementationOnce(async () => {
        async function* stalledStream() {
          yield { text: "```cpp\nvoid setup() {" };
          await new Promise<void>((resolve) => {
            controller.signal.addEventListener("abort", () => resolve(), { once: true });
          });
        }
        return stalledStream();
      });

      const promise = service.generateSketch({
        prompt: "Blink LED",
        apiKey: "test-key",
        signal: controller.signal,
      });

      await new Promise((r) => setTimeout(r, 15));
      controller.abort();

      await expect(promise).rejects.toSatisfy((err: unknown) => isGeminiAbortError(err));
      expect(mockGenerateContentStream).toHaveBeenCalledTimes(1);
    });

    it("triggers first-token watchdog timeout after 20s and cleans up", async () => {
      vi.useFakeTimers();
      mockGenerateContentStream.mockImplementation(
        ({ config }: { config: { abortSignal: AbortSignal } }) =>
          new Promise((_, reject) => {
            config.abortSignal.addEventListener(
              "abort",
              () => {
                const err = new Error("Aborted by timeout");
                err.name = "AbortError";
                reject(err);
              },
              { once: true }
            );
          })
      );

      const promise = service.generateSketch({
        prompt: "Blink LED",
        apiKey: "test-key",
      });

      const assertion = expect(promise).rejects.toThrow(/timed out/i);
      await vi.advanceTimersByTimeAsync(20_000 * 3 + 100);
      await assertion;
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

      expect(mockGenerateContentStream).not.toHaveBeenCalled();
      expect(result.fixedCode).toBe(code);
      expect(result.explanation).toContain("No compilation errors");
    });

    it("fixes errors and returns explanation using primary model stream", async () => {
      const badCode = "void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}";
      const fixedCode = "void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {}";

      mockGenerateContentStream.mockResolvedValueOnce(
        chunksOf([
          "EXPLANATION: Added missing semicolon to statement on line 2.\n",
          `CODE:\n\`\`\`cpp\n${fixedCode}\n\`\`\``,
        ])
      );

      const diags: CompilationDiagnostic[] = [
        { line: 2, column: 22, message: "expected ';'", severity: "error", file: "sketch.ino" },
      ];

      const res = await service.fixCompilationErrors({
        code: badCode,
        diagnostics: diags,
        apiKey: "test-key",
      });

      expect(mockGenerateContentStream).toHaveBeenCalledTimes(1);
      const fixCall = mockGenerateContentStream.mock.calls[0];
      expect(fixCall).toBeDefined();
      const callArgs = fixCall![0] as { model: string; contents: string };
      expect(callArgs.model).toBe("gemini-4-hydrogen");
      expect(callArgs.contents).toContain("expected ';'");
      expect(callArgs.contents).toContain("Line 2, Column 22");
      expect(res.fixedCode).toBe(fixedCode);
      expect(res.explanation).toContain("Added missing semicolon");
    });

    it("retries automatically if Gemini returns the exact same code unchanged", async () => {
      const badCode = "void setup() {\n  pinMode(13, OUTPUT)\n}\nvoid loop() {}";
      const repairedCode = "void setup() {\n  pinMode(13, OUTPUT);\n}\nvoid loop() {}";

      mockGenerateContentStream
        .mockResolvedValueOnce(
          chunksOf([`EXPLANATION: Looked at code.\n\`\`\`cpp\n${badCode}\n\`\`\``])
        )
        .mockResolvedValueOnce(
          chunksOf([`EXPLANATION: Fixed missing semicolon on line 2.\n\`\`\`cpp\n${repairedCode}\n\`\`\``])
        );

      const diags: CompilationDiagnostic[] = [
        { line: 2, column: 22, message: "expected ';'", severity: "error", file: "sketch.ino" },
      ];

      const res = await service.fixCompilationErrors({
        code: badCode,
        diagnostics: diags,
        apiKey: "test-key",
      });

      expect(mockGenerateContentStream).toHaveBeenCalledTimes(2);
      expect(res.fixedCode).toBe(repairedCode);
      expect(res.unchanged).toBe(false);
    });

    it("prefers a changed code block over an echoed original block when multiple blocks appear", async () => {
      const originalCode = "void setup() {\n  digitalWrite(13, HIGH);\n}\nvoid loop() {}";
      const updatedCode = "void setup() {\n  pinMode(13, OUTPUT);\n  digitalWrite(13, HIGH);\n}\nvoid loop() {}";

      mockGenerateContentStream.mockResolvedValueOnce(
        chunksOf([
          `EXPLANATION: Added missing pinMode(13, OUTPUT).\n\`\`\`cpp\n${updatedCode}\n\`\`\`\nOriginal was:\n\`\`\`cpp\n${originalCode}\n\`\`\``,
        ])
      );

      const res = await service.fixCompilationErrors({
        code: originalCode,
        diagnostics: [],
        allowAuditWhenClean: true,
        apiKey: "test-key",
      });

      expect(mockGenerateContentStream).toHaveBeenCalledTimes(1);
      expect(res.fixedCode).toBe(updatedCode);
      expect(res.unchanged).toBe(false);
    });
  });

  describe("formatGeminiErrorMessage & isGeminiApiKeyError", () => {
    it("extracts clean message from Google JSON error format", () => {
      const googleJson = JSON.stringify({
        error: {
          code: 404,
          message: "Model not found.",
          status: "NOT_FOUND",
        },
      });
      const formatted = formatGeminiErrorMessage(googleJson);
      expect(formatted).toBe("Model not found.");
    });

    it("detects API key errors accurately", () => {
      expect(isGeminiApiKeyError(new Error("API_KEY_INVALID"))).toBe(true);
      expect(isGeminiApiKeyError(new Error("403 Forbidden"))).toBe(true);
      expect(isGeminiApiKeyError(new Error("Network offline"))).toBe(false);
    });
  });
});
