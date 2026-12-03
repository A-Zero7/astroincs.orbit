export type ArduinoLibraryCategory =
  | "Displays"
  | "Sensors"
  | "Actuators & Motors"
  | "Inputs"
  | "Communication & Core";

export interface ArduinoLibrarySpec {
  id: string;
  name: string;
  header: string;
  alternateHeaders?: string[];
  version: string;
  author: string;
  category: ArduinoLibraryCategory;
  componentTypes: string[];
  componentLabel: string;
  description: string;
  symbols: string[];
  types: string[];
  flashFootprint: number;
  sramFootprint: number;
  arduinoCliName: string;
  exampleFileName: string;
  exampleCode: string;
}

export const INSTALLED_LIBRARIES_STORAGE_KEY = "orbit.arduino.libraries.v1";

export const ARDUINO_LIBRARIES: ArduinoLibrarySpec[] = [
  {
    id: "tm1637-display",
    name: "TM1637Display",
    header: "TM1637Display.h",
    alternateHeaders: ["TM1637.h", "SevenSegmentTM1637.h"],
    version: "1.2.0",
    author: "Avishorp",
    category: "Displays",
    componentTypes: ["tm1637"],
    componentLabel: "4-Digit Display (TM1637)",
    description:
      "Controls 4-digit 7-segment LED clock displays (3642BH / TM1637) over a 2-wire CLK/DIO bus with colon & brightness support.",
    symbols: [
      "TM1637Display",
      "TM1637",
      "SevenSegmentTM1637",
      "SEG_A",
      "SEG_B",
      "SEG_C",
      "SEG_D",
      "SEG_E",
      "SEG_F",
      "SEG_G",
      "SEG_DP",
      "BRIGHT_TYPICAL",
      "BRIGHT_DARKEST",
      "BRIGHTEST",
      "POINT_ON",
      "POINT_OFF",
    ],
    types: ["TM1637Display", "TM1637", "SevenSegmentTM1637"],
    flashFootprint: 1180,
    sramFootprint: 28,
    arduinoCliName: "TM1637",
    exampleFileName: "tm1637_clock.ino",
    exampleCode: `#include <TM1637Display.h>

#define CLK 2
#define DIO 3

TM1637Display display(CLK, DIO);

void setup() {
  display.setBrightness(7);
}

void loop() {
  // Show 12:45 with center colon illuminated
  display.showNumberDecEx(1245, 0b01000000, true);
  delay(1000);
  display.showNumberDecEx(1245, 0x00, true);
  delay(1000);
}
`,
  },
  {
    id: "servo",
    name: "Servo",
    header: "Servo.h",
    version: "1.2.2",
    author: "Michael Margolis, Arduino",
    category: "Actuators & Motors",
    componentTypes: ["servo"],
    componentLabel: "Servo Motor (SG90)",
    description:
      "Drives hobby RC servo motors with hardware timer PWM pulses between 0 and 180 degrees.",
    symbols: ["Servo"],
    types: ["Servo"],
    flashFootprint: 860,
    sramFootprint: 40,
    arduinoCliName: "Servo",
    exampleFileName: "servo_sweep.ino",
    exampleCode: `#include <Servo.h>

Servo myservo;

void setup() {
  myservo.attach(9);
}

void loop() {
  for (int pos = 0; pos <= 180; pos += 15) {
    myservo.write(pos);
    delay(250);
  }
  for (int pos = 180; pos >= 0; pos -= 15) {
    myservo.write(pos);
    delay(250);
  }
}
`,
  },
  {
    id: "liquidcrystal",
    name: "LiquidCrystal",
    header: "LiquidCrystal.h",
    version: "1.0.7",
    author: "Arduino, Adafruit",
    category: "Displays",
    componentTypes: ["lcd-16x2"],
    componentLabel: "16x2 LCD (HD44780)",
    description:
      "Drives HD44780-compatible character LCD displays (16x2, 20x4) in 4-bit or 8-bit parallel mode.",
    symbols: ["LiquidCrystal"],
    types: ["LiquidCrystal"],
    flashFootprint: 1120,
    sramFootprint: 44,
    arduinoCliName: "LiquidCrystal",
    exampleFileName: "lcd_hello.ino",
    exampleCode: `#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 5, 4, 3, 2);

void setup() {
  lcd.begin(16, 2);
  lcd.print("ORBIT STUDIO");
  lcd.setCursor(0, 1);
  lcd.print("16x2 HD44780 LCD");
}

void loop() {}
`,
  },
  {
    id: "liquidcrystal-i2c",
    name: "LiquidCrystal_I2C",
    header: "LiquidCrystal_I2C.h",
    version: "1.1.2",
    author: "Frank de Brabander",
    category: "Displays",
    componentTypes: ["lcd-16x2"],
    componentLabel: "16x2 I2C LCD (PCF8574)",
    description:
      "Drives HD44780 16x2 LCD backpacks over the 2-wire I2C bus (A4 SDA / A5 SCL).",
    symbols: ["LiquidCrystal_I2C"],
    types: ["LiquidCrystal_I2C"],
    flashFootprint: 1360,
    sramFootprint: 56,
    arduinoCliName: "LiquidCrystal I2C",
    exampleFileName: "lcd_i2c.ino",
    exampleCode: `#include <Wire.h>
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Astronics Alpha");
  lcd.setCursor(0, 1);
  lcd.print("I2C Ready");
}

void loop() {}
`,
  },
  {
    id: "adafruit-ssd1306",
    name: "Adafruit_SSD1306",
    header: "Adafruit_SSD1306.h",
    version: "2.5.13",
    author: "Adafruit",
    category: "Displays",
    componentTypes: ["oled"],
    componentLabel: "OLED 128x64 (SSD1306)",
    description:
      "Monochrome OLED display driver for 128x64 and 128x32 SSD1306 panels over I2C.",
    symbols: ["Adafruit_SSD1306", "SSD1306_SWITCHCAPVCC", "SSD1306_WHITE", "WHITE"],
    types: ["Adafruit_SSD1306"],
    flashFootprint: 2840,
    sramFootprint: 1080,
    arduinoCliName: "Adafruit SSD1306",
    exampleFileName: "oled_telemetry.ino",
    exampleCode: `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64, &Wire, -1);

void setup() {
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();
  display.setTextSize(1);
  display.setTextColor(SSD1306_WHITE);
  display.setCursor(0, 0);
  display.println("ORBIT OLED 128x64");
  display.display();
}

void loop() {}
`,
  },
  {
    id: "adafruit-gfx",
    name: "Adafruit_GFX",
    header: "Adafruit_GFX.h",
    version: "1.11.11",
    author: "Adafruit",
    category: "Displays",
    componentTypes: ["oled"],
    componentLabel: "OLED 128x64 Graphics Core",
    description:
      "Core bitmap, font, line, and geometry graphics primitives used by Adafruit OLED and TFT displays.",
    symbols: ["Adafruit_GFX"],
    types: ["Adafruit_GFX"],
    flashFootprint: 1420,
    sramFootprint: 48,
    arduinoCliName: "Adafruit GFX Library",
    exampleFileName: "oled_gfx.ino",
    exampleCode: `#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 oled(128, 64, &Wire, -1);

void setup() {
  oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  oled.clearDisplay();
  oled.setCursor(0, 0);
  oled.println("GFX Graphics Ready");
  oled.display();
}

void loop() {}
`,
  },
  {
    id: "dht-sensor",
    name: "DHT Sensor Library",
    header: "DHT.h",
    version: "1.4.6",
    author: "Adafruit",
    category: "Sensors",
    componentTypes: ["dht11"],
    componentLabel: "DHT11 Climate Sensor",
    description:
      "Single-wire digital reader for DHT11 and DHT22 temperature & relative humidity sensors.",
    symbols: ["DHT", "DHT11", "DHT22"],
    types: ["DHT"],
    flashFootprint: 940,
    sramFootprint: 36,
    arduinoCliName: "DHT sensor library",
    exampleFileName: "dht11_climate.ino",
    exampleCode: `#include <DHT.h>

#define DHTPIN 2
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

void setup() {
  Serial.begin(115200);
  dht.begin();
}

void loop() {
  float h = dht.readHumidity();
  float t = dht.readTemperature();
  Serial.print("Temp: ");
  Serial.print(t);
  Serial.print(" C  Humidity: ");
  Serial.print(h);
  Serial.println("%");
  delay(2000);
}
`,
  },
  {
    id: "keypad",
    name: "Keypad",
    header: "Keypad.h",
    version: "3.1.1",
    author: "Mark Stanley, Alexander Brevig",
    category: "Inputs",
    componentTypes: ["keypad-4x4"],
    componentLabel: "4x4 Matrix Keypad",
    description:
      "Matrix keyboard scanning driver for 4x4 membrane and tactile keypads with debounce.",
    symbols: ["Keypad", "makeKeymap"],
    types: ["Keypad"],
    flashFootprint: 890,
    sramFootprint: 42,
    arduinoCliName: "Keypad",
    exampleFileName: "keypad_4x4.ino",
    exampleCode: `#include <Keypad.h>

const byte ROWS = 4;
const byte COLS = 4;

void setup() {
  Serial.begin(115200);
  Serial.println("4x4 Keypad scanner active");
}

void loop() {
  delay(200);
}
`,
  },
  {
    id: "newping",
    name: "NewPing",
    header: "NewPing.h",
    version: "1.9.7",
    author: "Tim Eckel",
    category: "Sensors",
    componentTypes: ["ultrasonic"],
    componentLabel: "HC-SR04 Ultrasonic Sensor",
    description:
      "High-speed non-blocking ultrasonic echo rangefinder library for HC-SR04 modules.",
    symbols: ["NewPing"],
    types: ["NewPing"],
    flashFootprint: 760,
    sramFootprint: 24,
    arduinoCliName: "NewPing",
    exampleFileName: "newping_sonar.ino",
    exampleCode: `#include <NewPing.h>

#define TRIGGER_PIN 4
#define ECHO_PIN 5
#define MAX_DISTANCE 200

NewPing sonar(TRIGGER_PIN, ECHO_PIN, MAX_DISTANCE);

void setup() {
  Serial.begin(115200);
}

void loop() {
  Serial.print("Distance cm: ");
  Serial.println(sonar.ping_cm());
  delay(250);
}
`,
  },
  {
    id: "wire",
    name: "Wire (I2C)",
    header: "Wire.h",
    version: "1.0.0",
    author: "Arduino Core",
    category: "Communication & Core",
    componentTypes: ["oled", "lcd-16x2"],
    componentLabel: "ATmega328P I2C Bus (A4/A5)",
    description:
      "Built-in Two-Wire Interface (TWI/I2C) hardware peripheral controller on SDA (A4) and SCL (A5).",
    symbols: ["Wire"],
    types: [],
    flashFootprint: 980,
    sramFootprint: 64,
    arduinoCliName: "Wire",
    exampleFileName: "i2c_scanner.ino",
    exampleCode: `#include <Wire.h>

void setup() {
  Wire.begin();
  Serial.begin(115200);
  Serial.println("I2C Bus initialized on SDA(A4)/SCL(A5)");
}

void loop() {
  delay(1000);
}
`,
  },
  {
    id: "spi",
    name: "SPI",
    header: "SPI.h",
    version: "1.0.0",
    author: "Arduino Core",
    category: "Communication & Core",
    componentTypes: ["astronics-alpha"],
    componentLabel: "ATmega328P SPI Bus (D10-D13)",
    description:
      "Hardware Serial Peripheral Interface controller on SS (D10), MOSI (D11), MISO (D12), and SCK (D13).",
    symbols: ["SPI"],
    types: [],
    flashFootprint: 420,
    sramFootprint: 12,
    arduinoCliName: "SPI",
    exampleFileName: "spi_init.ino",
    exampleCode: `#include <SPI.h>

void setup() {
  SPI.begin();
  Serial.begin(115200);
  Serial.println("SPI Master ready");
}

void loop() {
  delay(500);
}
`,
  },
  {
    id: "eeprom",
    name: "EEPROM",
    header: "EEPROM.h",
    version: "2.0.0",
    author: "Christopher Andrews, Arduino Core",
    category: "Communication & Core",
    componentTypes: ["astronics-alpha"],
    componentLabel: "ATmega328P 1KB EEPROM",
    description:
      "Read and write persistent non-volatile bytes inside the ATmega328P 1,024-byte internal EEPROM.",
    symbols: ["EEPROM"],
    types: [],
    flashFootprint: 340,
    sramFootprint: 8,
    arduinoCliName: "EEPROM",
    exampleFileName: "eeprom_config.ino",
    exampleCode: `#include <EEPROM.h>

void setup() {
  Serial.begin(115200);
  byte val = EEPROM.read(0);
  Serial.print("Stored boot value: ");
  Serial.println(val);
}

void loop() {}
`,
  },
];

