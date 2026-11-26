import type { PinRole } from "../component-architecture/types";

export interface PhysicalBoardPin {
  id: string;
  label: string;
  role: PinRole;
  x: number;
  y: number;
  headerGroup: "digital" | "analog" | "power" | "icsp" | "onboard";
  mcuPin?: string; // e.g. "PB5 (Pin 19)"
  capabilities: Array<"PWM" | "ADC" | "INT" | "I2C" | "SPI" | "UART" | "POWER" | "GROUND" | "RESET">;
  description: string;
  voltageNominal: number;
  disabled?: boolean;
}

export interface BoardDimensions {
  widthMm: number;
  heightMm: number;
  svgViewBox: { width: number; height: number };
}

export interface PowerRailDefinition {
  railId: "5V" | "3V3" | "VIN" | "GND";
  voltage: number;
  maxCurrentAmps: number;
  regulated: boolean;
}

export interface BoardLayoutDefinition {
  id: string;
  name: string;
  manufacturer: string;
  mcu: string;
  clockSpeedHz: number;
  operatingVoltage: number;
  dimensions: BoardDimensions;
  pins: PhysicalBoardPin[];
  powerRails: PowerRailDefinition[];
}

