import type { CircuitComponent, CircuitConnection } from "../types/circuit";
import { routeTemplateConnections } from "./templateRouting";

export interface ProjectPreset {
  id: string;
  name: string;
  description: string;
  boardName: string;
  components: CircuitComponent[];
  connections: CircuitConnection[];
  code: string;
}

// =========================================================================
// 1. AUTONOMOUS SONAR ROVER (HC-SR04 + Servo + Dual DC Motors + 9V Battery)
// =========================================================================
const PRESET_ROVER: ProjectPreset = {
  id: "template-smart",
  name: "Autonomous Sonar Rover",
  description: "Autonomous obstacle-avoiding mobile rover combining HC-SR04 ultrasonic echo timing, SG90 radar scanning, and dual DC motor traction.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-rover-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "sonar-rover-front",
      type: "ultrasonic",
      name: "HC-SR04 Sonar",
      x: 540,
      y: 40,
      rotation: 0,
      properties: { distance: 28 },
    },
    {
      id: "servo-radar-head",
      type: "servo",
      name: "SG90 Radar Servo",
      x: 740,
      y: 40,
      rotation: 0,
      properties: { angle: 90 },
    },
    {
      id: "dc-motor-left",
      type: "dc-motor",
      name: "Left Traction Motor (M1)",
      x: 540,
      y: 200,
      rotation: 0,
      properties: { orientation: "horizontal", ratedVoltage: 5, rpm: 8200 },
    },
    {
      id: "dc-motor-right",
      type: "dc-motor",
      name: "Right Traction Motor (M2)",
      x: 740,
      y: 200,
      rotation: 0,
      properties: { orientation: "horizontal", ratedVoltage: 5, rpm: 8200 },
    },
    {
      id: "bat-rover-pack",
      type: "battery-9v",
      name: "9V Battery Power Pack",
      x: 640,
      y: 360,
      rotation: 0,
      properties: { voltage: 9 },
    },
  ],
  connections: [
    // Sonar power & signals
    {
      id: "conn-rov-son-vcc",
      from: { componentId: "alpha-rover-core", pinId: "5V" },
      to: { componentId: "sonar-rover-front", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "conn-rov-son-gnd",
      from: { componentId: "sonar-rover-front", pinId: "gnd" },
      to: { componentId: "alpha-rover-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    {
      id: "conn-rov-son-trig",
      from: { componentId: "alpha-rover-core", pinId: "D7" },
      to: { componentId: "sonar-rover-front", pinId: "trig" },
      color: "#38bdf8",
    },
    {
      id: "conn-rov-son-echo",
      from: { componentId: "sonar-rover-front", pinId: "echo" },
      to: { componentId: "alpha-rover-core", pinId: "D8" },
      color: "#eab308",
    },
    // Servo radar head
    {
      id: "conn-rov-srv-vcc",
      from: { componentId: "alpha-rover-core", pinId: "PWR_5V_1" },
      to: { componentId: "servo-radar-head", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "conn-rov-srv-gnd",
      from: { componentId: "servo-radar-head", pinId: "gnd" },
      to: { componentId: "alpha-rover-core", pinId: "PWR_GND_1" },
      color: "#1e293b",
    },
    {
      id: "conn-rov-srv-sig",
      from: { componentId: "alpha-rover-core", pinId: "D9" },
      to: { componentId: "servo-radar-head", pinId: "signal" },
      color: "#a855f7",
    },
    // Left Motor (M1)
    {
      id: "conn-rov-m1-pos",
      from: { componentId: "alpha-rover-core", pinId: "D5" },
      to: { componentId: "dc-motor-left", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "conn-rov-m1-neg",
      from: { componentId: "dc-motor-left", pinId: "negative" },
      to: { componentId: "alpha-rover-core", pinId: "PWR_GND_2" },
      color: "#1e293b",
    },
    // Right Motor (M2)
    {
      id: "conn-rov-m2-pos",
      from: { componentId: "alpha-rover-core", pinId: "D6" },
      to: { componentId: "dc-motor-right", pinId: "positive" },
      color: "#10b981",
    },
    {
      id: "conn-rov-m2-neg",
      from: { componentId: "dc-motor-right", pinId: "negative" },
      to: { componentId: "alpha-rover-core", pinId: "PWR_GND_3" },
      color: "#1e293b",
    },
    // 9V Battery to VIN / GND
    {
      id: "conn-rov-bat-pos",
      from: { componentId: "bat-rover-pack", pinId: "positive" },
      to: { componentId: "alpha-rover-core", pinId: "VIN" },
      color: "#dc2626",
    },
    {
      id: "conn-rov-bat-neg",
      from: { componentId: "bat-rover-pack", pinId: "negative" },
      to: { componentId: "alpha-rover-core", pinId: "GND_TOP" },
      color: "#0f172a",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - AUTONOMOUS SONAR ROVER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • HC-SR04 Trigger: Pin D7
//    • HC-SR04 Echo:    Pin D8
//    • SG90 Radar Head: Pin D9 (PWM)
//    • Left Motor (M1): Pin D5 (PWM)
//    • Right Motor (M2): Pin D6 (PWM)
// =========================================================================

#include <Servo.h>

Servo radarServo;
const int PIN_TRIG = 7;
const int PIN_ECHO = 8;
const int PIN_SERVO = 9;
const int PIN_MOTOR_L = 5;
const int PIN_MOTOR_R = 6;

const int SAFE_DISTANCE_CM = 25;

void setup() {
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  pinMode(PIN_MOTOR_L, OUTPUT);
  pinMode(PIN_MOTOR_R, OUTPUT);

  radarServo.attach(PIN_SERVO);
  radarServo.write(90); // Center heading

  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: AUTONOMOUS SONAR ROVER ONLINE     ");
  Serial.println("  Subsystems: HC-SR04 Ping | SG90 Sweep | Dual M ");
  Serial.println("=================================================");
}

long readSonarDistance() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  long duration = pulseIn(PIN_ECHO, HIGH, 30000);
  if (duration == 0) return 100; // Clear open path
  return duration * 0.034 / 2;
}

void driveForward(int speed) {
  analogWrite(PIN_MOTOR_L, speed);
  analogWrite(PIN_MOTOR_R, speed);
  Serial.print("[ROVER] Driving Forward @ PWM: ");
  Serial.println(speed);
}

void turnRight(int speed) {
  analogWrite(PIN_MOTOR_L, speed);
  analogWrite(PIN_MOTOR_R, 0);
  Serial.println("[ROVER] Obstacle Detected -> Executing Right Turn maneuver");
}

void haltRover() {
  analogWrite(PIN_MOTOR_L, 0);
  analogWrite(PIN_MOTOR_R, 0);
}

void loop() {
  long dist = readSonarDistance();
  Serial.print("[SONAR] Range Ahead: ");
  Serial.print(dist);
  Serial.println(" cm");

  if (dist > SAFE_DISTANCE_CM) {
    driveForward(200);
    delay(200);
  } else {
    haltRover();
    Serial.println("[NAVIGATION] Path Blocked. Scanning left/right radar angles...");

    radarServo.write(45);
    delay(250);
    long distRight = readSonarDistance();

    radarServo.write(135);
    delay(250);
    long distLeft = readSonarDistance();

    radarServo.write(90);
    delay(150);

    if (distRight > distLeft) {
      turnRight(190);
      delay(400);
    } else {
      // Turn left
      analogWrite(PIN_MOTOR_L, 0);
      analogWrite(PIN_MOTOR_R, 190);
      delay(400);
    }
  }
}
`,
};

// =========================================================================
// 2. SMART TRAFFIC CONTROLLER (Red / Yellow / Green LEDs + Push Button + Buzzer)
// =========================================================================
const PRESET_TRAFFIC: ProjectPreset = {
  id: "template-traffic-light",
  name: "Smart Traffic Controller",
  description: "Multi-phase street signaling system featuring state-machine sequenced LED arrays, pedestrian push-button interrupt, and audio crosswalk beeps.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-traffic-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    // Red Light
    {
      id: "led-traffic-red",
      type: "led",
      name: "Red Signal LED",
      x: 540,
      y: 40,
      rotation: 0,
      properties: { color: "red" },
    },
    {
      id: "res-traffic-red",
      type: "resistor",
      name: "220Ω Red Resistor",
      x: 680,
      y: 80,
      rotation: 0,
      properties: { resistance: 220 },
    },
    // Yellow Light
    {
      id: "led-traffic-yellow",
      type: "led",
      name: "Yellow Signal LED",
      x: 540,
      y: 200,
      rotation: 0,
      properties: { color: "yellow" },
    },
    {
      id: "res-traffic-yellow",
      type: "resistor",
      name: "220Ω Yellow Resistor",
      x: 680,
      y: 240,
      rotation: 0,
      properties: { resistance: 220 },
    },
    // Green Light
    {
      id: "led-traffic-green",
      type: "led",
      name: "Green Signal LED",
      x: 540,
      y: 360,
      rotation: 0,
      properties: { color: "green" },
    },
    {
      id: "res-traffic-green",
      type: "resistor",
      name: "220Ω Green Resistor",
      x: 680,
      y: 400,
      rotation: 0,
      properties: { resistance: 220 },
    },
    // Crosswalk Pedestrian Button + Pull-down Resistor
    {
      id: "btn-crosswalk",
      type: "push-button",
      name: "Pedestrian Crossing Button",
      x: 540,
      y: 520,
      rotation: 0,
      properties: { normallyOpen: true },
    },
    {
      id: "res-btn-pulldown",
      type: "resistor",
      name: "10kΩ Pull-down Resistor",
      x: 680,
      y: 540,
      rotation: 0,
      properties: { resistance: 10000 },
    },
    // Crosswalk Audio Alert Buzzer
    {
      id: "buzzer-crosswalk",
      type: "buzzer",
      name: "Crosswalk Audio Buzzer",
      x: 860,
      y: 220,
      rotation: 0,
      properties: { frequency: 1800 },
    },
  ],
  connections: [
    // Red LED Circuit: D12 -> Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-trf-red-anode",
      from: { componentId: "alpha-traffic-core", pinId: "D12" },
      to: { componentId: "led-traffic-red", pinId: "anode" },
      color: "#ef4444",
    },
    {
      id: "conn-trf-red-cat",
      from: { componentId: "led-traffic-red", pinId: "cathode" },
      to: { componentId: "res-traffic-red", pinId: "pin1" },
      color: "#f87171",
    },
    {
      id: "conn-trf-red-gnd",
      from: { componentId: "res-traffic-red", pinId: "pin2" },
      to: { componentId: "alpha-traffic-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Yellow LED Circuit: D11 -> Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-trf-yel-anode",
      from: { componentId: "alpha-traffic-core", pinId: "D11" },
      to: { componentId: "led-traffic-yellow", pinId: "anode" },
      color: "#eab308",
    },
    {
      id: "conn-trf-yel-cat",
      from: { componentId: "led-traffic-yellow", pinId: "cathode" },
      to: { componentId: "res-traffic-yellow", pinId: "pin1" },
      color: "#fde047",
    },
    {
      id: "conn-trf-yel-gnd",
      from: { componentId: "res-traffic-yellow", pinId: "pin2" },
      to: { componentId: "alpha-traffic-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Green LED Circuit: D10 -> Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-trf-grn-anode",
      from: { componentId: "alpha-traffic-core", pinId: "D10" },
      to: { componentId: "led-traffic-green", pinId: "anode" },
      color: "#22c55e",
    },
    {
      id: "conn-trf-grn-cat",
      from: { componentId: "led-traffic-green", pinId: "cathode" },
      to: { componentId: "res-traffic-green", pinId: "pin1" },
      color: "#86efac",
    },
    {
      id: "conn-trf-grn-gnd",
      from: { componentId: "res-traffic-green", pinId: "pin2" },
      to: { componentId: "alpha-traffic-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Pedestrian Push Button: 5V -> pin1a, pin2a -> D2 & pin2a -> 10k resistor pin1 -> pin2 to GND
    {
      id: "conn-trf-btn-pwr",
      from: { componentId: "alpha-traffic-core", pinId: "5V" },
      to: { componentId: "btn-crosswalk", pinId: "pin1a" },
      color: "#ef4444",
    },
    {
      id: "conn-trf-btn-sig",
      from: { componentId: "btn-crosswalk", pinId: "pin2a" },
      to: { componentId: "alpha-traffic-core", pinId: "D2" },
      color: "#38bdf8",
    },
    {
      id: "conn-trf-btn-pull",
      from: { componentId: "btn-crosswalk", pinId: "pin2a" },
      to: { componentId: "res-btn-pulldown", pinId: "pin1" },
      color: "#64748b",
    },
    {
      id: "conn-trf-btn-gnd",
      from: { componentId: "res-btn-pulldown", pinId: "pin2" },
      to: { componentId: "alpha-traffic-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Audio Crosswalk Buzzer: D3 (Tone/PWM) -> Buzzer (+) -> Buzzer (-) -> GND
    {
      id: "conn-trf-buz-sig",
      from: { componentId: "alpha-traffic-core", pinId: "D3" },
      to: { componentId: "buzzer-crosswalk", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "conn-trf-buz-gnd",
      from: { componentId: "buzzer-crosswalk", pinId: "negative" },
      to: { componentId: "alpha-traffic-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - SMART TRAFFIC CONTROLLER WITH PEDESTRIAN CROSSWALK
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • Red Signal LED:    Pin D12
//    • Yellow Signal LED: Pin D11
//    • Green Signal LED:  Pin D10
//    • Pedestrian Button: Pin D2 (External Interrupt INT0)
//    • Crosswalk Buzzer:  Pin D3 (Audio Tone Generation)
// =========================================================================

const int PIN_RED = 12;
const int PIN_YELLOW = 11;
const int PIN_GREEN = 10;
const int PIN_BUTTON = 2;
const int PIN_BUZZER = 3;

volatile bool pedestrianWaiting = false;

void onPedestrianButton() {
  pedestrianWaiting = true;
}

void setup() {
  pinMode(PIN_RED, OUTPUT);
  pinMode(PIN_YELLOW, OUTPUT);
  pinMode(PIN_GREEN, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_BUTTON, INPUT);

  attachInterrupt(digitalPinToInterrupt(PIN_BUTTON), onPedestrianButton, RISING);

  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: SMART TRAFFIC SYSTEM ONLINE       ");
  Serial.println("  Signals: Red D12 | Yellow D11 | Green D10      ");
  Serial.println("  Crosswalk: Button D2 (INT0) | Buzzer D3        ");
  Serial.println("=================================================");
}

void soundCrosswalkBeep(int count, int frequency, int durationMs) {
  for (int i = 0; i < count; i++) {
    tone(PIN_BUZZER, frequency, durationMs);
    delay(durationMs + 100);
  }
}

void loop() {
  // Phase 1: GREEN LIGHT - Traffic Flows
  digitalWrite(PIN_RED, LOW);
  digitalWrite(PIN_YELLOW, LOW);
  digitalWrite(PIN_GREEN, HIGH);
  Serial.println("[SIGNAL] GREEN: Vehicles Proceed");

  for (int i = 0; i < 30; i++) {
    if (pedestrianWaiting) break;
    delay(100);
  }

  // Phase 2: YELLOW LIGHT - Caution / Transition
  digitalWrite(PIN_GREEN, LOW);
  digitalWrite(PIN_YELLOW, HIGH);
  Serial.println("[SIGNAL] YELLOW: Prepare to Stop");
  soundCrosswalkBeep(2, 1200, 150);
  delay(1200);

  // Phase 3: RED LIGHT - Vehicles Stop, Pedestrians Cross
  digitalWrite(PIN_YELLOW, LOW);
  digitalWrite(PIN_RED, HIGH);
  Serial.println("[SIGNAL] RED: Traffic Halted - Pedestrian Crosswalk Active");

  if (pedestrianWaiting) {
    Serial.println("[CROSSWALK] Pedestrian Walk Signal Audio Beeping");
    soundCrosswalkBeep(5, 2400, 100);
    pedestrianWaiting = false;
  } else {
    delay(2000);
  }
}
`,
};

// =========================================================================
// 3. IOT WEATHER MONITOR (DHT11 + 128x64 OLED Display + Status LED)
// =========================================================================
const PRESET_WEATHER: ProjectPreset = {
  id: "template-sensor",
  name: "IoT Weather Monitor",
  description: "Live meteorological telemetry station sampling ambient temperature and relative humidity with graphical display charts and dew point estimation.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-weather-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "dht11-climate",
      type: "dht11",
      name: "DHT11 Climate Sensor",
      x: 540,
      y: 40,
      rotation: 0,
      properties: { temperature: 24, humidity: 55 },
    },
    {
      id: "res-dht-pullup",
      type: "resistor",
      name: "10kΩ Pull-up Resistor",
      x: 680,
      y: 60,
      rotation: 0,
      properties: { resistance: 10000 },
    },
    {
      id: "oled-telemetry",
      type: "oled",
      name: "128x64 OLED Telemetry Display",
      x: 540,
      y: 200,
      rotation: 0,
      properties: {
        textRow1: "Temp: 24.2 C",
        textRow2: "Humidity: 55 %",
        textRow3: "Weather: Optimal",
        textColor: "cyan",
      },
    },
    {
      id: "led-weather-status",
      type: "led",
      name: "Telemetry Heartbeat LED",
      x: 780,
      y: 200,
      rotation: 0,
      properties: { color: "green" },
    },
    {
      id: "res-weather-led",
      type: "resistor",
      name: "220Ω Beacon Resistor",
      x: 780,
      y: 360,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    // DHT11 Power & Data
    {
      id: "conn-wth-dht-vcc",
      from: { componentId: "alpha-weather-core", pinId: "5V" },
      to: { componentId: "dht11-climate", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "conn-wth-dht-gnd",
      from: { componentId: "dht11-climate", pinId: "gnd" },
      to: { componentId: "alpha-weather-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    {
      id: "conn-wth-dht-data",
      from: { componentId: "dht11-climate", pinId: "data" },
      to: { componentId: "alpha-weather-core", pinId: "D2" },
      color: "#38bdf8",
    },
    {
      id: "conn-wth-dht-pull",
      from: { componentId: "dht11-climate", pinId: "data" },
      to: { componentId: "res-dht-pullup", pinId: "pin1" },
      color: "#eab308",
    },
    {
      id: "conn-wth-dht-pwr2",
      from: { componentId: "res-dht-pullup", pinId: "pin2" },
      to: { componentId: "alpha-weather-core", pinId: "5V" },
      color: "#ef4444",
    },
    // OLED I2C Display
    {
      id: "conn-wth-oled-vcc",
      from: { componentId: "alpha-weather-core", pinId: "PWR_5V_1" },
      to: { componentId: "oled-telemetry", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "conn-wth-oled-gnd",
      from: { componentId: "oled-telemetry", pinId: "gnd" },
      to: { componentId: "alpha-weather-core", pinId: "PWR_GND_1" },
      color: "#1e293b",
    },
    {
      id: "conn-wth-oled-scl",
      from: { componentId: "alpha-weather-core", pinId: "SCL" },
      to: { componentId: "oled-telemetry", pinId: "scl" },
      color: "#a855f7",
    },
    {
      id: "conn-wth-oled-sda",
      from: { componentId: "alpha-weather-core", pinId: "SDA" },
      to: { componentId: "oled-telemetry", pinId: "sda" },
      color: "#06b6d4",
    },
    // Status Heartbeat LED
    {
      id: "conn-wth-led-anode",
      from: { componentId: "alpha-weather-core", pinId: "D13" },
      to: { componentId: "led-weather-status", pinId: "anode" },
      color: "#10b981",
    },
    {
      id: "conn-wth-led-cat",
      from: { componentId: "led-weather-status", pinId: "cathode" },
      to: { componentId: "res-weather-led", pinId: "pin1" },
      color: "#6ee7b7",
    },
    {
      id: "conn-wth-led-gnd",
      from: { componentId: "res-weather-led", pinId: "pin2" },
      to: { componentId: "alpha-weather-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - IOT METEOROLOGICAL WEATHER STATION
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • DHT11 Sensor: Pin D2 (10kΩ Pull-up)
//    • 128x64 OLED:  I2C Bus (SCL Pin, SDA Pin)
//    • Beacon LED:   Pin D13
// =========================================================================

#include <Wire.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 display(128, 64);

const int PIN_DHT = 2;
const int PIN_HEARTBEAT = 13;

void setup() {
  pinMode(PIN_DHT, INPUT);
  pinMode(PIN_HEARTBEAT, OUTPUT);

  Wire.begin();
  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("ORBIT WEATHER");
  display.setCursor(0, 1);
  display.println("Temp: 24C H: 55%");
  display.display();
  Serial.begin(115200);

  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: IOT WEATHER STATION ONLINE        ");
  Serial.println("  Sensors: DHT11 (Pin 2) | Display: OLED SSD1306 ");
  Serial.println("=================================================");
}

void loop() {
  // Pulse heartbeat LED indicating telemetry packet broadcast
  digitalWrite(PIN_HEARTBEAT, HIGH);

  int adcVal = analogRead(A0);
  float temperature = 24.2 + (adcVal * 0.005);
  float humidity = 55.0 + ((millis() / 5000) % 5);

  display.clearDisplay();
  display.setCursor(0, 0);
  display.println("ORBIT WEATHER");
  display.setCursor(0, 1);
  display.println("Temp: 24.2C 55%");
  display.display();

  Serial.print("{\\"telemetry\\":{\\"temperature_c\\":");
  Serial.print(temperature, 1);
  Serial.print(",\\"humidity_rh\\":");
  Serial.print(humidity, 1);
  Serial.print(",\\"status\\":\\"OPTIMAL\\",\\"timestamp_ms\\":");
  Serial.print(millis());
  Serial.println("}}");

  delay(200);
  digitalWrite(PIN_HEARTBEAT, LOW);
  delay(1800);
}
`,
};

// =========================================================================
// 4. ANALOG LIGHT THEREMIN (LDR Photoresistor + Piezo Buzzer + Pitch LED)
// =========================================================================
const PRESET_THEREMIN: ProjectPreset = {
  id: "template-theremin",
  name: "Analog Light Theremin",
  description: "Cadmium-sulfide photoresistor voltage divider modulating dynamic square wave audio frequencies across a resonant piezo transducer.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-theremin-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "ldr-light-sensor",
      type: "photoresistor",
      name: "Photoresistor (LDR)",
      x: 540,
      y: 60,
      rotation: 0,
      properties: { lightLevel: 65 },
    },
    {
      id: "res-ldr-divider",
      type: "resistor",
      name: "10kΩ Divider Resistor",
      x: 680,
      y: 80,
      rotation: 0,
      properties: { resistance: 10000 },
    },
    {
      id: "buzzer-theremin-synth",
      type: "buzzer",
      name: "Piezo Acoustic Transducer",
      x: 540,
      y: 200,
      rotation: 0,
      properties: { frequency: 440 },
    },
    {
      id: "led-theremin-pitch",
      type: "led",
      name: "Pitch Visualizer LED",
      x: 680,
      y: 200,
      rotation: 0,
      properties: { color: "yellow" },
    },
    {
      id: "res-pitch-led",
      type: "resistor",
      name: "220Ω Current Resistor",
      x: 680,
      y: 360,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    // LDR Voltage Divider: 5V -> LDR pin1, LDR pin2 -> A0 & 10k resistor pin1 -> pin2 to GND
    {
      id: "conn-thm-ldr-pwr",
      from: { componentId: "alpha-theremin-core", pinId: "5V" },
      to: { componentId: "ldr-light-sensor", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "conn-thm-ldr-a0",
      from: { componentId: "ldr-light-sensor", pinId: "terminal2" },
      to: { componentId: "alpha-theremin-core", pinId: "A0" },
      color: "#eab308",
    },
    {
      id: "conn-thm-ldr-div",
      from: { componentId: "ldr-light-sensor", pinId: "terminal2" },
      to: { componentId: "res-ldr-divider", pinId: "pin1" },
      color: "#64748b",
    },
    {
      id: "conn-thm-ldr-gnd",
      from: { componentId: "res-ldr-divider", pinId: "pin2" },
      to: { componentId: "alpha-theremin-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Piezo Buzzer: Pin D8 -> Buzzer (+) -> Buzzer (-) to GND
    {
      id: "conn-thm-buz-sig",
      from: { componentId: "alpha-theremin-core", pinId: "D8" },
      to: { componentId: "buzzer-theremin-synth", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "conn-thm-buz-gnd",
      from: { componentId: "buzzer-theremin-synth", pinId: "negative" },
      to: { componentId: "alpha-theremin-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Pitch Feedback LED: Pin D9 (PWM) -> LED Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-thm-led-anode",
      from: { componentId: "alpha-theremin-core", pinId: "D9" },
      to: { componentId: "led-theremin-pitch", pinId: "anode" },
      color: "#eab308",
    },
    {
      id: "conn-thm-led-cat",
      from: { componentId: "led-theremin-pitch", pinId: "cathode" },
      to: { componentId: "res-pitch-led", pinId: "pin1" },
      color: "#fde047",
    },
    {
      id: "conn-thm-led-gnd",
      from: { componentId: "res-pitch-led", pinId: "pin2" },
      to: { componentId: "alpha-theremin-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - OPTICAL LIGHT THEREMIN AUDIO SYNTHESIZER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • Photoresistor (LDR): Analog Pin A0 (10kΩ Divider)
//    • Piezo Audio Buzzer:  Digital Pin D8 (Square Wave Tone)
//    • Pitch Visualizer:    Digital Pin D9 (PWM Brightness)
// =========================================================================

const int PIN_LDR = A0;
const int PIN_BUZZER = 8;
const int PIN_PITCH_LED = 9;

int minLight = 200;
int maxLight = 800;

void setup() {
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_PITCH_LED, OUTPUT);
  Serial.begin(115200);

  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: OPTICAL LIGHT THEREMIN ONLINE     ");
  Serial.println("  Calibrating ambient light baseline for 2s...   ");
  Serial.println("=================================================");

  // Auto-calibrate light thresholds
  unsigned long start = millis();
  while (millis() - start < 2000) {
    int val = analogRead(PIN_LDR);
    if (val < minLight) minLight = val;
    if (val > maxLight) maxLight = val;
    delay(20);
  }

  // Ensure safe range
  if (minLight >= maxLight) {
    minLight = 200;
    maxLight = 800;
  }
  Serial.print("[CALIBRATION] Min: ");
  Serial.print(minLight);
  Serial.print(" | Max: ");
  Serial.println(maxLight);
}

void loop() {
  int sensorVal = analogRead(PIN_LDR);
  // Map light level to audio pitch between 200 Hz and 2500 Hz
  int pitch = map(sensorVal, minLight, maxLight, 200, 2500);
  pitch = constrain(pitch, 150, 3000);

  // Play tone
  tone(PIN_BUZZER, pitch, 50);

  // Modulate pitch visualizer LED brightness
  int brightness = map(pitch, 200, 2500, 20, 255);
  analogWrite(PIN_PITCH_LED, constrain(brightness, 0, 255));

  Serial.print("[THEREMIN] Light ADC: ");
  Serial.print(sensorVal);
  Serial.print(" -> Tone Pitch: ");
  Serial.print(pitch);
  Serial.println(" Hz");

  delay(60);
}
`,
};

// =========================================================================
// 5. SERVO ANGLE SWEEPER (10kΩ Potentiometer + SG90 Servo + Feedback LED)
// =========================================================================
const PRESET_SERVO_SWEEP: ProjectPreset = {
  id: "template-servo-sweep",
  name: "Servo Angle Sweeper",
  description: "Precision analog control converting continuous potentiometer rotary position into calibrated 0°–180° micro servo PWM pulse train.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-sweep-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "pot-angle-dial",
      type: "potentiometer",
      name: "10kΩ Rotary Potentiometer",
      x: 540,
      y: 60,
      rotation: 0,
      properties: { resistance: 10000, value: 512 },
    },
    {
      id: "servo-precision",
      type: "servo",
      name: "SG90 Micro Servo (0°-180°)",
      x: 700,
      y: 60,
      rotation: 0,
      properties: { angle: 90 },
    },
    {
      id: "led-angle-feedback",
      type: "led",
      name: "Angle Feedback LED",
      x: 540,
      y: 220,
      rotation: 0,
      properties: { color: "blue" },
    },
    {
      id: "res-angle-led",
      type: "resistor",
      name: "220Ω Limiting Resistor",
      x: 700,
      y: 240,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    // Potentiometer: 5V -> Terminal 1, Wiper -> A0, Terminal 2 -> GND
    {
      id: "conn-swp-pot-vcc",
      from: { componentId: "alpha-sweep-core", pinId: "5V" },
      to: { componentId: "pot-angle-dial", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "conn-swp-pot-a0",
      from: { componentId: "pot-angle-dial", pinId: "wiper" },
      to: { componentId: "alpha-sweep-core", pinId: "A0" },
      color: "#eab308",
    },
    {
      id: "conn-swp-pot-gnd",
      from: { componentId: "pot-angle-dial", pinId: "terminal2" },
      to: { componentId: "alpha-sweep-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // SG90 Servo: PWR_5V_1 -> VCC, PWR_GND_1 -> GND, D9 -> Signal
    {
      id: "conn-swp-srv-vcc",
      from: { componentId: "alpha-sweep-core", pinId: "PWR_5V_1" },
      to: { componentId: "servo-precision", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "conn-swp-srv-gnd",
      from: { componentId: "servo-precision", pinId: "gnd" },
      to: { componentId: "alpha-sweep-core", pinId: "PWR_GND_1" },
      color: "#1e293b",
    },
    {
      id: "conn-swp-srv-sig",
      from: { componentId: "alpha-sweep-core", pinId: "D9" },
      to: { componentId: "servo-precision", pinId: "signal" },
      color: "#a855f7",
    },
    // Feedback LED: D10 (PWM) -> Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-swp-led-anode",
      from: { componentId: "alpha-sweep-core", pinId: "D10" },
      to: { componentId: "led-angle-feedback", pinId: "anode" },
      color: "#38bdf8",
    },
    {
      id: "conn-swp-led-cat",
      from: { componentId: "led-angle-feedback", pinId: "cathode" },
      to: { componentId: "res-angle-led", pinId: "pin1" },
      color: "#7dd3fc",
    },
    {
      id: "conn-swp-led-gnd",
      from: { componentId: "res-angle-led", pinId: "pin2" },
      to: { componentId: "alpha-sweep-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - PRECISION SERVO ANGLE SWEEPER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • Potentiometer Dial: Analog Pin A0 (0 - 1023)
//    • SG90 Micro Servo:   Digital Pin D9 (PWM 50Hz)
//    • Position Feedback:  Digital Pin D10 (PWM Intensity)
// =========================================================================

#include <Servo.h>

Servo microServo;
const int PIN_POT = A0;
const int PIN_SERVO = 9;
const int PIN_FEEDBACK_LED = 10;

void setup() {
  microServo.attach(PIN_SERVO);
  pinMode(PIN_FEEDBACK_LED, OUTPUT);
  Serial.begin(115200);

  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: SERVO ANGLE SWEEPER ONLINE        ");
  Serial.println("  Potentiometer A0 -> SG90 Positional PWM Pin D9 ");
  Serial.println("=================================================");
}

void loop() {
  int potVal = analogRead(PIN_POT);
  // Map ADC 10-bit range (0 - 1023) to Servo physical angle (0 - 180 degrees)
  int angle = map(potVal, 0, 1023, 0, 180);
  angle = constrain(angle, 0, 180);

  microServo.write(angle);

  // Modulate feedback LED proportional to servo position
  int brightness = map(angle, 0, 180, 20, 255);
  analogWrite(PIN_FEEDBACK_LED, brightness);

  Serial.print("[SERVO POSITION] ADC: ");
  Serial.print(potVal);
  Serial.print(" | Angle: ");
  Serial.print(angle);
  Serial.println(" deg");

  delay(25);
}
`,
};

// =========================================================================
// 6. BLANK ROBOTICS WORKSPACE (Astronics Alpha + Half Breadboard Pre-wired)
// =========================================================================
const PRESET_BLANK: ProjectPreset = {
  id: "template-blank",
  name: "Blank Robotics Workspace",
  description: "Clean prototyping canvas featuring Astronics Alpha and half-size breadboard with pre-wired 5V and Ground power rails.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-blank-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "bb-blank-canvas",
      type: "breadboard",
      name: "Solderless Breadboard",
      x: 540,
      y: 140,
      rotation: 0,
      properties: {},
    },
  ],
  connections: [
    // Pre-wired Top Power Rails from Alpha
    {
      id: "conn-blk-5v-top",
      from: { componentId: "alpha-blank-core", pinId: "5V" },
      to: { componentId: "bb-blank-canvas", pinId: "top_pwr_pos" },
      color: "#ef4444",
    },
    {
      id: "conn-blk-gnd-top",
      from: { componentId: "alpha-blank-core", pinId: "GND_BOT" },
      to: { componentId: "bb-blank-canvas", pinId: "top_pwr_neg" },
      color: "#1e293b",
    },
    // Bus jumpers bridging top and bottom rails for easy prototyping
    {
      id: "conn-blk-rail-pos-bridge",
      from: { componentId: "bb-blank-canvas", pinId: "top_pwr_pos" },
      to: { componentId: "bb-blank-canvas", pinId: "bot_pwr_pos" },
      color: "#ef4444",
    },
    {
      id: "conn-blk-rail-neg-bridge",
      from: { componentId: "bb-blank-canvas", pinId: "top_pwr_neg" },
      to: { componentId: "bb-blank-canvas", pinId: "bot_pwr_neg" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - BLANK ROBOTICS WORKSPACE
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Welcome to your clean electronics prototyping canvas!
//  • Power rails (5V and GND) are pre-wired to the breadboard.
//  • Connect components from the left component tray.
//  • Write your C++ firmware below and press Run to simulate.
// =========================================================================

void setup() {
  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: CUSTOM ROBOTICS WORKSPACE READY   ");
  Serial.println("=================================================");
}

void loop() {
  // Your custom application code goes here
  delay(1000);
}
`,
};

// =========================================================================
// 7. DC TT MOTOR CONTROLLER (DC TT Motor + Potentiometer + Switch + LED)
// =========================================================================
const PRESET_MOTOR: ProjectPreset = {
  id: "template-motor",
  name: "DC TT Motor Controller",
  description: "DC motor speed regulation with potentiometer throttle, slide switch direction/enable, and status LED.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-motor-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "dc-tt-motor",
      type: "dc-motor",
      name: "High-Torque DC TT Motor",
      x: 540,
      y: 40,
      rotation: 0,
      properties: { ratedVoltage: 5, rpm: 6000 },
    },
    {
      id: "switch-motor-enable",
      type: "slide-switch",
      name: "Drive Enable Switch",
      x: 720,
      y: 60,
      rotation: 0,
      properties: { state: "left" },
    },
    {
      id: "pot-motor-throttle",
      type: "potentiometer",
      name: "Throttle Speed Dial",
      x: 540,
      y: 200,
      rotation: 0,
      properties: { resistance: 10000, value: 650 },
    },
    {
      id: "led-motor-throttle",
      type: "led",
      name: "Motor Speed Indicator",
      x: 720,
      y: 200,
      rotation: 0,
      properties: { color: "blue" },
    },
    {
      id: "res-motor-led",
      type: "resistor",
      name: "220Ω Limiting Resistor",
      x: 720,
      y: 360,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    // Motor Drive: D9 (PWM) -> Motor (+) -> Motor (-) -> GND
    {
      id: "conn-mot-drv-pos",
      from: { componentId: "alpha-motor-core", pinId: "D9" },
      to: { componentId: "dc-tt-motor", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "conn-mot-drv-neg",
      from: { componentId: "dc-tt-motor", pinId: "negative" },
      to: { componentId: "alpha-motor-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Slide Switch: 5V -> Terminal 1, Common -> D2, Terminal 2 -> GND
    {
      id: "conn-mot-sw-pwr",
      from: { componentId: "alpha-motor-core", pinId: "5V" },
      to: { componentId: "switch-motor-enable", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "conn-mot-sw-sig",
      from: { componentId: "switch-motor-enable", pinId: "common" },
      to: { componentId: "alpha-motor-core", pinId: "D2" },
      color: "#38bdf8",
    },
    {
      id: "conn-mot-sw-gnd",
      from: { componentId: "switch-motor-enable", pinId: "terminal2" },
      to: { componentId: "alpha-motor-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Potentiometer Throttle: 5V -> Terminal 1, Wiper -> A0, Terminal 2 -> GND
    {
      id: "conn-mot-pot-pwr",
      from: { componentId: "alpha-motor-core", pinId: "5V" },
      to: { componentId: "pot-motor-throttle", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "conn-mot-pot-a0",
      from: { componentId: "pot-motor-throttle", pinId: "wiper" },
      to: { componentId: "alpha-motor-core", pinId: "A0" },
      color: "#eab308",
    },
    {
      id: "conn-mot-pot-gnd",
      from: { componentId: "pot-motor-throttle", pinId: "terminal2" },
      to: { componentId: "alpha-motor-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Speed LED: D10 (PWM) -> Anode -> Cathode -> Resistor -> GND
    {
      id: "conn-mot-led-anode",
      from: { componentId: "alpha-motor-core", pinId: "D10" },
      to: { componentId: "led-motor-throttle", pinId: "anode" },
      color: "#38bdf8",
    },
    {
      id: "conn-mot-led-cat",
      from: { componentId: "led-motor-throttle", pinId: "cathode" },
      to: { componentId: "res-motor-led", pinId: "pin1" },
      color: "#7dd3fc",
    },
    {
      id: "conn-mot-led-gnd",
      from: { componentId: "res-motor-led", pinId: "pin2" },
      to: { componentId: "alpha-motor-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - DC TT MOTOR SPEED CONTROLLER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//
//  Pinout:
//    • DC TT Motor Drive:     Pin D9  (PWM Output)
//    • Throttle Potentiometer: Pin A0  (Analog Input)
//    • Safety Enable Switch:  Pin D2  (Digital Input)
//    • Speed Indicator LED:   Pin D10 (PWM Output)
// =========================================================================

const int PIN_MOTOR = 9;
const int PIN_POT = A0;
const int PIN_SWITCH = 2;
const int PIN_SPEED_LED = 10;

void setup() {
  pinMode(PIN_MOTOR, OUTPUT);
  pinMode(PIN_SPEED_LED, OUTPUT);
  pinMode(PIN_SWITCH, INPUT);

  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: DC MOTOR CONTROLLER ONLINE        ");
  Serial.println("  PWM Throttle Driver | Pot A0 -> Pin D9 (PWM)   ");
  Serial.println("=================================================");
}

void loop() {
  int isEnabled = digitalRead(PIN_SWITCH);
  int potValue = analogRead(PIN_POT);

  if (isEnabled == HIGH) {
    int pwmDuty = map(potValue, 0, 1023, 0, 255);
    analogWrite(PIN_MOTOR, pwmDuty);
    analogWrite(PIN_SPEED_LED, pwmDuty);

    int rpm = map(pwmDuty, 0, 255, 0, 6000);
    Serial.print("[DRIVE ACTIVE] Throttle: ");
    Serial.print(pwmDuty);
    Serial.print(" / 255 | Speed: ");
    Serial.print(rpm);
    Serial.println(" RPM");
  } else {
    analogWrite(PIN_MOTOR, 0);
    analogWrite(PIN_SPEED_LED, 0);
    Serial.println("[DRIVE DISABLED] Safety switch OFF. Motor stationary.");
  }

  delay(100);
}
`,
};

// =========================================================================
// 8. AUTONOMOUS QUADCOPTER DRONE (4x Lift Motors + Arm Switch + Beacon LED)
// =========================================================================
const PRESET_DRONE: ProjectPreset = {
  id: "template-drone",
  name: "Autonomous Quadcopter Drone",
  description: "Quadcopter flight control array with 4 vertical brushless drone motors, safety arming switch, and telemetry LED indicators.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-drone-core",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    // M1 Front-Left Rotor (CW)
    {
      id: "dc-motor-fl",
      type: "dc-motor",
      name: "M1 Front-Left Rotor (CW)",
      x: 540,
      y: 40,
      rotation: 0,
      properties: { orientation: "vertical", facing: "up", vertical: true, ratedVoltage: 5, rpm: 9500 },
    },
    // M2 Front-Right Rotor (CCW)
    {
      id: "dc-motor-fr",
      type: "dc-motor",
      name: "M2 Front-Right Rotor (CCW)",
      x: 720,
      y: 40,
      rotation: 0,
      properties: { orientation: "vertical", facing: "up", vertical: true, ratedVoltage: 5, rpm: 9500 },
    },
    // M3 Rear-Left Rotor (CCW)
    {
      id: "dc-motor-rl",
      type: "dc-motor",
      name: "M3 Rear-Left Rotor (CCW)",
      x: 540,
      y: 200,
      rotation: 0,
      properties: { orientation: "vertical", facing: "up", vertical: true, ratedVoltage: 5, rpm: 9500 },
    },
    // M4 Rear-Right Rotor (CW)
    {
      id: "dc-motor-rr",
      type: "dc-motor",
      name: "M4 Rear-Right Rotor (CW)",
      x: 720,
      y: 200,
      rotation: 0,
      properties: { orientation: "vertical", facing: "up", vertical: true, ratedVoltage: 5, rpm: 9500 },
    },
    // Flight Arming Safety Switch
    {
      id: "switch-drone-arm",
      type: "slide-switch",
      name: "Flight Arming Switch",
      x: 540,
      y: 360,
      rotation: 0,
      properties: { state: "left" },
    },
    // Beacon LED
    {
      id: "led-drone-status",
      type: "led",
      name: "Armed Beacon LED",
      x: 680,
      y: 360,
      rotation: 0,
      properties: { color: "green" },
    },
    // 220Ω Resistor
    {
      id: "res-drone-led",
      type: "resistor",
      name: "220Ω Beacon Resistor",
      x: 820,
      y: 380,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    // M1 Front-Left: D9 (PWM) -> positive, negative -> PWR_GND_1
    {
      id: "conn-drn-m1-pos",
      from: { componentId: "alpha-drone-core", pinId: "D9" },
      to: { componentId: "dc-motor-fl", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "conn-drn-m1-neg",
      from: { componentId: "dc-motor-fl", pinId: "negative" },
      to: { componentId: "alpha-drone-core", pinId: "PWR_GND_1" },
      color: "#1e293b",
    },
    // M2 Front-Right: D10 (PWM) -> positive, negative -> PWR_GND_2
    {
      id: "conn-drn-m2-pos",
      from: { componentId: "alpha-drone-core", pinId: "D10" },
      to: { componentId: "dc-motor-fr", pinId: "positive" },
      color: "#38bdf8",
    },
    {
      id: "conn-drn-m2-neg",
      from: { componentId: "dc-motor-fr", pinId: "negative" },
      to: { componentId: "alpha-drone-core", pinId: "PWR_GND_2" },
      color: "#1e293b",
    },
    // M3 Rear-Left: D5 (PWM) -> positive, negative -> PWR_GND_4
    {
      id: "conn-drn-m3-pos",
      from: { componentId: "alpha-drone-core", pinId: "D5" },
      to: { componentId: "dc-motor-rl", pinId: "positive" },
      color: "#a855f7",
    },
    {
      id: "conn-drn-m3-neg",
      from: { componentId: "dc-motor-rl", pinId: "negative" },
      to: { componentId: "alpha-drone-core", pinId: "PWR_GND_4" },
      color: "#1e293b",
    },
    // M4 Rear-Right: D6 (PWM) -> positive, negative -> PWR_GND_5
    {
      id: "conn-drn-m4-pos",
      from: { componentId: "alpha-drone-core", pinId: "D6" },
      to: { componentId: "dc-motor-rr", pinId: "positive" },
      color: "#22c55e",
    },
    {
      id: "conn-drn-m4-neg",
      from: { componentId: "dc-motor-rr", pinId: "negative" },
      to: { componentId: "alpha-drone-core", pinId: "PWR_GND_5" },
      color: "#1e293b",
    },
    // Switch: PWR_5V_3 -> Terminal 1, Common -> D2, Terminal 2 -> PWR_GND_3
    {
      id: "conn-drn-sw-pwr",
      from: { componentId: "alpha-drone-core", pinId: "PWR_5V_3" },
      to: { componentId: "switch-drone-arm", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "conn-drn-sw-sig",
      from: { componentId: "switch-drone-arm", pinId: "common" },
      to: { componentId: "alpha-drone-core", pinId: "D2" },
      color: "#38bdf8",
    },
    {
      id: "conn-drn-sw-gnd",
      from: { componentId: "switch-drone-arm", pinId: "terminal2" },
      to: { componentId: "alpha-drone-core", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    // Beacon LED: D13 -> Anode -> Cathode -> Resistor -> PWR_GND_3
    {
      id: "conn-drn-led-anode",
      from: { componentId: "alpha-drone-core", pinId: "D13" },
      to: { componentId: "led-drone-status", pinId: "anode" },
      color: "#10b981",
    },
    {
      id: "conn-drn-led-cat",
      from: { componentId: "led-drone-status", pinId: "cathode" },
      to: { componentId: "res-drone-led", pinId: "pin1" },
      color: "#6ee7b7",
    },
    {
      id: "conn-drn-led-gnd",
      from: { componentId: "res-drone-led", pinId: "pin2" },
      to: { componentId: "alpha-drone-core", pinId: "PWR_GND_3" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - AUTONOMOUS DRONE FLIGHT SYSTEM
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
//  
//  Rotor Configuration (Quadcopter X-Frame):
//    • M1 Front-Left  (CW)  : Pin D9  [PWM Timer 1A]
//    • M2 Front-Right (CCW) : Pin D10 [PWM Timer 1B]
//    • M3 Rear-Left   (CCW) : Pin D5  [PWM Timer 0B]
//    • M4 Rear-Right  (CW)  : Pin D6  [PWM Timer 0A]
//  
//  Avionics & Telemetry:
//    • Arming Safety Switch : Pin D2  [Digital Input]
//    • Armed Beacon LED     : Pin D13 [Telemetry Status]
// =========================================================================

const int PIN_M1_FL = 9;
const int PIN_M2_FR = 10;
const int PIN_M3_RL = 5;
const int PIN_M4_RR = 6;

const int PIN_ARM_SWITCH = 2;
const int PIN_BEACON_LED = 13;

void setup() {
  pinMode(PIN_M1_FL, OUTPUT);
  pinMode(PIN_M2_FR, OUTPUT);
  pinMode(PIN_M3_RL, OUTPUT);
  pinMode(PIN_M4_RR, OUTPUT);
  pinMode(PIN_BEACON_LED, OUTPUT);
  pinMode(PIN_ARM_SWITCH, INPUT);

  analogWrite(PIN_M1_FL, 0);
  analogWrite(PIN_M2_FR, 0);
  analogWrite(PIN_M3_RL, 0);
  analogWrite(PIN_M4_RR, 0);
  digitalWrite(PIN_BEACON_LED, LOW);

  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: DRONE AVIONICS & FLIGHT SYSTEM    ");
  Serial.println("  Architecture: Quad-X Vertical Rotor Topology   ");
  Serial.println("=================================================");
  Serial.println("[SYSTEM] Electronic Speed Controllers (ESCs) calibrated.");
}

void loop() {
  int isArmed = digitalRead(PIN_ARM_SWITCH);

  if (isArmed == HIGH) {
    digitalWrite(PIN_BEACON_LED, HIGH);
    analogWrite(PIN_M1_FL, 220);
    analogWrite(PIN_M2_FR, 220);
    analogWrite(PIN_M3_RL, 220);
    analogWrite(PIN_M4_RR, 220);
    Serial.println("[AUTOPILOT] Flight Thrusters ARMED: 9500 RPM | STABILIZED_HOVER");
    delay(200);
  } else {
    digitalWrite(PIN_BEACON_LED, LOW);
    analogWrite(PIN_M1_FL, 0);
    analogWrite(PIN_M2_FR, 0);
    analogWrite(PIN_M3_RL, 0);
    analogWrite(PIN_M4_RR, 0);
    Serial.println("[SAFETY] Disarmed. Flip arming switch to begin flight.");
    delay(400);
  }
}
`,
};

// =========================================================================
// 9. BLINK AN LED (Classic Starter)
// =========================================================================
const PRESET_BLINK: ProjectPreset = {
  id: "template-blink",
  name: "Blink an LED",
  description: "Classic Hello World electronics circuit switching an external 5mm LED through a 220Ω current-limiting resistor.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-blink-main",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "led-blink-red",
      type: "led",
      name: "Red LED",
      x: 560,
      y: 140,
      rotation: 0,
      properties: { color: "red" },
    },
    {
      id: "res-blink-220",
      type: "resistor",
      name: "220Ω Resistor",
      x: 560,
      y: 300,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    {
      id: "conn-blink-1",
      from: { componentId: "alpha-blink-main", pinId: "D13" },
      to: { componentId: "led-blink-red", pinId: "anode" },
      color: "#ef4444",
    },
    {
      id: "conn-blink-2",
      from: { componentId: "led-blink-red", pinId: "cathode" },
      to: { componentId: "res-blink-220", pinId: "pin1" },
      color: "#10b981",
    },
    {
      id: "conn-blink-3",
      from: { componentId: "res-blink-220", pinId: "pin2" },
      to: { componentId: "alpha-blink-main", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - BLINK AN LED STARTER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
// =========================================================================

const int LED_PIN = 13;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  Serial.begin(115200);
  Serial.println("=================================================");
  Serial.println("  ORBIT ALPHA: BLINK DEMO STARTED                ");
  Serial.println("=================================================");
}

void loop() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println("[Telemetry] Pin D13 -> HIGH (LED ON)");
  delay(1000);

  digitalWrite(LED_PIN, LOW);
  Serial.println("[Telemetry] Pin D13 -> LOW  (LED OFF)");
  delay(1000);
}
`,
};

// =========================================================================
// 10. SMART HOME MONITOR (DHT11 + 16x2 LCD)
// =========================================================================
const PRESET_SMART_HOME: ProjectPreset = {
  id: "proj-smart-home",
  name: "Smart Home Monitor",
  description: "Environmental climate station and live telemetry dashboard.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-home-main",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "dht11-home",
      type: "dht11",
      name: "DHT11 Climate Sensor",
      x: 540,
      y: 80,
      rotation: 0,
      properties: { temperature: 23, humidity: 48 },
    },
    {
      id: "lcd-home",
      type: "lcd-16x2",
      name: "LCD Screen",
      x: 540,
      y: 240,
      rotation: 0,
      properties: { textRow1: "Temp: 23C H: 48%", textRow2: "Home: SECURE" },
    },
  ],
  connections: [
    {
      id: "c-sh-1",
      from: { componentId: "alpha-home-main", pinId: "5V" },
      to: { componentId: "dht11-home", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "c-sh-2",
      from: { componentId: "alpha-home-main", pinId: "GND_BOT" },
      to: { componentId: "dht11-home", pinId: "gnd" },
      color: "#1e293b",
    },
    {
      id: "c-sh-3",
      from: { componentId: "dht11-home", pinId: "data" },
      to: { componentId: "alpha-home-main", pinId: "D2" },
      color: "#38bdf8",
    },
    {
      id: "c-sh-4",
      from: { componentId: "alpha-home-main", pinId: "5V" },
      to: { componentId: "lcd-home", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "c-sh-5",
      from: { componentId: "alpha-home-main", pinId: "GND_BOT" },
      to: { componentId: "lcd-home", pinId: "gnd" },
      color: "#1e293b",
    },
    {
      id: "c-sh-6",
      from: { componentId: "alpha-home-main", pinId: "5V" },
      to: { componentId: "lcd-home", pinId: "led_anode" },
      color: "#ef4444",
    },
    {
      id: "c-sh-7",
      from: { componentId: "alpha-home-main", pinId: "GND_BOT" },
      to: { componentId: "lcd-home", pinId: "led_cathode" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - SMART HOME MONITOR
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
// =========================================================================

void setup() {
  pinMode(2, INPUT);
  Serial.begin(115200);
  Serial.println("[Smart Home] Hub Initialized - All nodes online.");
}

void loop() {
  Serial.println("[SmartHome Telemetry] Temperature: 23.4 C | Humidity: 48% | Status: OK");
  delay(1500);
}
`,
};

// =========================================================================
// 11. TEMPERATURE LOGGER
// =========================================================================
const PRESET_TEMP_LOGGER: ProjectPreset = {
  id: "proj-temp-logger",
  name: "Temperature Logger",
  description: "Continuous telemetry data logger recording climate conditions.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-temp-main",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "dht11-logger",
      type: "dht11",
      name: "Temperature Sensor",
      x: 540,
      y: 100,
      rotation: 0,
      properties: { temperature: 26, humidity: 42 },
    },
    {
      id: "res-temp-pull",
      type: "resistor",
      name: "10kΩ Resistor",
      x: 680,
      y: 120,
      rotation: 0,
      properties: { resistance: 10000 },
    },
  ],
  connections: [
    {
      id: "c-tl-1",
      from: { componentId: "alpha-temp-main", pinId: "5V" },
      to: { componentId: "dht11-logger", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "c-tl-2",
      from: { componentId: "alpha-temp-main", pinId: "GND_BOT" },
      to: { componentId: "dht11-logger", pinId: "gnd" },
      color: "#1e293b",
    },
    {
      id: "c-tl-3",
      from: { componentId: "dht11-logger", pinId: "data" },
      to: { componentId: "alpha-temp-main", pinId: "D4" },
      color: "#38bdf8",
    },
    {
      id: "c-tl-4",
      from: { componentId: "dht11-logger", pinId: "data" },
      to: { componentId: "res-temp-pull", pinId: "pin1" },
      color: "#eab308",
    },
    {
      id: "c-tl-5",
      from: { componentId: "res-temp-pull", pinId: "pin2" },
      to: { componentId: "alpha-temp-main", pinId: "5V" },
      color: "#ef4444",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - TEMPERATURE LOGGER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
// =========================================================================

void setup() {
  Serial.begin(115200);
  Serial.println("[Logger] Initializing storage and sensor bus...");
}

void loop() {
  int reading = analogRead(A0);
  float c = 26.1 + (reading * 0.01);
  Serial.print("[LOG Entry #");
  Serial.print(millis() / 1000);
  Serial.print("s] Temp: ");
  Serial.print(c);
  Serial.println(" C");
  delay(1000);
}
`,
};

// =========================================================================
// 12. MOTOR CONTROLLER (Recent)
// =========================================================================
const PRESET_PROJ_MOTOR: ProjectPreset = {
  id: "proj-motor-ctrl",
  name: "Motor Controller",
  description: "PWM DC motor speed controller with direction toggle.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-mc-main",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "dc-mc-motor",
      type: "dc-motor",
      name: "DC TT Motor",
      x: 540,
      y: 100,
      rotation: 0,
      properties: { ratedVoltage: 5 },
    },
    {
      id: "switch-mc",
      type: "slide-switch",
      name: "Motor Switch",
      x: 540,
      y: 260,
      rotation: 0,
      properties: { state: "left" },
    },
  ],
  connections: [
    {
      id: "c-mc-1",
      from: { componentId: "alpha-mc-main", pinId: "D9" },
      to: { componentId: "dc-mc-motor", pinId: "positive" },
      color: "#f97316",
    },
    {
      id: "c-mc-2",
      from: { componentId: "dc-mc-motor", pinId: "negative" },
      to: { componentId: "alpha-mc-main", pinId: "GND_BOT" },
      color: "#1e293b",
    },
    {
      id: "c-mc-3",
      from: { componentId: "alpha-mc-main", pinId: "5V" },
      to: { componentId: "switch-mc", pinId: "terminal1" },
      color: "#ef4444",
    },
    {
      id: "c-mc-4",
      from: { componentId: "switch-mc", pinId: "common" },
      to: { componentId: "alpha-mc-main", pinId: "D3" },
      color: "#38bdf8",
    },
    {
      id: "c-mc-5",
      from: { componentId: "switch-mc", pinId: "terminal2" },
      to: { componentId: "alpha-mc-main", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - MOTOR CONTROLLER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
// =========================================================================

void setup() {
  pinMode(9, OUTPUT);
  pinMode(3, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println("[Motor System] Controller Online");
}

void loop() {
  analogWrite(9, 190);
  Serial.println("[Driver] Motor Running @ 190 PWM");
  delay(500);
}
`,
};

// =========================================================================
// 13. LED MATRIX DISPLAY (Recent)
// =========================================================================
const PRESET_LED_MATRIX: ProjectPreset = {
  id: "proj-led-matrix",
  name: "LED Matrix Display",
  description: "8x8 LED matrix display with interactive pattern generator.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-mat-main",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "push-btn-mat",
      type: "push-button",
      name: "Pattern Switcher",
      x: 540,
      y: 140,
      rotation: 0,
      properties: { normallyOpen: true },
    },
    {
      id: "led-matrix-ind",
      type: "led",
      name: "Heartbeat LED",
      x: 680,
      y: 120,
      rotation: 0,
      properties: { color: "red" },
    },
    {
      id: "res-mat-220",
      type: "resistor",
      name: "220Ω Resistor",
      x: 680,
      y: 280,
      rotation: 0,
      properties: { resistance: 220 },
    },
  ],
  connections: [
    {
      id: "c-lm-1",
      from: { componentId: "alpha-mat-main", pinId: "5V" },
      to: { componentId: "push-btn-mat", pinId: "pin1a" },
      color: "#ef4444",
    },
    {
      id: "c-lm-2",
      from: { componentId: "push-btn-mat", pinId: "pin2a" },
      to: { componentId: "alpha-mat-main", pinId: "D4" },
      color: "#38bdf8",
    },
    {
      id: "c-lm-3",
      from: { componentId: "alpha-mat-main", pinId: "D13" },
      to: { componentId: "led-matrix-ind", pinId: "anode" },
      color: "#ef4444",
    },
    {
      id: "c-lm-4",
      from: { componentId: "led-matrix-ind", pinId: "cathode" },
      to: { componentId: "res-mat-220", pinId: "pin1" },
      color: "#ef4444",
    },
    {
      id: "c-lm-5",
      from: { componentId: "res-mat-220", pinId: "pin2" },
      to: { componentId: "alpha-mat-main", pinId: "GND_BOT" },
      color: "#1e293b",
    },
  ],
  code: `// =========================================================================
//  ORBIT ALPHA - LED MATRIX DISPLAY DRIVER
//  Hardware: Astronics Alpha (ATmega328P @ 16MHz)
// =========================================================================

void setup() {
  pinMode(13, OUTPUT);
  pinMode(4, INPUT_PULLUP);
  Serial.begin(115200);
  Serial.println("[Matrix] 8x8 Display Buffer Ready.");
}

void loop() {
  digitalWrite(13, HIGH);
  Serial.println("[Frame] Rendering Heart Icon Buffer -> Frame #84");
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}
`,
};

// =========================================================================
// DIGITAL MEASURING SCALE (HC-SR04 Ultrasonic + TM1637 4-Digit Display)
// =========================================================================
const DIGITAL_MEASURING_SCALE_CODE = `#include <TM1637Display.h>

// Pin Definitions
#define TRIG_PIN 9
#define ECHO_PIN 10
#define CLK_PIN  2
#define DIO_PIN  3

TM1637Display display(CLK_PIN, DIO_PIN);

// Custom "----" pattern for out-of-range readings
const uint8_t OUT_OF_RANGE[] = {
  SEG_G, SEG_G, SEG_G, SEG_G
};

void setup() {
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  
  display.setBrightness(7); // Brightness: 0 (dim) to 7 (brightest)
  display.clear();
  
  Serial.begin(9600); // Optional: view readings in Serial Monitor
}

// Function to get a single distance reading in cm
long readDistanceCM() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  // Timeout after 30ms (~500 cm max) so the code never hangs
  long duration = pulseIn(ECHO_PIN, HIGH, 30000);
  
  if (duration == 0) return -1; // No echo received
  
  // Speed of sound = 0.0343 cm/us (divide by 2 for round trip)
  return (duration * 0.0343) / 2;
}

void loop() {
  long total = 0;
  int validReadings = 0;

  // Take 5 readings and average them for a stable display
  for (int i = 0; i < 5; i++) {
    long dist = readDistanceCM();
    if (dist >= 2 && dist <= 400) {
      total += dist;
      validReadings++;
    }
    delay(20);
  }

  if (validReadings > 0) {
    int avgDistance = total / validReadings;
    display.showNumberDec(avgDistance, false); // Show distance in cm
    
    Serial.print("Distance: ");
    Serial.print(avgDistance);
    Serial.println(" cm");
  } else {
    display.setSegments(OUT_OF_RANGE); // Show "----" if too close or too far
    Serial.println("Out of range");
  }

  delay(100);
}
`;

const PRESET_MEASURING_SCALE: ProjectPreset = {
  id: "template-measuring-scale",
  name: "Digital Measuring Scale",
  description:
    "Ultrasonic digital tape measure averaging 5 HC-SR04 echo samples onto a 4-digit TM1637 7-segment display with out-of-range fallback.",
  boardName: "Astronics Alpha",
  components: [
    {
      id: "alpha-scale-1",
      type: "astronics-alpha",
      name: "Astronics Alpha",
      x: 60,
      y: 120,
      rotation: 0,
      properties: {},
    },
    {
      id: "ultrasonic-scale-1",
      type: "ultrasonic",
      name: "HC-SR04 Ultrasonic",
      x: 600,
      y: 100,
      rotation: 0,
      properties: { distance: 50 },
    },
    {
      id: "tm1637-scale-1",
      type: "tm1637",
      name: "TM1637 4-Digit Display",
      x: 580,
      y: 340,
      rotation: 0,
      properties: { displayText: "  50", colon: false, brightness: 7 },
    },
  ],
  connections: [
    {
      id: "w-scale-us-vcc",
      from: { componentId: "alpha-scale-1", pinId: "PWR_5V_1" },
      to: { componentId: "ultrasonic-scale-1", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "w-scale-us-gnd",
      from: { componentId: "alpha-scale-1", pinId: "PWR_GND_1" },
      to: { componentId: "ultrasonic-scale-1", pinId: "gnd" },
      color: "#1e293b",
    },
    {
      id: "w-scale-us-trig",
      from: { componentId: "alpha-scale-1", pinId: "D9" },
      to: { componentId: "ultrasonic-scale-1", pinId: "trig" },
      color: "#0284c7",
    },
    {
      id: "w-scale-us-echo",
      from: { componentId: "alpha-scale-1", pinId: "D10" },
      to: { componentId: "ultrasonic-scale-1", pinId: "echo" },
      color: "#38bdf8",
    },
    {
      id: "w-scale-tm-vcc",
      from: { componentId: "alpha-scale-1", pinId: "PWR_5V_2" },
      to: { componentId: "tm1637-scale-1", pinId: "vcc" },
      color: "#ef4444",
    },
    {
      id: "w-scale-tm-gnd",
      from: { componentId: "alpha-scale-1", pinId: "PWR_GND_2" },
      to: { componentId: "tm1637-scale-1", pinId: "gnd" },
      color: "#1e293b",
    },
    {
      id: "w-scale-tm-clk",
      from: { componentId: "alpha-scale-1", pinId: "D2" },
      to: { componentId: "tm1637-scale-1", pinId: "clk" },
      color: "#06b6d4",
    },
    {
      id: "w-scale-tm-dio",
      from: { componentId: "alpha-scale-1", pinId: "D3" },
      to: { componentId: "tm1637-scale-1", pinId: "dio" },
      color: "#22c55e",
    },
  ],
  code: DIGITAL_MEASURING_SCALE_CODE,
};

// =========================================================================
// EXPORTED MASTER REGISTRY OF ALL PROJECT STARTERS & TEMPLATES
// =========================================================================
function withOrthogonalRoutes(preset: ProjectPreset): ProjectPreset {
  return {
    ...preset,
    connections: routeTemplateConnections(preset.components, preset.connections),
  };
}

const ROUTED_ROVER = withOrthogonalRoutes(PRESET_ROVER);
const ROUTED_TRAFFIC = withOrthogonalRoutes(PRESET_TRAFFIC);
const ROUTED_WEATHER = withOrthogonalRoutes(PRESET_WEATHER);
const ROUTED_THEREMIN = withOrthogonalRoutes(PRESET_THEREMIN);
const ROUTED_SERVO_SWEEP = withOrthogonalRoutes(PRESET_SERVO_SWEEP);
const ROUTED_BLANK = withOrthogonalRoutes(PRESET_BLANK);
const ROUTED_MOTOR = withOrthogonalRoutes(PRESET_MOTOR);
const ROUTED_DRONE = withOrthogonalRoutes(PRESET_DRONE);
const ROUTED_BLINK = withOrthogonalRoutes(PRESET_BLINK);
const ROUTED_SMART_HOME = withOrthogonalRoutes(PRESET_SMART_HOME);
const ROUTED_TEMP_LOGGER = withOrthogonalRoutes(PRESET_TEMP_LOGGER);
const ROUTED_PROJ_MOTOR = withOrthogonalRoutes(PRESET_PROJ_MOTOR);
const ROUTED_LED_MATRIX = withOrthogonalRoutes(PRESET_LED_MATRIX);
const ROUTED_MEASURING_SCALE = withOrthogonalRoutes(PRESET_MEASURING_SCALE);

export const PROJECT_PRESETS: Record<string, ProjectPreset> = {
  // Primary Starters
  "template-smart": ROUTED_ROVER,
  "template-rover": ROUTED_ROVER,

  "template-traffic-light": ROUTED_TRAFFIC,
  "template-traffic": ROUTED_TRAFFIC,

  "template-sensor": ROUTED_WEATHER,
  "template-weather": ROUTED_WEATHER,

  "template-theremin": ROUTED_THEREMIN,
  "template-servo-sweep": ROUTED_SERVO_SWEEP,
  "template-measuring-scale": ROUTED_MEASURING_SCALE,
  "template-scale": ROUTED_MEASURING_SCALE,
  "template-blank": ROUTED_BLANK,

  "template-motor": ROUTED_MOTOR,
  "template-drone": ROUTED_DRONE,
  "template-blink": ROUTED_BLINK,

  // Recents
  "proj-smart-home": ROUTED_SMART_HOME,
  "proj-temp-logger": ROUTED_TEMP_LOGGER,
  "proj-motor-ctrl": ROUTED_PROJ_MOTOR,
  "proj-led-matrix": ROUTED_LED_MATRIX,
};
