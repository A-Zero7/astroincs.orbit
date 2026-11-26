import type { ComponentDescriptor } from "../types";

/**
 * SG90 Micro Servo Motor (50Hz PWM: 1ms = 0°, 1.5ms = 90°, 2ms = 180°)
 */
export const ServoDescriptor: ComponentDescriptor = {
  type: "servo",
  name: "TowerPro SG90 9g Micro Servo",
  category: "actuator",
  packageType: "MODULE",
  description: "Closed-loop positional motor responding to 50Hz PWM pulse widths between 1000us and 2000us.",
  terminals: [
    { id: "signal", label: "Signal (PWM)", role: "pwm", x: 10, y: 70, description: "Pulse width input (Orange/Yellow)" },
    { id: "vcc", label: "Power (+5V)", role: "power", x: 22, y: 70, description: "Motor power line (Red)" },
    { id: "gnd", label: "Ground", role: "ground", x: 34, y: 70, description: "Ground reference (Brown)" },
  ],
  electrical: {
    operatingVoltageRange: [4.8, 6.0],
    maxCurrentAmps: 0.55, // Stall current
  },
  defaultProperties: {
    angle: 90, // Degrees (0 to 180)
  },
  solveBehavior: (properties, terminalVoltages) => {
    const angle = Math.max(0, Math.min(180, Number(properties.angle ?? 90)));
    const pulseWidthUs = Math.round(1000 + (angle / 180) * 1000);
    const vcc = terminalVoltages["vcc"] ?? 0;
    const isPowered = vcc >= 4.0;

    return {
      isActive: isPowered,
      isBurned: false,
      currentAmps: isPowered ? 0.08 : 0,
      voltageDrop: vcc,
      powerWatts: isPowered ? vcc * 0.08 : 0,
      pinVoltages: terminalVoltages,
      statePayload: {
        angleDegrees: angle,
        pulseWidthUs,
      },
    };
  },
};

/**
 * DC Motor (Brushed 5V)
 */
export const DcMotorDescriptor: ComponentDescriptor = {
  type: "dc-motor",
  name: "Brushed Miniature DC Motor",
  category: "actuator",
  packageType: "MODULE",
  description: "Direct current rotating actuator. Rotational speed scales with applied voltage or PWM duty cycle.",
  terminals: [
    { id: "positive", label: "Terminal +", role: "passive", x: 15, y: 55 },
    { id: "negative", label: "Terminal -", role: "passive", x: 45, y: 55 },
  ],
  electrical: {
    operatingVoltageRange: [3.0, 6.0],
    maxCurrentAmps: 0.8,
  },
  defaultProperties: {
    ratedVoltage: 5,
    speed: 180, // PWM 0 to 255
  },
};

/**
 * Piezoelectric Buzzer (Audio Transducer)
 */
export const BuzzerDescriptor: ComponentDescriptor = {
  type: "buzzer",
  name: "Piezoelectric Sound Transducer",
  category: "actuator",
  packageType: "THROUGH_HOLE",
  description: "Acoustic buzzer producing audible resonant frequencies from square waves or tone() functions.",
  terminals: [
    { id: "positive", label: "Positive (+)", role: "passive", x: 10, y: 35 },
    { id: "negative", label: "Negative (-)", role: "passive", x: 30, y: 35 },
  ],
  electrical: {
    operatingVoltageRange: [3.0, 12.0],
    maxCurrentAmps: 0.03,
  },
  defaultProperties: {
    frequency: 1000, // Hz
  },
};

