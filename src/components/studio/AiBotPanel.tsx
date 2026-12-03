import React, { useState, useRef, useEffect } from "react";
import type {
  CircuitComponent,
  CircuitConnection,
} from "../../core/types/circuit";
import { useTheme } from "../../core/theme/ThemeContext";
import { useSettings } from "../../core/settings/SettingsContext";
import { GEMINI_MODEL_CONFIG } from "../../core/ai/modelConfig";
import { geminiCodeService, isGeminiAbortError, isGeminiApiKeyError, formatGeminiErrorMessage } from "../../core/ai/geminiCodeService";
import "./AiAssistantPanel.css";

interface AiBotPanelProps {
  onTogglePanel?: (() => void) | undefined;
  onOpenSettings?: (() => void) | undefined;
  selectedComponent: CircuitComponent | null;
  allComponents: CircuitComponent[];
  connections: CircuitConnection[];
  code?: string | undefined;
  onCodeChange?: ((code: string) => void) | undefined;
  onNavigateToDevelop?: (() => void) | undefined;
  onPropertyChange?: ((
    componentId: string,
    propertyKey: string,
    value: string | number | boolean
  ) => void) | undefined;
  onRotateComponent?: ((componentId: string) => void) | undefined;
  onDeleteComponent?: ((componentId: string) => void) | undefined;
  onSelectComponent?: ((component: CircuitComponent | null) => void) | undefined;
  isSimulating?: boolean | undefined;
}

interface MessageItem {
  id: string;
  sender: "user" | "bot";
  text: string;
  codeSnippet?: string;
  showActions?: boolean;
  auditResults?: {
    status: "pass" | "warn" | "info";
    title: string;
    details: string;
  }[];
  timestamp: string;
}

