import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import {
  Activity,
  Play,
  Square,
  RotateCcw,
  Download,
  ChevronUp,
  ChevronDown,
  Minus,
  Plus,
} from "lucide-react";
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
type Coupling = "DC" | "AC" | "GND";
type CursorMode = "OFF" | "DV" | "DT" | "BOTH";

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

const VOLTS_PER_DIV_STEPS = [0.2, 0.5, 1.0, 2.0, 5.0];
const TIME_PER_DIV_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500];

const GRID_COLS = 10;
const GRID_ROWS = 8;
const MAX_SAMPLES = 320;

const CRT_BG = "#07110C";
const GRATICULE_COLOR = "rgba(16, 185, 129, 0.16)";
const GRATICULE_CENTER_COLOR = "rgba(16, 185, 129, 0.30)";

function readRealPinVoltage(
  pin: string,
  pinStates: Record<string, boolean>,
  pwmValues: Record<string, number>,
  tickIndex: number
): number {
  const busSample = signalBus.getLatestSample(pin);
  if (busSample) {
    if (busSample.rawState === "PWM" && busSample.dutyCycle !== undefined) {
      const phase = (tickIndex % 20) / 20;
      return phase < busSample.dutyCycle / 100 ? 5.0 : 0.0;
    }
    return Math.max(0, Math.min(5, busSample.value));
  }

  const bare = pin.replace(/^D/i, "");
  const pwm = pwmValues[pin] ?? pwmValues[bare];
  if (pwm !== undefined && pwm > 0 && pwm < 255) {
    const phase = (tickIndex % 20) / 20;
    return phase < pwm / 255 ? 5.0 : 0.0;
  }

  const high = Boolean(pinStates[pin] ?? pinStates[bare]);
  return high ? 5.0 : 0.0;
}

interface SignalMetrics {
  vpp: number;
  vmax: number;
  vmin: number;
  vrms: number;
  freqHz: number;
  dutyPct: number;
}

function computeSignalMetrics(samples: number[], sampleIntervalSec: number): SignalMetrics {
  if (!samples.length) {
    return { vpp: 0, vmax: 0, vmin: 0, vrms: 0, freqHz: 0, dutyPct: 0 };
  }
  let vmax = samples[0]!;
  let vmin = samples[0]!;
  let sqSum = 0;
  let highCount = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]!;
    if (v > vmax) vmax = v;
    if (v < vmin) vmin = v;
    sqSum += v * v;
    if (v >= 2.5) highCount++;
  }
  const vpp = vmax - vmin;
  const vrms = Math.sqrt(sqSum / samples.length);
  const dutyPct = (highCount / samples.length) * 100;

  let freqHz = 0;
  if (vpp >= 0.4 && samples.length >= 4 && sampleIntervalSec > 0) {
    const mid = (vmax + vmin) / 2;
    const edges: number[] = [];
    for (let i = 1; i < samples.length; i++) {
      if (samples[i - 1]! < mid && samples[i]! >= mid) {
        edges.push(i);
      }
    }
    if (edges.length >= 2) {
      const spanSamples = edges[edges.length - 1]! - edges[0]!;
      const avgPeriodSec = (spanSamples / (edges.length - 1)) * sampleIntervalSec;
      if (avgPeriodSec > 0) {
        freqHz = 1 / avgPeriodSec;
      }
    }
  }

  return { vpp, vmax, vmin, vrms, freqHz, dutyPct };
}

function formatFreq(hz: number): string {
  if (hz <= 0) return "--";
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)}kHz`;
  return `${hz.toFixed(1)}Hz`;
}

function formatPeriod(hz: number): string {
  if (hz <= 0) return "--";
  const ms = 1000 / hz;
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${ms.toFixed(1)}ms`;
}

