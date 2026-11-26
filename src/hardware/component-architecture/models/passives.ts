import type { ComponentDescriptor } from "../types";

/**
 * Resistor (Fixed Carbon / Metal Film)
 */
export const ResistorDescriptor: ComponentDescriptor = {
  type: "resistor",
  name: "Carbon Film Resistor",
  category: "passive",
  packageType: "THROUGH_HOLE",
  description: "Standard 1/4W axial resistor for current limiting and voltage division.",
  terminals: [
    { id: "terminal1", label: "Pin 1", role: "passive", x: 0, y: 12 },
    { id: "terminal2", label: "Pin 2", role: "passive", x: 60, y: 12 },
  ],
  electrical: {
    nominalResistance: 220,
    maxPowerWatts: 0.25,
  },
  defaultProperties: {
    resistance: 220,
    tolerance: 5,
  },
  solveBehavior: (properties, terminalVoltages) => {
    const v1 = terminalVoltages["terminal1"] ?? 0;
    const v2 = terminalVoltages["terminal2"] ?? 0;
    const vDrop = Math.abs(v1 - v2);
    const r = Math.max(0.1, Number(properties.resistance || 220));
    const current = vDrop / r;
    const power = vDrop * current;
    const isBurned = power > 0.5; // Over power limit

    return {
      isActive: current > 0.0001,
      isBurned,
      currentAmps: current,
      voltageDrop: vDrop,
      powerWatts: power,
      pinVoltages: { terminal1: v1, terminal2: v2 },
    };
  },
};

/**
 * Capacitor (Polarized Electrolytic or Ceramic)
 */
export const CapacitorDescriptor: ComponentDescriptor = {
  type: "capacitor",
  name: "Electrolytic Capacitor",
  category: "passive",
  packageType: "THROUGH_HOLE",
  description: "Charge storage and DC decoupling capacitor (100uF 16V).",
  terminals: [
    { id: "anode", label: "+ (Anode)", role: "passive", x: 10, y: 30 },
    { id: "cathode", label: "- (Cathode)", role: "passive", x: 25, y: 30 },
  ],
  electrical: {
    capacitanceFarads: 0.0001, // 100uF
    operatingVoltageRange: [0, 16],
    breakdownVoltage: 20,
  },
  defaultProperties: {
    capacitance: 100, // in uF
    polarized: true,
  },
};

/**
 * Diode (Silicon Rectifier 1N4007)
 */
export const DiodeDescriptor: ComponentDescriptor = {
  type: "diode",
  name: "1N4007 Silicon Rectifier Diode",
  category: "passive",
  packageType: "THROUGH_HOLE",
  description: "One-way current steering diode with 0.7V forward voltage drop.",
  terminals: [
    { id: "anode", label: "Anode (+)", role: "passive", x: 0, y: 10 },
    { id: "cathode", label: "Cathode (-)", role: "passive", x: 40, y: 10 },
  ],
  electrical: {
    forwardVoltage: 0.7,
    maxCurrentAmps: 1.0,
    breakdownVoltage: 1000,
  },
  defaultProperties: {
    forwardVoltage: 0.7,
  },
};

/**
 * Standard Light Emitting Diode (LED)
 */
export const LedDescriptor: ComponentDescriptor = {
  type: "led",
  name: "Light Emitting Diode (5mm)",
  category: "io",
  packageType: "THROUGH_HOLE",
  description: "Optical indicator requiring current limiting (~20mA forward current).",
  terminals: [
    { id: "anode", label: "Anode (+)", role: "passive", x: 15, y: 40 },
    { id: "cathode", label: "Cathode (-)", role: "passive", x: 28, y: 40 },
  ],
  electrical: {
    forwardVoltage: 2.0,
    maxCurrentAmps: 0.03, // 30mA max before failure
  },
  defaultProperties: {
    color: "red",
    forwardVoltage: 2.0,
  },
  solveBehavior: (_properties, terminalVoltages) => {
    const vAnode = terminalVoltages["anode"] ?? 0;
    const vCathode = terminalVoltages["cathode"] ?? 0;
    const vDiff = vAnode - vCathode;
    const vf = 2.0;

    const isActive = vDiff >= vf;
    const isBurned = vDiff > 4.5; // Burned if connected directly across 5V without resistor

    return {
      isActive,
      isBurned,
      currentAmps: isActive ? Math.max(0, (vDiff - vf) / 20) : 0,
      voltageDrop: isActive ? vf : 0,
      powerWatts: isActive ? vf * 0.02 : 0,
      pinVoltages: { anode: vAnode, cathode: vCathode },
    };
  },
};

