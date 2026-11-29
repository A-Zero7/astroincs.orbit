/**
 * Gemini AI Code Generation & Correction Service
 * Uses official @google/genai SDK streaming APIs via centralized modelConfig.
 */
import { GoogleGenAI } from "@google/genai";
import type { CompilationDiagnostic } from "../firmware/compilerService";
import { GEMINI_MODEL_CONFIG, getGeminiModelCandidates } from "./modelConfig";

export interface CodeGenerationParams {
  prompt: string;
  circuitContext?: string[] | undefined;
  apiKey?: string | undefined;
  onChunk?: ((partialText: string) => void) | undefined;
  signal?: AbortSignal | undefined;
}

export interface CodeFixParams {
  code: string;
  diagnostics: CompilationDiagnostic[];
  circuitContext?: string[] | undefined;
  apiKey?: string | undefined;
  onChunk?: ((partialText: string) => void) | undefined;
  signal?: AbortSignal | undefined;
}

export interface ChatReplyParams {
  prompt: string;
  circuitContext?: string[] | undefined;
  code?: string | undefined;
  apiKey?: string | undefined;
  onChunk?: ((partialText: string) => void) | undefined;
  signal?: AbortSignal | undefined;
}

export interface CodeFixResult {
  fixedCode: string;
  explanation: string;
}

function createAbortError(message = "Generation cancelled."): Error {
  if (typeof DOMException !== "undefined") {
    const err = new DOMException(message, "AbortError");
    return err as unknown as Error;
  }
  const err = new Error(message);
  err.name = "AbortError";
  return err;
}

/**
 * Checks whether an error represents an intentional AbortController cancellation.
 */
export function isGeminiAbortError(err: unknown): boolean {
  if (!err) return false;
  if (typeof err === "object" && "name" in err && (err as { name?: string }).name === "AbortError") {
    return true;
  }
  return false;
}

/**
 * Checks whether an error is caused by missing, invalid, or expired Gemini API credentials.
 */
export function isGeminiApiKeyError(err: unknown): boolean {
  if (!err || isGeminiAbortError(err)) return false;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes("api key") ||
    lower.includes("api_key") ||
    lower.includes("apikey") ||
    lower.includes("unauthorized") ||
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("forbidden") ||
    lower.includes("permission_denied") ||
    lower.includes("permission denied") ||
    lower.includes("consumer_invalid") ||
    lower.includes("invalid key") ||
    lower.includes("key missing") ||
    lower.includes("quota") ||
    lower.includes("resource_exhausted")
  );
}

/**
 * Extracts a clean, human-readable error description from Gemini API responses or errors,
 * parsing inner JSON objects if Google returned a raw JSON error string.
 */
export function formatGeminiErrorMessage(err: unknown): string {
  if (!err) return "Astronia request failed.";
  const rawMsg = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(rawMsg);
    if (parsed?.error?.message && typeof parsed.error.message === "string") {
      return parsed.error.message;
    }
  } catch {
    const start = rawMsg.indexOf("{");
    const end = rawMsg.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(rawMsg.slice(start, end + 1));
        if (parsed?.error?.message && typeof parsed.error.message === "string") {
          return parsed.error.message;
        }
      } catch {
        // Fall through
      }
    }
  }
  return rawMsg;
}

interface StreamAttemptOptions {
  contents: string;
  systemInstruction: string;
  temperature: number;
  onChunk?: ((partialText: string) => void) | undefined;
  signal?: AbortSignal | undefined;
}

export class GeminiCodeService {
  private static instance: GeminiCodeService | null = null;

  public static getInstance(): GeminiCodeService {
    if (!GeminiCodeService.instance) {
      GeminiCodeService.instance = new GeminiCodeService();
    }
    return GeminiCodeService.instance;
  }