export const OscilloscopeView: React.FC<OscilloscopeViewProps> = ({
  pinStates,
  pwmValues,
  isSimulating,
  hasBoard = false,
  wiredPins = [],
  activeSketchPins = [],
}) => {
  const [mode, setMode] = useState<ScopeMode>("pins");
  const [isPaused, setIsPaused] = useState(false);
  const [isHwConnected, setIsHwConnected] = useState(() => webSerialHardware.isConnected());

  // Real signal channel selection (wired + sketch + manual overrides)
  const [manualPins, setManualPins] = useState<Record<string, boolean>>({});
  const [selectedMetricPin, setSelectedMetricPin] = useState<string | null>(null);

  // Classic CRO vertical & horizontal display controls
  const [voltsPerDivIdx, setVoltsPerDivIdx] = useState(2); // 1.0 V/div
  const [vertOffsetDiv, setVertOffsetDiv] = useState(0);
  const [coupling, setCoupling] = useState<Coupling>("DC");
  const [inverted, setInverted] = useState(false);
  const [timePerDivIdx, setTimePerDivIdx] = useState(3); // 10ms/div
  const [horizOffsetDiv, setHorizOffsetDiv] = useState(0);
  const [cursorMode, setCursorMode] = useState<CursorMode>("OFF");
  const [intensity, setIntensity] = useState(90);
  const [focusWidth, setFocusWidth] = useState(1.7);

  const voltsPerDiv = VOLTS_PER_DIV_STEPS[voltsPerDivIdx] ?? 1.0;
  const timePerDiv = TIME_PER_DIV_STEPS[timePerDivIdx] ?? 10;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Real sample buffers
  const pinBuffersRef = useRef<Map<string, number[]>>(new Map());
  const sampleCounterRef = useRef(0);
  const [metricsTick, setMetricsTick] = useState(0);

  const [serialSeries, setSerialSeries] = useState<string[]>(() => signalBus.getSerialSeriesNames());
  const serialPointsRef = useRef(signalBus.getSerialPlotPoints());

  useEffect(() => {
    return webSerialHardware.subscribe((state) => {
      setIsHwConnected(state.isConnected);
    });
  }, []);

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
      setMetricsTick((t) => t + 1);
    }
  }, [hasBoard, isSimulating]);

  // Capture live real pin samples every 25ms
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
      if (idx % 4 === 0) {
        setMetricsTick((t) => t + 1);
      }
    };

    captureSample();
    const timer = setInterval(captureSample, 25);
    return () => clearInterval(timer);
  }, [mode, hasBoard, isSimulating, isPaused, enabledPins, pinStates, pwmValues]);

  // Subscribe to real Serial Plotter stream
  useEffect(() => {
    setSerialSeries(signalBus.getSerialSeriesNames());
    serialPointsRef.current = signalBus.getSerialPlotPoints();

    const unsub = signalBus.subscribeSerial(() => {
      if (isPaused) return;
      serialPointsRef.current = signalBus.getSerialPlotPoints();
      setSerialSeries(signalBus.getSerialSeriesNames());
      setMetricsTick((t) => t + 1);
    });
    return unsub;
  }, [isPaused]);

  const handleClear = useCallback(() => {
    pinBuffersRef.current.clear();
    sampleCounterRef.current = 0;
    signalBus.clearSerialPlotter();
    serialPointsRef.current = [];
    setSerialSeries([]);
    setMetricsTick((t) => t + 1);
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

  const handleExportPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.download = `orbit-cro-${Date.now()}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  }, []);

  const togglePin = useCallback(
    (pin: string) => {
      setManualPins((prev) => {
        const currentlyEnabled = enabledPins.includes(pin);
        return { ...prev, [pin]: !currentlyEnabled };
      });
    },
    [enabledPins]
  );

  const isPinScopeInactive = mode === "pins" && (!hasBoard || !isSimulating);
  const isSerialPlotterInactive =
    mode === "serial" && !isSimulating && !isHwConnected && serialPointsRef.current.length === 0;

  const statusMessage = useMemo(() => {
    if (!hasBoard && !(mode === "serial" && isHwConnected)) {
      return "Place an Astronics Alpha and start simulation to capture live signals";
    }
    if (mode === "pins" && !isSimulating) {
      return "No simulation running";
    }
    if (mode === "pins" && isSimulating && enabledPins.length === 0) {
      return "No active or wired pins selected. Enable a pin channel on the right deck.";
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

  const primaryPin =
    selectedMetricPin && enabledPins.includes(selectedMetricPin)
      ? selectedMetricPin
      : enabledPins[0];

  const metrics = useMemo(() => {
    void metricsTick;
    if (mode === "pins" && !isPinScopeInactive && primaryPin) {
      const buf = pinBuffersRef.current.get(primaryPin) ?? [];
      return computeSignalMetrics(buf, 0.025);
    }
    return { vpp: 0, vmax: 0, vmin: 0, vrms: 0, freqHz: 0, dutyPct: 0 };
  }, [metricsTick, mode, isPinScopeInactive, primaryPin]);

  const croStatusBadge = useMemo(() => {
    if (isPaused) return { text: "STOP", bg: "#EF4444", fg: "#FFFFFF" };
    if (mode === "pins" && hasBoard && isSimulating && enabledPins.length > 0) {
      return { text: "TRIG'D", bg: "#10B981", fg: "#021a0f" };
    }
    if (mode === "serial" && (isSimulating || isHwConnected) && serialSeries.length > 0) {
      return { text: "TRIG'D", bg: "#10B981", fg: "#021a0f" };
    }
    return { text: "WAIT", bg: "#374151", fg: "#E5E7EB" };
  }, [isPaused, mode, hasBoard, isSimulating, enabledPins.length, isHwConnected, serialSeries.length]);

  // CRT Phosphor Graticule & Waveform Render Loop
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

      // Dark green-tinted CRO CRT backdrop
      ctx.fillStyle = CRT_BG;
      ctx.fillRect(0, 0, width, height);

      const colStep = width / GRID_COLS;
      const rowStep = height / GRID_ROWS;
      ctx.lineWidth = 1;
      ctx.strokeStyle = GRATICULE_COLOR;

      // Vertical divisions
      for (let i = 0; i <= GRID_COLS; i++) {
        const x = Math.round(i * colStep) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }

      // Horizontal divisions
      for (let i = 0; i <= GRID_ROWS; i++) {
        const y = Math.round(i * rowStep) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Center crosshair axes + minor 0.2div ticks
      ctx.strokeStyle = GRATICULE_CENTER_COLOR;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(height / 2) + 0.5);
      ctx.lineTo(width, Math.round(height / 2) + 0.5);
      ctx.moveTo(Math.round(width / 2) + 0.5, 0);
      ctx.lineTo(Math.round(width / 2) + 0.5, height);
      ctx.stroke();

      const tickLen = 4;
      for (let i = 0; i < GRID_COLS * 5; i++) {
        const x = Math.round((i * colStep) / 5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, height / 2 - tickLen);
        ctx.lineTo(x, height / 2 + tickLen);
        ctx.stroke();
      }
      for (let i = 0; i < GRID_ROWS * 5; i++) {
        const y = Math.round((i * rowStep) / 5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(width / 2 - tickLen, y);
        ctx.lineTo(width / 2 + tickLen, y);
        ctx.stroke();
      }

      const alpha = intensity / 100;
      ctx.lineWidth = focusWidth;

      if (mode === "pins" && !isPinScopeInactive) {
        const zoomFactor = 10 / timePerDiv;
        const centerV = 2.5;
        const horizPx = horizOffsetDiv * colStep;

        enabledPins.forEach((pin, idx) => {
          const samples = pinBuffersRef.current.get(pin);
          if (!samples || samples.length < 2) return;

          const color = TRACE_COLORS[idx % TRACE_COLORS.length]!;
          ctx.strokeStyle = color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();

          let acMean = 0;
          if (coupling === "AC") {
            acMean = samples.reduce((acc, v) => acc + v, 0) / samples.length;
          }

          const effectiveLen = samples.length;
          const visibleCount = Math.max(10, Math.min(effectiveLen, Math.round(MAX_SAMPLES / Math.max(0.25, zoomFactor))));
          const startIdx = Math.max(0, effectiveLen - visibleCount);
          const stepX = width / Math.max(1, visibleCount - 1);

          for (let i = startIdx; i < effectiveLen; i++) {
            let v = samples[i]!;
            if (coupling === "GND") {
              v = centerV;
            } else if (coupling === "AC") {
              v = centerV + (v - acMean);
            }
            if (inverted) {
              v = centerV * 2 - v;
            }
            const normalizedY = ((centerV - v) / voltsPerDiv - vertOffsetDiv) / (GRID_ROWS / 2);
            const y = height / 2 + normalizedY * (height / 2);
            const x = (i - startIdx) * stepX + horizPx;
            if (i === startIdx) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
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
          const padY = 14;
          const plotH = Math.max(20, height - padY * 2);

          ctx.fillStyle = "rgba(16, 185, 129, 0.7)";
          ctx.font = "10px 'JetBrains Mono', Consolas, monospace";
          ctx.fillText(maxVal.toFixed(1), 6, padY + 8);
          ctx.fillText(minVal.toFixed(1), 6, height - padY);

          const horizPx = horizOffsetDiv * colStep;
          serialSeries.forEach((series, idx) => {
            const color = TRACE_COLORS[idx % TRACE_COLORS.length]!;
            ctx.strokeStyle = color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            let started = false;
            const stepX = width / Math.max(1, pts.length - 1);
            for (let i = 0; i < pts.length; i++) {
              const val = pts[i]!.values[series];
              if (val === undefined) continue;
              const x = i * stepX + horizPx;
              const y = padY + plotH - ((val - minVal) / span) * plotH - vertOffsetDiv * rowStep;
              if (!started) {
                ctx.moveTo(x, y);
                started = true;
              } else {
                ctx.lineTo(x, y);
              }
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
          });
        }
      }

      // Measurement cursors
      if (cursorMode !== "OFF") {
        ctx.setLineDash([6, 3]);
        ctx.lineWidth = 1;

        if (cursorMode === "DV" || cursorMode === "BOTH") {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.75)";
          const y1 = height * 0.25;
          const y2 = height * 0.75;
          ctx.beginPath();
          ctx.moveTo(0, y1);
          ctx.lineTo(width, y1);
          ctx.moveTo(0, y2);
          ctx.lineTo(width, y2);
          ctx.stroke();
        }
        if (cursorMode === "DT" || cursorMode === "BOTH") {
          ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
          const x1 = width * 0.3;
          const x2 = width * 0.7;
          ctx.beginPath();
          ctx.moveTo(x1, 0);
          ctx.lineTo(x1, height);
          ctx.moveTo(x2, 0);
          ctx.lineTo(x2, height);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [
    mode,
    isPinScopeInactive,
    isSerialPlotterInactive,
    enabledPins,
    serialSeries,
    voltsPerDiv,
    vertOffsetDiv,
    coupling,
    inverted,
    timePerDiv,
    horizOffsetDiv,
    cursorMode,
    intensity,
    focusWidth,
  ]);

  const bezelBg = "#18191B";
  const bezelBorder = "1px solid #2D3330";
  const deckBg = "#1E2022";

  const btnBase: React.CSSProperties = {
    background: "#252729",
    border: "1px solid #3B3E41",
    borderRadius: 4,
    color: "#D4D4D4",
    fontSize: 10,
    fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace",
    fontWeight: 600,
    padding: "3px 8px",
    cursor: "pointer",
    transition: "background 0.12s, border-color 0.12s",
    userSelect: "none",
    lineHeight: "16px",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  };
  const btnActive: React.CSSProperties = {
    ...btnBase,
    background: "#10B981",
    borderColor: "#059669",
    color: "#021a0f",
  };
  const labelStyle: React.CSSProperties = {
    fontSize: 9,
    fontWeight: 700,
    letterSpacing: "0.08em",
    color: "#6B7280",
    textTransform: "uppercase",
    fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace",
    marginBottom: 3,
    userSelect: "none",
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
        background: bezelBg,
        color: "#D4D4D4",
        fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace",
        fontSize: 11,
        userSelect: "none",
        overflow: "hidden",
      }}
    >
      {/* Top OSD Readout Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "4px 10px",
          background: "#121314",
          borderBottom: bezelBorder,
          gap: 12,
          flexShrink: 0,
          minHeight: 28,
          overflowX: "auto",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <Activity style={{ width: 13, height: 13, color: "#10B981" }} />
            <span style={{ fontWeight: 800, letterSpacing: "0.08em", fontSize: 11, color: "#E5E7EB" }}>
              CRO
            </span>
          </div>
          <span
            style={{
              padding: "1px 6px",
              borderRadius: 3,
              fontSize: 9,
              fontWeight: 700,
              background: croStatusBadge.bg,
              color: croStatusBadge.fg,
            }}
          >
            {croStatusBadge.text}
          </span>
          <span style={{ color: "#6B7280", fontSize: 10 }}>
            TIME/DIV: <span style={{ color: "#D4D4D4", fontVariantNumeric: "tabular-nums" }}>{timePerDiv}ms</span>
          </span>
          <span style={{ color: "#6B7280", fontSize: 10 }}>
            SR: <span style={{ color: "#D4D4D4", fontVariantNumeric: "tabular-nums" }}>40 S/s</span>
          </span>
        </div>

        {/* Right OSD: Live computed measurements */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, fontVariantNumeric: "tabular-nums", fontSize: 10, flexShrink: 0 }}>
          <span style={{ color: "#6B7280" }}>Vpp: <span style={{ color: "#10B981" }}>{metrics.vpp.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vmax: <span style={{ color: "#D4D4D4" }}>{metrics.vmax.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vmin: <span style={{ color: "#D4D4D4" }}>{metrics.vmin.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vrms: <span style={{ color: "#D4D4D4" }}>{metrics.vrms.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Freq: <span style={{ color: "#F59E0B" }}>{formatFreq(metrics.freqHz)}</span></span>
          <span style={{ color: "#6B7280" }}>Period: <span style={{ color: "#D4D4D4" }}>{formatPeriod(metrics.freqHz)}</span></span>
          <span style={{ color: "#6B7280" }}>+Duty: <span style={{ color: "#D4D4D4" }}>{metrics.dutyPct.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* Main Body: CRT Screen + Control Deck */}
      <div style={{ flex: 1, display: "flex", minHeight: 0, overflow: "hidden" }}>
        {/* CRT Phosphor Screen */}
        <div
          ref={containerRef}
          style={{
            flex: 1,
            position: "relative",
            background: CRT_BG,
            border: bezelBorder,
            margin: 4,
            borderRadius: 4,
            overflow: "hidden",
            minWidth: 200,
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

          {/* Bottom-left live channel legend */}
          <div
            style={{
              position: "absolute",
              bottom: 6,
              left: 8,
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              fontSize: 9.5,
              fontWeight: 600,
              pointerEvents: "none",
            }}
          >
            {mode === "pins" &&
              enabledPins.slice(0, 6).map((pin, idx) => (
                <span
                  key={pin}
                  style={{ color: TRACE_COLORS[idx % TRACE_COLORS.length], fontVariantNumeric: "tabular-nums" }}
                >
                  {pin}: {voltsPerDiv}V/div {coupling}
                </span>
              ))}
            {mode === "serial" &&
              serialSeries.slice(0, 5).map((series, idx) => {
                const pts = serialPointsRef.current;
                const lastPt = pts.length > 0 ? pts[pts.length - 1]?.values[series] : undefined;
                return (
                  <span
                    key={series}
                    style={{ color: TRACE_COLORS[idx % TRACE_COLORS.length], fontVariantNumeric: "tabular-nums" }}
                  >
                    {series}{lastPt !== undefined ? `: ${lastPt}` : ""}
                  </span>
                );
              })}
          </div>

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
                  padding: "7px 12px",
                  background: "rgba(18, 19, 20, 0.9)",
                  border: bezelBorder,
                  borderRadius: 4,
                  color: "#A7F3D0",
                  fontSize: 10.5,
                }}
              >
                {statusMessage}
              </div>
            </div>
          )}
        </div>

        {/* Classic CRO Right Control Deck */}
        <div
          style={{
            width: 280,
            minWidth: 256,
            maxWidth: 320,
            background: deckBg,
            borderLeft: bezelBorder,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            flexShrink: 0,
          }}
        >
          {/* Sweep & Acquisition Row */}
          <div
            style={{
              padding: "6px 8px",
              borderBottom: "1px solid #2D3330",
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <div style={labelStyle}>SWEEP &amp; ACQUISITION</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              <button
                type="button"
                style={!isPaused ? btnActive : btnBase}
                onClick={() => setIsPaused((p) => !p)}
              >
                {isPaused ? <Play style={{ width: 10, height: 10 }} /> : <Square style={{ width: 10, height: 10 }} />}
                {isPaused ? "RESUME" : "PAUSE"}
              </button>
              <button type="button" style={btnBase} onClick={handleClear}>
                <RotateCcw style={{ width: 10, height: 10 }} />
                CLEAR
              </button>
              <button type="button" style={btnBase} onClick={handleExportPng}>
                <Download style={{ width: 10, height: 10 }} />
                PNG
              </button>
              <button type="button" style={btnBase} onClick={handleExportCsv}>
                <Download style={{ width: 10, height: 10 }} />
                CSV
              </button>
            </div>
          </div>

          {/* Scrollable Deck Area */}
          <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
            {/* Source Mode Selector */}
            <div style={{ padding: "6px 8px", borderBottom: "1px solid #2D3330" }}>
              <div style={labelStyle}>INPUT SOURCE MODE</div>
              <div style={{ display: "flex", gap: 4 }}>
                <button
                  type="button"
                  style={mode === "pins" ? btnActive : { ...btnBase, flex: 1, justifyContent: "center" }}
                  onClick={() => setMode("pins")}
                >
                  PIN SCOPE
                </button>
                <button
                  type="button"
                  style={mode === "serial" ? btnActive : { ...btnBase, flex: 1, justifyContent: "center" }}
                  onClick={() => setMode("serial")}
                >
                  SERIAL PLOTTER
                </button>
              </div>
            </div>

            {/* Pin Channels Selector */}
            {mode === "pins" && (
              <div style={{ padding: "6px 8px", borderBottom: "1px solid #2D3330" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <span style={{ ...labelStyle, marginBottom: 0 }}>PIN CHANNELS ({enabledPins.length})</span>
                  {primaryPin && (
                    <span style={{ fontSize: 9.5, color: "#10B981", fontWeight: 700 }}>
                      OSD: {primaryPin}
                    </span>
                  )}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
                  {ALL_SCOPE_PINS.map((pin) => {
                    const active = enabledPins.includes(pin);
                    const isPrimary = pin === primaryPin;
                    return (
                      <button
                        key={pin}
                        type="button"
                        onClick={() => {
                          togglePin(pin);
                          if (!active) setSelectedMetricPin(pin);
                        }}
                        style={{
                          padding: "2px 6px",
                          fontSize: 9.5,
                          fontWeight: 700,
                          borderRadius: 3,
                          cursor: "pointer",
                          border: active
                            ? isPrimary
                              ? "1px solid #10B981"
                              : "1px solid #059669"
                            : "1px solid #3B3E41",
                          background: active ? "rgba(16, 185, 129, 0.2)" : "#252729",
                          color: active ? "#6EE7B7" : "#9CA3AF",
                        }}
                      >
                        {pin}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Vertical Deck */}
            <div style={{ padding: "6px 8px", borderBottom: "1px solid #2D3330" }}>
              <div style={labelStyle}>VERTICAL</div>

              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>VOLTS/DIV</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setVoltsPerDivIdx((i) => Math.max(0, i - 1))}
                  >
                    <Minus style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 11, fontWeight: 700, color: "#10B981", minWidth: 48, textAlign: "center" }}>
                    {voltsPerDiv}V
                  </span>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setVoltsPerDivIdx((i) => Math.min(VOLTS_PER_DIV_STEPS.length - 1, i + 1))}
                  >
                    <Plus style={{ width: 10, height: 10 }} />
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>POSITION</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button type="button" style={btnBase} onClick={() => setVertOffsetDiv((o) => o + 0.5)}>
                    <ChevronUp style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, minWidth: 36, textAlign: "center", color: "#D4D4D4" }}>
                    {vertOffsetDiv > 0 ? "+" : ""}
                    {vertOffsetDiv.toFixed(1)}
                  </span>
                  <button type="button" style={btnBase} onClick={() => setVertOffsetDiv((o) => o - 0.5)}>
                    <ChevronDown style={{ width: 10, height: 10 }} />
                  </button>
                  <button type="button" style={btnBase} onClick={() => setVertOffsetDiv(0)}>
                    0V
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {(["DC", "AC", "GND"] as Coupling[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={coupling === c ? btnActive : btnBase}
                    onClick={() => setCoupling(c)}
                  >
                    {c}
                  </button>
                ))}
                <button
                  type="button"
                  style={inverted ? btnActive : btnBase}
                  onClick={() => setInverted((inv) => !inv)}
                >
                  INV
                </button>
              </div>
            </div>

            {/* Horizontal Deck */}
            <div style={{ padding: "6px 8px", borderBottom: "1px solid #2D3330" }}>
              <div style={labelStyle}>HORIZONTAL</div>

              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>TIME/DIV</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setTimePerDivIdx((i) => Math.max(0, i - 1))}
                  >
                    <Minus style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 11, fontWeight: 700, color: "#D4D4D4", minWidth: 54, textAlign: "center" }}>
                    {timePerDiv}ms
                  </span>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setTimePerDivIdx((i) => Math.min(TIME_PER_DIV_STEPS.length - 1, i + 1))}
                  >
                    <Plus style={{ width: 10, height: 10 }} />
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>HORIZ POS</span>
                <button type="button" style={btnBase} onClick={() => setHorizOffsetDiv((p) => p - 0.5)}>
                  &#9664;
                </button>
                <button type="button" style={btnBase} onClick={() => setHorizOffsetDiv((p) => p + 0.5)}>
                  &#9654;
                </button>
                <button type="button" style={btnBase} onClick={() => setHorizOffsetDiv(0)}>
                  Center
                </button>
              </div>
            </div>

            {/* Cursors & Display Deck */}
            <div style={{ padding: "6px 8px" }}>
              <div style={labelStyle}>CURSORS</div>
              <div style={{ display: "flex", gap: 4, marginBottom: 6, flexWrap: "wrap" }}>
                {(["OFF", "DV", "DT", "BOTH"] as CursorMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    style={cursorMode === m ? btnActive : btnBase}
                    onClick={() => setCursorMode(m)}
                  >
                    {m === "DV" ? "\u0394V" : m === "DT" ? "\u0394T" : m}
                  </button>
                ))}
              </div>

              <div style={labelStyle}>DISPLAY</div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                <span style={{ ...labelStyle, marginBottom: 0, minWidth: 52 }}>INTENSITY</span>
                <input
                  type="range"
                  min="25"
                  max="100"
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                  style={{ width: 84, accentColor: "#10B981" }}
                />
                <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, color: "#D4D4D4" }}>
                  {intensity}%
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0, minWidth: 52 }}>FOCUS</span>
                <input
                  type="range"
                  min="10"
                  max="25"
                  value={Math.round(focusWidth * 10)}
                  onChange={(e) => setFocusWidth(Number(e.target.value) / 10)}
                  style={{ width: 84, accentColor: "#10B981" }}
                />
                <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, color: "#D4D4D4" }}>
                  {focusWidth.toFixed(1)}px
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OscilloscopeView;
