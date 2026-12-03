import type { ComponentDescriptor, ComponentCategory } from "./types";
import {
  ResistorDescriptor,
  CapacitorDescriptor,
  DiodeDescriptor,
  LedDescriptor,
} from "./models/passives";
import {
  UltrasonicSensorDescriptor,
  PhotoresistorDescriptor,
  Dht11Descriptor,
  PirSensorDescriptor,
} from "./models/sensors";
import {
  ServoDescriptor,
  DcMotorDescriptor,
  BuzzerDescriptor,
} from "./models/actuators";
import {
  Lcd16x2Descriptor,
  OledDescriptor,
  Tm1637Descriptor,
} from "./models/displays";
import {
  TransistorNpnDescriptor,
  PotentiometerDescriptor,
  PushButtonDescriptor,
  SlideSwitchDescriptor,
} from "./models/semiconductors";

export const HARDWARE_COMPONENT_REGISTRY: Record<string, ComponentDescriptor> = {
  // Passives
  resistor: ResistorDescriptor,
  capacitor: CapacitorDescriptor,
  diode: DiodeDescriptor,
  led: LedDescriptor,

  // Semiconductors & IO
  "transistor-npn": TransistorNpnDescriptor,
  potentiometer: PotentiometerDescriptor,
  "push-button": PushButtonDescriptor,
  "slide-switch": SlideSwitchDescriptor,

  // Sensors
  ultrasonic: UltrasonicSensorDescriptor,
  photoresistor: PhotoresistorDescriptor,
  dht11: Dht11Descriptor,
  "pir-sensor": PirSensorDescriptor,

  // Actuators
  servo: ServoDescriptor,
  "dc-motor": DcMotorDescriptor,
  buzzer: BuzzerDescriptor,

  // Displays
  "lcd-16x2": Lcd16x2Descriptor,
  oled: OledDescriptor,
  tm1637: Tm1637Descriptor,
};

export function getComponentDescriptor(type: string): ComponentDescriptor | undefined {
  return HARDWARE_COMPONENT_REGISTRY[type];
}

export function getComponentsByCategory(category: ComponentCategory): ComponentDescriptor[] {
  return Object.values(HARDWARE_COMPONENT_REGISTRY).filter((c) => c.category === category);
}

export function getAllComponentDescriptors(): ComponentDescriptor[] {
  return Object.values(HARDWARE_COMPONENT_REGISTRY);
}