  private async streamWithWatchdogs(
    ai: GoogleGenAI,
    model: string,
    options: StreamAttemptOptions
  ): Promise<string> {
    if (options.signal?.aborted) {
      throw createAbortError();
    }

    const attemptController = new AbortController();
    let timeoutReason: "first_token" | "idle" | null = null;
    let firstTokenTimer: ReturnType<typeof setTimeout> | null = null;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    let gotFirstChunk = false;

    const clearWatchdogs = () => {
      if (firstTokenTimer !== null) {
        clearTimeout(firstTokenTimer);
        firstTokenTimer = null;
      }
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    };

    const armIdleWatchdog = () => {
      if (idleTimer !== null) {
        clearTimeout(idleTimer);
      }
      idleTimer = setTimeout(() => {
        timeoutReason = "idle";
        attemptController.abort();
      }, GEMINI_MODEL_CONFIG.idleChunkTimeoutMs);
    };

    const onParentAbort = () => {
      attemptController.abort();
    };
    options.signal?.addEventListener("abort", onParentAbort, { once: true });

    firstTokenTimer = setTimeout(() => {
      if (!gotFirstChunk) {
        timeoutReason = "first_token";
        attemptController.abort();
      }
    }, GEMINI_MODEL_CONFIG.firstTokenTimeoutMs);

    try {
      const modelsApi = ai.models as unknown as {
        generateContentStream?: (params: Record<string, unknown>) => Promise<AsyncIterable<{ text?: string }>>;
        generateContent?: (params: Record<string, unknown>) => Promise<{ text?: string }>;
      };

      const config = {
        systemInstruction: options.systemInstruction,
        temperature: options.temperature,
        maxOutputTokens: GEMINI_MODEL_CONFIG.maxOutputTokens,
        abortSignal: attemptController.signal,
      };

      if (typeof modelsApi?.generateContentStream === "function") {
        let stream: AsyncIterable<{ text?: string }>;
        try {
          stream = await modelsApi.generateContentStream({
            model,
            contents: options.contents,
            config,
          });
        } catch (err: unknown) {
          const status = typeof err === "object" && err !== null && "status" in err ? (err as { status?: number }).status : undefined;
          if (status === 400) {
            stream = await modelsApi.generateContentStream({
              model,
              contents: options.contents,
              config: {
                systemInstruction: options.systemInstruction,
                temperature: options.temperature,
                abortSignal: attemptController.signal,
              },
            });
          } else {
            throw err;
          }
        }

        let accumulated = "";
        for await (const chunk of stream) {
          if (options.signal?.aborted) {
            throw createAbortError();
          }
          if (attemptController.signal.aborted) {
            break;
          }
          if (!gotFirstChunk) {
            gotFirstChunk = true;
            if (firstTokenTimer !== null) {
              clearTimeout(firstTokenTimer);
              firstTokenTimer = null;
            }
          }
          armIdleWatchdog();
          const piece = typeof chunk?.text === "string" ? chunk.text : "";
          if (piece.length > 0) {
            accumulated += piece;
            options.onChunk?.(accumulated);
          }
        }

        if (options.signal?.aborted) {
          throw createAbortError();
        }
        if (timeoutReason === "first_token") {
          throw new Error(
            `Gemini model ${model} timed out after ${Math.round(GEMINI_MODEL_CONFIG.firstTokenTimeoutMs / 1000)}s waiting for first token.`
          );
        }
        if (timeoutReason === "idle") {
          throw new Error(
            `Gemini model ${model} stream stalled for ${Math.round(GEMINI_MODEL_CONFIG.idleChunkTimeoutMs / 1000)}s without chunks.`
          );
        }

        if (accumulated.trim().length > 0) {
          return accumulated.trim();
        }
        throw new Error(`Gemini model ${model} returned an empty response.`);
      }

      if (typeof modelsApi?.generateContent === "function") {
        const timeoutPromise = new Promise<never>((_, reject) => {
          attemptController.signal.addEventListener(
            "abort",
            () => {
              if (options.signal?.aborted) {
                reject(createAbortError());
              } else if (timeoutReason === "first_token") {
                reject(
                  new Error(
                    `Gemini model ${model} timed out after ${Math.round(GEMINI_MODEL_CONFIG.firstTokenTimeoutMs / 1000)}s waiting for response.`
                  )
                );
              } else {
                reject(createAbortError());
              }
            },
            { once: true }
          );
        });

        const response = await Promise.race([
          modelsApi.generateContent({
            model,
            contents: options.contents,
            config,
          }),
          timeoutPromise,
        ]);

        const text = typeof response?.text === "string" ? response.text.trim() : "";
        if (text.length > 0) {
          gotFirstChunk = true;
          options.onChunk?.(text);
          return text;
        }
        throw new Error(`Gemini model ${model} returned an empty response.`);
      }

      throw new Error("Gemini SDK generateContentStream is unavailable.");
    } catch (err: unknown) {
      if (options.signal?.aborted || isGeminiAbortError(err)) {
        if (timeoutReason === "first_token" && !options.signal?.aborted) {
          throw new Error(
            `Gemini model ${model} timed out after ${Math.round(GEMINI_MODEL_CONFIG.firstTokenTimeoutMs / 1000)}s waiting for first token.`
          );
        }
        if (timeoutReason === "idle" && !options.signal?.aborted) {
          throw new Error(
            `Gemini model ${model} stream stalled for ${Math.round(GEMINI_MODEL_CONFIG.idleChunkTimeoutMs / 1000)}s without chunks.`
          );
        }
        throw createAbortError();
      }
      throw err;
    } finally {
      clearWatchdogs();
      options.signal?.removeEventListener("abort", onParentAbort);
    }
  }

