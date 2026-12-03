import React, { useState, useRef, useEffect } from "react";
import type { CircuitComponent } from "../../core/types/circuit";
import { cinematicAudio } from "../../core/audio/cinematicLaunchAudio";
import {
  Sliders,
  Info,
  ChevronDown,
  Compass,
  Tag,
  RotateCcw,
  Check,
  Trash2,
  X,
} from "lucide-react";
import { renderComponentSymbol } from "../common/ComponentSymbols";

export interface ComponentAboutInfo {
  title: string;
  category: string;
  description: string;
}

export const COMPONENT_ABOUT_DESCRIPTIONS: Record<string, ComponentAboutInfo> = {
  // Core & Prototyping
  "alpha": {
    title: "Astronia Alpha (ATmega328P)",
    category: "Core & Prototyping",
    description:
      "The primary microcontroller board featuring an 8-bit AVR architecture, dedicated digital/PWM I/O, analog ADC channels, and hardware serial communication.",
  },
  "astronics-alpha": {
    title: "Astronia Alpha (ATmega328P)",
    category: "Core & Prototyping",
    description:
      "The primary microcontroller board featuring an 8-bit AVR architecture, dedicated digital/PWM I/O, analog ADC channels, and hardware serial communication.",
  },
  "breadboard": {
    title: "Breadboard",
    category: "Core & Prototyping",
    description:
      "A solderless construction base with interconnected power rails and terminal strips for rapid temporary circuit prototyping.",
  },
  "battery-9v": {
    title: "9V Battery",
    category: "Core & Prototyping",
    description:
      "A portable DC power source delivering steady 9V direct current to power microcontroller rails and motor drivers.",
  },
  "battery": {
    title: "9V Battery",
    category: "Core & Prototyping",
    description:
      "A portable DC power source delivering steady 9V direct current to power microcontroller rails and motor drivers.",
  },

  // Passive & Discrete Semiconductors
  "resistor": {
    title: "Resistor",
    category: "Passive & Discrete Semiconductors",
    description:
      "A fundamental two-terminal passive component that limits current flow and establishes calibrated voltage drops across circuit nodes.",
  },
  "potentiometer": {
    title: "Potentiometer",
    category: "Passive & Discrete Semiconductors",
    description:
      "A three-terminal adjustable resistor that functions as a variable resistance dial or a manual analog voltage divider.",
  },
  "pot": {
    title: "Potentiometer",
    category: "Passive & Discrete Semiconductors",
    description:
      "A three-terminal adjustable resistor that functions as a variable resistance dial or a manual analog voltage divider.",
  },
  "capacitor": {
    title: "Capacitor",
    category: "Passive & Discrete Semiconductors",
    description:
      "An electrostatic charge-storage passive element used for DC decoupling, power smoothing, and analog signal filtering.",
  },
  "cap": {
    title: "Capacitor",
    category: "Passive & Discrete Semiconductors",
    description:
      "An electrostatic charge-storage passive element used for DC decoupling, power smoothing, and analog signal filtering.",
  },
  "diode": {
    title: "Diode",
    category: "Passive & Discrete Semiconductors",
    description:
      "A semiconductor rectifier that allows electrical current to flow in only one forward direction while blocking reverse currents and inductive spikes.",
  },
  "transistor-npn": {
    title: "Transistor (BJT)",
    category: "Passive & Discrete Semiconductors",
    description:
      "A three-terminal active semiconductor switch and amplifier driven by small base currents to control larger circuit loads.",
  },
  "transistor": {
    title: "Transistor (BJT)",
    category: "Passive & Discrete Semiconductors",
    description:
      "A three-terminal active semiconductor switch and amplifier driven by small base currents to control larger circuit loads.",
  },
  "bjt": {
    title: "Transistor (BJT)",
    category: "Passive & Discrete Semiconductors",
    description:
      "A three-terminal active semiconductor switch and amplifier driven by small base currents to control larger circuit loads.",
  },

  // Switches & User Inputs
  "push-button": {
    title: "Pushbutton",
    category: "Switches & User Inputs",
    description:
      "A momentary tactile switch that closes or opens a digital logic connection only while physically held down.",
  },
  "pushbutton": {
    title: "Pushbutton",
    category: "Switches & User Inputs",
    description:
      "A momentary tactile switch that closes or opens a digital logic connection only while physically held down.",
  },
  "button": {
    title: "Pushbutton",
    category: "Switches & User Inputs",
    description:
      "A momentary tactile switch that closes or opens a digital logic connection only while physically held down.",
  },
  "slide-switch": {
    title: "Slide Switch",
    category: "Switches & User Inputs",
    description:
      "A bistable mechanical switch that maintains its position to toggle power states or switch between two distinct signal paths.",
  },
  "switch": {
    title: "Slide Switch",
    category: "Switches & User Inputs",
    description:
      "A bistable mechanical switch that maintains its position to toggle power states or switch between two distinct signal paths.",
  },
  "keypad-4x4": {
    title: "Matrix Keypad (4x4)",
    category: "Switches & User Inputs",
    description:
      "An indexed grid of momentary pushbuttons arranged in rows and columns to read alphanumeric inputs using minimal microcontroller pins.",
  },
  "keypad": {
    title: "Matrix Keypad (4x4)",
    category: "Switches & User Inputs",
    description:
      "An indexed grid of momentary pushbuttons arranged in rows and columns to read alphanumeric inputs using minimal microcontroller pins.",
  },

  // Sensors
  "photoresistor": {
    title: "LDR (Photoresistor)",
    category: "Sensors",
    description:
      "A light-sensitive variable resistor whose resistance drops sharply as incident ambient illumination increases.",
  },
  "ldr": {
    title: "LDR (Photoresistor)",
    category: "Sensors",
    description:
      "A light-sensitive variable resistor whose resistance drops sharply as incident ambient illumination increases.",
  },
  "dht11": {
    title: "DHT11",
    category: "Sensors",
    description:
      "A digital composite environmental sensor calibrated to measure ambient temperature and relative humidity over a single-wire digital bus.",
  },
  "ultrasonic": {
    title: "HC-SR04 (Ultrasonic Sensor)",
    category: "Sensors",
    description:
      "An acoustic distance sensor that calculates obstacle range by emitting 40 kHz ultrasonic bursts and timing the received echo pulse.",
  },
  "hc-sr04": {
    title: "HC-SR04 (Ultrasonic Sensor)",
    category: "Sensors",
    description:
      "An acoustic distance sensor that calculates obstacle range by emitting 40 kHz ultrasonic bursts and timing the received echo pulse.",
  },
  "pir-sensor": {
    title: "PIR Motion Sensor",
    category: "Sensors",
    description:
      "A passive infrared detector that detects the movement of heat-emitting bodies across its dual-element Fresnel lens zone.",
  },
  "pir": {
    title: "PIR Motion Sensor",
    category: "Sensors",
    description:
      "A passive infrared detector that detects the movement of heat-emitting bodies across its dual-element Fresnel lens zone.",
  },

  // Outputs & Actuators
  "led": {
    title: "LED (5mm)",
    category: "Outputs & Actuators",
    description:
      "A standard semiconductor indicator that emits visible light when forward-biased, used for visual signaling and logic state display.",
  },
  "rgb-led": {
    title: "RGB LED",
    category: "Outputs & Actuators",
    description:
      "A multi-emitter light source that blends red, green, and blue intensities via PWM signals to render full-spectrum color output.",
  },
  "buzzer": {
    title: "Piezo Buzzer",
    category: "Outputs & Actuators",
    description:
      "An electro-acoustic transducer that generates tones and audio alerts when excited by alternating square-wave or PWM frequencies.",
  },
  "piezo": {
    title: "Piezo Buzzer",
    category: "Outputs & Actuators",
    description:
      "An electro-acoustic transducer that generates tones and audio alerts when excited by alternating square-wave or PWM frequencies.",
  },
  "servo": {
    title: "Servo Motor",
    category: "Outputs & Actuators",
    description:
      "A closed-loop rotary actuator with integrated internal gearing and feedback designed for precise angular positioning via PWM duty cycles.",
  },
  "dc-motor": {
    title: "DC Motor",
    category: "Outputs & Actuators",
    description:
      "A continuous electromagnetic motor that converts direct current into mechanical rotary torque, driven via transistor switches or H-bridges.",
  },
  "motor": {
    title: "DC Motor",
    category: "Outputs & Actuators",
    description:
      "A continuous electromagnetic motor that converts direct current into mechanical rotary torque, driven via transistor switches or H-bridges.",
  },

  // Displays
  "lcd-16x2": {
    title: "LCD 16x2 (HD44780)",
    category: "Displays",
    description:
      "A dual-line alphanumeric liquid crystal screen capable of displaying up to 32 characters via parallel or I2C bus interfaces.",
  },
  "lcd": {
    title: "LCD 16x2 (HD44780)",
    category: "Displays",
    description:
      "A dual-line alphanumeric liquid crystal screen capable of displaying up to 32 characters via parallel or I2C bus interfaces.",
  },
  "oled": {
    title: "OLED Display (SSD1306)",
    category: "Displays",
    description:
      "A high-contrast graphic display module with individually addressable pixels driven over high-speed I2C communication.",
  },
  "ssd1306": {
    title: "OLED Display (SSD1306)",
    category: "Displays",
    description:
      "A high-contrast graphic display module with individually addressable pixels driven over high-speed I2C communication.",
  },
  "tm1637": {
    title: "4-Digit 7-Segment Display (TM1637)",
    category: "Displays",
    description:
      "A 4-digit red 7-segment LED clock display module (3642BH) with center colon driven by a TM1637 2-wire CLK/DIO interface.",
  },
  "7-segment": {
    title: "4-Digit 7-Segment Display (TM1637)",
    category: "Displays",
    description:
      "A 4-digit red 7-segment LED clock display module (3642BH) with center colon driven by a TM1637 2-wire CLK/DIO interface.",
  },
};

