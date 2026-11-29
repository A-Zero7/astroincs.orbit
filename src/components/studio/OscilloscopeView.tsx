import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Activity, Play, Square, RotateCcw, Download } from "lucide-react";
import { useOptionalTheme } from "../../core/theme/ThemeContext";
import { signalBus } from "../../core/signals/signalBus";
import { webSerialHardware } from "../../core/hardware/webSerialHardware";

interface OscilloscopeViewProps {
  pinStates: Record<string, boolean>;
  pwmValues: Record<string, number>;
  isSimulating: boolean;
  hasBoard?: boolean;
  wiredPins?: string[];
  activeSketchPins?: string[];
  isDark?: boolean;
}

type ScopeMode = "pins" | "serial";

const ALL_SCOPE_PINS = [
  "D0", "D1", "D2", "D3", "D4", "D5", "D6",
  "D7", "D8", "D9", "D10", "D11", "D12", "D13",
  "A0", "A1", "A2", "A3", "A4", "A5",
];

const TRACE_COLORS = [
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#38BDF8", // Sky
  "#A78BFA", // Violet
  "#F43F5E", // Rose
  "#2DD4BF", // Teal
];

const GRID_COLS = 10;
const GRID_ROWS = 8;
const MAX_SAMPLES = 320;
const CRT_BG = "#070d12";
const GRATICULE_COLOR = "rgba(255, 255, 255, 0.08)";
const GRATICULE_CENTER_COLOR = "rgba(255, 255, 255, 0.18)";

function readRealPinVoltage(
  pin: string,
  pinStates: Record<string, boolean>,
  pwmValues: Record<string, number>,
  tickIndex: number
): number {
  // 1. Prefer real timestamped signalBus sample if available
  const busSample = signalBus.getLatestSample(pin);
  if (busSample) {
    if (busSample.rawState === "PWM" && busSample.dutyCycle !== undefined) {
      const phase = (tickIndex % 20) / 20;
      return phase < busSample.dutyCycle / 100 ? 5.0 : 0.0;
    }
    return Math.max(0, Math.min(5, busSample.value));
  }

  // 2. Fall back to live pinStates / pwmValues from unified runtime
  const bare = pin.replace(/^D/i, "");
  const pwm = pwmValues[pin] ?? pwmValues[bare];
  if (pwm !== undefined && pwm > 0 && pwm < 255) {
    const phase = (tickIndex % 20) / 20;
    return phase < pwm / 255 ? 5.0 : 0.0;
  }

  const high = Boolean(pinStates[pin] ?? pinStates[bare]);
  return high ? 5.0 : 0.0;
}