  /**
   * Executes Gemini streaming generation across centrally configured model candidates.
   */
  private async executeWithFallback(
    ai: GoogleGenAI,
    options: StreamAttemptOptions
  ): Promise<string> {
    if (options.signal?.aborted) {
      throw createAbortError();
    }

    let lastError: Error | null = null;
    const candidates = getGeminiModelCandidates();

    for (const model of candidates) {
      if (options.signal?.aborted) {
        throw createAbortError();
      }
      try {
        const text = await this.streamWithWatchdogs(ai, model, options);
        if (text.trim().length > 0) {
          return text.trim();
        }
      } catch (err: unknown) {
        if (options.signal?.aborted || isGeminiAbortError(err)) {
          throw createAbortError();
        }
        if (isGeminiApiKeyError(err)) {
          throw new Error(
            "Invalid or expired Gemini API key. Please generate a new API key from Google AI Studio and insert it to continue."
          );
        }
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }

    const cleanMsg = formatGeminiErrorMessage(lastError);
    throw new Error(
      cleanMsg || "Failed to generate response from Gemini AI. Please check your API key and connection."
    );
  }

  /**
   * Resolves the active Gemini API key from explicit param or user's local BYOK settings.
   * Never reads build-time env variables so no developer API key can leak into the client bundle.
   */
  public resolveApiKey(explicitKey?: string): string {
    if (explicitKey && explicitKey.trim()) {
      return explicitKey.trim();
    }
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const stored = window.localStorage.getItem("astronia.settings");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.geminiApiKey && typeof parsed.geminiApiKey === "string" && parsed.geminiApiKey.trim()) {
            return parsed.geminiApiKey.trim();
          }
        }
      }
    } catch {
      // Fallback
    }

    return "";
  }

  /**
   * Extracts clean C++ code from model response that may contain markdown fences.
   */
  public extractCodeBlock(raw: string): string {
    if (!raw) return "";

    const fenceMatch = /```(?:cpp|arduino|c\+\+|c)?\s*([\s\S]*?)```/i.exec(raw);
    if (fenceMatch && fenceMatch[1]) {
      return fenceMatch[1].trim();
    }

    return raw.trim();
  }

  /**
   * Streams an Arduino C++ sketch based on a natural language prompt and circuit hardware context.
   */
  public async generateSketch(params: CodeGenerationParams): Promise<string> {
    if (params.signal?.aborted) {
      throw createAbortError();
    }

    const key = this.resolveApiKey(params.apiKey);
    if (!key) {
      throw new Error(
        "Gemini API Key missing. Please generate a new API key from Google AI Studio and insert it to continue."
      );
    }

    const ai = new GoogleGenAI({ apiKey: key });

    const hardwareContextStr =
      params.circuitContext && params.circuitContext.length > 0
        ? `\nActive Circuit Hardware Context:\n${params.circuitContext.map((c) => `- ${c}`).join("\n")}\n`
        : "";

    const userPrompt = `Target Hardware: Astronics Alpha Development Board (ATmega328P @ 16.0MHz, 5V logic).
${hardwareContextStr}
Task: Write a complete, production-ready Arduino C++ sketch satisfying this request:
"${params.prompt}"

Requirements:
1. Always include standard 'void setup()' and 'void loop()'.
2. Use proper Arduino constants (INPUT, OUTPUT, HIGH, LOW, etc.).
3. Configure pins properly in setup().
4. Output ONLY valid, compilable C++ code enclosed in a \`\`\`cpp ... \`\`\` block.`;

    const outputText = await this.executeWithFallback(ai, {
      contents: userPrompt,
      systemInstruction:
        "You are an expert embedded systems firmware engineer for the Astronics Alpha microcontroller board (ATmega328P @ 16.0MHz). Write clean, compilable, idiomatic Arduino C++ code matching the requested hardware. Output only the code block without conversational filler.",
      temperature: 0.2,
      onChunk: params.onChunk,
      signal: params.signal,
    });

    const extracted = this.extractCodeBlock(outputText);
    if (!extracted) {
      throw new Error("Gemini returned an empty response. Please retry.");
    }
    return extracted;
  }

  /**
   * Streams repairs and corrections for compilation errors in an Arduino C++ sketch.
   */
  public async fixCompilationErrors(params: CodeFixParams): Promise<CodeFixResult> {
    if (params.signal?.aborted) {
      throw createAbortError();
    }

    if (!params.diagnostics || params.diagnostics.length === 0) {
      return {
        fixedCode: params.code,
        explanation: "No compilation errors provided to fix.",
      };
    }

    const key = this.resolveApiKey(params.apiKey);
    if (!key) {
      throw new Error(
        "Gemini API Key missing. Please generate a new API key from Google AI Studio and insert it to continue."
      );
    }

    const ai = new GoogleGenAI({ apiKey: key });

    const errorsSummary = params.diagnostics
      .map((d) => `- Line ${d.line}, Column ${d.column}: [${d.severity.toUpperCase()}] ${d.message}`)
      .join("\n");

    const userPrompt = `The following Arduino sketch for Astronics Alpha (ATmega328P @ 16MHz) failed compiler validation:

\`\`\`cpp
${params.code}
\`\`\`

Compiler Diagnostics:
${errorsSummary}

Instructions:
1. Fix all syntax, type, scoping, and semicolon errors in the sketch so it compiles with 0 errors.
2. Keep the original circuit logic intact.
3. Respond in this exact format:

EXPLANATION: <1-2 sentences explaining what was corrected>

\`\`\`cpp
<complete corrected code>
\`\`\``;

    const outputText = await this.executeWithFallback(ai, {
      contents: userPrompt,
      systemInstruction:
        "You are an expert compiler diagnostic engineer for Arduino / AVR C++ sketches targeting the Astronics Alpha (ATmega328P @ 16.0MHz). Fix all syntax and semantic errors, preserve circuit logic, and output the exact requested explanation and code block.",
      temperature: 0.1,
      onChunk: params.onChunk,
      signal: params.signal,
    });

    let explanation = "Fixed compiler errors and syntax issues in sketch.";
    const explMatch = /EXPLANATION:\s*(.*?)(?=\n```|$)/is.exec(outputText);
    if (explMatch && explMatch[1]) {
      explanation = explMatch[1].trim();
    }

    const fixedCode = this.extractCodeBlock(outputText);
    if (!fixedCode) {
      throw new Error("Gemini was unable to generate a corrected sketch. Please retry.");
    }

    return {
      fixedCode,
      explanation,
    };
  }

  /**
   * Streams an engineering response for the Design Studio Astronia chat assistant.
   */
  public async streamChatReply(params: ChatReplyParams): Promise<string> {
    if (params.signal?.aborted) {
      throw createAbortError();
    }

    const key = this.resolveApiKey(params.apiKey);
    if (!key) {
      throw new Error(
        "Gemini API Key missing. Please generate a new API key from Google AI Studio and insert it to continue."
      );
    }

    const ai = new GoogleGenAI({ apiKey: key });
    const hardwareContextStr =
      params.circuitContext && params.circuitContext.length > 0
        ? `Active Circuit Hardware Context:\n${params.circuitContext.map((c) => `- ${c}`).join("\n")}\n`
        : "Active Circuit Hardware Context: Empty canvas (no components placed yet).\n";

    const codeSection =
      params.code && params.code.trim().length > 0
        ? `\nCurrent Firmware Sketch:\n\`\`\`cpp\n${params.code}\n\`\`\`\n`
        : "";

    const userPrompt = `${hardwareContextStr}${codeSection}\nUser Question:\n${params.prompt}`;

    return this.executeWithFallback(ai, {
      contents: userPrompt,
      systemInstruction:
        "You are Astronia, ORBIT's embedded electronics & firmware engineering assistant (Astronics Alpha / ATmega328P @ 16MHz). Answer accurately, concisely, and concretely grounded in the provided circuit context.",
      temperature: 0.25,
      onChunk: params.onChunk,
      signal: params.signal,
    });
  }
}

export const geminiCodeService = GeminiCodeService.getInstance();
