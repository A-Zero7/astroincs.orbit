import { describe, it, expect } from "vitest";
import {
  COMPONENT_ABOUT_DESCRIPTIONS,
  getComponentAboutInfo,
} from "../components/studio/ComponentInspector";

describe("Component Inspector About Section Descriptions", () => {
  it("should have registry descriptions populated in COMPONENT_ABOUT_DESCRIPTIONS", () => {
    expect(Object.keys(COMPONENT_ABOUT_DESCRIPTIONS).length).toBeGreaterThanOrEqual(21);
  });
  const CORE_21_TYPES = [
    { type: "astronics-alpha", expectedTitle: "Astronia Alpha (ATmega328P)", category: "Core & Prototyping" },
    { type: "breadboard", expectedTitle: "Breadboard", category: "Core & Prototyping" },
    { type: "battery-9v", expectedTitle: "9V Battery", category: "Core & Prototyping" },
    { type: "resistor", expectedTitle: "Resistor", category: "Passive & Discrete Semiconductors" },
    { type: "potentiometer", expectedTitle: "Potentiometer", category: "Passive & Discrete Semiconductors" },
    { type: "capacitor", expectedTitle: "Capacitor", category: "Passive & Discrete Semiconductors" },
    { type: "diode", expectedTitle: "Diode", category: "Passive & Discrete Semiconductors" },
    { type: "transistor-npn", expectedTitle: "Transistor (BJT)", category: "Passive & Discrete Semiconductors" },
    { type: "push-button", expectedTitle: "Pushbutton", category: "Switches & User Inputs" },
    { type: "slide-switch", expectedTitle: "Slide Switch", category: "Switches & User Inputs" },
    { type: "keypad-4x4", expectedTitle: "Matrix Keypad (4x4)", category: "Switches & User Inputs" },
    { type: "photoresistor", expectedTitle: "LDR (Photoresistor)", category: "Sensors" },
    { type: "dht11", expectedTitle: "DHT11", category: "Sensors" },
    { type: "ultrasonic", expectedTitle: "HC-SR04 (Ultrasonic Sensor)", category: "Sensors" },
    { type: "pir-sensor", expectedTitle: "PIR Motion Sensor", category: "Sensors" },
    { type: "led", expectedTitle: "LED (5mm)", category: "Outputs & Actuators" },
    { type: "rgb-led", expectedTitle: "RGB LED", category: "Outputs & Actuators" },
    { type: "buzzer", expectedTitle: "Piezo Buzzer", category: "Outputs & Actuators" },
    { type: "servo", expectedTitle: "Servo Motor", category: "Outputs & Actuators" },
    { type: "dc-motor", expectedTitle: "DC Motor", category: "Outputs & Actuators" },
    { type: "lcd-16x2", expectedTitle: "LCD 16x2 (HD44780)", category: "Displays" },
    { type: "oled", expectedTitle: "OLED Display (SSD1306)", category: "Displays" },
    { type: "tm1637", expectedTitle: "4-Digit 7-Segment Display (TM1637)", category: "Displays" },
  ];

  it("should have distinct, unique descriptions for each of the core component families", () => {
    const descriptions = new Set<string>();

    for (const item of CORE_21_TYPES) {
      const info = getComponentAboutInfo(item.type);
      expect(info.title).toBe(item.expectedTitle);
      expect(info.category).toBe(item.category);
      expect(info.description.length).toBeGreaterThan(20);
      expect(descriptions.has(info.description), `Duplicate description found for ${item.type}`).toBe(false);
      descriptions.add(info.description);
    }

    expect(descriptions.size).toBe(CORE_21_TYPES.length);
  });

  it("should correctly resolve aliases to their parent component descriptions", () => {
    expect(getComponentAboutInfo("alpha").title).toBe("Astronia Alpha (ATmega328P)");
    expect(getComponentAboutInfo("pot").title).toBe("Potentiometer");
    expect(getComponentAboutInfo("cap").title).toBe("Capacitor");
    expect(getComponentAboutInfo("transistor").title).toBe("Transistor (BJT)");
    expect(getComponentAboutInfo("button").title).toBe("Pushbutton");
    expect(getComponentAboutInfo("switch").title).toBe("Slide Switch");
    expect(getComponentAboutInfo("keypad").title).toBe("Matrix Keypad (4x4)");
    expect(getComponentAboutInfo("ldr").title).toBe("LDR (Photoresistor)");
    expect(getComponentAboutInfo("hc-sr04").title).toBe("HC-SR04 (Ultrasonic Sensor)");
    expect(getComponentAboutInfo("pir").title).toBe("PIR Motion Sensor");
    expect(getComponentAboutInfo("piezo").title).toBe("Piezo Buzzer");
    expect(getComponentAboutInfo("motor").title).toBe("DC Motor");
    expect(getComponentAboutInfo("lcd").title).toBe("LCD 16x2 (HD44780)");
    expect(getComponentAboutInfo("ssd1306").title).toBe("OLED Display (SSD1306)");
  });

  it("should return the exact customized description requested for Resistor", () => {
    const resInfo = getComponentAboutInfo("resistor");
    expect(resInfo.description).toBe(
      "A fundamental two-terminal passive component that limits current flow and establishes calibrated voltage drops across circuit nodes."
    );
  });

  it("should return the exact customized description requested for DHT11", () => {
    const dhtInfo = getComponentAboutInfo("dht11");
    expect(dhtInfo.description).toBe(
      "A digital composite environmental sensor calibrated to measure ambient temperature and relative humidity over a single-wire digital bus."
    );
  });
});