export const STANDARD_CPP_HEADERS = new Set<string>([
  "Arduino.h",
  "stdint.h",
  "stdbool.h",
  "stddef.h",
  "stdlib.h",
  "stdio.h",
  "string.h",
  "math.h",
  "ctype.h",
  "limits.h",
  "float.h",
  "inttypes.h",
  "avr/io.h",
  "avr/interrupt.h",
  "avr/pgmspace.h",
  "avr/sleep.h",
  "avr/wdt.h",
  "SoftwareSerial.h",
]);

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Extracts all `#include <Header.h>` and `#include "Header.h"` header names from C++ source.
 */
export function extractIncludedHeaders(code: string): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  const re = /^\s*#include\s*(?:<([^>\r\n]+)>|"([^"\r\n]+)")/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(code)) !== null) {
    const header = (match[1] ?? match[2] ?? "").trim();
    if (header && !seen.has(header)) {
      seen.add(header);
      headers.push(header);
    }
  }
  return headers;
}

export function findLibraryByHeader(headerName: string): ArduinoLibrarySpec | undefined {
  const norm = headerName.trim().toLowerCase();
  return ARDUINO_LIBRARIES.find(
    (lib) =>
      lib.header.toLowerCase() === norm ||
      (lib.alternateHeaders?.some((alt) => alt.toLowerCase() === norm) ?? false)
  );
}

