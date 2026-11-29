import { describe, expect, it } from "vitest";
import { AvrCompileError, compileSketchToHex } from "../core/hardware/avrCompileClient";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("compileSketchToHex", () => {
  it("fails with an actionable message when no service URL is configured", async () => {
    await expect(compileSketchToHex("void setup(){}", "a.ino", { serviceUrl: "  " })).rejects.toThrow(/VITE_AVR_COMPILER_URL is not set/);
  });

  it("returns Intel HEX from the service", async () => {
    let seenBody = "";
    const fetchImpl = (async (url: unknown, init?: RequestInit) => {
      expect(String(url)).toBe("http://svc.test/compile");
      seenBody = String(init?.body);
      return jsonResponse({ success: true, hex: ":00000001FF\n", log: ["ok"] });
    }) as typeof fetch;
    const out = await compileSketchToHex("void setup(){}", "a.ino", { serviceUrl: "http://svc.test/", fetchImpl });
    expect(out.hex).toContain(":00000001FF");
    expect(JSON.parse(seenBody)).toMatchObject({ fqbn: "arduino:avr:uno", sketch: "void setup(){}" });
  });

  it("surfaces compiler errors with the log", async () => {
    const fetchImpl = (async () => jsonResponse({ success: false, error: "arduino-cli compile failed.", log: ["sketch.ino:3: error: boom"] }, 422)) as typeof fetch;
    const err = await compileSketchToHex("x", "a.ino", { serviceUrl: "http://svc.test", fetchImpl }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AvrCompileError);
    expect((err as AvrCompileError).log).toEqual(["sketch.ino:3: error: boom"]);
  });

  it("explains how to start the service when it is unreachable", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(compileSketchToHex("x", "a.ino", { serviceUrl: "http://svc.test", fetchImpl })).rejects.toThrow(/Cannot reach the compiler service.*docker run/);
  });

  it("rejects a success response that carries no HEX", async () => {
    const fetchImpl = (async () => jsonResponse({ success: true })) as typeof fetch;
    await expect(compileSketchToHex("x", "a.ino", { serviceUrl: "http://svc.test", fetchImpl })).rejects.toThrow(/returned no Intel HEX/);
  });
});
