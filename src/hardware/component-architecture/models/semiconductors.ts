import type { ComponentDescriptor } from "../types";

/**
 * NPN Bipolar Junction Transistor (2N2222)
 */
export const TransistorNpnDescriptor: ComponentDescriptor = {
  type: "transistor-npn",
  name: "2N2222 NPN Bipolar Transistor",
  category: "semiconductor",
  packageType: "TO-92",
  description: "General purpose NPN switching and amplifying transistor with hFE gain ~100-300.",
  terminals: [
    { id: "collector", label: "Collector (C)", role: "passive", x: 10, y: 15 },
    { id: "base", label: "Base (B)", role: "passive", x: 25, y: 35 },
    { id: "emitter", label: "Emitter (E)", role: "passive", x: 40, y: 15 },
  ],
  electrical: {
    maxCurrentAmps: 0.8,
    breakdownVoltage: 40,
  },
  defaultProperties: {
    gain: 100,
  },
};

/**
 * Potentiometer (Rotary Linear)
 */
export const PotentiometerDescriptor: ComponentDescriptor = {
  type: "potentiometer",
  name: "10kΩ Rotary Linear Potentiometer",
  category: "io",
  packageType: "MODULE",
  description: "Three-terminal variable resistor with adjustable wiper voltage divider tap.",
  terminals: [
    { id: "terminal1", label: "Terminal 1", role: "passive", x: 10, y: 60 },
    { id: "wiper", label: "Wiper (Output)", role: "analog", x: 25, y: 60 },
    { id: "terminal2", label: "Terminal 2", role: "passive", x: 40, y: 60 },
  ],
  electrical: {
    nominalResistance: 10000,
    maxPowerWatts: 0.5,
  },
  defaultProperties: {
    resistance: 10000,
    position: 50, // %
  },
  solveBehavior: (properties, terminalVoltages) => {
    const v1 = terminalVoltages["terminal1"] ?? 0;
    const v2 = terminalVoltages["terminal2"] ?? 0;
    const pos = Math.max(0, Math.min(100, Number(properties.position ?? 50))) / 100;
    const wiperVoltage = v1 + (v2 - v1) * pos;

    return {
      isActive: true,
      isBurned: false,
      currentAmps: Math.abs(v2 - v1) / 10000,
      voltageDrop: Math.abs(v2 - v1),
      powerWatts: (Math.pow(v2 - v1, 2)) / 10000,
      pinVoltages: {
        terminal1: v1,
        terminal2: v2,
        wiper: wiperVoltage,
      },
      statePayload: {
        wiperVoltage,
        positionPercent: pos * 100,
      },
    };
  },
};

/**
 * Tactile Push Button (SPST Momentary)
 */
export const PushButtonDescriptor: ComponentDescriptor = {
  type: "push-button",
  name: "SPST 6x6mm Tactile Push Button",
  category: "io",
  packageType: "THROUGH_HOLE",
  description: "Momentary normally-open mechanical contact switch.",
  terminals: [
    { id: "terminal1a", label: "1a", role: "passive", x: 5, y: 10 },
    { id: "terminal1b", label: "1b", role: "passive", x: 35, y: 10 },
    { id: "terminal2a", label: "2a", role: "passive", x: 5, y: 40 },
    { id: "terminal2b", label: "2b", role: "passive", x: 35, y: 40 },
  ],
  electrical: {
    maxCurrentAmps: 0.05,
    operatingVoltageRange: [0, 24],
  },
  defaultProperties: {
    normallyOpen: true,
    isPressed: false,
  },
};

/**
 * Slide Switch (SPDT Single-Pole Double-Throw)
 */
export const SlideSwitchDescriptor: ComponentDescriptor = {
  type: "slide-switch",
  name: "SPDT 3-Terminal Slide Switch",
  category: "io",
  packageType: "THROUGH_HOLE",
  description: "Bi-stable dual position mechanical selector switch.",
  terminals: [
    { id: "terminal1", label: "Position 1", role: "passive", x: 10, y: 25 },
    { id: "common", label: "Common", role: "passive", x: 25, y: 25 },
    { id: "terminal2", label: "Position 2", role: "passive", x: 40, y: 25 },
  ],
  electrical: {
    maxCurrentAmps: 0.3,
  },
  defaultProperties: {
    state: "left", // "left" or "right"
  },
};

