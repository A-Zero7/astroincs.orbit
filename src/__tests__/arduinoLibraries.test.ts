import { describe, expect, it } from "vitest";
import {
  ARDUINO_LIBRARIES,
  extractIncludedHeaders,
  findLibraryByHeader,
  insertLibraryInclude,
  isLibraryIncluded,
  removeLibraryInclude,
} from "../core/firmware/arduinoLibraries";
import { compilerService } from "../core/firmware/compilerService";

describe("Arduino IDE Library Catalog & #include Management", () => {
  it("provides component libraries including TM1637Display, Servo, LCD, OLED, DHT, Keypad, and NewPing", () => {
    const requiredHeaders = [
      "TM1637Display.h",
      "Servo.h",
      "LiquidCrystal.h",
      "LiquidCrystal_I2C.h",
      "Adafruit_SSD1306.h",
      "Adafruit_GFX.h",
      "DHT.h",
      "Keypad.h",
      "NewPing.h",
      "Wire.h",
      "SPI.h",
      "EEPROM.h",
    ];
    for (const hdr of requiredHeaders) {
      const lib = findLibraryByHeader(hdr);
      expect(lib, `Missing library entry for ${hdr}`).toBeDefined();
      expect(lib?.exampleCode).toContain(`#include <${hdr}>`);
    }
  });

  it("inserts #include <TM1637Display.h> at top or after existing includes without duplication", () => {
    const tmLib = findLibraryByHeader("TM1637Display.h")!;
    const servoLib = findLibraryByHeader("Servo.h")!;

    const bareSketch = `void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {}\n`;
    const withTm = insertLibraryInclude(bareSketch, tmLib);
    expect(withTm.startsWith("#include <TM1637Display.h>\n")).toBe(true);
    expect(isLibraryIncluded(withTm, tmLib)).toBe(true);

    // Calling insert again must not duplicate the header
    expect(insertLibraryInclude(withTm, tmLib)).toBe(withTm);

    // Inserting a second library places it immediately after the existing #include
    const withBoth = insertLibraryInclude(withTm, servoLib);
    expect(withBoth.startsWith("#include <TM1637Display.h>\n#include <Servo.h>\n")).toBe(true);
    expect(extractIncludedHeaders(withBoth)).toEqual(["TM1637Display.h", "Servo.h"]);

    // Alternate header alias detection (TM1637.h maps to same library)
    expect(isLibraryIncluded(`#include <TM1637.h>\nvoid setup(){}\nvoid loop(){}`, tmLib)).toBe(true);

    // Clean removal
    const removedTm = removeLibraryInclude(withBoth, tmLib);
    expect(isLibraryIncluded(removedTm, tmLib)).toBe(false);
    expect(isLibraryIncluded(removedTm, servoLib)).toBe(true);
  });

  it("links included component libraries cleanly in compilerService and warns on unknown headers", async () => {
    const tmLib = ARDUINO_LIBRARIES.find((l) => l.id === "tm1637-display")!;
    const okRes = await compilerService.compile(tmLib.exampleCode, tmLib.exampleFileName);
    expect(okRes.success).toBe(true);
    expect(okRes.diagnostics).toHaveLength(0);
    expect(okRes.outputLog.some((l) => l.includes("TM1637Display (TM1637Display.h)"))).toBe(true);

    const unknownSketch = `#include <NonExistentSensor.h>\nvoid setup() {}\nvoid loop() {}\n`;
    const warnRes = await compilerService.compile(unknownSketch, "test.ino");
    expect(warnRes.success).toBe(true);
    expect(warnRes.diagnostics.some((d) => d.severity === "warning" && d.message.includes("NonExistentSensor.h"))).toBe(true);
  });
});
