import type { ComponentDescriptor } from "../types";

/**
 * LCD 16x2 Display with I2C Backpack (PCF8574T @ Address 0x27)
 */
export const Lcd16x2Descriptor: ComponentDescriptor = {
  type: "lcd-16x2",
  name: "Liquid Crystal Display 16x2 (I2C)",
  category: "display",
  packageType: "MODULE",
  description: "Alphanumeric display presenting 2 lines of 16 characters over 2-wire I2C interface.",
  terminals: [
    { id: "gnd", label: "GND", role: "ground", x: 10, y: 75, voltageRating: 0 },
    { id: "vcc", label: "VCC", role: "power", x: 22, y: 75, voltageRating: 5 },
    { id: "sda", label: "SDA", role: "i2c-sda", x: 34, y: 75, description: "I2C Serial Data (A4 on ATmega328P)" },
    { id: "scl", label: "SCL", role: "i2c-scl", x: 46, y: 75, description: "I2C Serial Clock (A5 on ATmega328P)" },
  ],
  electrical: {
    operatingVoltageRange: [4.5, 5.5],
    maxCurrentAmps: 0.05,
  },
  defaultProperties: {
    textRow1: "ORBIT",
    textRow2: "Astronics Alpha",
    i2cAddress: "0x27",
  },
};

/**
 * 0.96" Monochrome OLED Display (SSD1306 128x64 @ Address 0x3C)
 */
export const OledDescriptor: ComponentDescriptor = {
  type: "oled",
  name: "0.96\" I2C OLED Display (SSD1306)",
  category: "display",
  packageType: "MODULE",
  description: "128x64 high-contrast organic LED graphical display driven via I2C protocol.",
  terminals: [
    { id: "gnd", label: "GND", role: "ground", x: 12, y: 65, voltageRating: 0 },
    { id: "vcc", label: "VCC", role: "power", x: 24, y: 65, voltageRating: 3.3 },
    { id: "scl", label: "SCL", role: "i2c-scl", x: 36, y: 65, description: "I2C Clock line" },
    { id: "sda", label: "SDA", role: "i2c-sda", x: 48, y: 65, description: "I2C Data line" },
  ],
  electrical: {
    operatingVoltageRange: [3.3, 5.0],
    maxCurrentAmps: 0.025,
  },
  defaultProperties: {
    textRow1: "Astronics Alpha",
    textRow2: "OLED 128x64",
    textRow3: "System: Online",
    textColor: "cyan",
    i2cAddress: "0x3C",
  },
};

/**
 * 4-Digit 7-Segment Clock Display Module (TM1637 / 3642BH)
 */
export const Tm1637Descriptor: ComponentDescriptor = {
  type: "tm1637",
  name: "4-Digit 7-Segment Display (TM1637)",
  category: "display",
  packageType: "MODULE",
  description: "4-digit red 7-segment LED clock display driven over 2-wire TM1637 CLK/DIO protocol.",
  terminals: [
    { id: "clk", label: "CLK", role: "digital", x: 184, y: 30, description: "TM1637 Clock Input (Digital GPIO)" },
    { id: "dio", label: "DIO", role: "digital", x: 184, y: 44, description: "TM1637 Bidirectional Data I/O (Digital GPIO)" },
    { id: "vcc", label: "VCC", role: "power", x: 184, y: 58, voltageRating: 5, description: "Supply Voltage (+3.3V to +5V)" },
    { id: "gnd", label: "GND", role: "ground", x: 184, y: 72, voltageRating: 0, description: "Common Ground (0V)" },
  ],
  electrical: {
    operatingVoltageRange: [3.3, 5.5],
    maxCurrentAmps: 0.08,
  },
  defaultProperties: {
    displayText: "12:00",
    colon: true,
    brightness: 7,
  },
};

