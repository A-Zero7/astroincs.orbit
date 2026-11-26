/**
 * Gemini AI Code Generation & Correction Service
 * Uses official @google/genai SDK with gemini-3.8-flash for rapid, accurate Arduino C++ generation and repair.
 */
import { GoogleGenAI } from "@google/genai";
import type { CompilationDiagnostic } from "../firmware/compilerService";

export interface CodeGenerationParams {
  prompt: string;
  circuitContext?: string[] | undefined;
  apiKey?: string | undefined;
}

export interface CodeFixParams {
  code: string;
  diagnostics: CompilationDiagnostic[];
  circuitContext?: string[] | undefined;
  apiKey?: string | undefined;
}

export interface CodeFixResult {
  fixedCode: string;
  explanation: string;
}

/**
 * Checks whether an error is caused by missing, invalid, or expired Gemini API credentials.
 */
export function isGeminiApiKeyError(err: unknown): boolean {
  if (!err) return false;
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

export class GeminiCodeService {
  private static instance: GeminiCodeService | null = null;
  private defaultModel = "gemini-3.8-flash";

  public static getInstance(): GeminiCodeService {
    if (!GeminiCodeService.instance) {
      GeminiCodeService.instance = new GeminiCodeService();
    }
    return GeminiCodeService.instance;
  }

  /**
   * Helper to extract generated text from an Interaction response object.
   */
  private extractInteractionText(res: any): string {
    if (!res) return "";
    if (typeof res.output_text === "string" && res.output_text.trim()) {
      return res.output_text.trim();
    }
    if (Array.isArray(res.steps)) {
      for (const step of res.steps) {
        if (Array.isArray(step?.content)) {
          for (const c of step.content) {
            if (Array.isArray(c?.parts)) {
              for (const p of c.parts) {
                if (typeof p?.text === "string" && p.text.trim()) {
                  return p.text.trim();
                }
              }
            }
          }
        }
      }
    }
    return "";
  }

  /**
   * Executes Gemini generation with automatic resilient model fallback and optional low-latency config.
   */
  private async executeWithFallback(
    ai: any,
    contents: string,
    systemInstruction: string,
    temperature = 0.2,
    apiKey?: string
  ): Promise<string> {
    let lastError: Error | null = null;

    // 1. Try standard generateContent with globally available production models
    const generateContentModels = [
      this.defaultModel,
      "gemini-1.5-flash",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-flash-latest",
    ];

    if (ai.models && typeof ai.models.generateContent === "function") {
      for (const model of generateContentModels) {
        try {
          const config: any = {
            systemInstruction,
            temperature,
            maxOutputTokens: 2048,
          };

          let response: any;
          try {
            response = await ai.models.generateContent({
              model,
              contents,
              config,
            });
          } catch (err: any) {
            // If any model rejected extra options, retry with minimal config
            if (config.maxOutputTokens && err?.status === 400) {
              response = await ai.models.generateContent({
                model,
                contents,
                config: { systemInstruction, temperature },
              });
            } else {
              throw err;
            }
          }

          const text = response?.text || "";
          if (text && text.trim().length > 0) {
            return text.trim();
          }
        } catch (err: any) {
          lastError = err instanceof Error ? err : new Error(String(err));
          if (isGeminiApiKeyError(err)) {
            throw new Error("Invalid or expired Gemini API key. Please generate a new API key from Google AI Studio and insert it to continue.");
          }
        }
      }
    }

    // 2. Direct REST API fallback with native browser fetch
    if (apiKey) {
      for (const model of ["gemini-2.0-flash", "gemini-1.5-flash", "gemini-2.5-flash"]) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: contents }] }],
              systemInstruction: { parts: [{ text: systemInstruction }] },
              generationConfig: {
                temperature,
                maxOutputTokens: 2048,
              },
            }),
          });
          if (res.ok) {
            const data = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text && text.trim().length > 0) {
              return text.trim();
            }
          }
        } catch (fetchErr: any) {
          lastError = fetchErr instanceof Error ? fetchErr : new Error(String(fetchErr));
        }
      }
    }

    // 3. Try official Interactions API if available
    if (ai.interactions && typeof ai.interactions.create === "function") {
      try {
        const resp = await ai.interactions.create({
          model: this.defaultModel,
          input: contents,
          system_instruction: systemInstruction,
          generation_config: {
            temperature,
            max_output_tokens: 2048,
          },
        });

        const text = this.extractInteractionText(resp);
        if (text && text.trim().length > 0) {
          return text.trim();
        }
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (isGeminiApiKeyError(err)) {
          throw new Error("Invalid or expired Gemini API key. Please generate a new API key from Google AI Studio and insert it to continue.");
        }
      }
    }

    if (lastError && isGeminiApiKeyError(lastError)) {
      throw new Error("Invalid or expired Gemini API key. Please generate a new API key from Google AI Studio and insert it to continue.");
    }

    const cleanMsg = formatGeminiErrorMessage(lastError);
    throw new Error(cleanMsg || "Failed to generate response from Gemini AI. Please check your API key and connection.");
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

    // Match ```cpp ... ``` or ```arduino ... ``` or ``` ... ```
    const fenceMatch = /```(?:cpp|arduino|c\+\+|c)?\s*([\s\S]*?)```/i.exec(raw);
    if (fenceMatch && fenceMatch[1]) {
      return fenceMatch[1].trim();
    }

    // If no markdown fence, check if raw string looks like C++ code
    return raw.trim();
  }

  /**
   * Writes a new Arduino C++ sketch based on a natural language prompt and circuit hardware context.
   */
  public async generateSketch(params: CodeGenerationParams): Promise<string> {
    const key = this.resolveApiKey(params.apiKey);
    if (!key) {
      throw new Error(
        "Gemini API Key missing. Please generate a new API key from Google AI Studio and insert it to continue."
      );
    }

    const ai = new GoogleGenAI({ apiKey: key });

    const hardwareContextStr = params.circuitContext && params.circuitContext.length > 0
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

    const outputText = await this.executeWithFallback(
      ai,
      userPrompt,
      "You are an expert embedded systems firmware engineer for the Astronics Alpha microcontroller board (ATmega328P @ 16.0MHz). Write clean, compilable, idiomatic Arduino C++ code matching the requested hardware. Output only the code block without conversational filler.",
      0.2,
      key
    );

    const extracted = this.extractCodeBlock(outputText);
    if (!extracted) {
      throw new Error("Gemini returned an empty response. Please retry.");
    }
    return extracted;
  }

  /**
   * Repairs and corrects compilation errors in an Arduino C++ sketch.
   */
  public async fixCompilationErrors(params: CodeFixParams): Promise<CodeFixResult> {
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

    const outputText = await this.executeWithFallback(
      ai,
      userPrompt,
      "You are an expert compiler diagnostic engineer for Arduino / AVR C++ sketches targeting the Astronics Alpha (ATmega328P @ 16.0MHz). Fix all syntax and semantic errors, preserve circuit logic, and output the exact requested explanation and code block.",
      0.1,
      key
    );

    // Extract explanation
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
}

export const geminiCodeService = GeminiCodeService.getInstance();
