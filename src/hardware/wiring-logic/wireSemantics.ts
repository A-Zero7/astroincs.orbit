/**
 * Industry Standard Wire Color Conventions
 */

export interface WireColorDefinition {
  label: string;
  color: string;
  hex: string;
  recommendedUse: string;
}

export const WIRE_COLOR_PALETTE: WireColorDefinition[] = [
  { label: "Black", color: "#1e293b", hex: "#1e293b", recommendedUse: "Ground (GND), Common Cathode, Negative Supply" },
  { label: "Red", color: "#ef4444", hex: "#ef4444", recommendedUse: "Primary System Voltage (+5V, VCC, VIN, +)" },
  { label: "Orange", color: "#f97316", hex: "#f97316", recommendedUse: "Auxiliary Power (+3.3V, Analog Reference AREF)" },
  { label: "Green", color: "#10b981", hex: "#10b981", recommendedUse: "General Digital Logic & Actuator Control" },
  { label: "Yellow", color: "#eab308", hex: "#eab308", recommendedUse: "PWM Outputs, DAC Channels & Clocks" },
  { label: "Blue", color: "#3b82f6", hex: "#3b82f6", recommendedUse: "I2C Bus Signals (SDA / SCL) & ADC Sensors" },
  { label: "Purple", color: "#a855f7", hex: "#a855f7", recommendedUse: "SPI Bus Signals (MOSI, MISO, SCK, CS)" },
  { label: "White", color: "#f8fafc", hex: "#f8fafc", recommendedUse: "Strobe, Sync, and Sensor Echo pulses" },
  { label: "Brown", color: "#78350f", hex: "#78350f", recommendedUse: "Servo Ground / Motor Negative Return" },
  { label: "Pink", color: "#ec4899", hex: "#ec4899", recommendedUse: "High-Priority Diagnostic / Test Points" },
];

/**
 * Automatically infers the most appropriate wire color based on the pin identities
 */
export function resolveWireColor(fromPin: string, toPin: string, userColor?: string): string {
  if (userColor && userColor.trim().length > 0) {
    return userColor;
  }

  const p1 = fromPin.toUpperCase();
  const p2 = toPin.toUpperCase();

  // Ground / Return Path
  if (
    p1.includes("GND") ||
    p2.includes("GND") ||
    p1.includes("CATHODE") ||
    p2.includes("CATHODE") ||
    p1 === "-" ||
    p2 === "-"
  ) {
    return "#1e293b"; // Black
  }

  // 3.3V Power
  if (p1.includes("3V3") || p2.includes("3V3") || p1.includes("3.3") || p2.includes("3.3")) {
    return "#f97316"; // Orange
  }

  // 5V / Main VCC Power
  if (
    p1.includes("5V") ||
    p2.includes("5V") ||
    p1.includes("VIN") ||
    p2.includes("VIN") ||
    p1 === "VCC" ||
    p2 === "VCC" ||
    p1 === "+" ||
    p2 === "+"
  ) {
    return "#ef4444"; // Red
  }

  // I2C Communications
  if (p1.includes("SDA") || p2.includes("SDA") || p1.includes("SCL") || p2.includes("SCL")) {
    return "#3b82f6"; // Blue
  }

  // PWM Channels
  if (p1.includes("~") || p2.includes("~") || p1.includes("PWM") || p2.includes("PWM")) {
    return "#eab308"; // Yellow
  }

  // SPI Channels
  if (
    p1.includes("MOSI") ||
    p2.includes("MOSI") ||
    p1.includes("MISO") ||
    p2.includes("MISO") ||
    p1.includes("SCK") ||
    p2.includes("SCK")
  ) {
    return "#a855f7"; // Purple
  }

  // Default General Digital/Signal
  return "#10b981"; // Green
}
