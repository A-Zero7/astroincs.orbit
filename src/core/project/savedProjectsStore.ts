import type { CircuitComponent, CircuitConnection } from "../types/circuit";

export interface SavedProjectItem {
  id: string;
  name: string;
  updatedAt: number;
  description: string;
  badge?: string | undefined;
  tagline?: string | undefined;
  componentCount: number;
  wireCount: number;
  components: CircuitComponent[];
  connections: CircuitConnection[];
  code: string;
  boardFirmware?: Record<string, string> | undefined;
  nextBoardSeq?: number | undefined;
}

const STORAGE_KEY_SAVED_PROJECTS = "astronia_saved_projects";

// Sample initial saved projects representing student/faculty lab work
export const INITIAL_SAVED_PROJECTS: SavedProjectItem[] = [
  {
    id: "proj-saved-greenhouse",
    name: "Automated Greenhouse Monitor",
    updatedAt: Date.now() - 2 * 3600000, // 2 hours ago
    description: "Multi-sensor climate telemetry station with DHT11, status LEDs, and soil moisture alarm logic.",
    badge: "LAB EXPERIMENT",
    tagline: "Climate Telemetry · Threshold Alarms",
    componentCount: 5,
    wireCount: 9,
    components: [
      {
        id: "alpha-gh-1",
        type: "astronics-alpha",
        name: "Astronics Alpha",
        x: 60,
        y: 150,
        rotation: 0,
        properties: {},
      },
      {
        id: "bb-gh-1",
        type: "breadboard",
        name: "Half Breadboard",
        x: 550,
        y: 310,
        rotation: 0,
        properties: {},
      },
      {
        id: "dht-gh-1",
        type: "dht11",
        name: "DHT11 Climate Sensor",
        x: 580,
        y: 80,
        rotation: 0,
        properties: { temperature: 26, humidity: 62 },
      },
      {
        id: "led-gh-alert",
        type: "led",
        name: "High Humidity Alert LED",
        x: 740,
        y: 80,
        rotation: 0,
        properties: { color: "green" },
      },
      {
        id: "buzzer-gh-1",
        type: "buzzer",
        name: "Alarm Buzzer",
        x: 880,
        y: 80,
        rotation: 0,
        properties: { frequency: 1200 },
      },
    ],
    connections: [
      {
        id: "gh-w-1",
        from: { componentId: "alpha-gh-1", pinId: "5V" },
        to: { componentId: "bb-gh-1", pinId: "top_pos_1" },
        color: "#ef4444",
      },
      {
        id: "gh-w-2",
        from: { componentId: "alpha-gh-1", pinId: "GND_BOT" },
        to: { componentId: "bb-gh-1", pinId: "top_neg_1" },
        color: "#1e293b",
      },
      {
        id: "gh-w-3",
        from: { componentId: "bb-gh-1", pinId: "top_pos_2" },
        to: { componentId: "dht-gh-1", pinId: "vcc" },
        color: "#ef4444",
      },
      {
        id: "gh-w-4",
        from: { componentId: "bb-gh-1", pinId: "top_neg_2" },
        to: { componentId: "dht-gh-1", pinId: "gnd" },
        color: "#1e293b",
      },
      {
        id: "gh-w-5",
        from: { componentId: "dht-gh-1", pinId: "data" },
        to: { componentId: "alpha-gh-1", pinId: "D2" },
        color: "#10b981",
      },
      {
        id: "gh-w-6",
        from: { componentId: "alpha-gh-1", pinId: "D13" },
        to: { componentId: "led-gh-alert", pinId: "anode" },
        color: "#22c55e",
      },
      {
        id: "gh-w-7",
        from: { componentId: "led-gh-alert", pinId: "cathode" },
        to: { componentId: "bb-gh-1", pinId: "top_neg_3" },
        color: "#1e293b",
      },
      {
        id: "gh-w-8",
        from: { componentId: "alpha-gh-1", pinId: "D8" },
        to: { componentId: "buzzer-gh-1", pinId: "positive" },
        color: "#f97316",
      },
      {
        id: "gh-w-9",
        from: { componentId: "buzzer-gh-1", pinId: "negative" },
        to: { componentId: "bb-gh-1", pinId: "top_neg_4" },
        color: "#1e293b",
      },
    ],
    code: `// =====================================================
// Automated Greenhouse Monitor - Lab Project
// =====================================================

const int SENSOR_PIN = 2;
const int LED_STATUS = 13;
const int BUZZER_ALARM = 8;

void setup() {
  Serial.begin(115200);
  pinMode(LED_STATUS, OUTPUT);
  pinMode(BUZZER_ALARM, OUTPUT);
  Serial.println("[Greenhouse System] Initialized & Monitoring...");
}

void loop() {
  float temp = 26.2;
  float humidity = 62.0;

  Serial.print("[Climate Data] Temp: ");
  Serial.print(temp);
  Serial.print(" °C | Humidity: ");
  Serial.print(humidity);
  Serial.println(" % RH");

  digitalWrite(LED_STATUS, HIGH);
  delay(500);
  digitalWrite(LED_STATUS, LOW);
  delay(1500);
}
`,
  },
  {
    id: "proj-saved-pan-tilt",
    name: "Dual-Axis Pan & Tilt Tracker",
    updatedAt: Date.now() - 26 * 3600000, // Yesterday
    description: "Calibrated potentiometer servo tracking system mapping dual analog angles to micro servo actuators.",
    badge: "ROBOTICS",
    tagline: "Potentiometer Rotary Angle to PWM",
    componentCount: 4,
    wireCount: 8,
    components: [
      {
        id: "alpha-pt-1",
        type: "astronics-alpha",
        name: "Astronics Alpha",
        x: 60,
        y: 150,
        rotation: 0,
        properties: {},
      },
      {
        id: "bb-pt-1",
        type: "breadboard",
        name: "Breadboard",
        x: 550,
        y: 280,
        rotation: 0,
        properties: {},
      },
      {
        id: "pot-pt-1",
        type: "potentiometer",
        name: "Pan Potentiometer",
        x: 600,
        y: 80,
        rotation: 0,
        properties: { position: 45 },
      },
      {
        id: "servo-pt-1",
        type: "servo",
        name: "Pan Micro Servo",
        x: 790,
        y: 75,
        rotation: 0,
        properties: { angle: 80 },
      },
    ],
    connections: [
      {
        id: "pt-w-1",
        from: { componentId: "alpha-pt-1", pinId: "5V" },
        to: { componentId: "bb-pt-1", pinId: "top_pos_1" },
        color: "#ef4444",
      },
      {
        id: "pt-w-2",
        from: { componentId: "alpha-pt-1", pinId: "GND_BOT" },
        to: { componentId: "bb-pt-1", pinId: "top_neg_1" },
        color: "#1e293b",
      },
      {
        id: "pt-w-3",
        from: { componentId: "bb-pt-1", pinId: "top_pos_5" },
        to: { componentId: "pot-pt-1", pinId: "terminal1" },
        color: "#ef4444",
      },
      {
        id: "pt-w-4",
        from: { componentId: "bb-pt-1", pinId: "top_neg_5" },
        to: { componentId: "pot-pt-1", pinId: "terminal2" },
        color: "#1e293b",
      },
      {
        id: "pt-w-5",
        from: { componentId: "pot-pt-1", pinId: "wiper" },
        to: { componentId: "alpha-pt-1", pinId: "A0" },
        color: "#38bdf8",
      },
      {
        id: "pt-w-6",
        from: { componentId: "bb-pt-1", pinId: "top_pos_15" },
        to: { componentId: "servo-pt-1", pinId: "vcc" },
        color: "#ef4444",
      },
      {
        id: "pt-w-7",
        from: { componentId: "bb-pt-1", pinId: "top_neg_15" },
        to: { componentId: "servo-pt-1", pinId: "gnd" },
        color: "#1e293b",
      },
      {
        id: "pt-w-8",
        from: { componentId: "alpha-pt-1", pinId: "D9" },
        to: { componentId: "servo-pt-1", pinId: "signal" },
        color: "#f97316",
      },
    ],
    code: `// =====================================================
// Pan & Tilt Tracker - Astronics Alpha
// =====================================================

#include <Servo.h>

Servo panServo;

void setup() {
  Serial.begin(115200);
  panServo.attach(9);
  Serial.println("[Pan-Tilt Tracker] Calibrated & Online.");
}

void loop() {
  int potVal = analogRead(A0);
  int angle = map(potVal, 0, 1023, 0, 180);
  panServo.write(angle);
  Serial.print("[Position] Servo Angle: ");
  Serial.print(angle);
  Serial.println(" deg");
  delay(50);
}
`,
  },
];

