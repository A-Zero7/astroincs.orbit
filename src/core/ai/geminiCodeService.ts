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
  userNotes?: string | undefined;
  allowAuditWhenClean?: boolean | undefined;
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
  unchanged?: boolean;
}

function normalizeCodeForComparison(code: string): string {
  return code.replace(/\r\n/g, "\n").trim();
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
      const interactionsApi = (ai as unknown as {
        interactions?: {
          create?: (
            params: Record<string, unknown>,
            requestOptions?: { signal?: AbortSignal }
          ) => Promise<AsyncIterable<{
            event_type?: string;
            delta?: { type?: string; text?: string };
          }>>;
        };
      }).interactions;

      if (typeof interactionsApi?.create === "function") {
        const stream = await interactionsApi.create(
          {
            model,
            input: options.contents,
            system_instruction: options.systemInstruction,
            stream: true,
            store: false,
            generation_config: {
              max_output_tokens: GEMINI_MODEL_CONFIG.maxOutputTokens,
              thinking_level: "medium",
            },
          },
          { signal: attemptController.signal }
        );

        let accumulated = "";
        for await (const event of stream) {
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
          const piece =
            event?.event_type === "step.delta" &&
            event?.delta?.type === "text" &&
            typeof event.delta.text === "string"
              ? event.delta.text
              : "";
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

      const modelsApi = ai.models as unknown as {
        generateContentStream?: (params: Record<string, unknown>) => Promise<AsyncIterable<{ text?: string }>>;
        generateContent?: (params: Record<string, unknown>) => Promise<{ text?: string }>;
      };

      const config = {
        systemInstruction: options.systemInstruction,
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
   * Extracts all non-empty fenced code blocks from a model response.
   */
  public extractAllCodeBlocks(raw: string): string[] {
    if (!raw) return [];
    const fenceRegex = /```(?:cpp|arduino|c\+\+|c)?\s*([\s\S]*?)```/gi;
    const matches: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = fenceRegex.exec(raw)) !== null) {
      if (match[1] && match[1].trim().length > 0) {
        matches.push(match[1].trim());
      }
    }
    return matches;
  }

  /**
   * Extracts clean C++ code from model response that may contain markdown fences.
   * When multiple code blocks appear (e.g. explanation snippets + repaired sketch),
   * prefers the last non-empty block.
   */
  public extractCodeBlock(raw: string): string {
    if (!raw) return "";
    const matches = this.extractAllCodeBlocks(raw);
    if (matches.length > 0) {
      return matches[matches.length - 1]!;
    }
    return raw.trim();
  }

  private extractPreferredChangedBlock(raw: string, originalCode: string): string {
    const blocks = this.extractAllCodeBlocks(raw);
    if (blocks.length > 0) {
      const normalizedOrig = normalizeCodeForComparison(originalCode);
      for (let i = blocks.length - 1; i >= 0; i--) {
        if (normalizeCodeForComparison(blocks[i]!) !== normalizedOrig) {
          return blocks[i]!;
        }
      }
      return blocks[blocks.length - 1]!;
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
   * Streams repairs and corrections for compilation errors, wiring mismatches, or
   * runtime logic issues in an Arduino C++ sketch.
   */
  public async fixCompilationErrors(params: CodeFixParams): Promise<CodeFixResult> {
    if (params.signal?.aborted) {
      throw createAbortError();
    }

    const hasDiagnostics = Boolean(params.diagnostics && params.diagnostics.length > 0);
    const trimmedNotes = params.userNotes?.trim() || "";
    if (!hasDiagnostics && !params.allowAuditWhenClean && !trimmedNotes) {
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

    const errorsSummary = hasDiagnostics
      ? params.diagnostics
          .map((d) => `- Line ${d.line}, Column ${d.column}: [${d.severity.toUpperCase()}] ${d.message}`)
          .join("\n")
      : "- No local syntax errors reported; inspect carefully for logic bugs, missing setup/libraries, or hardware pin mismatches.";

    const hardwareContextStr =
      params.circuitContext && params.circuitContext.length > 0
        ? `\nActive Circuit Hardware Context:\n${params.circuitContext.map((c) => `- ${c}`).join("\n")}\n`
        : "";

    const userNotesSection = trimmedNotes
      ? `\nRequested Changes / User Issue (MANDATORY TO APPLY):\n"${trimmedNotes}"\n`
      : "";

    const systemInstruction =
      "You are an expert embedded AVR C++ compiler and hardware diagnostic engineer for the Astronics Alpha (ATmega328P @ 16.0MHz). Repair all compiler diagnostics, hardware pin mismatches, and runtime logic defects directly, or apply the user's requested code changes, and return a complete modified sketch.";

    const userPrompt = `Inspect and modify/repair the following Arduino sketch for Astronics Alpha (ATmega328P @ 16MHz):

\`\`\`cpp
${params.code}
\`\`\`
${hardwareContextStr}${userNotesSection}
Diagnostics to Resolve:
${errorsSummary}

Instructions:
1. ${trimmedNotes ? "Apply ALL requested changes from 'Requested Changes / User Issue' above AND fix any syntax, type, scoping, library, pin-assignment, pinMode, or logic errors." : "Identify and fix ALL syntax, type, scoping, library, pin-assignment, pinMode, and logic errors (such as missing pinMode, non-PWM pins used with analogWrite, missing Serial.begin, wrong circuit pins, missing includes, or uninitialized variables) so the sketch compiles cleanly and matches the connected circuit hardware."}
2. NEVER return the exact same input code unchanged when errors, mismatches, improvements, or requested changes exist.
3. Keep unrelated working parts of the sketch intact.
4. Respond in this exact format with ONLY the modified sketch in the code block:

EXPLANATION: <1-2 sentences explaining specifically what was changed or fixed>

\`\`\`cpp
<complete repaired/modified Arduino sketch>
\`\`\``;

    const parseFixResponse = (rawText: string) => {
      let explanation = "Fixed compiler errors and updated sketch.";
      const explMatch = /EXPLANATION:\s*(.*?)(?=\n```|$)/is.exec(rawText);
      if (explMatch && explMatch[1]) {
        explanation = explMatch[1].trim();
      }
      const fixedCode = this.extractPreferredChangedBlock(rawText, params.code);
      return { fixedCode, explanation };
    };

    const outputText = await this.executeWithFallback(ai, {
      contents: userPrompt,
      systemInstruction,
      onChunk: params.onChunk,
      signal: params.signal,
    });

    let { fixedCode, explanation } = parseFixResponse(outputText);
    if (!fixedCode) {
      throw new Error("Gemini was unable to generate a corrected sketch. Please retry.");
    }

    // If the model echoed back the exact same code unchanged despite diagnostics, user notes, or audit mode,
    // run one targeted follow-up pass explicitly forbidding an unchanged echo.
    if (
      normalizeCodeForComparison(fixedCode) === normalizeCodeForComparison(params.code) &&
      (hasDiagnostics || trimmedNotes.length > 0 || params.allowAuditWhenClean)
    ) {
      const retryPrompt = `Your previous response returned the EXACT SAME code unchanged and applied zero edits.
Do NOT repeat the original code verbatim.

Original sketch:
\`\`\`cpp
${params.code}
\`\`\`
${hardwareContextStr}${userNotesSection}
Diagnostics / Audit Findings:
${errorsSummary}

You MUST output a modified, improved, working Arduino sketch that directly resolves the diagnostics, circuit wiring mismatches, or user-requested changes (or fixes missing pinMode/Serial.begin/safety/timing bugs).
Respond ONLY with:
EXPLANATION: <specific changes made>

\`\`\`cpp
<complete modified Arduino sketch>
\`\`\``;

      const retryText = await this.executeWithFallback(ai, {
        contents: retryPrompt,
        systemInstruction,
        onChunk: params.onChunk,
        signal: params.signal,
      });

      const retryParsed = parseFixResponse(retryText);
      if (retryParsed.fixedCode) {
        fixedCode = retryParsed.fixedCode;
        explanation = retryParsed.explanation;
      }
    }

    const unchanged =
      normalizeCodeForComparison(fixedCode) === normalizeCodeForComparison(params.code);

    return {
      fixedCode,
      explanation,
      unchanged,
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
      onChunk: params.onChunk,
      signal: params.signal,
    });
  }
}

export const geminiCodeService = GeminiCodeService.getInstance();
