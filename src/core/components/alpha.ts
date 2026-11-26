export type PinType =
  | "digital"
  | "analog"
  | "power"
  | "ground"
  | "communication";

export interface AlphaPin {
  id: string;
  label: string;
  type: PinType;
  headerGroup?: "top" | "analog" | "digital" | "powerMatrix" | "icsp" | "onboard";
  x?: number;
  y?: number;
  capabilities?: string[];
  description?: string;
  disabled?: boolean;
}

export interface BoardDefinition {
  id: string;
  name: string;
  manufacturer: string;
  description: string;
  mcu: string;
  clockSpeed: string;
  operatingVoltage: string;
  viewBox: { width: number; height: number };
  pins: AlphaPin[];
}

export const astronicsAlpha: BoardDefinition = {
  id: "astronics-alpha",
  name: "Astronics Alpha",
  manufacturer: "Astronics",
  description: "Astronics Alpha hexagonal development board",
  mcu: "ATmega328P (DIP-28)",
  clockSpeed: "16 MHz",
  operatingVoltage: "5V (7-12V VIN / USB-B)",
  viewBox: { width: 572, height: 498 },

  pins: [
    // Top Power & I2C Female Header (8 pins - parallel to top horizontal edge)
    {
      id: "RST",
      label: "RST",
      type: "digital",
      headerGroup: "top",
      x: 223.7,
      y: 51.9,
      capabilities: ["RESET"],
      description: "Active-low reset pin",
    },
    {
      id: "VIN",
      label: "VIN",
      type: "power",
      headerGroup: "top",
      x: 241.9,
      y: 51.7,
      description: "External input voltage (7-12V)",
    },
    {
      id: "VCC",
      label: "VCC",
      type: "power",
      headerGroup: "top",
      x: 260.2,
      y: 51.6,
      description: "Primary system supply rail",
    },
    {
      id: "5V",
      label: "5V",
      type: "power",
      headerGroup: "top",
      x: 278.3,
      y: 51.9,
      description: "Regulated 5.0V output",
    },
    {
      id: "3V3",
      label: "3.3V",
      type: "power",
      headerGroup: "top",
      x: 296.6,
      y: 52.1,
      description: "Regulated 3.3V output",
    },
    {
      id: "GND_TOP",
      label: "GND",
      type: "ground",
      headerGroup: "top",
      x: 315.1,
      y: 51.7,
      description: "Power ground",
    },
    {
      id: "SDA",
      label: "SDA",
      type: "communication",
      headerGroup: "top",
      x: 332.8,
      y: 51.9,
      capabilities: ["I2C"],
      description: "I2C Serial Data",
    },
    {
      id: "SCL",
      label: "SCL",
      type: "communication",
      headerGroup: "top",
      x: 351.1,
      y: 52.2,
      capabilities: ["I2C"],
      description: "I2C Serial Clock",
    },

    // Right Slanted Female Analog Header (6 pins - parallel to bottom-right hexagon edge)
    {
      id: "A5",
      label: "A5",
      type: "analog",
      headerGroup: "analog",
      x: 496.6,
      y: 297.3,
      capabilities: ["ADC", "SCL"],
      description: "Analog In 5 / I2C SCL",
    },
    {
      id: "A4",
      label: "A4",
      type: "analog",
      headerGroup: "analog",
      x: 486.8,
      y: 314.4,
      capabilities: ["ADC", "SDA"],
      description: "Analog In 4 / I2C SDA",
    },
    {
      id: "A3",
      label: "A3",
      type: "analog",
      headerGroup: "analog",
      x: 477.8,
      y: 330.8,
      capabilities: ["ADC"],
      description: "Analog Input 3",
    },
    {
      id: "A2",
      label: "A2",
      type: "analog",
      headerGroup: "analog",
      x: 468.0,
      y: 347.3,
      capabilities: ["ADC"],
      description: "Analog Input 2",
    },
    {
      id: "A1",
      label: "A1",
      type: "analog",
      headerGroup: "analog",
      x: 458.6,
      y: 363.8,
      capabilities: ["ADC"],
      description: "Analog Input 1",
    },
    {
      id: "A0",
      label: "A0",
      type: "analog",
      headerGroup: "analog",
      x: 449.2,
      y: 380.7,
      capabilities: ["ADC"],
      description: "Analog Input 0",
    },

    // Bottom Digital / PWM Dual Header (16 pins - parallel to bottom horizontal edge)
    {
      id: "D0",
      label: "0",
      type: "digital",
      headerGroup: "digital",
      x: 141.0,
      y: 448.0,
      capabilities: ["RX", "UART"],
      description: "Digital Pin 0 / Serial RX",
    },
    {
      id: "D1",
      label: "1",
      type: "digital",
      headerGroup: "digital",
      x: 160.1,
      y: 448.1,
      capabilities: ["TX", "UART"],
      description: "Digital Pin 1 / Serial TX",
    },
    {
      id: "D2",
      label: "2",
      type: "digital",
      headerGroup: "digital",
      x: 179.2,
      y: 448.6,
      capabilities: ["INT0"],
      description: "Digital Pin 2 / External Interrupt",
    },
    {
      id: "D3",
      label: "3",
      type: "digital",
      headerGroup: "digital",
      x: 198.5,
      y: 448.7,
      capabilities: ["PWM", "INT1"],
      description: "Digital Pin 3 / PWM",
    },
    {
      id: "D4",
      label: "4",
      type: "digital",
      headerGroup: "digital",
      x: 218.0,
      y: 448.2,
      description: "Digital Pin 4",
    },
    {
      id: "D5",
      label: "5",
      type: "digital",
      headerGroup: "digital",
      x: 237.1,
      y: 448.2,
      capabilities: ["PWM"],
      description: "Digital Pin 5 / PWM",
    },
    {
      id: "D6",
      label: "6",
      type: "digital",
      headerGroup: "digital",
      x: 256.8,
      y: 448.5,
      capabilities: ["PWM"],
      description: "Digital Pin 6 / PWM",
    },
    {
      id: "D7",
      label: "7",
      type: "digital",
      headerGroup: "digital",
      x: 275.8,
      y: 448.6,
      description: "Digital Pin 7",
    },
    {
      id: "D8",
      label: "8",
      type: "digital",
      headerGroup: "digital",
      x: 296.6,
      y: 448.1,
      description: "Digital Pin 8",
    },
    {
      id: "D9",
      label: "9",
      type: "digital",
      headerGroup: "digital",
      x: 316.1,
      y: 448.5,
      capabilities: ["PWM"],
      description: "Digital Pin 9 / PWM",
    },
    {
      id: "D10",
      label: "10",
      type: "digital",
      headerGroup: "digital",
      x: 335.5,
      y: 448.3,
      capabilities: ["PWM", "SS"],
      description: "Digital Pin 10 / PWM / SPI SS",
    },
    {
      id: "D11",
      label: "11",
      type: "digital",
      headerGroup: "digital",
      x: 354.9,
      y: 448.3,
      capabilities: ["PWM", "MOSI"],
      description: "Digital Pin 11 / PWM / SPI MOSI",
    },
    {
      id: "D12",
      label: "12",
      type: "digital",
      headerGroup: "digital",
      x: 374.4,
      y: 448.4,
      capabilities: ["MISO"],
      description: "Digital Pin 12 / SPI MISO",
    },
    {
      id: "D13",
      label: "13",
      type: "digital",
      headerGroup: "digital",
      x: 393.8,
      y: 448.7,
      capabilities: ["SCK", "LED"],
      description: "Digital Pin 13 / SPI SCK / Built-in LED",
    },
    {
      id: "GND_BOT",
      label: "GND",
      type: "ground",
      headerGroup: "digital",
      x: 412.9,
      y: 448.2,
      description: "Ground reference",
    },
    {
      id: "AREF",
      label: "AREF",
      type: "analog",
      headerGroup: "digital",
      x: 432.0,
      y: 448.3,
      description: "Analog Reference voltage",
    },

    // Center Power Distribution Matrix (3 Rows x 5 Columns)
    // Row 1: 5V
    { id: "PWR_5V_1", label: "5V", type: "power", headerGroup: "powerMatrix", x: 200.1, y: 351.6, description: "5V Rail Port 1" },
    { id: "PWR_5V_2", label: "5V", type: "power", headerGroup: "powerMatrix", x: 218.5, y: 351.6, description: "5V Rail Port 2" },
    { id: "PWR_5V_3", label: "5V", type: "power", headerGroup: "powerMatrix", x: 237.6, y: 351.5, description: "5V Rail Port 3" },
    { id: "PWR_5V_4", label: "5V", type: "power", headerGroup: "powerMatrix", x: 256.8, y: 351.2, description: "5V Rail Port 4" },
    { id: "PWR_5V_5", label: "5V", type: "power", headerGroup: "powerMatrix", x: 276.3, y: 351.8, description: "5V Rail Port 5" },

    // Row 2: GND
    { id: "PWR_GND_1", label: "GND", type: "ground", headerGroup: "powerMatrix", x: 199.5, y: 371.3, description: "GND Rail Port 1" },
    { id: "PWR_GND_2", label: "GND", type: "ground", headerGroup: "powerMatrix", x: 219.0, y: 371.1, description: "GND Rail Port 2" },
    { id: "PWR_GND_3", label: "GND", type: "ground", headerGroup: "powerMatrix", x: 237.8, y: 371.2, description: "GND Rail Port 3" },
    { id: "PWR_GND_4", label: "GND", type: "ground", headerGroup: "powerMatrix", x: 256.8, y: 371.5, description: "GND Rail Port 4" },
    { id: "PWR_GND_5", label: "GND", type: "ground", headerGroup: "powerMatrix", x: 276.3, y: 371.2, description: "GND Rail Port 5" },

    // Row 3: 3.3V
    { id: "PWR_3V3_1", label: "3.3V", type: "power", headerGroup: "powerMatrix", x: 199.8, y: 390.6, description: "3.3V Rail Port 1" },
    { id: "PWR_3V3_2", label: "3.3V", type: "power", headerGroup: "powerMatrix", x: 218.8, y: 390.8, description: "3.3V Rail Port 2" },
    { id: "PWR_3V3_3", label: "3.3V", type: "power", headerGroup: "powerMatrix", x: 237.8, y: 390.9, description: "3.3V Rail Port 3" },
    { id: "PWR_3V3_4", label: "3.3V", type: "power", headerGroup: "powerMatrix", x: 257.0, y: 390.9, description: "3.3V Rail Port 4" },
    { id: "PWR_3V3_5", label: "3.3V", type: "power", headerGroup: "powerMatrix", x: 276.1, y: 390.7, description: "3.3V Rail Port 5" },

    // ICSP Programming Header (2x3 Male Pins  ISCP1 & ISCP2 in Schematic)
    { id: "ICSP_MISO", label: "MISO", type: "digital", headerGroup: "icsp", x: 401.7, y: 57.6, capabilities: ["SPI", "MISO"], description: "ICSP Master In Slave Out (Disabled)", disabled: true },
    { id: "ICSP_SCK", label: "SCK", type: "digital", headerGroup: "icsp", x: 402.1, y: 76.1, capabilities: ["SPI", "SCK"], description: "ICSP Serial Clock (Disabled)", disabled: true },
    { id: "ICSP_RST", label: "RST", type: "digital", headerGroup: "icsp", x: 402.2, y: 94.6, capabilities: ["RESET"], description: "ICSP Master Reset (Disabled)", disabled: true },
    { id: "ICSP_5V", label: "5V", type: "power", headerGroup: "icsp", x: 420.2, y: 56.8, capabilities: ["POWER"], description: "ICSP 5.0V Supply (Disabled)", disabled: true },
    { id: "ICSP_MOSI", label: "MOSI", type: "digital", headerGroup: "icsp", x: 420.6, y: 75.6, capabilities: ["SPI", "MOSI"], description: "ICSP Master Out Slave In (Disabled)", disabled: true },
    { id: "ICSP_GND", label: "GND", type: "ground", headerGroup: "icsp", x: 420.2, y: 94.8, capabilities: ["GROUND"], description: "ICSP Ground Return (Disabled)", disabled: true },
  ],
};
