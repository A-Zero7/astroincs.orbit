export type ComponentCategory =
  | "board"
  | "basic"
  | "passive"
  | "input"
  | "sensor"
  | "display"
  | "motor"
  | "output"
  | "communication";

export interface ComponentPin {
  id: string;
  label: string;
  type: "digital" | "analog" | "power" | "ground" | "signal";
}

export interface ComponentDefinition {
  id: string;
  name: string;
  category: ComponentCategory;
  description: string;
  aliases?: string[];
  simulationScope?: "full" | "partial" | "visual";

  pins: ComponentPin[];

  properties: Record<
    string,
    {
      type: "string" | "number" | "boolean";
      default: string | number | boolean;
    }
  >;

  simulation?: {
    supported: boolean;
  };

  model3D?: string;
}

export const componentRegistry: ComponentDefinition[] = [
  /* =========================================================
     EXISTING PRESERVED COMPONENTS (DO NOT DUPLICATE)
  ========================================================= */
  {
    id: "led",
    name: "LED",
    category: "basic",
    description: "Light emitting diode (5mm through-hole)",
    aliases: ["light", "diode", "lamp", "bulb"],
    simulationScope: "full",

    pins: [
      {
        id: "anode",
        label: "Anode (+)",
        type: "signal",
      },
      {
        id: "cathode",
        label: "Cathode (-)",
        type: "ground",
      },
    ],

    properties: {
      color: {
        type: "string",
        default: "red",
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "led",
  },

  {
    id: "resistor",
    name: "Resistor",
    category: "passive",
    description: "Current-limiting passive resistor (1Ω - 1MΩ)",
    aliases: ["resistance", "ohm", "pot", "divider"],
    simulationScope: "full",

    pins: [
      {
        id: "pin1",
        label: "Pin 1",
        type: "signal",
      },
      {
        id: "pin2",
        label: "Pin 2",
        type: "signal",
      },
    ],

    properties: {
      resistance: {
        type: "number",
        default: 220,
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "resistor",
  },

  {
    id: "push-button",
    name: "Push Button",
    category: "input",
    description: "4-terminal momentary tactile push button switch (1a-1b, 2a-2b)",
    aliases: ["button", "switch", "key", "tactile"],
    simulationScope: "full",

    pins: [
      {
        id: "pin1a",
        label: "Terminal 1a",
        type: "signal",
      },
      {
        id: "pin1b",
        label: "Terminal 1b",
        type: "signal",
      },
      {
        id: "pin2a",
        label: "Terminal 2a",
        type: "signal",
      },
      {
        id: "pin2b",
        label: "Terminal 2b",
        type: "signal",
      },
      {
        id: "pin1",
        label: "Terminal 1",
        type: "signal",
      },
      {
        id: "pin2",
        label: "Terminal 2",
        type: "signal",
      },
    ],

    properties: {
      normallyOpen: {
        type: "boolean",
        default: true,
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "push-button",
  },

  {
    id: "ultrasonic",
    name: "Ultrasonic Sensor",
    category: "sensor",
    description: "HC-SR04 sonar distance measuring sensor (2cm - 400cm)",
    aliases: ["distance", "sonar", "range", "hc-sr04", "radar"],
    simulationScope: "full",

    pins: [
      {
        id: "vcc",
        label: "VCC",
        type: "power",
      },
      {
        id: "trig",
        label: "TRIG",
        type: "signal",
      },
      {
        id: "echo",
        label: "ECHO",
        type: "signal",
      },
      {
        id: "gnd",
        label: "GND",
        type: "ground",
      },
    ],

    properties: {
      distance: {
        type: "number",
        default: 50,
      },
      maxDistance: {
        type: "number",
        default: 400,
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "ultrasonic",
  },

  {
    id: "servo",
    name: "Servo Motor",
    category: "motor",
    description: "SG90 positional actuator servo motor (0° - 180° PWM)",
    aliases: ["motor", "actuator", "sg90", "positional"],
    simulationScope: "full",

    pins: [
      {
        id: "gnd",
        label: "GND",
        type: "ground",
      },
      {
        id: "vcc",
        label: "VCC",
        type: "power",
      },
      {
        id: "signal",
        label: "Signal",
        type: "signal",
      },
    ],

    properties: {
      angle: {
        type: "number",
        default: 90,
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "servo",
  },

  {
    id: "buzzer",
    name: "Buzzer",
    category: "output",
    description: "Piezoelectric acoustic transducer",
    aliases: ["piezo", "speaker", "audio", "sound", "tone"],
    simulationScope: "full",

    pins: [
      {
        id: "positive",
        label: "+",
        type: "signal",
      },
      {
        id: "negative",
        label: "-",
        type: "ground",
      },
    ],

    properties: {
      frequency: {
        type: "number",
        default: 1000,
      },
    },

    simulation: {
      supported: true,
    },

    model3D: "buzzer",
  },

  /* =========================================================
     APPROVED MISSING ESSENTIAL ELECTRONIC COMPONENTS
  ========================================================= */
  {
    id: "breadboard",
    name: "Breadboard",
    category: "basic",
    description: "Half-size solderless breadboard with interconnected power rails and 30x10 terminal holes",
    aliases: ["prototyping", "board", "solderless", "strip"],
    simulationScope: "full",

    pins: [
      // Top Power Rails (legacy + individual rail holes)
      { id: "top_pwr_pos", label: "Top (+)", type: "power" },
      { id: "top_pwr_neg", label: "Top (-)", type: "ground" },
      // Bottom Power Rails (legacy + individual rail holes)
      { id: "bot_pwr_pos", label: "Bottom (+)", type: "power" },
      { id: "bot_pwr_neg", label: "Bottom (-)", type: "ground" },
      ...Array.from({ length: 15 }, (_, i) => [
        { id: `top_pos_${i + 1}`, label: `Top (+) #${i + 1}`, type: "power" as const },
        { id: `top_neg_${i + 1}`, label: `Top (-) #${i + 1}`, type: "ground" as const },
        { id: `bot_pos_${i + 1}`, label: `Bottom (+) #${i + 1}`, type: "power" as const },
        { id: `bot_neg_${i + 1}`, label: `Bottom (-) #${i + 1}`, type: "ground" as const },
      ]).flat(),
      // Individual holes A1..E30 and F1..J30 + strip aliases
      ...Array.from({ length: 30 }, (_, i) => {
        const col = i + 1;
        return [
          { id: `col_${col}_top`, label: `${col} (A-E)`, type: "signal" as const },
          { id: `col_${col}_bot`, label: `${col} (F-J)`, type: "signal" as const },
          ...(["A", "B", "C", "D", "E"] as const).map((row) => ({
            id: `${row}${col}`,
            label: `${row}${col}`,
            type: "signal" as const,
          })),
          ...(["F", "G", "H", "I", "J"] as const).map((row) => ({
            id: `${row}${col}`,
            label: `${row}${col}`,
            type: "signal" as const,
          })),
        ];
      }).flat(),
    ],

    properties: {
      columns: {
        type: "number",
        default: 30,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "potentiometer",
    name: "Potentiometer",
    category: "input",
    description: "3-terminal variable resistor and voltage divider (10kΩ default)",
    aliases: ["pot", "variable resistor", "dial", "volume", "analog source"],
    simulationScope: "full",

    pins: [
      { id: "terminal1", label: "Terminal 1", type: "signal" },
      { id: "wiper", label: "Wiper", type: "signal" },
      { id: "terminal2", label: "Terminal 2", type: "signal" },
    ],

    properties: {
      resistance: {
        type: "number",
        default: 10000,
      },
      position: {
        type: "number",
        default: 50,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "capacitor",
    name: "Capacitor",
    category: "passive",
    description: "Electrolytic/ceramic capacitor for charge storage and decoupling",
    aliases: ["cap", "electrolytic", "ceramic", "filter"],
    simulationScope: "full",

    pins: [
      { id: "anode", label: "Anode (+)", type: "signal" },
      { id: "cathode", label: "Cathode (-)", type: "ground" },
    ],

    properties: {
      capacitance: {
        type: "number",
        default: 100, // microfarads
      },
      polarized: {
        type: "boolean",
        default: true,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "diode",
    name: "Diode",
    category: "passive",
    description: "1N4007 general-purpose rectifier diode (allows current in forward direction only)",
    aliases: ["rectifier", "1n4007", "semiconductor"],
    simulationScope: "full",

    pins: [
      { id: "anode", label: "Anode (+)", type: "signal" },
      { id: "cathode", label: "Cathode (-)", type: "ground" },
    ],

    properties: {
      forwardVoltage: {
        type: "number",
        default: 0.7,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "rgb-led",
    name: "RGB LED",
    category: "basic",
    description: "Multi-color Light Emitting Diode with Red, Green, and Blue channels",
    aliases: ["rgb", "neopixel", "color led", "tricolor"],
    simulationScope: "full",

    pins: [
      { id: "red", label: "Red", type: "signal" },
      { id: "common", label: "Common (GND)", type: "ground" },
      { id: "green", label: "Green", type: "signal" },
      { id: "blue", label: "Blue", type: "signal" },
    ],

    properties: {
      commonType: {
        type: "string",
        default: "cathode",
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "slide-switch",
    name: "Slide Switch",
    category: "input",
    description: "SPDT bi-stable slide switch with common and two selectable terminal states",
    aliases: ["spdt", "toggle", "selector", "on-off"],
    simulationScope: "full",

    pins: [
      { id: "terminal1", label: "Terminal 1", type: "signal" },
      { id: "common", label: "Common", type: "signal" },
      { id: "terminal2", label: "Terminal 2", type: "signal" },
    ],

    properties: {
      state: {
        type: "string",
        default: "left",
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "photoresistor",
    name: "Photoresistor (LDR)",
    category: "sensor",
    description: "Light-dependent resistor whose resistance drops with ambient light intensity",
    aliases: ["ldr", "photocell", "light sensor", "optosensor"],
    simulationScope: "full",

    pins: [
      { id: "terminal1", label: "Terminal 1", type: "signal" },
      { id: "terminal2", label: "Terminal 2", type: "signal" },
    ],

    properties: {
      lightLevel: {
        type: "number",
        default: 50, // 0 (dark) to 100% (bright daylight)
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "transistor-npn",
    name: "NPN Transistor",
    category: "passive",
    description: "2N3904 BJT NPN switching and amplifying transistor (Collector, Base, Emitter)",
    aliases: ["bjt", "2n3904", "transistor", "switch", "amplifier"],
    simulationScope: "full",

    pins: [
      { id: "collector", label: "Collector (C)", type: "signal" },
      { id: "base", label: "Base (B)", type: "signal" },
      { id: "emitter", label: "Emitter (E)", type: "ground" },
    ],

    properties: {
      gain: {
        type: "number",
        default: 100,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "dc-motor",
    name: "DC Motor",
    category: "motor",
    description: "Direct current rotating hobby motor (continuous spinning)",
    aliases: ["motor", "rotor", "drive", "spinning"],
    simulationScope: "full",

    pins: [
      { id: "positive", label: "Positive (+)", type: "signal" },
      { id: "negative", label: "Negative (-)", type: "ground" },
    ],

    properties: {
      ratedVoltage: {
        type: "number",
        default: 5,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "battery-9v",
    name: "9V Battery",
    category: "basic",
    description: "DC voltage chemical cell power supply",
    aliases: ["battery", "power", "cell", "supply", "dc source"],
    simulationScope: "full",

    pins: [
      { id: "positive", label: "Positive (+)", type: "power" },
      { id: "negative", label: "Negative (-)", type: "ground" },
    ],

    properties: {
      voltage: {
        type: "number",
        default: 9,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "lcd-16x2",
    name: "16x2 LCD Display",
    category: "display",
    description: "Standard HD44780 16-pin alphanumeric liquid crystal display module with blue backlight",
    aliases: ["lcd", "screen", "display", "hd44780", "16x2"],
    simulationScope: "full",

    pins: [
      { id: "gnd", label: "GND", type: "ground" },
      { id: "vcc", label: "VCC", type: "power" },
      { id: "v0", label: "V0", type: "signal" },
      { id: "rs", label: "RS", type: "signal" },
      { id: "rw", label: "RW", type: "ground" },
      { id: "e", label: "E", type: "signal" },
      { id: "db0", label: "DB0", type: "signal" },
      { id: "db1", label: "DB1", type: "signal" },
      { id: "db2", label: "DB2", type: "signal" },
      { id: "db3", label: "DB3", type: "signal" },
      { id: "db4", label: "DB4", type: "signal" },
      { id: "db5", label: "DB5", type: "signal" },
      { id: "db6", label: "DB6", type: "signal" },
      { id: "db7", label: "DB7", type: "signal" },
      { id: "led_anode", label: "LED+", type: "power" },
      { id: "led_cathode", label: "LED-", type: "ground" },
    ],

    properties: {
      textRow1: {
        type: "string",
        default: "ORBIT",
      },
      textRow2: {
        type: "string",
        default: "Astronics Alpha",
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "oled",
    name: "0.96\" I2C OLED Display",
    category: "display",
    description: "SSD1306 128x64 Monochrome I2C OLED display with glowing cyan/blue pixels",
    aliases: ["oled", "ssd1306", "screen", "i2c-oled", "display"],
    simulationScope: "full",

    pins: [
      { id: "gnd", label: "GND", type: "ground" },
      { id: "vcc", label: "VCC", type: "power" },
      { id: "scl", label: "SCL", type: "signal" },
      { id: "sda", label: "SDA", type: "signal" },
    ],

    properties: {
      textRow1: {
        type: "string",
        default: "Astronics Alpha",
      },
      textRow2: {
        type: "string",
        default: "OLED 128x64",
      },
      textRow3: {
        type: "string",
        default: "System: Online",
      },
      textColor: {
        type: "string",
        default: "cyan",
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "tm1637",
    name: "4-Digit Display (TM1637)",
    category: "display",
    description: "TM1637 4-digit 7-segment LED clock display module (3642BH) with 2-wire CLK/DIO control",
    aliases: ["tm1637", "7-segment", "seven-segment", "4-digit", "clock", "3642bh", "display"],
    simulationScope: "full",

    pins: [
      { id: "clk", label: "CLK", type: "signal" },
      { id: "dio", label: "DIO", type: "signal" },
      { id: "vcc", label: "VCC", type: "power" },
      { id: "gnd", label: "GND", type: "ground" },
    ],

    properties: {
      displayText: {
        type: "string",
        default: "12:00",
      },
      colon: {
        type: "boolean",
        default: true,
      },
      brightness: {
        type: "number",
        default: 7,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "pir-sensor",
    name: "PIR Motion Sensor",
    category: "sensor",
    description: "Passive infrared motion sensor for human body detection",
    aliases: ["pir", "motion", "infrared", "presence", "hc-sr501"],
    simulationScope: "full",

    pins: [
      { id: "vcc", label: "VCC", type: "power" },
      { id: "out", label: "OUT", type: "signal" },
      { id: "gnd", label: "GND", type: "ground" },
    ],

    properties: {
      motionDetected: {
        type: "boolean",
        default: false,
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "dht11",
    name: "DHT11 Sensor",
    category: "sensor",
    description: "Digital temperature and relative humidity environmental sensor",
    aliases: ["dht11", "temp", "temperature", "humidity", "weather"],
    simulationScope: "full",

    pins: [
      { id: "vcc", label: "VCC", type: "power" },
      { id: "data", label: "DATA", type: "signal" },
      { id: "gnd", label: "GND", type: "ground" },
    ],

    properties: {
      temperature: {
        type: "number",
        default: 24, // Celsius
      },
      humidity: {
        type: "number",
        default: 50, // %
      },
    },

    simulation: {
      supported: true,
    },
  },

  {
    id: "keypad-4x4",
    name: "4x4 Matrix Keypad",
    category: "input",
    description: "16-button matrix keypad with 4 row and 4 column scan lines",
    aliases: ["keypad", "matrix", "numplate", "keys", "4x4"],
    simulationScope: "full",

    pins: [
      { id: "r1", label: "R1", type: "signal" },
      { id: "r2", label: "R2", type: "signal" },
      { id: "r3", label: "R3", type: "signal" },
      { id: "r4", label: "R4", type: "signal" },
      { id: "c1", label: "C1", type: "signal" },
      { id: "c2", label: "C2", type: "signal" },
      { id: "c3", label: "C3", type: "signal" },
      { id: "c4", label: "C4", type: "signal" },
    ],

    properties: {
      pressedKey: {
        type: "string",
        default: "",
      },
    },

    simulation: {
      supported: true,
    },
  },
];