export function stripEmojis(str: string): string {
  if (!str) return "";
  // Strip emojis, pictographs, symbols, and variation selectors
  return str
    .replace(
      /[\u{1F300}-\u{1F5FF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE00}-\u{FE0F}]/gu,
      ""
    )
    .trim();
}

export function getSavedProjectsFromStorage(): SavedProjectItem[] {
  if (typeof localStorage === "undefined") return INITIAL_SAVED_PROJECTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SAVED_PROJECTS);
    if (!raw) {
      // First time initialization: populate default projects so section is active
      localStorage.setItem(STORAGE_KEY_SAVED_PROJECTS, JSON.stringify(INITIAL_SAVED_PROJECTS));
      return INITIAL_SAVED_PROJECTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((p: SavedProjectItem) => ({
        ...p,
        name: stripEmojis(p.name || "") || "Untitled Project",
        description: stripEmojis(p.description || ""),
        badge: p.badge ? stripEmojis(p.badge) : undefined,
        tagline: p.tagline ? stripEmojis(p.tagline) : undefined,
      }));
    }
    return INITIAL_SAVED_PROJECTS;
  } catch (err) {
    console.warn("Failed to load saved projects from localStorage:", err);
    return INITIAL_SAVED_PROJECTS;
  }
}

export function saveProjectEntryToStorage(project: SavedProjectItem): void {
  if (typeof localStorage === "undefined") return;
  try {
    const sanitizedProject: SavedProjectItem = {
      ...project,
      name: stripEmojis(project.name || "") || "Untitled Project",
      description: stripEmojis(project.description || ""),
      badge: project.badge ? stripEmojis(project.badge) : undefined,
      tagline: project.tagline ? stripEmojis(project.tagline) : undefined,
      updatedAt: Date.now(),
    };
    const current = getSavedProjectsFromStorage();
    const existingIdx = current.findIndex((p) => p.id === sanitizedProject.id || p.name === sanitizedProject.name);
    let updated: SavedProjectItem[];
    if (existingIdx >= 0) {
      updated = [...current];
      updated[existingIdx] = sanitizedProject;
    } else {
      updated = [sanitizedProject, ...current];
    }
    localStorage.setItem(STORAGE_KEY_SAVED_PROJECTS, JSON.stringify(updated.slice(0, 25)));
  } catch (err) {
    console.warn("Failed to save project entry to storage:", err);
  }
}

export function deleteSavedProjectFromStorage(projectId: string): SavedProjectItem[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const current = getSavedProjectsFromStorage();
    const updated = current.filter((p) => p.id !== projectId);
    localStorage.setItem(STORAGE_KEY_SAVED_PROJECTS, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.warn("Failed to delete saved project from storage:", err);
    return [];
  }
}