export function getComponentAboutInfo(compType?: string, compName?: string): ComponentAboutInfo {
  if (!compType) {
    return {
      title: "Unknown Component",
      category: "Electronic Component",
      description: "Hardware electronic component model for ORBIT circuit simulation.",
    };
  }

  const rawKey = compType.toLowerCase().trim();
  const strippedKey = rawKey.replace(/^astronics-/, "");

  if (COMPONENT_ABOUT_DESCRIPTIONS[rawKey]) {
    return COMPONENT_ABOUT_DESCRIPTIONS[rawKey];
  }
  if (COMPONENT_ABOUT_DESCRIPTIONS[strippedKey]) {
    return COMPONENT_ABOUT_DESCRIPTIONS[strippedKey];
  }

  // Fallback lookup via component name if provided
  if (compName) {
    const nameLower = compName.toLowerCase();
    for (const [key, info] of Object.entries(COMPONENT_ABOUT_DESCRIPTIONS)) {
      if (nameLower.includes(key) || nameLower.includes(info.title.toLowerCase())) {
        return info;
      }
    }
  }

  return {
    title: compName || compType,
    category: "Electronic Component",
    description: "Hardware electronic component model for ORBIT circuit simulation. Emulates physical voltage propagation, impedance networks, and digital logic transitions.",
  };
}

interface ComponentInspectorProps {
  selectedComponent: CircuitComponent | null;
  onPropertyChange: (
    componentId: string,
    propertyKey: string,
    value: string | number | boolean,
    skipHistory?: boolean
  ) => void;
  onDeleteComponent: (componentId: string) => void;
  onClose?: () => void;
  isDark?: boolean;
  buttonStates?: Record<string, boolean>;
  onButtonToggle?: (componentId: string, isPressed: boolean) => void;
}

interface ComponentSnapshot {
  id: string;
  name: string;
  rotation: number;
  properties: Record<string, any>;
}