export const AiBotPanel: React.FC<AiBotPanelProps> = ({
  onTogglePanel: _onTogglePanel,
  onOpenSettings: _onOpenSettings,
  selectedComponent,
  allComponents,
  connections,
  code,
  onCodeChange,
  onNavigateToDevelop,
  onPropertyChange,
  onRotateComponent,
  onDeleteComponent,
  isSimulating = false,
}) => {
  const { isDark } = useTheme();
  const { settings, updateSettings } = useSettings();
  const [activeTab, setActiveTab] = useState<"properties" | "inspector" | "history">("properties");
  const [inputPrompt, setInputPrompt] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKeyPrompt, setShowKeyPrompt] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [appliedCodeId, setAppliedCodeId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const hasAlphaBoard = allComponents.some((c) => c.type === "astronics-alpha");

  // Initial greeting messages matching exact standalone template
  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: "initial-msg",
      sender: "bot",
      text: hasAlphaBoard
        ? "It looks like you've placed an 'Astronis Alpha' board. Would you like me to suggest compatible components for a simple blink circuit?"
        : "Welcome to Astronia! Would you like me to suggest components and wiring for an Astronis Alpha circuit?",
      showActions: true,
      timestamp: "Just now",
    },
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

  // Code copying
  const handleCopyCode = (snippet: string, msgId: string) => {
    navigator.clipboard.writeText(snippet);
    setCopiedCodeId(msgId);
    setTimeout(() => setCopiedCodeId(null), 2000);
  };

  // Code application to Develop workspace
  const handleApplyCode = (snippet: string, msgId: string) => {
    if (onCodeChange) {
      onCodeChange(snippet);
      setAppliedCodeId(msgId);
      setTimeout(() => setAppliedCodeId(null), 2500);
    }
  };

  // Circuit Audit Logic
  const performCircuitAudit = () => {
    const results: {
      status: "pass" | "warn" | "info";
      title: string;
      details: string;
    }[] = [];

    if (allComponents.length === 0) {
      results.push({
        status: "info",
        title: "Workspace is Empty",
        details: "Place an Astronics Alpha board and components on canvas to begin.",
      });
      return results;
    }

    if (!hasAlphaBoard) {
      results.push({
        status: "warn",
        title: "Microcontroller Missing",
        details: "No Astronics Alpha board detected. Place one to drive GPIOs.",
      });
    } else {
      results.push({
        status: "pass",
        title: "Astronics Alpha MCU Ready",
        details: "Microcontroller board is active with 5V DC rail and 14 GPIO pins.",
      });
    }

    const leds = allComponents.filter((c) => c.type === "led" || c.type === "rgb-led");
    const resistors = allComponents.filter((c) => c.type === "resistor");

    if (leds.length > 0) {
      if (resistors.length === 0) {
        results.push({
          status: "warn",
          title: "LED Missing Resistor",
          details: "LED without series current-limiting resistor (220Ω - 330Ω recommended).",
        });
      } else {
        results.push({
          status: "pass",
          title: "Current Limiting Verified",
          details: `${resistors.length} resistor(s) present to protect semiconductor junctions.`,
        });
      }
    }

    if (connections.length === 0 && allComponents.length > 1) {
      results.push({
        status: "warn",
        title: "Components Unwired",
        details: "Components are placed on the canvas without net connections.",
      });
    } else if (connections.length > 0) {
      results.push({
        status: "pass",
        title: "Wiring Topology Active",
        details: `${connections.length} wire net(s) routed with electrical continuity.`,
      });
    }

    return results;
  };

  // Arduino C++ Firmware Generator
  const generateFirmwareForCircuit = () => {
    const leds = allComponents.filter((c) => c.type === "led");
    const buttons = allComponents.filter((c) => c.type === "push-button");
    const pots = allComponents.filter((c) => c.type === "potentiometer");
    const buzzer = allComponents.find((c) => c.type === "buzzer");

    let snippet = `// =========================================================\n// ASTRONIA FIRMWARE (ATmega328P @ 16MHz)\n// =========================================================\n\n`;
    snippet += `const int LED_PIN = 13; // Controlling ${leds.length || 1} LED(s)\n`;
    if (buttons.length > 0) snippet += `const int BUTTON_PIN = 2;\n`;
    if (pots.length > 0) snippet += `const int POT_PIN = A0;\n`;
    if (buzzer) snippet += `const int BUZZER_PIN = 8;\n`;

    snippet += `\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(LED_PIN, OUTPUT);\n`;
    if (buttons.length > 0) snippet += `  pinMode(BUTTON_PIN, INPUT_PULLUP);\n`;
    if (buzzer) snippet += `  pinMode(BUZZER_PIN, OUTPUT);\n`;
    snippet += `  Serial.println("System Ready.");\n}\n\n`;

    snippet += `void loop() {\n`;
    if (buttons.length > 0) {
      snippet += `  int btn = digitalRead(BUTTON_PIN);\n  digitalWrite(LED_PIN, btn == LOW ? HIGH : LOW);\n`;
    } else if (pots.length > 0) {
      snippet += `  int pot = analogRead(POT_PIN);\n  analogWrite(LED_PIN, map(pot, 0, 1023, 0, 255));\n`;
    } else {
      snippet += `  digitalWrite(LED_PIN, HIGH);\n  delay(500);\n  digitalWrite(LED_PIN, LOW);\n  delay(500);\n`;
    }
    snippet += `}\n`;
    return snippet;
  };

  const handleStopThinking = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsThinking(false);
  };

  // Handle sending a message
  const handleSendMessage = (customText?: string) => {
    const textToSend = customText ?? inputPrompt;
    if (!textToSend.trim() || isThinking) return;

    const trimmedPrompt = textToSend.trim();
    const userMsg: MessageItem = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: trimmedPrompt,
      timestamp: "Just now",
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt("");
    setIsThinking(true);

    const apiKey = geminiCodeService.resolveApiKey(settings.geminiApiKey);
    const query = trimmedPrompt.toLowerCase();

    if (!apiKey) {
      setShowKeyPrompt(true);
    }

    if (apiKey && !query.includes("yes, please") && !query.includes("no, thanks")) {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const botId = `bot-${Date.now() + 1}`;
      const circuitContext = allComponents.map((c) => `${c.name} (${c.type})`);
      const wireContext = connections.map((w) => `Wire ${w.from.componentId}:${w.from.pinId} -> ${w.to.componentId}:${w.to.pinId}`);

      setMessages((prev) => [
        ...prev,
        { id: botId, sender: "bot", text: "Streaming response...", timestamp: "Just now" },
      ]);

      void (async () => {
        try {
          const fullText = await geminiCodeService.streamChatReply({
            prompt: trimmedPrompt,
            circuitContext: [...circuitContext, ...wireContext],
            code,
            apiKey,
            signal: controller.signal,
            onChunk: (partial) => {
              if (controller.signal.aborted) return;
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, text: partial } : m))
              );
            },
          });
          if (controller.signal.aborted) return;
          const extractedSnippet = /```(?:cpp|arduino|c\+\+|c)?\s*([\s\S]*?)```/i.exec(fullText)?.[1]?.trim();
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? {
                    ...m,
                    text: fullText,
                    ...(extractedSnippet ? { codeSnippet: extractedSnippet } : {}),
                  }
                : m
            )
          );
        } catch (err) {
          if (isGeminiAbortError(err) || controller.signal.aborted) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? { ...m, text: m.text === "Streaming response..." ? "Generation stopped." : `${m.text}\n\n[Stopped]` }
                  : m
              )
            );
          } else {
            const msg = formatGeminiErrorMessage(err);
            if (isGeminiApiKeyError(err)) {
              setShowKeyPrompt(true);
            }
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, text: `Gemini Error: ${msg}` } : m))
            );
          }
        } finally {
          if (abortRef.current === controller) {
            abortRef.current = null;
          }
          setIsThinking(false);
        }
      })();
      return;
    }

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      let botResponse: MessageItem;

      if (query.includes("yes") || query.includes("suggest") || query.includes("blink")) {
        botResponse = {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: "Great! For a simple blink circuit on the Astronics Alpha board, here are the essential components:\n\n• 1x LED (Red or Green)\n• 1x 220Ω Resistor (connected to Pin 13)\n• 1x Ground (GND) return connection\n\nWould you like me to synthesize the firmware sketch or audit your canvas?",
          timestamp: "Just now",
        };
      } else if (query.includes("no") || query.includes("thanks")) {
        botResponse = {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: "Understood! Let me know if you need assistance with pinouts, electrical calculations, or writing firmware.",
          timestamp: "Just now",
        };
      } else if (query.includes("audit") || query.includes("check") || query.includes("error")) {
        const audit = performCircuitAudit();
        const codeNote = code ? ` (${code.split("\n").length} firmware lines)` : "";
        botResponse = {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: `Circuit audit completed for ${allComponents.length} component(s) and ${connections.length} net(s)${codeNote}:`,
          auditResults: audit,
          timestamp: "Just now",
        };
      } else if (query.includes("code") || query.includes("firmware") || query.includes("arduino") || query.includes("c++")) {
        const generatedCode = generateFirmwareForCircuit();
        botResponse = {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: "Here is synthesized Arduino C++ firmware for your hardware configuration:",
          codeSnippet: generatedCode,
          timestamp: "Just now",
        };
      } else {
        botResponse = {
          id: `bot-${Date.now()}`,
          sender: "bot",
          text: `I'm analyzing your circuit setup. Canvas currently has ${allComponents.length} component(s) and ${connections.length} wire(s). You can ask me to suggest components, generate code, or audit connections.`,
          timestamp: "Just now",
        };
      }

      setMessages((prev) => [...prev, botResponse]);
      setIsThinking(false);
    }, 300);
  };

  const handleActionClick = (choice: "yes" | "no") => {
    if (choice === "yes") {
      handleSendMessage("Yes, please!");
    } else {
      handleSendMessage("No, thanks");
    }
  };

  const handleVoiceClick = () => {
    if (!settings.soundEnabled) {
      inputRef.current?.focus();
      return;
    }
    if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
      try {
        const SpeechRecognition =
          (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).SpeechRecognition ||
          (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.lang = "en-US";
        recognition.onresult = (event: any) => {
          const speechResult = event.results[0][0].transcript;
          if (speechResult) {
            setInputPrompt(speechResult);
            inputRef.current?.focus();
          }
        };
        recognition.start();
      } catch {
        setInputPrompt("Explain circuit design");
      }
    } else {
      setInputPrompt("Explain circuit design");
      inputRef.current?.focus();
    }
  };

  const clearHistory = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: "bot",
        text: "History cleared. How can I help you design your circuit today?",
        timestamp: "Just now",
      },
    ]);
  };

  return (
    <aside className={`ai-assistant-panel ${isDark ? "theme-dark" : "theme-light"}`}>
      {/* Header */}
      <div className="panel-header">
        <span>Astronia AI Assistant</span>
      </div>

      {/* Navigation Tabs */}
      <div className="panel-tabs">
        <div
          className={`tab ${activeTab === "properties" ? "active" : ""}`}
          onClick={() => setActiveTab("properties")}
        >
          Properties
        </div>
        <div
          className={`tab ${activeTab === "inspector" ? "active" : ""}`}
          onClick={() => setActiveTab("inspector")}
        >
          Inspector
        </div>
        <div
          className={`tab ${activeTab === "history" ? "active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          History
        </div>
      </div>

      {/* Panel Body Content */}
      <div className="panel-body">
        {activeTab === "properties" && (
          <>
            {/* AI Avatar */}
            <div className="ai-avatar">
              <div className="ai-avatar-inner">
                <svg
                  viewBox="0 0 36 36"
                  className="w-5 h-5 opacity-70"
                  fill="none"
                  stroke={isDark ? "#888888" : "#999999"}
                  strokeWidth="1.4"
                >
                  <path d="M18 6v8M18 14l-4 4v7M18 14l4 4v7M10 21h4M22 21h4" strokeLinecap="round" />
                  <circle cx="18" cy="14" r="1.5" fill={isDark ? "#aaaaaa" : "#bbbbbb"} />
                  <circle cx="14" cy="25" r="1.2" fill={isDark ? "#777777" : "#888888"} />
                  <circle cx="22" cy="25" r="1.2" fill={isDark ? "#777777" : "#888888"} />
                </svg>
              </div>
            </div>

            {/* AI Greeting */}
            <div className="ai-greeting">
              <h3>Hi, I'm Astronia!</h3>
              <p>How can I help you design your circuit today?</p>
            </div>

            {/* Subtle Divider Line with Dot */}
            <div
              style={{
                width: "100%",
                height: "1px",
                backgroundColor: "var(--border-color)",
                opacity: 0.6,
                position: "relative",
                margin: "4px 0",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  right: "16px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  width: "7px",
                  height: "7px",
                  borderRadius: "2px",
                  backgroundColor: isDark ? "#444444" : "#432616",
                  border: `1.5px solid ${isDark ? "#2a2a2a" : "#f3ece1"}`,
                }}
              />
            </div>

            {/* Selected Component Quick Property Card if a component is active */}
            {selectedComponent && (
              <div className="chat-bubble" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                    {selectedComponent.name}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      color: "var(--text-secondary)",
                      backgroundColor: isDark ? "#1c1c1c" : "#faf5ee",
                      padding: "2px 6px",
                      borderRadius: "3px",
                      border: "1px solid var(--border-color)",
                      fontFamily: "monospace",
                    }}
                  >
                    {selectedComponent.type}
                  </span>
                </div>

                {/* Resistor resistance input */}
                {selectedComponent.type === "resistor" && onPropertyChange && (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Resistance:</span>
                    <input
                      type="number"
                      value={Number(selectedComponent.properties?.resistance ?? 220)}
                      onChange={(e) =>
                        onPropertyChange(
                          selectedComponent.id,
                          "resistance",
                          Math.max(1, Number(e.target.value))
                        )
                      }
                      style={{
                        backgroundColor: isDark ? "#161616" : "#ffffff",
                        border: "1px solid var(--border-color)",
                        borderRadius: "4px",
                        color: "var(--text-primary)",
                        padding: "3px 6px",
                        fontSize: "11px",
                        width: "80px",
                        outline: "none",
                      }}
                    />
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Ω</span>
                  </div>
                )}

                {/* LED color selection */}
                {selectedComponent.type === "led" && onPropertyChange && (
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>Color:</span>
                    <select
                      value={String(selectedComponent.properties?.color ?? "red")}
                      onChange={(e) =>
                        onPropertyChange(selectedComponent.id, "color", e.target.value)
                      }
                      style={{
                        backgroundColor: isDark ? "#161616" : "#ffffff",
                        border: "1px solid var(--border-color)",
                        borderRadius: "4px",
                        color: "var(--text-primary)",
                        padding: "3px 6px",
                        fontSize: "11px",
                        outline: "none",
                        flex: 1,
                      }}
                    >
                      <option value="red">Red</option>
                      <option value="green">Green</option>
                      <option value="blue">Blue</option>
                      <option value="yellow">Yellow</option>
                      <option value="orange">Orange</option>
                      <option value="white">White</option>
                    </select>
                  </div>
                )}

                {/* Potentiometer slider */}
                {selectedComponent.type === "potentiometer" && onPropertyChange && (
                  <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "4px" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                      Wiper: {Number(selectedComponent.properties?.position ?? 50)}%
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={Number(selectedComponent.properties?.position ?? 50)}
                      onChange={(e) =>
                        onPropertyChange(
                          selectedComponent.id,
                          "position",
                          Number(e.target.value)
                        )
                      }
                      style={{ width: "100%", accentColor: isDark ? "#555555" : "#432616" }}
                    />
                  </div>
                )}

                {/* Component Actions */}
                <div className="action-group" style={{ marginTop: "6px" }}>
                  {onRotateComponent && (
                    <button
                      className="btn"
                      onClick={() => onRotateComponent(selectedComponent.id)}
                    >
                      Rotate (90°)
                    </button>
                  )}
                  {onDeleteComponent && (
                    <button
                      className="btn"
                      onClick={() => onDeleteComponent(selectedComponent.id)}
                      style={{ color: "#ef4444" }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg) => (
              <React.Fragment key={msg.id}>
                <div
                  className="chat-bubble"
                  style={
                    msg.sender === "user"
                      ? {
                          backgroundColor: isDark ? "#1d1d1d" : "#e4d5c3",
                          borderColor: isDark ? "#333333" : "#baa692",
                        }
                      : {}
                  }
                >
                  <div style={{ whiteSpace: "pre-wrap" }}>{msg.text}</div>

                  {/* Audit Results inside Chat Bubble */}
                  {msg.auditResults && (
                    <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
                      {msg.auditResults.map((audit, i) => (
                        <div
                          key={i}
                          style={{
                            padding: "8px",
                            borderRadius: "4px",
                            backgroundColor: isDark ? "#191919" : "#faf5ee",
                            border: "1px solid var(--border-color)",
                            fontSize: "11px",
                            textAlign: "left",
                          }}
                        >
                          <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                            {audit.status === "pass" ? "[OK] " : audit.status === "warn" ? "[WARN] " : "[INFO] "}
                            {audit.title}
                          </div>
                          <div style={{ color: "var(--text-secondary)", marginTop: "2px" }}>
                            {audit.details}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Synthesized Code Block */}
                  {msg.codeSnippet && (
                    <div className="code-card">
                      <div className="code-card-header">
                        <span>firmware.ino</span>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            className="btn"
                            style={{ padding: "2px 6px", fontSize: "10px" }}
                            onClick={() => handleCopyCode(msg.codeSnippet!, msg.id)}
                          >
                            {copiedCodeId === msg.id ? "Copied" : "Copy"}
                          </button>
                          {onCodeChange && (
                            <button
                              className="btn primary"
                              style={{ padding: "2px 6px", fontSize: "10px" }}
                              onClick={() => handleApplyCode(msg.codeSnippet!, msg.id)}
                            >
                              {appliedCodeId === msg.id ? "Applied!" : "Apply"}
                            </button>
                          )}
                          {onNavigateToDevelop && (
                            <button
                              className="btn"
                              style={{ padding: "2px 6px", fontSize: "10px" }}
                              onClick={onNavigateToDevelop}
                            >
                              IDE
                            </button>
                          )}
                        </div>
                      </div>
                      <pre className="code-card-body">
                        <code>{msg.codeSnippet}</code>
                      </pre>
                    </div>
                  )}
                </div>

                {/* Action Buttons for Initial Prompt */}
                {msg.showActions && (
                  <div className="action-group">
                    <button className="btn primary" onClick={() => handleActionClick("yes")}>
                      Yes, please!
                    </button>
                    <button className="btn" onClick={() => handleActionClick("no")}>
                      No, thanks
                    </button>
                  </div>
                )}
              </React.Fragment>
            ))}

            {isThinking && (
              <div
                className="chat-bubble"
                style={{
                  color: "var(--text-secondary)",
                  fontStyle: "italic",
                  textAlign: "center",
                }}
              >
                Astronia is analyzing...
              </div>
            )}
          </>
        )}

        {/* Inspector Tab */}
        {activeTab === "inspector" && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "12px", textAlign: "left" }}>
            <div className="chat-bubble">
              <div style={{ fontWeight: 600, marginBottom: "8px", color: "var(--text-primary)" }}>
                Circuit Hardware Inspector
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "11px", color: "var(--text-secondary)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Microcontroller:</span>
                  <span style={{ color: "var(--text-primary)" }}>
                    {hasAlphaBoard ? "Astronis Alpha" : "None"}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Placed Components:</span>
                  <span style={{ color: "var(--text-primary)" }}>{allComponents.length}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Active Wires / Nets:</span>
                  <span style={{ color: "var(--text-primary)" }}>{connections.length}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Simulation Engine:</span>
                  <span style={{ color: isSimulating ? "#4ade80" : "var(--text-secondary)" }}>
                    {isSimulating ? "Running" : "Idle"}
                  </span>
                </div>
              </div>
            </div>

            <div className="action-group">
              <button
                className="btn primary"
                onClick={() => handleSendMessage("Audit my circuit and check for any wiring errors")}
              >
                Run Electrical Audit
              </button>
              <button
                className="btn"
                onClick={() => handleSendMessage("Generate C++ Arduino code for this setup")}
              >
                Write Firmware
              </button>
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === "history" && (
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "10px", textAlign: "left" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                Session History ({messages.length})
              </span>
              <button className="btn" style={{ flex: "none", padding: "4px 8px" }} onClick={clearHistory}>
                Clear
              </button>
            </div>

            {messages.map((m) => (
              <div key={m.id} className="chat-bubble" style={{ fontSize: "11px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)", marginBottom: "4px" }}>
                  <span style={{ fontWeight: 600 }}>{m.sender === "user" ? "You" : "Astronia"}</span>
                  <span>{m.timestamp}</span>
                </div>
                <div style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>
              </div>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Gemini API Key Prompt when no key is saved or key failed */}
      {(showKeyPrompt || !geminiCodeService.resolveApiKey(settings.geminiApiKey)) && (
        <div
          style={{
            margin: "0 12px 8px",
            padding: "10px 12px",
            borderRadius: "6px",
            border: "1px solid var(--border-subtle)",
            background: isDark ? "#1a1f28" : "#efe6d8",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            fontSize: "11px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <strong style={{ color: "var(--text-primary)" }}>
              Gemini API Key ({GEMINI_MODEL_CONFIG.primaryModel})
            </strong>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: isDark ? "#6ee7b7" : "#047857", fontWeight: 600, textDecoration: "underline" }}
            >
              Get API Key
            </a>
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste Gemini API key (AIzaSy...)"
              style={{
                flex: 1,
                minWidth: 0,
                height: "28px",
                padding: "0 8px",
                borderRadius: "4px",
                border: "1px solid var(--border-subtle)",
                background: isDark ? "#111419" : "#faf5ee",
                color: "var(--text-primary)",
                fontSize: "11px",
                fontFamily: "monospace",
                outline: "none",
              }}
            />
            <button
              type="button"
              className="btn primary"
              style={{ flex: "none", padding: "0 10px", height: "28px", fontSize: "11px" }}
              disabled={!apiKeyInput.trim()}
              onClick={() => {
                const nextKey = apiKeyInput.trim();
                if (!nextKey) return;
                updateSettings({ geminiApiKey: nextKey });
                setApiKeyInput("");
                setShowKeyPrompt(false);
              }}
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* Footer Input */}
      <div className="panel-footer">
        <div className="chat-input-wrapper">
          <span
            style={{
              color: "var(--text-secondary)",
              display: "inline-flex",
              alignItems: "center",
              cursor: settings.soundEnabled ? "pointer" : "not-allowed",
              opacity: settings.soundEnabled ? 1 : 0.4,
            }}
            aria-label={settings.soundEnabled ? "Voice dictation" : "Voice disabled (Sounds & Voice off)"}
            title={settings.soundEnabled ? "Voice dictation" : "Voice disabled in Workspace Settings"}
            onClick={handleVoiceClick}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/>
              <line x1="8" y1="23" x2="16" y2="23"/>
            </svg>
          </span>
          <input
            ref={inputRef}
            type="text"
            placeholder="Ask me about circuit design..."
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSendMessage();
              }
            }}
          />
          {isThinking ? (
            <button type="button" className="send-btn" onClick={handleStopThinking}>
              stop
            </button>
          ) : (
            <button type="button" className="send-btn" onClick={() => handleSendMessage()}>
              send
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

export default AiBotPanel;