export function isLibraryIncluded(code: string, lib: ArduinoLibrarySpec): boolean {
  const candidateHeaders = [lib.header, ...(lib.alternateHeaders ?? [])];
  return candidateHeaders.some((header) => {
    const pattern = new RegExp(`^\\s*#include\\s*(?:<${escapeRegex(header)}>|"${escapeRegex(header)}")`, "mi");
    return pattern.test(code);
  });
}

/**
 * Inserts `#include <Header.h>` at the top of a sketch just like Arduino IDE's "Include Library".
 * Places it right after existing `#include` lines if any exist, or at line 1 without duplicating.
 */
export function insertLibraryInclude(code: string, lib: ArduinoLibrarySpec): string {
  if (isLibraryIncluded(code, lib)) {
    return code;
  }

  const includeStmt = `#include <${lib.header}>`;
  if (!code.trim()) {
    return `${includeStmt}\n\n`;
  }

  const lines = code.split("\n");
  let lastIncludeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*#include\s*(?:<[^>]+>|"[^"]+")/.test(lines[i] ?? "")) {
      lastIncludeIdx = i;
    }
  }

  if (lastIncludeIdx >= 0) {
    const updated = [...lines];
    updated.splice(lastIncludeIdx + 1, 0, includeStmt);
    return updated.join("\n");
  }

  return `${includeStmt}\n\n${code.replace(/^\n+/, "")}`;
}