export const ComponentInspector: React.FC<ComponentInspectorProps> = ({
  selectedComponent,
  onPropertyChange: externalOnPropertyChange,
  onDeleteComponent,
  onClose,
  isDark = false,
  buttonStates = {},
  onButtonToggle,
}) => {
  const [activeTab, setActiveTab] = useState<"attributes" | "about">("attributes");
  const [showAppliedToast, setShowAppliedToast] = useState(false);
  const appliedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Snapshot tracking for live preview vs committed changes
  const committedSnapshotRef = useRef<ComponentSnapshot | null>(null);
  const hasUnappliedChangesRef = useRef<boolean>(false);
  const [hasUnappliedChanges, setHasUnappliedChanges] = useState<boolean>(false);
  const prevSelectedComponentIdRef = useRef<string | null>(null);

  const revertToSnapshot = (snapshot: ComponentSnapshot) => {
    if (!snapshot) return;
    externalOnPropertyChange(snapshot.id, "name", snapshot.name, true);
    externalOnPropertyChange(snapshot.id, "rotation", snapshot.rotation, true);
    if (snapshot.properties) {
      Object.entries(snapshot.properties).forEach(([k, v]) => {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
          externalOnPropertyChange(snapshot.id, k, v, true);
        }
      });
    }
  };

  // Internal onPropertyChange wrapper that marks changes as unapplied preview
  const onPropertyChange = (
    componentId: string,
    propertyKey: string,
    value: string | number | boolean,
    skipHistory = true
  ) => {
    hasUnappliedChangesRef.current = true;
    setHasUnappliedChanges(true);
    externalOnPropertyChange(componentId, propertyKey, value, skipHistory);
  };

  const handlePanelWheel = (e: React.WheelEvent) => {
    if (scrollRef.current && !scrollRef.current.contains(e.target as Node)) {
      scrollRef.current.scrollTop += e.deltaY;
    }
  };

  useEffect(() => {
    return () => {
      if (appliedTimeoutRef.current) clearTimeout(appliedTimeoutRef.current);
    };
  }, []);

  // Sync snapshot lifecycle across component selection, deselect, or switching
  useEffect(() => {
    const currentId = selectedComponent?.id ?? null;
    const prevId = prevSelectedComponentIdRef.current;

    // If we switched away from a previous component with unapplied preview changes, revert that component
    if (prevId && prevId !== currentId && hasUnappliedChangesRef.current && committedSnapshotRef.current) {
      if (committedSnapshotRef.current.id === prevId) {
        revertToSnapshot(committedSnapshotRef.current);
      }
    }

    if (selectedComponent) {
      if (currentId !== prevId) {
        hasUnappliedChangesRef.current = false;
        setHasUnappliedChanges(false);
        committedSnapshotRef.current = {
          id: selectedComponent.id,
          name: selectedComponent.name || "",
          rotation: Number(selectedComponent.rotation ?? 0) || 0,
          properties: { ...(selectedComponent.properties || {}) },
        };
      }
    } else {
      if (hasUnappliedChangesRef.current && committedSnapshotRef.current) {
        revertToSnapshot(committedSnapshotRef.current);
      }
      hasUnappliedChangesRef.current = false;
      setHasUnappliedChanges(false);
      committedSnapshotRef.current = null;
    }

    prevSelectedComponentIdRef.current = currentId;
  }, [selectedComponent?.id]);

  // Revert preview on unmount
  useEffect(() => {
    return () => {
      if (hasUnappliedChangesRef.current && committedSnapshotRef.current) {
        revertToSnapshot(committedSnapshotRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      selectedComponent &&
      (selectedComponent.name === "Astronia Alpha" ||
        selectedComponent.name?.toLowerCase() === "atronics alpha" ||
        (selectedComponent.type === "astronics-alpha" && selectedComponent.name !== "Astronics Alpha"))
    ) {
      externalOnPropertyChange(selectedComponent.id, "name", "Astronics Alpha", true);
      if (committedSnapshotRef.current && committedSnapshotRef.current.id === selectedComponent.id) {
        committedSnapshotRef.current.name = "Astronics Alpha";
      }
    }
  }, [selectedComponent?.id, selectedComponent?.name, selectedComponent?.type, externalOnPropertyChange]);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    identification: true,
    parameters: true,
    orientation: true,
  });

  const displayName =
    selectedComponent?.name === "Astronia Alpha" ||
      selectedComponent?.name?.toLowerCase() === "atronics alpha" ||
      selectedComponent?.type === "astronics-alpha" ||
      selectedComponent?.type === "alpha"
      ? "Astronics Alpha"
      : selectedComponent?.name ?? "";

  const toggleSection = (sec: string) => {
    setOpenSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  if (!selectedComponent) {
    return (
      <div className={`h-full flex flex-col items-center justify-center p-8 text-center select-none ${isDark ? "text-neutral-500 bg-[#141414]" : "text-[#785c47] bg-[#f4eee5]"
        }`}>
        <div className={`w-12 h-12 rounded-md flex items-center justify-center border mb-3 ${isDark ? "border-neutral-800 bg-[#1c1c1c]" : "border-[#ded0bf] bg-[#faf5ee]"
          }`}>
          <Compass className="w-5 h-5 opacity-40" />
        </div>
        <span className="text-xs font-semibold tracking-wide">No Component Selected</span>
        <p className="text-[11px] mt-1.5 opacity-70 max-w-[200px] leading-relaxed">
          Select an element on the schematic canvas to inspect its configuration.
        </p>
      </div>
    );
  }

  const type = selectedComponent.type.replace("astronics-", "");
  const currentRotation = Math.min(270, Math.max(0, Number(selectedComponent.rotation ?? 0) || 0));
  const props = selectedComponent.properties || {};
  const aboutInfo = getComponentAboutInfo(selectedComponent?.type, selectedComponent?.name);

  const setRotation = (value: number) => {
    if (!selectedComponent || !Number.isFinite(value)) return;
    const nextAngle = Math.round(Math.min(270, Math.max(0, value)));
    onPropertyChange(selectedComponent.id, "rotation", nextAngle, true);
  };

  const applyCurrentConfiguration = () => {
    if (!selectedComponent) return;

    // Configuration fields are committed with skipHistory: false to save in history
    externalOnPropertyChange(selectedComponent.id, "name", selectedComponent.name, false);
    externalOnPropertyChange(selectedComponent.id, "rotation", currentRotation, false);
    Object.entries(props).forEach(([key, value]) => {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        externalOnPropertyChange(selectedComponent.id, key, value, false);
      }
    });

    committedSnapshotRef.current = {
      id: selectedComponent.id,
      name: selectedComponent.name || "",
      rotation: currentRotation,
      properties: { ...(selectedComponent.properties || {}) },
    };

    hasUnappliedChangesRef.current = false;
    setHasUnappliedChanges(false);

    setShowAppliedToast(false);
    if (appliedTimeoutRef.current) clearTimeout(appliedTimeoutRef.current);
    requestAnimationFrame(() => {
      setShowAppliedToast(true);
      appliedTimeoutRef.current = setTimeout(() => {
        setShowAppliedToast(false);
      }, 2000);
    });
  };

  const handleReset = () => {
    if (!selectedComponent) return;
    if (committedSnapshotRef.current && committedSnapshotRef.current.id === selectedComponent.id) {
      revertToSnapshot(committedSnapshotRef.current);
      hasUnappliedChangesRef.current = false;
      setHasUnappliedChanges(false);
    } else {
      setRotation(0);
    }
  };

  const handleClose = () => {
    if (hasUnappliedChangesRef.current && committedSnapshotRef.current) {
      revertToSnapshot(committedSnapshotRef.current);
      hasUnappliedChangesRef.current = false;
      setHasUnappliedChanges(false);
    }
    onClose?.();
  };

  /* Render contextual parameters specific to each of the 21 components */
  const renderComponentParameters = () => {
    switch (type) {
      /* 1. Microcontroller Board */
      case "alpha":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Execution Boot Mode
              </label>
              <select
                value={String(props.bootMode || "run")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "bootMode", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="run">Normal Execution (Run Mode)</option>
                <option value="bootloader">Serial Flash Bootloader (ISP)</option>
                <option value="idle">Low-Power Idle Sleep</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Logic Voltage Rail
              </label>
              <select
                value={String(props.voltage || "5.0V")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "voltage", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="5.0V">5.0V Standard Rail</option>
                <option value="3.3V">3.3V Low-Power Logic</option>
              </select>
            </div>
          </div>
        );

      /* 2. Prototyping & Power */
      case "breadboard":
        return (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs py-1 orbit-inspector-secondary-text">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Tie Points</span>
              <span className="font-mono text-xs font-bold text-[#432616]">400 Points</span>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Power Rails Routing
              </label>
              <select
                value={String(props.rails || "continuous")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "rails", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="continuous">Continuous Power & Ground Bus</option>
                <option value="split">Split Midpoint Rails</option>
              </select>
            </div>
          </div>
        );

      case "battery-9v":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Nominal Voltage</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.voltage) || 9.0}V</span>
              </div>
              <input
                type="range"
                min="6.0"
                max="9.6"
                step="0.1"
                value={Number(props.voltage) || 9.0}
                onChange={(e) => onPropertyChange(selectedComponent.id, "voltage", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Internal Resistance (ESR)
              </label>
              <select
                value={String(props.internalResistance || "1.8")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "internalResistance", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="1.5">1.5 Ω (Fresh Alkaline)</option>
                <option value="2.2">2.2 Ω (Standard Zinc-Carbon)</option>
                <option value="3.5">3.5 Ω (Partially Discharged)</option>
              </select>
            </div>
          </div>
        );

      /* 3. Basic Passive & Active Components */
      case "resistor": {
        const rawRes = props.resistance;
        const currentRes =
          typeof rawRes === "number"
            ? rawRes
            : rawRes !== undefined && rawRes !== "" && !isNaN(Number(rawRes))
              ? Number(rawRes)
              : 220;

        // Slider value clamped strictly between 0 and 10000
        const sliderVal = Math.min(10000, Math.max(0, currentRes));

        return (
          <div className="space-y-4">
            {/* 1. Value Header & Numeric Input Box */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">
                  Resistance Value
                </span>
                <span className="font-mono text-xs font-bold text-[#432616]">
                  {currentRes >= 1000
                    ? `${currentRes} Ω (${(currentRes / 1000).toFixed(currentRes % 1000 === 0 ? 0 : 2)} kΩ)`
                    : `${currentRes} Ω`}
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  value={currentRes}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const val = raw === "" ? 0 : Math.max(0, Number(raw));
                    onPropertyChange(selectedComponent.id, "resistance", val);
                  }}
                  className="w-full rounded-md px-3 py-1.5 pr-8 text-xs font-mono border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616]"
                  placeholder="Resistance in Ω"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs opacity-50 pointer-events-none">
                  Ω
                </span>
              </div>
            </div>

            {/* 2. Smooth Slider (0 Ω to 10k Ω) */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">
                  Smooth Slider (0 Ω – 10 kΩ)
                </span>
                <span className="font-mono text-[11px] font-bold text-[#432616]">
                  {sliderVal} Ω
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="10000"
                step="1"
                value={sliderVal}
                onChange={(e) => {
                  const val = Math.round(Number(e.target.value));
                  onPropertyChange(selectedComponent.id, "resistance", val);
                }}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
                aria-label="Smooth Resistance Slider (0 to 10k ohm)"
              />
              <div className="flex justify-between items-center text-[9px] font-mono text-[#785c47] opacity-75 px-0.5">
                <span>0 Ω</span>
                <span>2.5 kΩ</span>
                <span>5 kΩ</span>
                <span>7.5 kΩ</span>
                <span>10 kΩ</span>
              </div>
            </div>

            {/* 3. Quick Presets */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">
                Quick Presets
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[220, 330, 1000, 10000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onPropertyChange(selectedComponent.id, "resistance", val)}
                    className={`py-1.5 text-[10.5px] font-mono font-semibold rounded-md border transition cursor-pointer ${currentRes === val
                      ? "bg-[#432616] border-[#432616] text-[#faf5ee]"
                      : "bg-[#f9f3eb] border-[#cfbea9] text-[#2d1d14] hover:border-[#432616]"
                      }`}
                  >
                    {val >= 1000 ? `${val / 1000}k` : val}Ω
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Power Dissipation Rating */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Power Dissipation Rating
              </label>
              <select
                value={String(props.powerRating || "0.25W")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "powerRating", e.target.value)}
                className="w-full rounded-md px-3 py-1.5 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="0.25W">0.25 Watt (Standard 1/4W)</option>
                <option value="0.5W">0.5 Watt (1/2W Through-Hole)</option>
                <option value="1W">1.0 Watt (Power Resistor)</option>
              </select>
            </div>
          </div>
        );
      }

      case "potentiometer":
      case "pot":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Wiper Position</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.wiperPosition) || 50}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={Number(props.wiperPosition) || 50}
                onChange={(e) => onPropertyChange(selectedComponent.id, "wiperPosition", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Total Track Resistance
              </label>
              <select
                value={String(props.totalResistance || "10k")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "totalResistance", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="10k">10 kΩ Standard Linear</option>
                <option value="50k">50 kΩ Standard</option>
                <option value="100k">100 kΩ High-Impedance</option>
              </select>
            </div>
          </div>
        );

      case "capacitor":
      case "cap":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Capacitance
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={Number(props.capacitance) || 100}
                  onChange={(e) => onPropertyChange(selectedComponent.id, "capacitance", Number(e.target.value))}
                  className="rounded-md px-3 py-2 text-xs font-mono border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616]"
                />
                <select
                  value={String(props.unit || "uF")}
                  onChange={(e) => onPropertyChange(selectedComponent.id, "unit", e.target.value)}
                  className="rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
                >
                  <option value="pF">pF (Pico)</option>
                  <option value="nF">nF (Nano)</option>
                  <option value="uF">µF (Micro)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Dielectric Construction
              </label>
              <select
                value={String(props.dielectric || "ceramic")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "dielectric", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="ceramic">Ceramic Multilayer (Non-Polarized)</option>
                <option value="electrolytic">Aluminum Electrolytic (Polarized)</option>
              </select>
            </div>
          </div>
        );

      case "diode":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Diode Part Model
              </label>
              <select
                value={String(props.model || "1N4007")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "model", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="1N4007">1N4007 (1000V 1A General Purpose)</option>
                <option value="1N4148">1N4148 (100V 200mA Fast Switching)</option>
                <option value="1N5819">1N5819 (40V 1A Schottky Low Drop)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Forward Voltage Drop
              </label>
              <select
                value={String(props.drop || "0.7V")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "drop", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="0.7V">0.7V (Silicon PN Junction)</option>
                <option value="0.3V">0.3V (Schottky Barrier)</option>
                <option value="0.2V">0.2V (Germanium Low-Voltage)</option>
              </select>
            </div>
          </div>
        );

      case "transistor-npn":
      case "npn":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Transistor Part Model
              </label>
              <select
                value={String(props.model || "2N2222")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "model", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="2N2222">2N2222 (40V 800mA General Switching)</option>
                <option value="BC547">BC547 (45V 100mA Audio & Pre-Amp)</option>
                <option value="PN2222">PN2222 (High-Speed Saturation)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Current Gain (hFE)</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.hfe) || 160}</span>
              </div>
              <input
                type="range"
                min="100"
                max="300"
                value={Number(props.hfe) || 160}
                onChange={(e) => onPropertyChange(selectedComponent.id, "hfe", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
          </div>
        );

      /* 4. Inputs & Switches */
      case "push-button":
      case "pushbutton":
      case "button": {
        const isPressed = Boolean(
          buttonStates?.[selectedComponent.id] ||
          props.isPressed ||
          props.pressed ||
          props.state === "pressed" ||
          props.state === "on"
        );

        const handleToggle = () => {
          const nextState = !isPressed;
          onButtonToggle?.(selectedComponent.id, nextState);
          onPropertyChange(selectedComponent.id, "state", nextState ? "pressed" : "released");
          onPropertyChange(selectedComponent.id, "isPressed", nextState);
        };

        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Button State
              </label>

              {/* Only One Button: Toggles Between "Pressed" (ON) and "Released" (OFF) - Matches Component Name input block 1:1 in shape, size, border radius, and typography */}
              <button
                type="button"
                onClick={handleToggle}
                onMouseEnter={() => cinematicAudio.playWindyHover()}
                className={`orbit-inspector-state-btn w-full h-[34px] min-h-[34px] rounded-md px-3 text-xs font-sans text-center flex items-center justify-center outline-none border transition cursor-pointer select-none ${isPressed
                  ? isDark
                    ? "border-emerald-500 bg-[#252525] text-emerald-400 font-medium shadow-sm"
                    : "border-[#432616] bg-[#f0e4d2] text-[#2d1d14] font-medium shadow-sm"
                  : isDark
                    ? "border-[#303030] bg-[#1c1c1c] text-[#e5e5e5] hover:border-[#454545]"
                    : "border-[#cfbea9] bg-[#faf5ee] text-[#2d1d14] hover:border-[#8d6b4f]"
                  }`}
                aria-label={`Toggle push button (currently ${isPressed ? "Pressed" : "Released"})`}
              >
                {isPressed ? "Pressed" : "Released"}
              </button>
            </div>
          </div>
        );
      }

      case "slide-switch":
      case "switch": {
        const rawState = String(props.state || "left").toLowerCase();
        const isRight = rawState === "right" || rawState === "on" || rawState === "terminal2";
        const isLeft = !isRight;

        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Switch Mechanical Position
              </label>

              {/* Two Distinct Containers: One for LEFT, One for RIGHT - Split in Half, Matching Push Button & Component Name Input 1:1 */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                {/* Left Position Container */}
                <button
                  type="button"
                  onClick={() => {
                    onPropertyChange(selectedComponent.id, "state", "left");
                  }}
                  onMouseEnter={() => cinematicAudio.playWindyHover()}
                  className={`orbit-inspector-state-btn w-full h-[34px] min-h-[34px] rounded-md px-3 text-xs font-sans text-center flex items-center justify-center outline-none border transition cursor-pointer select-none ${isLeft
                    ? isDark
                      ? "border-emerald-500 bg-[#252525] text-emerald-400 font-medium shadow-sm"
                      : "border-[#432616] bg-[#f0e4d2] text-[#2d1d14] font-medium shadow-sm"
                    : isDark
                      ? "border-[#303030] bg-[#1c1c1c] text-[#e5e5e5] hover:border-[#454545]"
                      : "border-[#cfbea9] bg-[#faf5ee] text-[#2d1d14] hover:border-[#8d6b4f]"
                    }`}
                  aria-label="Set switch position to LEFT"
                >
                  LEFT
                </button>

                {/* Right Position Container */}
                <button
                  type="button"
                  onClick={() => {
                    onPropertyChange(selectedComponent.id, "state", "right");
                  }}
                  onMouseEnter={() => cinematicAudio.playWindyHover()}
                  className={`orbit-inspector-state-btn w-full h-[34px] min-h-[34px] rounded-md px-3 text-xs font-sans text-center flex items-center justify-center outline-none border transition cursor-pointer select-none ${isRight
                    ? isDark
                      ? "border-emerald-500 bg-[#252525] text-emerald-400 font-medium shadow-sm"
                      : "border-[#432616] bg-[#f0e4d2] text-[#2d1d14] font-medium shadow-sm"
                    : isDark
                      ? "border-[#303030] bg-[#1c1c1c] text-[#e5e5e5] hover:border-[#454545]"
                      : "border-[#cfbea9] bg-[#faf5ee] text-[#2d1d14] hover:border-[#8d6b4f]"
                    }`}
                  aria-label="Set switch position to RIGHT"
                >
                  RIGHT
                </button>
              </div>
            </div>

            {/* Synchronized Quick Dropdown Selector */}
            <div className="space-y-1.5 pt-0.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Initial Mechanical Position
              </label>
              <select
                value={isRight ? "right" : "left"}
                onChange={(e) => onPropertyChange(selectedComponent.id, "state", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="left">Position A (Left Terminal)</option>
                <option value="right">Position B (Right Terminal)</option>
              </select>
            </div>
          </div>
        );
      }

      case "keypad-4x4":
      case "keypad":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Matrix Encoding
              </label>
              <select
                value={String(props.encoding || "hex")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "encoding", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="hex">Standard Hex (0-9, A-D, *, #)</option>
                <option value="telephone">Telephone Layout (1-9, *, 0, #)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Debounce Filter Window
              </label>
              <select
                value={String(props.debounce || "10ms")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "debounce", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="5ms">5 ms (Fast Response)</option>
                <option value="10ms">10 ms (Standard RC)</option>
                <option value="25ms">25 ms (Heavy Filter)</option>
              </select>
            </div>
          </div>
        );

      /* 5. Sensors */
      case "photoresistor":
      case "ldr":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Ambient Light Level</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.lux) || 300} Lux</span>
              </div>
              <input
                type="range"
                min="10"
                max="1000"
                value={Number(props.lux) || 300}
                onChange={(e) => onPropertyChange(selectedComponent.id, "lux", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
          </div>
        );

      case "dht11":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Temperature</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.temperature) || 24}°C</span>
              </div>
              <input
                type="range"
                min="-10"
                max="60"
                value={Number(props.temperature) || 24}
                onChange={(e) => onPropertyChange(selectedComponent.id, "temperature", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Relative Humidity</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.humidity) || 50}% RH</span>
              </div>
              <input
                type="range"
                min="20"
                max="90"
                value={Number(props.humidity) || 50}
                onChange={(e) => onPropertyChange(selectedComponent.id, "humidity", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
          </div>
        );

      case "ultrasonic":
      case "sonar":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Target Obstacle Distance</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.distance) || 45} cm</span>
              </div>
              <input
                type="range"
                min="2"
                max="400"
                value={Number(props.distance) || 45}
                onChange={(e) => onPropertyChange(selectedComponent.id, "distance", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
          </div>
        );

      case "pir-sensor":
      case "pir":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Infrared Trigger Mode
              </label>
              <select
                value={String(props.trigger || "repeatable")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "trigger", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="repeatable">Repeatable (H Mode)</option>
                <option value="single">Single Non-Repeatable (L Mode)</option>
              </select>
            </div>
          </div>
        );

      /* 6. Outputs & Indicators */
      case "led":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Emitted Color
              </label>
              <div className="grid grid-cols-5 gap-2 place-items-center py-2">
                {[
                  { name: "Red", color: "#e53e3e" },
                  { name: "Green", color: "#38a169" },
                  { name: "Blue", color: "#3182ce" },
                  { name: "Yellow", color: "#d69e2e" },
                  { name: "White", color: "#f7fafc" },
                ].map((item) => {
                  const isSelected = String(props.color || "red").toLowerCase() === item.name.toLowerCase();
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => onPropertyChange(selectedComponent.id, "color", item.name.toLowerCase())}
                      className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all cursor-pointer ${isSelected
                        ? "border-2 border-[#432616] ring-2 ring-[#432616]/30 scale-110 shadow-sm"
                        : "border-[#cfbea9] hover:scale-105 opacity-90 hover:opacity-100"
                        }`}
                      style={{ backgroundColor: item.color, borderRadius: "9999px" }}
                      title={item.name}
                      aria-label={`LED Color: ${item.name}`}
                    />
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Forward Current Limit
              </label>
              <select
                value={String(props.maxCurrent || "20mA")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "maxCurrent", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="10mA">10 mA (Low Brightness)</option>
                <option value="20mA">20 mA (Standard 5mm LED)</option>
                <option value="30mA">30 mA (High-Output)</option>
              </select>
            </div>
          </div>
        );

      case "rgb-led":
      case "rgb":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Common Terminal
              </label>
              <select
                value={String(props.polarity || "cathode")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "polarity", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="cathode">Common Cathode (GND)</option>
                <option value="anode">Common Anode (5V)</option>
              </select>
            </div>
          </div>
        );

      case "buzzer":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Drive Mode
              </label>
              <select
                value={String(props.mode || "passive")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "mode", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="passive">Passive (PWM Driven Oscillator)</option>
                <option value="active">Active (Internal Tone Generator)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Tone Frequency</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.frequency) || 1000} Hz</span>
              </div>
              <input
                type="number"
                min="100"
                max="5000"
                value={Number(props.frequency) || 1000}
                onChange={(e) => onPropertyChange(selectedComponent.id, "frequency", Number(e.target.value))}
                className="w-full rounded-md px-3 py-2 text-xs font-mono border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616]"
              />
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[440, 1000, 2500, 4000].map((hz) => (
                <button
                  key={hz}
                  type="button"
                  onClick={() => onPropertyChange(selectedComponent.id, "frequency", hz)}
                  className={`py-1.5 text-[10px] font-mono rounded-md border transition cursor-pointer ${(Number(props.frequency) || 1000) === hz
                    ? "bg-[#432616] border-[#432616] text-[#faf5ee]"
                    : "bg-[#f9f3eb] border-[#cfbea9] text-[#2d1d14] hover:border-[#432616]"
                    }`}
                >
                  {hz}Hz
                </button>
              ))}
            </div>
          </div>
        );

      case "servo":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">Target Shaft Angle</span>
                <span className="font-mono font-bold text-[#432616]">{Number(props.angle) || 90}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="180"
                value={Number(props.angle) || 90}
                onChange={(e) => onPropertyChange(selectedComponent.id, "angle", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer h-1.5 bg-[#e0d3c1] rounded-md"
              />
            </div>
          </div>
        );

      case "dc-motor":
      case "motor": {
        const isVertical = Boolean(
          props.vertical === true ||
          props.orientation === "vertical" ||
          props.facing === "up"
        );
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Mount Orientation
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onPropertyChange(selectedComponent.id, "vertical", false);
                    onPropertyChange(selectedComponent.id, "orientation", "horizontal");
                    onPropertyChange(selectedComponent.id, "facing", "side");
                  }}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded border transition-colors ${!isVertical
                    ? "bg-[#2d1d14] text-[#f9f3eb] border-[#2d1d14]"
                    : "bg-[#f9f3eb] text-[#5c3e28] border-[#cfbea9] hover:bg-[#ebdccb]"
                    }`}
                >
                  Horizontal Can
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPropertyChange(selectedComponent.id, "vertical", true);
                    onPropertyChange(selectedComponent.id, "orientation", "vertical");
                    onPropertyChange(selectedComponent.id, "facing", "up");
                  }}
                  className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded border transition-colors ${isVertical
                    ? "bg-[#2d1d14] text-[#f9f3eb] border-[#2d1d14]"
                    : "bg-[#f9f3eb] text-[#5c3e28] border-[#cfbea9] hover:bg-[#ebdccb]"
                    }`}
                >
                  Vertical Upward
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Operating Voltage
              </label>
              <select
                value={String(props.voltage || "5V")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "voltage", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="3.3V">3.3V Low-Speed</option>
                <option value="5V">5.0V Standard Drive</option>
                <option value="9V">9.0V High-Torque</option>
              </select>
            </div>
          </div>
        );
      }

      case "lcd-16x2":
      case "lcd":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                I2C Module Address
              </label>
              <select
                value={String(props.i2cAddress || "0x27")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "i2cAddress", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="0x27">0x27 (PCF8574 Standard)</option>
                <option value="0x3F">0x3F (PCF8574A Alternate)</option>
              </select>
            </div>
          </div>
        );

      case "oled":
        return (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                I2C Interface Address
              </label>
              <select
                value={String(props.i2cAddress || "0x3C")}
                onChange={(e) => onPropertyChange(selectedComponent.id, "i2cAddress", e.target.value)}
                className="w-full rounded-md px-3 py-2 text-xs border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616] cursor-pointer"
              >
                <option value="0x3C">0x3C (SSD1306 Default)</option>
                <option value="0x3D">0x3D (SSD1306 Alternate)</option>
              </select>
            </div>
          </div>
        );

      case "tm1637": {
        const displayText = String(props.displayText ?? "12:00");
        const colonOn = props.colon !== false;
        const brightness = typeof props.brightness === "number" ? props.brightness : 7;
        return (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] block">
                Preview Clock / Digits (4 Chars)
              </label>
              <input
                type="text"
                maxLength={5}
                value={displayText}
                onChange={(e) => onPropertyChange(selectedComponent.id, "displayText", e.target.value)}
                placeholder="12:00"
                className="w-full rounded-md px-3 py-2 text-xs font-mono border border-[#cfbea9] bg-[#f9f3eb] text-[#2d1d14] outline-none focus:border-[#432616]"
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">
                Clock Colon (:)
              </span>
              <button
                type="button"
                onClick={() => onPropertyChange(selectedComponent.id, "colon", !colonOn)}
                className={`px-3 py-1 rounded text-[11px] font-semibold border cursor-pointer transition ${
                  colonOn
                    ? "bg-[#432616] text-[#faf5ee] border-[#432616]"
                    : "bg-[#f9f3eb] text-[#6d5543] border-[#cfbea9]"
                }`}
              >
                {colonOn ? "ON" : "OFF"}
              </button>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47]">
                <span>LED Brightness</span>
                <span className="tabular-nums">{brightness} / 7</span>
              </div>
              <input
                type="range"
                min={0}
                max={7}
                step={1}
                value={brightness}
                onChange={(e) => onPropertyChange(selectedComponent.id, "brightness", Number(e.target.value))}
                className="w-full accent-[#432616] cursor-pointer"
              />
            </div>
          </div>
        );
      }

      default:
        return (
          <div className="text-xs text-[#785c47] opacity-80 leading-relaxed">
            Standard schematic node active in circuit netlist.
          </div>
        );
    }
  };

  return (
    <div
      data-theme={isDark ? "dark" : "light"}
      onWheel={handlePanelWheel}
      className={`orbit-inspector h-full w-full min-w-0 flex flex-col overflow-hidden font-sans border-l ${isDark ? "bg-[#111111] border-[#303030] text-[#f5f5f5]" : "bg-[#f4eee5] border-[#d8c8b6] text-[#2d1d14]"
        }`}
    >
      <style>{`
        .orbit-inspector[data-theme="dark"] { color-scheme: dark; }
        .orbit-inspector[data-theme="dark"] [class*="text-[#785c47]"],
        .orbit-inspector[data-theme="dark"] [class*="text-[#432616]"],
        .orbit-inspector[data-theme="dark"] [class*="text-[#2d1d14]"] { color: #c5c5c5 !important; }
        .orbit-inspector[data-theme="dark"] [class*="bg-[#faf5ee]"],
        .orbit-inspector[data-theme="dark"] [class*="bg-[#f9f3eb]"],
        .orbit-inspector[data-theme="dark"] [class*="bg-[#eedfcb]"],
        .orbit-inspector[data-theme="dark"] [class*="bg-[#e8ded0]"] { background-color: #171717 !important; }
        .orbit-inspector[data-theme="dark"] [class*="bg-[#432616]"] { background-color: #398a75 !important; }
        .orbit-inspector[data-theme="dark"] [class*="border-[#432616]"] { border-color: #398a75 !important; }
        .orbit-inspector[data-theme="dark"] [class*="ring-[#432616]"] { --tw-ring-color: #398a75 !important; }
        .orbit-inspector[data-theme="dark"] [class*="border-[#ded0bf]"],
        .orbit-inspector[data-theme="dark"] [class*="border-[#cfbea9]"],
        .orbit-inspector[data-theme="dark"] [class*="border-[#d2c3af]"],
        .orbit-inspector[data-theme="dark"] [class*="border-[#d4c3ad]"] { border-color: #303030 !important; }
        .orbit-inspector[data-theme="dark"] input:not([type="range"]),
        .orbit-inspector[data-theme="dark"] select,
        .orbit-inspector[data-theme="dark"] textarea { background: #080808 !important; color: #f5f5f5 !important; border-color: #303030 !important; }
        .orbit-inspector[data-theme="dark"] input[type="range"] { accent-color: #398a75; }
        .orbit-inspector[data-theme="dark"] button:hover { filter: brightness(1.12); }
        .orbit-inspector[data-theme="dark"] button:focus-visible,
        .orbit-inspector[data-theme="dark"] input:focus-visible,
        .orbit-inspector[data-theme="dark"] select:focus-visible {
          outline: none;
          box-shadow: 0 0 0 1.5px #398a75 !important;
          border-color: #398a75 !important;
        }
        .orbit-inspector input[type="range"] { accent-color: #432616; }

        /* A centered, padded content rail prevents controls from touching either edge. */
        .orbit-inspector,
        .orbit-inspector * { box-sizing: border-box; min-width: 0; }
        .orbit-inspector-header,
        .orbit-inspector-scroll,
        .orbit-inspector-footer {
          padding-left: clamp(16px, 6%, 28px) !important;
          padding-right: clamp(16px, 6%, 28px) !important;
        }
        .orbit-inspector-header > *,
        .orbit-inspector-scroll > *,
        .orbit-inspector-footer > * {
          width: 100%;
          max-width: 560px;
          margin-left: auto;
          margin-right: auto;
        }
        .orbit-inspector-scroll {
          display: flex;
          flex-direction: column;
          gap: 16px;
          flex: 1 1 0% !important;
          min-height: 0 !important;
          overflow-y: auto !important;
          overflow-x: hidden !important;
          -webkit-overflow-scrolling: touch;
          overscroll-behavior-y: contain;
        }
        .orbit-inspector-scroll > * {
          margin-top: 0 !important;
          margin-bottom: 0 !important;
          flex-shrink: 0 !important;
          height: auto !important;
          min-height: unset !important;
        }
        /* Custom scrollbar for Configuration panel */
        .orbit-inspector-scroll::-webkit-scrollbar {
          width: 7px;
        }
        .orbit-inspector-scroll::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 4px;
        }
        .orbit-inspector-scroll::-webkit-scrollbar-thumb {
          background: rgba(67, 38, 22, 0.35);
          border-radius: 4px;
        }
        .orbit-inspector-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(67, 38, 22, 0.55);
        }
        .orbit-inspector[data-theme="dark"] .orbit-inspector-scroll::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .orbit-inspector[data-theme="dark"] .orbit-inspector-scroll::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.35);
        }
        .orbit-inspector[data-theme="dark"] .orbit-inspector-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.60);
        }
        .orbit-inspector-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(67, 38, 22, 0.35) transparent;
        }
        .orbit-inspector[data-theme="dark"] .orbit-inspector-scroll {
          scrollbar-color: rgba(255, 255, 255, 0.35) transparent;
        }
        .orbit-inspector-section-heading {
          height: auto;
          min-height: 40px;
          padding: 10px 14px !important;
          line-height: 1.35;
          text-align: left;
        }
        .orbit-inspector-scroll > div.rounded-xl,
        .orbit-inspector-scroll > div.rounded-md {
          border-radius: 6px;
          box-shadow: 0 1px 3px rgba(67,38,22,0.04);
          height: auto;
          min-height: unset;
          flex-shrink: 0;
        }
        .orbit-inspector-scroll label {
          display: block;
          line-height: 1.4;
          letter-spacing: .06em;
          padding-left: 0 !important;
        }
        .orbit-inspector-scroll .orbit-inspector-secondary-text,
        .orbit-inspector-scroll div[class*="justify-between"]:not(.orbit-inspector-section-heading) {
          padding-left: 0 !important;
        }
        .orbit-inspector-scroll input:not([type="range"]):not(.w-16),
        .orbit-inspector-scroll select,
        .orbit-inspector-scroll textarea,
        .orbit-inspector-scroll .orbit-inspector-state-btn {
          min-height: 36px;
          height: 36px;
          max-width: 100%;
          border-radius: 5px;
          padding-left: 10px !important;
          padding-right: 10px !important;
        }
        .orbit-inspector-scroll input[type="range"] {
          min-width: 0;
          height: 6px;
          margin: 6px 0;
        }
        .orbit-inspector-scroll button { max-width: 100%; }
        @keyframes toastFadeInOut {
          0% {
            opacity: 0;
            transform: translate(-50%, 6px) scale(0.95);
          }
          15% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
          80% {
            opacity: 1;
            transform: translate(-50%, 0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate(-50%, -4px) scale(0.96);
          }
        }
        .orbit-toast-fade {
          animation: toastFadeInOut 2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .orbit-inspector-footer { padding-top: 14px !important; padding-bottom: max(12px, env(safe-area-inset-bottom)) !important; }
        .orbit-inspector-footer button { min-height: 40px; border-radius: 6px; }
        .orbit-inspector-header { padding-top: 16px !important; padding-bottom: 14px !important; }
        .orbit-inspector-header h2 { margin-top: 8px; margin-bottom: 10px; font-size: 18px; }
        .orbit-inspector-header > div:last-child button { min-height: 36px; }
        @media (min-width: 900px) {
          .orbit-inspector-header,
          .orbit-inspector-scroll,
          .orbit-inspector-footer {
            padding-left: 24px !important;
            padding-right: 24px !important;
          }
          .orbit-inspector-scroll { gap: 16px; padding-top: 18px !important; padding-bottom: 18px !important; }
        }
      `}</style>
      {/* 1. Header Area with Centered Title & 50/50 Tabs */}
      <div className={`orbit-inspector-header sticky top-0 z-20 flex-shrink-0 pt-5 pb-4 border-b shadow-sm ${isDark ? "bg-[#111111] border-[#303030]" : "bg-[#f4eee5] border-[#e1d4c5]"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-[11px] font-mono tracking-wider mb-1 text-[#785c47]">
          <span className="uppercase font-semibold flex items-center gap-2">
            <span>INSPECTOR &gt; {selectedComponent?.type === "astronics-alpha" || selectedComponent?.type === "alpha" || selectedComponent?.name?.toLowerCase().includes("alpha") ? "ASTRONICS ALPHA" : type.toUpperCase()}</span>
            {hasUnappliedChanges && (
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase ${isDark ? "bg-amber-950/80 text-amber-300 border border-amber-600/40" : "bg-amber-100 text-amber-800 border border-amber-300"}`}>
                Preview
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="text-red-700 hover:text-red-800 font-bold cursor-pointer flex items-center gap-1.5 transition text-[11.5px]"
              title="Delete component from canvas"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={handleClose}
                className={`p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer ${isDark ? "text-gray-400 hover:text-white" : "text-[#785c47] hover:text-[#2d1d14]"}`}
                title="Close configuration panel"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Centered Configuration Title */}
        <h2 className={`text-center text-lg font-bold tracking-tight my-1.5 ${isDark ? "text-white" : "text-[#2d1d14]"
          }`}>
          Configuration
        </h2>

        {/* Bisected 50/50 Tabs with Centered Labels */}
        <div className="grid grid-cols-2 p-1 rounded-md overflow-hidden bg-[#e8ded0] border border-[#d2c3af] mt-2">
          <button
            type="button"
            onClick={() => setActiveTab("attributes")}
            className={`flex items-center justify-center gap-2 py-2 rounded-[4px] text-xs font-bold transition cursor-pointer select-none ${activeTab === "attributes"
              ? isDark
                ? "bg-[#398a75] text-white shadow-xs"
                : "bg-[#faf5ee] text-[#432616] shadow-sm"
              : "text-[#785c47] hover:text-[#2d1d14]"
              }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Attributes</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("about")}
            className={`flex items-center justify-center gap-2 py-2 rounded-[4px] text-xs font-bold transition cursor-pointer select-none ${activeTab === "about"
              ? isDark
                ? "bg-[#398a75] text-white shadow-xs"
                : "bg-[#faf5ee] text-[#432616] shadow-sm"
              : "text-[#785c47] hover:text-[#2d1d14]"
              }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>About</span>
          </button>
        </div>
      </div>

      {/* 2. Scrollable Airy Body with Custom Parameter Cards for All 21 Components */}
      <div
        ref={scrollRef}
        className="orbit-inspector-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-6 space-y-6"
      >
        {activeTab === "attributes" ? (
          <>
            {/* Summary Card */}
            <div className={`p-3.5 rounded-md border flex items-center gap-3.5 h-auto shadow-[0_1px_3px_rgba(67,38,22,0.04)] ${isDark ? "bg-[#202020] border-[#303030]" : "bg-[#faf5ee] border-[#ded0bf]"
              }`}>
              <div className={`relative w-11 h-11 rounded-md border flex items-center justify-center flex-shrink-0 ${isDark ? "bg-[#202020] border-[#303030] text-[#54a58e]" : "bg-[#eedfcb] border-[#d4c3ad] text-[#432616]"}`}>
                <span className="absolute top-1 left-1.5 text-[9px] font-mono font-bold opacity-75">
                  {selectedComponent.type === "astronics-alpha" || selectedComponent.type === "alpha" ? "AA" : selectedComponent.id.slice(0, 2).toUpperCase()}
                </span>
                {renderComponentSymbol(selectedComponent.type, isDark, "w-6 h-6 mt-1")}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className={`text-sm font-bold truncate ${isDark ? "text-white" : "text-[#2d1d14]"}`}>
                  {displayName}
                </h3>
                <p className="text-xs font-mono mt-0.5 text-[#785c47] opacity-80">
                  {selectedComponent.type === "astronics-alpha" || selectedComponent.type === "alpha" ? "ASTRONICS-ALPHA" : type.toUpperCase()} · Active Logic
                </p>
              </div>
            </div>

            {/* Identification Card */}
            <div className={`rounded-md border overflow-hidden h-auto shadow-[0_1px_3px_rgba(67,38,22,0.04)] ${isDark ? "bg-[#202020] border-[#303030]" : "bg-[#faf5ee] border-[#ded0bf]"
              }`}>
              <button
                type="button"
                onClick={() => toggleSection("identification")}
                className={`orbit-inspector-section-heading w-full flex items-center justify-between text-xs font-bold tracking-wider uppercase cursor-pointer select-none ${isDark ? "text-[#f5f5f5] hover:bg-[#252525]" : "text-[#432616] hover:bg-[#f3eadf]"}`}
              >
                <div className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5" />
                  <span>Identification</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${openSections.identification ? "rotate-180" : ""
                    }`}
                />
              </button>

              {openSections.identification && (
                <div className="px-3.5 pb-3.5 pt-2.5 space-y-2 border-t border-[#ded0bf]/50 h-auto" style={{ padding: "12px 14px 14px" }}>
                  <label className="text-[10px] font-mono font-semibold uppercase tracking-wider block text-[#785c47]">
                    Component Name
                  </label>
                  <input
                    type="text"
                    value={
                      selectedComponent.name === "Astronia Alpha" || selectedComponent.name?.toLowerCase() === "atronics alpha"
                        ? "Astronics Alpha"
                        : selectedComponent.name
                    }
                    onChange={(e) => onPropertyChange(selectedComponent.id, "name", e.target.value)}
                    className={`w-full h-[34px] min-h-[34px] rounded-md px-3 text-xs outline-none border transition font-sans ${isDark
                      ? "border-[#303030] bg-[#1c1c1c] text-[#e5e5e5] focus:border-[#454545]"
                      : "border-[#cfbea9] bg-[#faf5ee] text-[#2d1d14] focus:border-[#432616]"
                      }`}
                  />
                </div>
              )}
            </div>

            {/* Contextual Parameters Card */}
            <div className={`rounded-md border overflow-hidden h-auto shadow-[0_1px_3px_rgba(67,38,22,0.04)] ${isDark ? "bg-[#202020] border-[#303030]" : "bg-[#faf5ee] border-[#ded0bf]"
              }`}>
              <button
                type="button"
                onClick={() => toggleSection("parameters")}
                className={`orbit-inspector-section-heading w-full flex items-center justify-between text-xs font-bold tracking-wider uppercase cursor-pointer select-none ${isDark ? "text-[#f5f5f5] hover:bg-[#252525]" : "text-[#432616] hover:bg-[#f3eadf]"}`}
              >
                <div className="flex items-center gap-2">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Parameters & Characteristics</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${openSections.parameters ? "rotate-180" : ""
                    }`}
                />
              </button>

              {openSections.parameters && (
                <div className="px-3.5 pb-3.5 pt-3 border-t border-[#ded0bf]/50 h-auto" style={{ padding: "12px 14px 14px" }}>
                  {renderComponentParameters()}
                </div>
              )}
            </div>

            {/* Orientation Card (Angle Slider & 4-Way Presets) */}
            <div className={`rounded-md border overflow-hidden h-auto shadow-[0_1px_3px_rgba(67,38,22,0.04)] ${isDark ? "bg-[#202020] border-[#303030]" : "bg-[#faf5ee] border-[#ded0bf]"
              }`}>
              <button
                type="button"
                onClick={() => toggleSection("orientation")}
                className={`orbit-inspector-section-heading w-full flex items-center justify-between text-xs font-bold tracking-wider uppercase cursor-pointer select-none ${isDark ? "text-[#f5f5f5] hover:bg-[#252525]" : "text-[#432616] hover:bg-[#f3eadf]"}`}
              >
                <div className="flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5" />
                  <span>Orientation</span>
                </div>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${openSections.orientation ? "rotate-180" : ""
                    }`}
                />
              </button>

              {openSections.orientation && (
                <div className="px-3.5 pb-3.5 pt-2.5 space-y-3.5 border-t border-[#ded0bf]/50 h-auto" style={{ padding: "12px 14px 14px" }}>
                  <div className="space-y-1.5 mt-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#785c47] orbit-inspector-secondary-text">
                      <span className="uppercase tracking-wider text-[10px] font-mono">Rotation Angle</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          aria-label="Rotation angle in degrees"
                          type="number"
                          min={0}
                          max={270}
                          step={1}
                          value={currentRotation}
                          onChange={(e) => {
                            if (e.target.value === "") return;
                            setRotation(Number(e.target.value));
                          }}
                          onBlur={(e) => setRotation(Number(e.target.value))}
                          className={`w-16 rounded-md px-2 py-1 text-right text-xs font-mono border outline-none ${isDark ? "bg-[#080808] border-[#303030] text-white" : "bg-[#f9f3eb] border-[#cfbea9] text-[#432616]"}`}
                        />
                        <span className="font-mono text-xs">°</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <input
                        type="range"
                        min="0"
                        max="270"
                        step="1"
                        value={currentRotation}
                        onChange={(e) => setRotation(Number(e.target.value))}
                        aria-label="Rotate selected component from 0 to 270 degrees"
                        className={`flex-1 cursor-pointer h-1.5 rounded-md ${isDark ? "accent-[#398a75] bg-[#303030]" : "accent-[#432616] bg-[#e0d3c1]"}`}
                      />
                      <button
                        type="button"
                        onClick={() => setRotation(0)}
                        className="p-1.5 rounded-md border border-[#cfbea9] hover:bg-[#eadecd] text-[#432616] cursor-pointer transition"
                        title="Reset angle to 0°"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 90, 180, 270].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => setRotation(deg)}
                        className={`py-1.5 text-xs font-mono font-semibold rounded-md border transition cursor-pointer ${currentRotation === deg
                          ? (isDark ? "bg-[#398a75] border-[#398a75] text-white font-bold shadow-xs" : "bg-[#432616] border-[#432616] text-[#faf5ee] font-bold shadow-xs")
                          : (isDark ? "bg-[#080808] border-[#303030] text-[#c5c5c5] hover:border-[#398a75]" : "bg-[#f9f3eb] border-[#cfbea9] text-[#2d1d14] hover:border-[#432616]")
                          }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </>
        ) : (
          /* About Tab Content */
          <div className="space-y-4 pb-4">
            <div
              className={`p-5 rounded-md border text-center flex flex-col items-center justify-center shadow-[0_1px_3px_rgba(67,38,22,0.04)] h-auto ${isDark ? "bg-[#202020] border-[#303030] text-gray-300" : "bg-[#faf5ee] border-[#ded0bf] text-[#2d1d14]"
                }`}
              style={{ padding: "20px 18px" }}
            >
              {/* Centered Content: Category Badge + Title + Description */}
              <div className="flex-1 w-full flex flex-col items-center justify-center text-center space-y-3.5 py-4">
                <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[#785c47] opacity-80">
                  {aboutInfo.category}
                </span>

                <h3
                  className={`font-bold text-[22px] tracking-tight leading-snug inline-block underline underline-offset-6 decoration-1 text-center ${isDark ? "text-white decoration-gray-400" : "text-[#2d1d14] decoration-[#785c47]"}`}
                  style={{ fontFamily: "'Santrio', sans-serif" }}
                >
                  {aboutInfo.title}
                </h3>

                <p
                  className="opacity-90 text-[14.5px] leading-[1.7] max-w-[460px] text-center font-normal mx-auto"
                  style={{ fontFamily: "'Yu Gothic Medium', 'Yu Gothic', sans-serif" }}
                >
                  {aboutInfo.description}
                </p>
              </div>

              {/* Package type & instance name at bottom */}
              <div className={`w-full pt-3.5 border-t text-[12px] font-mono opacity-75 text-center flex items-center justify-between px-2 ${isDark ? "border-[#303030] text-gray-400" : "border-[#ded0bf]/60 text-[#785c47]"}`} style={{ padding: "14px 4px 0", gap: "12px", flexWrap: "wrap" }}>
                <span>Package: {selectedComponent.type}</span>
                {selectedComponent.name && selectedComponent.name !== aboutInfo.title && (
                  <span>Name: {selectedComponent.name}</span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {activeTab === "attributes" && (
        <div className={`orbit-inspector-footer z-20 flex-shrink-0 pt-4 pb-3 border-t shadow-[0_-6px_18px_rgba(45,29,20,0.06)] ${isDark ? "bg-[#111111] border-[#303030]" : "bg-[#f4eee5] border-[#e1d4c5]"}`}>
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              className={`flex-1 min-w-0 py-2.5 px-4 rounded-md border font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition ${
                hasUnappliedChanges
                  ? isDark
                    ? "border-amber-700/50 bg-[#25201a] text-amber-300 hover:bg-[#30261e]"
                    : "border-amber-300 bg-[#fef9f0] text-amber-900 hover:bg-[#fdedd5]"
                  : isDark
                  ? "border-[#303030] bg-[#202020] text-[#e5e5e5] hover:bg-[#292929]"
                  : "border-[#cfbea9] bg-[#faf5ee] text-[#432616] hover:bg-[#efe4d5]"
              }`}
              title={hasUnappliedChanges ? "Revert unapplied preview changes" : "Reset component to defaults"}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>

            <div className="relative flex-1 min-w-0">
              {showAppliedToast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`absolute bottom-full left-1/2 mb-2 px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide flex items-center gap-1.5 shadow-md pointer-events-none whitespace-nowrap z-30 select-none ${isDark
                    ? "bg-[#252525] text-emerald-400 border border-[#383838]"
                    : "bg-[#2d1d14] text-[#faf5ee] border border-[#432616]"
                    } orbit-toast-fade`}
                >
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Changes applied</span>
                  <div
                    className={`absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-4 ${isDark ? "border-t-[#252525]" : "border-t-[#2d1d14]"
                      }`}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={applyCurrentConfiguration}
                className={`w-full py-2.5 px-4 rounded-md font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition ${
                  hasUnappliedChanges
                    ? isDark
                      ? "bg-emerald-600 text-white hover:bg-emerald-500 shadow-sm"
                      : "bg-[#235c3f] text-white hover:bg-[#1c4a32] shadow-sm"
                    : isDark
                    ? "bg-[#398a75] text-white hover:bg-[#327a68]"
                    : "bg-[#432616] text-[#faf5ee] hover:bg-[#2f1b10]"
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ComponentInspector;
