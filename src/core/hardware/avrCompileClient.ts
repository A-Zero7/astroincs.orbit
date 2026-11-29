/**
 * Client for the Dockerized arduino-cli compile microservice (see /compiler-service).
 * Returns genuine Intel HEX built for arduino:avr:uno. There is no fallback: if the
 * service is not configured or not reachable the caller gets an actionable error.
 */

export const AVR_FQBN = "arduino:avr:uno";

export class AvrCompileError extends Error {
  public readonly log: string[];

  constructor(message: string, log: string[] = []) {
    super(message);
    this.name = "AvrCompileError";
    this.log = log;
  }
}

export interface AvrCompileOutput {
  hex: string;
  log: string[];
}

export interface AvrCompileOptions {
  /** Overrides VITE_AVR_COMPILER_URL (used by tests). */
  serviceUrl?: string | undefined;
  signal?: AbortSignal | undefined;
  timeoutMs?: number | undefined;
  fetchImpl?: typeof fetch | undefined;
}

export function getAvrCompilerUrl(override?: string): string | null {
  const env = import.meta.env as Record<string, string | undefined> | undefined;
  const raw = (override ?? env?.VITE_AVR_COMPILER_URL ?? "").trim();
  return raw === "" ? null : raw.replace(/\/+$/, "");
}

const SETUP_HINT =
  "Start the compiler service (docker build -t orbit-avr-compiler compiler-service && " +
  "docker run --rm -p 8787:8787 orbit-avr-compiler), set VITE_AVR_COMPILER_URL=http://localhost:8787 " +
  "in .env.local, then restart the Vite dev server.";

interface CompileResponse {
  success?: boolean;
  hex?: string;
  log?: string[];
  error?: string;
}

export async function compileSketchToHex(
  code: string,
  fileName: string = "sketch.ino",
  options: AvrCompileOptions = {}
): Promise<AvrCompileOutput> {
  const base = getAvrCompilerUrl(options.serviceUrl);
  if (!base) {
    throw new AvrCompileError(`VITE_AVR_COMPILER_URL is not set, so real AVR machine code cannot be built. ${SETUP_HINT}`);
  }

  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 90_000;
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort);
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response;
    try {
      response = await doFetch(`${base}/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sketch: code, fileName, fqbn: AVR_FQBN }),
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        throw new AvrCompileError(
          options.signal?.aborted ? "Compilation was cancelled." : `The compiler service at ${base} did not answer within ${Math.round(timeoutMs / 1000)} s.`
        );
      }
      const reason = err instanceof Error ? err.message : String(err);
      throw new AvrCompileError(`Cannot reach the compiler service at ${base} (${reason}). ${SETUP_HINT}`);
    }

    let payload: CompileResponse;
    try {
      payload = (await response.json()) as CompileResponse;
    } catch {
      throw new AvrCompileError(`The compiler service at ${base} returned HTTP ${response.status} with a non-JSON body.`);
    }

    const log = Array.isArray(payload.log) ? payload.log : [];
    if (!response.ok || !payload.success) {
      throw new AvrCompileError(payload.error ?? `arduino-cli failed (HTTP ${response.status}).`, log);
    }
    if (typeof payload.hex !== "string" || !payload.hex.includes(":")) {
      throw new AvrCompileError("The compiler service reported success but returned no Intel HEX.", log);
    }
    return { hex: payload.hex, log };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}