export const OscilloscopeView: React.FC<OscilloscopeViewProps> = ({
  pinStates,
  pwmValues,
  isSimulating,
  hasBoard = false,
  wiredPins = [],
  activeSketchPins = [],
  isDark: isDarkProp,
}) => {
  const theme = useOptionalTheme();
  const isDark = isDarkProp !== undefined ? isDarkProp : (theme?.isDark ?? true);

  const [mode, setMode] = useState<ScopeMode>("pins");
  const [isPaused, setIsPaused] = useState(false);
  const [isHwConnected, setIsHwConnected] = useState(() => webSerialHardware.isConnected());

  // User-selected pins (auto-populated from wiredPins & activeSketchPins, plus manual overrides)
  const [manualPins, setManualPins] = useState<Record<string, boolean>>({});
  const [showPinPicker, setShowPinPicker] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Pin Scope buffers: pin -> array of voltage samples (0..5V)
  const pinBuffersRef = useRef<Map<string, number[]>>(new Map());
  const sampleCounterRef = useRef(0);

  // Serial Plotter buffers: snapshot from signalBus
  const [serialSeries, setSerialSeries] = useState<string[]>(() => signalBus.getSerialSeriesNames());
  const serialPointsRef = useRef(signalBus.getSerialPlotPoints());

  // Track hardware connection state
  useEffect(() => {
    return webSerialHardware.subscribe((state) => {
      setIsHwConnected(state.isConnected);
    });
  }, []);

  // Auto-enabled pins = wired pins + pins actively driven/read by the running sketch + explicit manual toggles
  const enabledPins = useMemo(() => {
    const autoSet = new Set<string>([...wiredPins, ...activeSketchPins]);
    const result: string[] = [];
    for (const pin of ALL_SCOPE_PINS) {
      const override = manualPins[pin];
      if (override === true || (override === undefined && autoSet.has(pin))) {
        result.push(pin);
      }
    }
    return result;
  }, [wiredPins, activeSketchPins, manualPins]);

  // Clear buffers when simulation stops or board is removed
  useEffect(() => {
    if (!hasBoard || !isSimulating) {
      pinBuffersRef.current.clear();
      sampleCounterRef.current = 0;
    }
  }, [hasBoard, isSimulating]);

  // Subscribe to real Pin Scope samples from unified RuntimeController / signalBus
  useEffect(() => {
    if (mode !== "pins" || !hasBoard || !isSimulating || isPaused) return;

    const captureSample = () => {
      const idx = sampleCounterRef.current++;
      for (const pin of enabledPins) {
        const v = readRealPinVoltage(pin, pinStates, pwmValues, idx);
        let buf = pinBuffersRef.current.get(pin);
        if (!buf) {
          buf = [];
          pinBuffersRef.current.set(pin, buf);
        }
        buf.push(v);
        if (buf.length > MAX_SAMPLES) {
          buf.shift();
        }
      }
    };

    captureSample();
    const timer = setInterval(captureSample, 25);
    return () => clearInterval(timer);
  }, [mode, hasBoard, isSimulating, isPaused, enabledPins, pinStates, pwmValues]);

  // Subscribe to real Serial Plotter data from signalBus (virtual MCU + physical Web Serial)
  useEffect(() => {
    setSerialSeries(signalBus.getSerialSeriesNames());
    serialPointsRef.current = signalBus.getSerialPlotPoints();

    const unsub = signalBus.subscribeSerial(() => {
      if (isPaused) return;
      serialPointsRef.current = signalBus.getSerialPlotPoints();
      setSerialSeries(signalBus.getSerialSeriesNames());
    });
    return unsub;
  }, [isPaused]);

  const handleClear = useCallback(() => {
    pinBuffersRef.current.clear();
    sampleCounterRef.current = 0;
    signalBus.clearSerialPlotter();
    serialPointsRef.current = [];
    setSerialSeries([]);
  }, []);

  const handleExportCsv = useCallback(() => {
    if (mode === "pins") {
      const cols = enabledPins;
      const maxLen = Math.max(0, ...cols.map((p) => pinBuffersRef.current.get(p)?.length ?? 0));
      if (cols.length === 0 || maxLen === 0) return;
      let csv = `Sample,${cols.join(",")}\n`;
      for (let i = 0; i < maxLen; i++) {
        csv += `${i},${cols.map((p) => (pinBuffersRef.current.get(p)?.[i] ?? 0).toFixed(3)).join(",")}\n`;
      }
      const blob = new Blob([csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.download = `orbit-pin-scope-${Date.now()}.csv`;
      a.href = URL.createObjectURL(blob);
      a.click();
    } else {
      const pts = serialPointsRef.current;
      if (serialSeries.length === 0 || pts.length === 0) return;
      let csv = `TimestampMs,${serialSeries.join(",")}\n`;
      for (const pt of pts) {
        csv += `${pt.timestampMs},${serialSeries.map((s) => pt.values[s] ?? "").join(",")}\n`;
      }
      const blob = new Blob([csv], { type: "text/csv" });
      const a = document.createElement("a");
      a.download = `orbit-serial-plotter-${Date.now()}.csv`;
      a.href = URL.createObjectURL(blob);
      a.click();
    }
  }, [mode, enabledPins, serialSeries]);

  const togglePin = useCallback((pin: string) => {
    setManualPins((prev) => {
      const currentlyEnabled = enabledPins.includes(pin);
      return { ...prev, [pin]: !currentlyEnabled };
    });
  }, [enabledPins]);

  // Empty/stopped status determination (strict zero-demo policy)
  const isPinScopeInactive = mode === "pins" && (!hasBoard || !isSimulating);
  const isSerialPlotterInactive =
    mode === "serial" &&
    (!isSimulating && !isHwConnected) &&
    serialPointsRef.current.length === 0;

  const statusMessage = useMemo(() => {
    if (!hasBoard && !(mode === "serial" && isHwConnected)) {
      return "Place an Astronics Alpha and start simulation to capture live signals";
    }
    if (mode === "pins" && !isSimulating) {
      return "No simulation running";
    }
    if (mode === "pins" && isSimulating && enabledPins.length === 0) {
      return "No active or wired pins selected. Enable a channel above to inspect.";
    }
    if (mode === "serial") {
      if (!isSimulating && !isHwConnected && serialPointsRef.current.length === 0) {
        return "No simulation running";
      }
      if ((isSimulating || isHwConnected) && serialPointsRef.current.length === 0) {
        return "Waiting for numeric Serial.print() / Serial.println() stream...";
      }
    }
    return null;
  }, [hasBoard, isSimulating, isHwConnected, mode, enabledPins.length, serialSeries.length]);

  // Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;

    const render = () => {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const w = Math.max(1, Math.round(rect.width));
        const h = Math.max(1, Math.round(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
      }

      const width = canvas.width;
      const height = canvas.height;

      // Clean dark slate background
      ctx.fillStyle = CRT_BG;
      ctx.fillRect(0, 0, width, height);

      // Etched graticule grid
      const colStep = width / GRID_COLS;
      const rowStep = height / GRID_ROWS;
      ctx.lineWidth = 1;
      ctx.strokeStyle = GRATICULE_COLOR;

      for (let i = 0; i <= GRID_COLS; i++) {
        const x = Math.round(i * colStep) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let i = 0; i <= GRID_ROWS; i++) {
        const y = Math.round(i * rowStep) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      ctx.strokeStyle = GRATICULE_CENTER_COLOR;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(height / 2) + 0.5);
      ctx.lineTo(width, Math.round(height / 2) + 0.5);
      ctx.moveTo(Math.round(width / 2) + 0.5, 0);
      ctx.lineTo(Math.round(width / 2) + 0.5, height);
      ctx.stroke();

      const padY = 14;
      const plotH = Math.max(20, height - padY * 2);

      if (mode === "pins" && !isPinScopeInactive) {
        // 0V - 5V scale
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        ctx.font = "10px Consolas, monospace";
        ctx.fillText("5.0V", 6, padY + 8);
        ctx.fillText("2.5V", 6, padY + plotH / 2 + 3);
        ctx.fillText("0.0V", 6, height - padY);

        enabledPins.forEach((pin, idx) => {
          const samples = pinBuffersRef.current.get(pin);
          if (!samples || samples.length < 2) return;

          const color = TRACE_COLORS[idx % TRACE_COLORS.length]!;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.75;
          ctx.beginPath();

          const stepX = width / Math.max(1, MAX_SAMPLES - 1);
          const startOffset = MAX_SAMPLES - samples.length;

          for (let i = 0; i < samples.length; i++) {
            const v = Math.max(0, Math.min(5, samples[i]!));
            const x = (startOffset + i) * stepX;
            const y = padY + plotH - (v / 5.0) * plotH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
      } else if (mode === "serial" && !isSerialPlotterInactive) {
        const pts = serialPointsRef.current;
        if (pts.length >= 2 && serialSeries.length > 0) {
          let minVal = Number.POSITIVE_INFINITY;
          let maxVal = Number.NEGATIVE_INFINITY;
          for (const pt of pts) {
            for (const key of serialSeries) {
              const val = pt.values[key];
              if (val !== undefined) {
                if (val < minVal) minVal = val;
                if (val > maxVal) maxVal = val;
              }
            }
          }
          if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
            minVal = 0;
            maxVal = 1;
          }
          if (Math.abs(maxVal - minVal) < 1e-6) {
            minVal -= 1;
            maxVal += 1;
          }
          const span = maxVal - minVal;

          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.font = "10px Consolas, monospace";
          ctx.fillText(maxVal.toFixed(1), 6, padY + 8);
          ctx.fillText(minVal.toFixed(1), 6, height - padY);

          serialSeries.forEach((series, idx) => {
            const color = TRACE_COLORS[idx % TRACE_COLORS.length]!;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.75;
            ctx.beginPath();
            let started = false;
            const stepX = width / Math.max(1, pts.length - 1);
            for (let i = 0; i < pts.length; i++) {
              const val = pts[i]!.values[series];
              if (val === undefined) continue;
              const x = i * stepX;
              const y = padY + plotH - ((val - minVal) / span) * plotH;
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
            ctx.stroke();
          });
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [mode, isPinScopeInactive, isSerialPlotterInactive, enabledPins, serialSeries]);

  const panelBg = isDark ? "#0f1626" : "#18191B";
  const borderCol = "rgba(255, 255, 255, 0.10)";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
        background: "#070d12",
        color: "#e2e8f0",
        fontFamily: "Inter, 'Segoe UI', sans-serif",
        fontSize: 11,
        overflow: "hidden",
      }}
    >
      {/* Top Toolbar: Rectangular Mode Tabs + Controls */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "5px 10px",
          background: panelBg,
          borderBottom: `1px solid ${borderCol}`,
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Activity size={13} color="#10B981" />
          <div style={{ display: "flex", border: `1px solid ${borderCol}`, borderRadius: 4, overflow: "hidden" }}>
            <button
              type="button"
              onClick={() => setMode("pins")}
              style={{
                padding: "3px 10px",
                fontSize: 10.5,
                fontWeight: 600,
                border: "none",
                cursor: "pointer",
                background: mode === "pins" ? "#1e293b" : "transparent",
                color: mode === "pins" ? "#ffffff" : "#94a3b8",
              }}
            >
              Pin Scope
            </button>
            <button
              type="button"
              onClick={() => setMode("serial")}
              style={{
                padding: "3px 10px",
                fontSize: 10.5,
                fontWeight: 600,
                border: "none",
                borderLeft: `1px solid ${borderCol}`,
                cursor: "pointer",
                background: mode === "serial" ? "#1e293b" : "transparent",
                color: mode === "serial" ? "#ffffff" : "#94a3b8",
              }}
            >
              Serial Plotter
            </button>
          </div>

          {mode === "pins" && (
            <button
              type="button"
              onClick={() => setShowPinPicker((v) => !v)}
              style={{
                padding: "3px 8px",
                fontSize: 10.5,
                fontWeight: 600,
                borderRadius: 4,
                border: `1px solid ${borderCol}`,
                background: showPinPicker ? "#1e293b" : "#0b111e",
                color: "#cbd5e1",
                cursor: "pointer",
              }}
            >
              Channels ({enabledPins.length})
            </button>
          )}
        </div>

        {/* Live Legend & Controls */}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {mode === "pins" &&
            enabledPins.slice(0, 6).map((pin, idx) => {
              const latest = pinBuffersRef.current.get(pin);
              const val = latest && latest.length > 0 ? latest[latest.length - 1] : undefined;
              return (
                <span
                  key={pin}
                  style={{
                    fontFamily: "Consolas, monospace",
                    fontVariantNumeric: "tabular-nums",
                    fontSize: 10,
                    color: TRACE_COLORS[idx % TRACE_COLORS.length],
                  }}
                >
                  {pin}
                  {isSimulating && hasBoard && val !== undefined ? `: ${val.toFixed(1)}V` : ""}
                </span>
              );
            })}

          {mode === "serial" &&
            serialSeries.slice(0, 5).map((series, idx) => {
              const pts = serialPointsRef.current;
              const lastPt = pts.length > 0 ? pts[pts.length - 1]?.values[series] : undefined;
              return (
                <span
                  key={series}
                  style={{
                    fontFamily: "Consolas, monospace",
                    fontVariantNumeric: "tabular-nums",
                    fontSize: 10,
                    color: TRACE_COLORS[idx % TRACE_COLORS.length],
                  }}
                >
                  {series}
                  {lastPt !== undefined ? `: ${lastPt}` : ""}
                </span>
              );
            })}

          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "3px 8px",
              fontSize: 10,
              fontWeight: 600,
              borderRadius: 4,
              border: `1px solid ${borderCol}`,
              background: isPaused ? "#334155" : "#0b111e",
              color: "#e2e8f0",
              cursor: "pointer",
            }}
          >
            {isPaused ? <Play size={10} /> : <Square size={10} />}
            {isPaused ? "Resume" : "Pause"}
          </button>

          <button
            type="button"
            onClick={handleClear}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "3px 8px",
              fontSize: 10,
              fontWeight: 600,
              borderRadius: 4,
              border: `1px solid ${borderCol}`,
              background: "#0b111e",
              color: "#e2e8f0",
              cursor: "pointer",
            }}
          >
            <RotateCcw size={10} />
            Clear
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "3px 8px",
              fontSize: 10,
              fontWeight: 600,
              borderRadius: 4,
              border: `1px solid ${borderCol}`,
              background: "#0b111e",
              color: "#e2e8f0",
              cursor: "pointer",
            }}
          >
            <Download size={10} />
            CSV
          </button>
        </div>
      </div>

      {/* Collapsible Per-Channel Toggle Bar */}
      {mode === "pins" && showPinPicker && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 4,
            padding: "6px 10px",
            background: "#0b111e",
            borderBottom: `1px solid ${borderCol}`,
            flexShrink: 0,
          }}
        >
          {ALL_SCOPE_PINS.map((pin) => {
            const active = enabledPins.includes(pin);
            return (
              <button
                key={pin}
                type="button"
                onClick={() => togglePin(pin)}
                style={{
                  padding: "2px 7px",
                  fontSize: 10,
                  fontFamily: "Consolas, monospace",
                  fontWeight: 600,
                  borderRadius: 4,
                  border: `1px solid ${active ? "#10B981" : borderCol}`,
                  background: active ? "rgba(16, 185, 129, 0.16)" : "#0f1626",
                  color: active ? "#34d399" : "#94a3b8",
                  cursor: "pointer",
                }}
              >
                {pin}
              </button>
            );
          })}
        </div>
      )}

      {/* Plot Canvas */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          position: "relative",
          minHeight: 80,
          background: CRT_BG,
          overflow: "hidden",
        }}
      >
        <canvas
          ref={canvasRef}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
          }}
        />

        {statusMessage && (
          <div
            data-testid="scope-empty-status"
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              pointerEvents: "none",
              padding: 16,
              textAlign: "center",
            }}
          >
            <div
              style={{
                padding: "8px 14px",
                background: "rgba(15, 22, 38, 0.92)",
                border: `1px solid ${borderCol}`,
                borderRadius: 4,
                color: "#cbd5e1",
                fontSize: 11,
                fontFamily: "Consolas, monospace",
              }}
            >
              {statusMessage}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OscilloscopeView;
