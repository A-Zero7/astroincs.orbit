export interface StarterTemplateItem {
  id: string;
  templateId: string;
  title: string;
  tagline: string;
  desc: string;
  badge: string;
  components: string[];
}

export const STARTER_TEMPLATES: StarterTemplateItem[] = [
  {
    id: "rover",
    templateId: "template-smart",
    title: "Autonomous Sonar Rover",
    tagline: "Ultrasonic Navigation · Dual Motors",
    desc: "Autonomous obstacle-avoiding mobile rover combining HC-SR04 ultrasonic echo timing, SG90 radar scanning, and dual DC motor traction.",
    badge: "ROBOTICS",
    components: ["Astronics Alpha", "HC-SR04 Sonar", "SG90 Servo", "2x DC Motors", "9V Battery"],
  },
  {
    id: "traffic",
    templateId: "template-traffic-light",
    title: "Smart Traffic Controller",
    tagline: "4-Way Intersection · Pedestrian Crossing",
    desc: "Multi-phase street signaling system featuring state-machine sequenced LED arrays, pedestrian push-button interrupt, and audio crosswalk beeps.",
    badge: "AUTOMATION",
    components: ["Astronics Alpha", "3x LEDs (R/Y/G)", "Tactile Push Button", "Piezo Buzzer", "3x Resistors"],
  },
  {
    id: "weather",
    templateId: "template-sensor",
    title: "IoT Weather Monitor",
    tagline: "Climate Telemetry · 128x64 OLED Display",
    desc: "Live meteorological telemetry station sampling ambient temperature and relative humidity with graphical display charts and dew point estimation.",
    badge: "IOT & TELEMETRY",
    components: ["Astronics Alpha", "DHT11 Sensor", "128x64 OLED Display", "10kΩ Pull-up", "Status LED"],
  },
  {
    id: "theremin",
    templateId: "template-theremin",
    title: "Analog Light Theremin",
    tagline: "Optical Frequency Synthesizer · LDR",
    desc: "Cadmium-sulfide photoresistor voltage divider modulating dynamic square wave audio frequencies across a resonant piezo transducer.",
    badge: "AUDIO SYNTH",
    components: ["Astronics Alpha", "Photoresistor LDR", "Piezo Buzzer", "10kΩ Resistor", "Pitch LED"],
  },
  {
    id: "servo-sweep",
    templateId: "template-servo-sweep",
    title: "Servo Angle Sweeper",
    tagline: "Potentiometer Rotary Angle to PWM",
    desc: "Precision analog control converting continuous potentiometer rotary position into calibrated 0°–180° micro servo PWM pulse train.",
    badge: "CONTROL SYSTEMS",
    components: ["Astronics Alpha", "10kΩ Potentiometer", "SG90 Micro Servo", "Feedback LED", "220Ω Resistor"],
  },
  {
    id: "drone",
    templateId: "template-drone",
    title: "Autonomous Quadcopter Drone",
    tagline: "4x High-Speed Rotor Can Actuators",
    desc: "Quadcopter flight control array with 4 vertical brushless drone motors, safety arming switch, and telemetry LED indicators.",
    badge: "AEROSPACE",
    components: ["Astronics Alpha", "4x Vertical Drone Motors", "Slide Switch", "Status LED"],
  },
  {
    id: "motor",
    templateId: "template-motor",
    title: "DC TT Motor Controller",
    tagline: "H-Bridge High-Torque Actuator Control",
    desc: "DC Motor speed and direction regulation with tactile throttle switches and voltage regulation.",
    badge: "ACTUATORS",
    components: ["Astronics Alpha", "DC TT Motor", "Throttle Pot", "Slide Switch", "Speed LED"],
  },
  {
    id: "blink",
    templateId: "template-blink",
    title: "Blink an LED (Starter)",
    tagline: "Classic Hello World Electronics Circuit",
    desc: "Digital pin 13 switching an external 5mm LED through a 220Ω current-limiting resistor.",
    badge: "STARTER",
    components: ["Astronics Alpha", "Red LED", "220Ω Resistor"],
  },
  {
    id: "measuring-scale",
    templateId: "template-measuring-scale",
    title: "Digital Measuring Scale",
    tagline: "HC-SR04 Rangefinder · TM1637 4-Digit Display",
    desc: "Digital ultrasonic rangefinder averaging 5 HC-SR04 echo samples onto a TM1637 4-digit 7-segment display with out-of-range detection.",
    badge: "MEASUREMENT",
    components: ["Astronics Alpha", "HC-SR04 Ultrasonic", "TM1637 4-Digit Display"],
  },
  {
    id: "blank",
    templateId: "template-blank",
    title: "Blank Robotics Workspace",
    tagline: "Clean Prototyping Canvas · From Scratch",
    desc: "Pristine breadboard workspace with Astronics Alpha microcontroller and dual power distribution rails ready for your custom circuit.",
    badge: "CUSTOM PROJECT",
    components: ["Astronics Alpha", "Half Breadboard", "5V/GND Distribution Rails"],
  },
];

