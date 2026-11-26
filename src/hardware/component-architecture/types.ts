/**
 * ASTRONIA HARDWARE ARCHITECTURE — Component Domain Types
 * Defines structural, electrical, and pin interfaces for all hardware elements.
 */

export type PinRole =
  | "power"
  | "ground"
  | "digital"
  | "analog"
  | "pwm"
  | "i2c-sda"
  | "i2c-scl"
  | "spi-mosi"
  | "spi-miso"
  | "spi-sck"
  | "passive"
  | "signal";

export type ComponentCategory =
  | "microcontroller"
  | "prototyping"
  | "passive"
  | "semiconductor"
  | "sensor"
  | "actuator"
  | "display"
  | "io";

export type PackageType =
  | "DIP"
  | "SMD"
  | "THROUGH_HOLE"
  | "MODULE"
  | "CHASSIS"
  | "TO-92";

export interface TerminalDefinition {
  id: string;
  label: string;
  role: PinRole;
  x?: number | undefined;
  y?: number | undefined;
  description?: string | undefined;
  voltageRating?: number | undefined;
  maxCurrentAmps?: number | undefined;
  internalResistanceOhms?: number | undefined;
}

export interface ElectricalCharacteristics {
  forwardVoltage?: number | undefined; // e.g., 2.0V for Red LED, 0.7V for Silicon Diode
  nominalResistance?: number | undefined; // e.g., 220 Ohm
  capacitanceFarads?: number | undefined; // e.g., 100uF
  inductanceHenrys?: number | undefined;
  maxPowerWatts?: number | undefined; // e.g., 0.25W for 1/4W resistor
  maxCurrentAmps?: number | undefined; // max rated continuous current
  operatingVoltageRange?: [number, number] | undefined; // e.g., [4.5, 5.5]
  breakdownVoltage?: number | undefined;
}

export interface ComponentLiveState {
  isActive: boolean;
  isBurned: boolean;
  currentAmps: number;
  voltageDrop: number;
  powerWatts: number;
  pinVoltages: Record<string, number>;
  statePayload?: Record<string, string | number | boolean> | undefined;
}

export interface ComponentDescriptor {
  type: string;
  name: string;
  category: ComponentCategory;
  packageType: PackageType;
  description: string;
  terminals: TerminalDefinition[];
  electrical: ElectricalCharacteristics;
  defaultProperties: Record<string, string | number | boolean>;
  solveBehavior?: (
    properties: Record<string, any>,
    terminalVoltages: Record<string, number>,
    stimulus?: Record<string, any>
  ) => ComponentLiveState;
}