/**
 * Removes `#include <Header.h>` / `#include "Header.h"` lines matching a library from a sketch.
 */
export function removeLibraryInclude(code: string, lib: ArduinoLibrarySpec): string {
  const candidateHeaders = [lib.header, ...(lib.alternateHeaders ?? [])].map((h) => h.toLowerCase());
  const filtered = code.split("\n").filter((line) => {
    const m = line.match(/^\s*#include\s*(?:<([^>]+)>|"([^"]+)")\s*$/);
    if (!m) return true;
    const hdr = (m[1] ?? m[2] ?? "").trim().toLowerCase();
    return !candidateHeaders.includes(hdr);
  });
  return filtered.join("\n").replace(/^\n{2,}/, "");
}

export function getDefaultInstalledLibraryIds(): string[] {
  return ARDUINO_LIBRARIES.map((lib) => lib.id);
}

export function loadInstalledLibraryIds(): string[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return getDefaultInstalledLibraryIds();
    }
    const raw = window.localStorage.getItem(INSTALLED_LIBRARIES_STORAGE_KEY);
    if (!raw) return getDefaultInstalledLibraryIds();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return getDefaultInstalledLibraryIds();
    const validIds = new Set(ARDUINO_LIBRARIES.map((l) => l.id));
    return parsed.filter((id): id is string => typeof id === "string" && validIds.has(id));
  } catch {
    return getDefaultInstalledLibraryIds();
  }
}

export function saveInstalledLibraryIds(ids: string[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(INSTALLED_LIBRARIES_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota / private mode failures
  }
}
