import type { ComponentDescriptor } from "../types";

/**
 * HC-SR04 Ultrasonic Distance Sensor
 * Speed of sound in dry air at 20°C: ~343 m/s (~58.2 µs per round-trip cm)
 */
export const UltrasonicSensorDescriptor: ComponentDescriptor = {
  type: "ultrasonic",
  name: "HC-SR04 Ultrasonic Sonar Sensor",
  category: "sensor",
  packageType: "MODULE",
  description: "Non-contact distance measurement module capable of 2cm to 400cm sensing.",
  terminals: [
    { id: "vcc", label: "VCC", role: "power", x: 10, y: 55, voltageRating: 5 },
    { id: "trig", label: "TRIG", role: "digital", x: 22, y: 55, description: "10us Trigger Pulse Input" },
    { id: "echo", label: "ECHO", role: "digital", x: 34, y: 55, description: "Echo Pulse Output (Width proportional to distance)" },
    { id: "gnd", label: "GND", role: "ground", x: 46, y: 55, voltageRating: 0 },
  ],
  electrical: {
    operatingVoltageRange: [4.5, 5.5],
    maxCurrentAmps: 0.015,
  },
  defaultProperties: {
    distance: 32, // cm
  },
  solveBehavior: (properties, _terminalVoltages) => {
    const dist = Math.min(400, Math.max(2, Number(properties.distance ?? 32)));
    const echoMicroseconds = Math.round(dist * 58.2);

    return {
      isActive: true,
      isBurned: false,
      currentAmps: 0.015,
      voltageDrop: 5.0,
      powerWatts: 0.075,
      pinVoltages: { vcc: 5.0, gnd: 0.0 },
      statePayload: {
        distanceCm: dist,
        echoPulseWidthUs: echoMicroseconds,
      },
    };
  },
};

/**
 * Photoresistor (Light Dependent Resistor / LDR)
 */
export const PhotoresistorDescriptor: ComponentDescriptor = {
  type: "photoresistor",
  name: "Cadmium Sulfide (CdS) Photoresistor",
  category: "sensor",
  packageType: "THROUGH_HOLE",
  description: "Light-sensitive variable resistor. Resistance decreases as ambient light increases.",
  terminals: [
    { id: "pin1", label: "Terminal 1", role: "passive", x: 0, y: 15 },
    { id: "pin2", label: "Terminal 2", role: "passive", x: 30, y: 15 },
  ],
  electrical: {
    maxPowerWatts: 0.1,
  },
  defaultProperties: {
    lightLevel: 50, // 0 (dark) to 100 (direct sunlight)
  },
  solveBehavior: (properties) => {
    const lux = Math.max(0, Math.min(100, Number(properties.lightLevel ?? 50)));
    // Inverse exponential curve: 0% light = 500kΩ, 50% = 10kΩ, 100% = 500Ω
    const resistanceOhms = Math.round(500000 / (1 + lux * 10));

    return {
      isActive: true,
      isBurned: false,
      currentAmps: 0,
      voltageDrop: 0,
      powerWatts: 0,
      pinVoltages: {},
      statePayload: {
        computedResistance: resistanceOhms,
      },
    };
  },
};

/**
 * DHT11 Temperature & Relative Humidity Sensor
 */
export const Dht11Descriptor: ComponentDescriptor = {
  type: "dht11",
  name: "DHT11 Digital Humidity & Temp Sensor",
  category: "sensor",
  packageType: "MODULE",
  description: "Single-bus digital temperature and humidity sensor with calibrated digital signal output.",
  terminals: [
    { id: "vcc", label: "VCC", role: "power", x: 8, y: 50 },
    { id: "data", label: "DATA", role: "signal", x: 18, y: 50 },
    { id: "nc", label: "NC", role: "passive", x: 28, y: 50 },
    { id: "gnd", label: "GND", role: "ground", x: 38, y: 50 },
  ],
  electrical: {
    operatingVoltageRange: [3.3, 5.5],
    maxCurrentAmps: 0.0025,
  },
  defaultProperties: {
    temperature: 24, // Celsius
    humidity: 50, // % RH
  },
};

/**
 * PIR Motion Sensor (HC-SR501)
 */
export const PirSensorDescriptor: ComponentDescriptor = {
  type: "pir-sensor",
  name: "Passive Infrared (PIR) Motion Detector",
  category: "sensor",
  packageType: "MODULE",
  description: "Infrared heat motion sensor with digital HIGH latch on human motion detection.",
  terminals: [
    { id: "vcc", label: "VCC", role: "power", x: 10, y: 55 },
    { id: "out", label: "OUT", role: "digital", x: 25, y: 55 },
    { id: "gnd", label: "GND", role: "ground", x: 40, y: 55 },
  ],
  electrical: {
    operatingVoltageRange: [4.5, 20],
  },
  defaultProperties: {
    motionDetected: false,
  },
};

