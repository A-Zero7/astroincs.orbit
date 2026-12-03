// ORBIT AVR compiler microservice: POST /compile {sketch, fileName?, fqbn?} -> Intel HEX via arduino-cli.
// No dependencies; requires `arduino-cli` with the arduino:avr core installed (see Dockerfile).
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PORT = Number(process.env.PORT ?? 8787);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? "*"; // set to your site origin in production
const FQBN = "arduino:avr:uno";
const MAX_BODY_BYTES = 256 * 1024;
const COMPILE_TIMEOUT_MS = 60_000;
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT ?? 2);

function resolveArduinoCli() {
  const explicit = process.env.ARDUINO_CLI_PATH?.trim();
  if (explicit) return explicit;

  const candidates =
    process.platform === "win32"
      ? [
          join(process.env.LOCALAPPDATA ?? "", "Programs", "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
          join(process.env.ProgramFiles ?? "C:\\Program Files", "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
          join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Arduino IDE", "resources", "app", "lib", "backend", "resources", "arduino-cli.exe"),
        ]
      : process.platform === "darwin"
      ? ["/Applications/Arduino IDE.app/Contents/Resources/app/lib/backend/resources/arduino-cli"]
      : [];

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return "arduino-cli";
}

const ARDUINO_CLI = resolveArduinoCli();

let running = 0;

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const parts = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body too large (limit 256 KB)."), { status: 413 }));
        req.destroy();
        return;
      }
      parts.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(parts).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Body must be valid JSON."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function run(cmd, args, options) {
  return new Promise((resolve) => {
    execFile(cmd, args, { ...options, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ error, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

async function compile(sketch) {
  const root = await mkdtemp(join(tmpdir(), "orbit-avr-"));
  try {
    const sketchDir = join(root, "sketch");
    const outDir = join(root, "out");
    await mkdir(sketchDir);
    await writeFile(join(sketchDir, "sketch.ino"), sketch, "utf8");
    const { error, stdout, stderr } = await run(
      ARDUINO_CLI,
      ["compile", "--fqbn", FQBN, "--output-dir", outDir, sketchDir],
      { timeout: COMPILE_TIMEOUT_MS, cwd: root }
    );
    const log = `${stdout}\n${stderr}`
      .split("\n")
      .map((line) => line.replaceAll(root, "<sketch>").trimEnd())
      .filter(Boolean);
    if (error) {
      if (log.length === 0) log.push(String(error.message ?? error));
      const timedOut = error.killed ? " (compile timed out)" : "";
      return { success: false, error: `arduino-cli compile failed${timedOut}.`, log };
    }
    const hex = await readFile(join(outDir, "sketch.ino.hex"), "utf8");
    return { success: true, hex, log };
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const server = createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true, fqbn: FQBN, cli: ARDUINO_CLI });
  if (req.method === "GET" && req.url === "/libraries") {
    const { error, stdout } = await run(ARDUINO_CLI, ["lib", "list", "--format", "json"], { timeout: 10_000 });
    if (error) return send(res, 200, { success: true, libraries: [] });
    try {
      const parsed = JSON.parse(stdout || "{}");
      return send(res, 200, { success: true, libraries: parsed.installed_libraries ?? [] });
    } catch {
      return send(res, 200, { success: true, libraries: [] });
    }
  }
  if (req.method !== "POST" || req.url !== "/compile") return send(res, 404, { success: false, error: "Not found." });

  if (running >= MAX_CONCURRENT) {
    return send(res, 429, { success: false, error: "Compiler is busy; retry in a few seconds." });
  }
  running++;
  try {
    const body = await readJson(req);
    if (typeof body.sketch !== "string" || body.sketch.trim() === "") {
      return send(res, 400, { success: false, error: "`sketch` must be a non-empty string." });
    }
    if (body.fqbn !== undefined && body.fqbn !== FQBN) {
      return send(res, 400, { success: false, error: `Only ${FQBN} is supported.` });
    }
    const result = await compile(body.sketch);
    return send(res, result.success ? 200 : 422, result);
  } catch (err) {
    return send(res, err.status ?? 500, { success: false, error: err.message ?? "Internal error." });
  } finally {
    running--;
  }
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.log(`ORBIT AVR compiler port :${PORT} is already in use.`);
    process.exit(0);
  }
  throw err;
});

server.listen(PORT, () => console.log(`ORBIT AVR compiler listening on :${PORT} (${FQBN}, cli=${ARDUINO_CLI})`));
