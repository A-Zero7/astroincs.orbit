import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Activity, Play, Square, RotateCcw, Download,
  ChevronUp, ChevronDown, Minus, Plus, Target
} from "lucide-react";
import { useTheme } from "../../core/theme/ThemeContext";

/* =========================================================================
   CATHODE-RAY OSCILLOSCOPE (CRO) – SERIAL PLOTTER
   Full bench-grade oscilloscope with 3 channels, per-channel vertical
   controls, horizontal/trigger deck, measurement cursors, and a
   10×8 etched graticule CRT screen with phosphor decay.
   ========================================================================= */

interface OscilloscopeViewProps {
  pinStates: Record<string, boolean>;
  pwmValues: Record<string, number>;
  isSimulating: boolean;
  isDark?: boolean;
}

const useThemeSafe = () => {
  try {
    return useTheme();
  } catch {
    return { isDark: false };
  }
};

// ─── Types & Constants ───────────────────────────────────────────────────

type TriggerMode = "AUTO" | "NORM" | "SINGLE";
type TriggerSlope = "RISING" | "FALLING";
type Coupling = "DC" | "AC" | "GND";
type CursorMode = "OFF" | "DV" | "DT" | "BOTH";
type MathMode = "OFF" | "ADD" | "SUB" | "XY";

interface ChannelConfig {
  enabled: boolean;
  source: string;
  voltsPerDiv: number;
  offset: number;         // vertical offset in divisions
  coupling: Coupling;
  inverted: boolean;
  color: string;
  label: string;
}

const VOLTS_PER_DIV_STEPS = [0.1, 0.2, 0.5, 1.0, 2.0, 5.0];
const TIME_PER_DIV_STEPS = [
  0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500,
]; // in ms
const PIN_SOURCES = [
  "D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7",
  "D8", "D9", "D10", "D11", "D12", "D13",
  "D9 PWM", "D10 PWM", "D11 PWM",
  "A0", "A1", "A2", "A3", "A4", "A5",
  "Serial",
];

const GRID_COLS = 10;
const GRID_ROWS = 8;

const CRT_BG = "#07110C";
const GRATICULE_COLOR = "rgba(16, 185, 129, 0.16)";
const GRATICULE_CENTER_COLOR = "rgba(16, 185, 129, 0.30)";
const CH_COLORS = ["#10B981", "#F59E0B", "#38BDF8"];

// ─── Helpers ─────────────────────────────────────────────────────────────

function sampleSignal(
  source: string,
  pinStates: Record<string, boolean>,
  pwmValues: Record<string, number>,
  now: number,
): number {
  const pin = source.replace(" PWM", "");
  if (source.startsWith("A")) {
    // Synthesize analog sine wave 0-5V
    const freq = 0.8 + parseInt(source.slice(1)) * 0.3;
    return 2.5 + 2.0 * Math.sin(now * freq / 200);
  }
  if (source.includes("PWM")) {
    const pwm = pwmValues[pin] ?? pwmValues[pin.replace("D", "")] ?? 128;
    const phase = (now / 4) % 255;
    return phase < pwm ? 5.0 : 0.0;
  }
  if (source === "Serial") {
    return 2.5 + 1.5 * Math.sin(now / 400) + 0.5 * Math.sin(now / 150);
  }
  // Digital pin
  const key = pin.startsWith("D") ? pin : `D${pin}`;
  const bare = key.replace("D", "");
  const high = Boolean(pinStates[key] || pinStates[bare]);
  return high ? 5.0 : 0.0;
}

function formatFreq(hz: number): string {
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  return `${hz.toFixed(1)} Hz`;
}

function formatTime(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)} us`;
  return `${ms.toFixed(2)} ms`;
}

// ─── CRO Component ──────────────────────────────────────────────────────

export const OscilloscopeView: React.FC<OscilloscopeViewProps> = ({
  pinStates,
  pwmValues,
  isSimulating,
  isDark: isDarkProp,
}) => {
  const themeContext = useThemeSafe();
  void (isDarkProp !== undefined ? isDarkProp : themeContext.isDark);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // ─── Sweep & Acquisition ──────────
  const [isRunning, setIsRunning] = useState(true);
  const [isSingleShot, setIsSingleShot] = useState(false);
  const singleCapturedRef = useRef(false);

  // ─── Channels ──────────
  const [channels, setChannels] = useState<[ChannelConfig, ChannelConfig, ChannelConfig]>([
    { enabled: true, source: "D13", voltsPerDiv: 1.0, offset: 0, coupling: "DC", inverted: false, color: CH_COLORS[0]!, label: "CH1" },
    { enabled: false, source: "D9 PWM", voltsPerDiv: 1.0, offset: 0, coupling: "DC", inverted: false, color: CH_COLORS[1]!, label: "CH2" },
    { enabled: false, source: "A0", voltsPerDiv: 1.0, offset: 0, coupling: "DC", inverted: false, color: CH_COLORS[2]!, label: "CH3" },
  ]);

  // ─── Horizontal ──────────
  const [timePerDivIdx, setTimePerDivIdx] = useState(7); // 20ms
  const [horizPos, setHorizPos] = useState(0); // pan in divisions

  // ─── Trigger ──────────
  const [triggerMode, setTriggerMode] = useState<TriggerMode>("AUTO");
  const [triggerSource, setTriggerSource] = useState(0); // CH index
  const [triggerSlope, setTriggerSlope] = useState<TriggerSlope>("RISING");
  const [triggerLevel, setTriggerLevel] = useState(2.5); // volts
  const [triggerState, setTriggerState] = useState<"TRIG'D" | "AUTO" | "WAIT" | "STOP">("AUTO");

  // ─── Display Options ──────────
  const [persist, setPersist] = useState(false);
  const [intensity, setIntensity] = useState(80);
  const [focusWidth, setFocusWidth] = useState(1.8);

  // ─── Cursors ──────────
  const [cursorMode, setCursorMode] = useState<CursorMode>("OFF");

  // ─── Math ──────────
  const [mathMode, setMathMode] = useState<MathMode>("OFF");

  // ─── Active Channel Tab (for vertical controls) ──────────
  const [activeChTab, setActiveChTab] = useState(0);

  // ─── Samples Buffer ──────────
  const samplesRef = useRef<[number[], number[], number[]]>([[], [], []]);
  const prevSamplesRef = useRef<[number[], number[], number[]]>([[], [], []]);

  // ─── Measurements ──────────
  const [measurements, setMeasurements] = useState({
    vpp: 0, vmax: 0, vmin: 0, vrms: 0, freq: 0, period: 0, duty: 0,
  });

  // Timebase value
  const timePerDiv = TIME_PER_DIV_STEPS[timePerDivIdx] ?? 20;

  // ─── Channel Updaters ──────────
  const updateChannel = useCallback((idx: number, patch: Partial<ChannelConfig>) => {
    setChannels(prev => {
      const next = [...prev] as [ChannelConfig, ChannelConfig, ChannelConfig];
      next[idx] = { ...next[idx]!, ...patch };
      return next;
    });
  }, []);

  // ─── Autoset ──────────
  const handleAutoset = useCallback(() => {
    // Auto-scale: enable CH1, set 1V/div, 20ms/div, trigger at 2.5V rising
    updateChannel(0, { enabled: true, voltsPerDiv: 1.0, offset: 0 });
    setTimePerDivIdx(7);
    setTriggerLevel(2.5);
    setTriggerSlope("RISING");
    setTriggerSource(0);
    setTriggerMode("AUTO");
    setHorizPos(0);
    setIsRunning(true);
    singleCapturedRef.current = false;
  }, [updateChannel]);

  // ─── Clear ──────────
  const handleClear = useCallback(() => {
    samplesRef.current = [[], [], []];
    prevSamplesRef.current = [[], [], []];
    singleCapturedRef.current = false;
  }, []);

  // ─── Export PNG ──────────
  const handleExportPNG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `cro-capture-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }, []);

  // ─── Export CSV ──────────
  const handleExportCSV = useCallback(() => {
    const [s1, s2, s3] = samplesRef.current;
    let csv = "Sample,CH1,CH2,CH3\n";
    const len = Math.max(s1.length, s2.length, s3.length);
    for (let i = 0; i < len; i++) {
      csv += `${i},${(s1[i] ?? 0).toFixed(4)},${(s2[i] ?? 0).toFixed(4)},${(s3[i] ?? 0).toFixed(4)}\n`;
    }
    const blob = new Blob([csv], { type: "text/csv" });
    const link = document.createElement("a");
    link.download = `cro-data-${Date.now()}.csv`;
    link.href = URL.createObjectURL(blob);
    link.click();
  }, []);

  // ─── Sampling ──────────
  useEffect(() => {
    if (!isRunning || !isSimulating) return;
    if (isSingleShot && singleCapturedRef.current) return;

    const interval = setInterval(() => {
      const now = Date.now();
      channels.forEach((ch, i) => {
        if (ch.enabled) {
          let val = sampleSignal(ch.source, pinStates, pwmValues, now);
          if (ch.coupling === "GND") val = 0;
          if (ch.inverted) val = 5.0 - val;
          samplesRef.current[i]!.push(val);
          if (samplesRef.current[i]!.length > 600) {
            samplesRef.current[i]!.shift();
          }
        }
      });

      // Trigger detection
      const trigCh = channels[triggerSource];
      if (trigCh?.enabled) {
        const buf = samplesRef.current[triggerSource]!;
        if (buf.length >= 2) {
          const last = buf[buf.length - 1]!;
          const prev = buf[buf.length - 2]!;
          const triggered = triggerSlope === "RISING"
            ? prev < triggerLevel && last >= triggerLevel
            : prev > triggerLevel && last <= triggerLevel;

          if (triggered) {
            setTriggerState("TRIG'D");
            if (isSingleShot) {
              singleCapturedRef.current = true;
              setIsRunning(false);
              setTriggerState("STOP");
            }
          } else if (triggerMode === "AUTO") {
            setTriggerState("AUTO");
          } else {
            setTriggerState("WAIT");
          }
        }
      }

      // Compute measurements from CH1
      const ch1Buf = samplesRef.current[0]!;
      if (ch1Buf.length > 10) {
        const vmax = Math.max(...ch1Buf.slice(-200));
        const vmin = Math.min(...ch1Buf.slice(-200));
        const vpp = vmax - vmin;
        const _mean = ch1Buf.slice(-200).reduce((a, b) => a + b, 0) / Math.min(ch1Buf.length, 200);
        void _mean;
        const rms = Math.sqrt(ch1Buf.slice(-200).reduce((a, b) => a + b * b, 0) / Math.min(ch1Buf.length, 200));

        // Estimate frequency from zero crossings
        let crossings = 0;
        const mid = (vmax + vmin) / 2;
        const recent = ch1Buf.slice(-200);
        for (let i = 1; i < recent.length; i++) {
          if ((recent[i - 1]! < mid && recent[i]! >= mid)) crossings++;
        }
        const samplePeriodMs = 16;
        const totalTimeMs = recent.length * samplePeriodMs;
        const freq = crossings > 0 ? (crossings / (totalTimeMs / 1000)) : 0;
        const period = freq > 0 ? 1000 / freq : 0;

        // Duty cycle
        const highCount = recent.filter(v => v > mid).length;
        const duty = (highCount / recent.length) * 100;

        setMeasurements({ vpp, vmax, vmin, vrms: rms, freq, period, duty });
      }
    }, 16);

    return () => clearInterval(interval);
  }, [isRunning, isSimulating, channels, triggerSource, triggerSlope, triggerLevel, triggerMode, isSingleShot, pinStates, pwmValues]);

  // ─── Canvas Rendering ──────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const render = () => {
      const container = containerRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        if (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height)) {
          canvas.width = Math.round(rect.width);
          canvas.height = Math.round(rect.height);
        }
      }

      const width = canvas.width;
      const height = canvas.height;

      // Background
      if (!persist) {
        ctx.fillStyle = CRT_BG;
        ctx.fillRect(0, 0, width, height);
      } else {
        // Phosphor decay
        ctx.fillStyle = "rgba(7, 17, 12, 0.08)";
        ctx.fillRect(0, 0, width, height);
      }

      const colStep = width / GRID_COLS;
      const rowStep = height / GRID_ROWS;

      // ─── Graticule Grid ──────────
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

      // Center crosshair axes (brighter)
      ctx.strokeStyle = GRATICULE_CENTER_COLOR;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, Math.round(height / 2) + 0.5);
      ctx.lineTo(width, Math.round(height / 2) + 0.5);
      ctx.moveTo(Math.round(width / 2) + 0.5, 0);
      ctx.lineTo(Math.round(width / 2) + 0.5, height);
      ctx.stroke();

      // Minor 0.2div ticks on center crosshairs
      ctx.strokeStyle = GRATICULE_CENTER_COLOR;
      ctx.lineWidth = 1;
      const tickLen = 4;
      // Horizontal axis minor ticks
      for (let i = 0; i < GRID_COLS * 5; i++) {
        const x = Math.round(i * colStep / 5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, height / 2 - tickLen);
        ctx.lineTo(x, height / 2 + tickLen);
        ctx.stroke();
      }
      // Vertical axis minor ticks
      for (let i = 0; i < GRID_ROWS * 5; i++) {
        const y = Math.round(i * rowStep / 5) + 0.5;
        ctx.beginPath();
        ctx.moveTo(width / 2 - tickLen, y);
        ctx.lineTo(width / 2 + tickLen, y);
        ctx.stroke();
      }

      // ─── Trigger Level Marker ──────────
      if (channels[triggerSource]?.enabled) {
        const trigCh = channels[triggerSource]!;
        const trigY = height / 2 - ((triggerLevel - 2.5) / trigCh.voltsPerDiv + trigCh.offset) * rowStep;
        ctx.strokeStyle = "#F59E0B";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(0, trigY);
        ctx.lineTo(width, trigY);
        ctx.stroke();
        ctx.setLineDash([]);

        // T arrow
        ctx.fillStyle = "#F59E0B";
        ctx.font = "bold 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("T", 4, trigY - 4);
      }

      // ─── Draw Waveform Traces ──────────
      const alpha = intensity / 100;
      channels.forEach((ch, chIdx) => {
        if (!ch.enabled) return;
        const samples = samplesRef.current[chIdx]!;
        if (samples.length < 2) return;

        const halfGridV = (GRID_ROWS / 2) * ch.voltsPerDiv;
        const centerV = 2.5; // 0-5V range centered at 2.5V

        ctx.lineWidth = focusWidth;
        ctx.strokeStyle = ch.color;
        ctx.globalAlpha = alpha;
        ctx.shadowBlur = 0;

        // Math mode
        if (mathMode === "XY" && chIdx === 1) {
          // X-Y mode: CH1 = X, CH2 = Y
          const xSamples = samplesRef.current[0]!;
          const ySamples = samples;
          const len = Math.min(xSamples.length, ySamples.length);
          if (len < 2) { ctx.globalAlpha = 1; return; }

          ctx.beginPath();
          for (let i = 0; i < len; i++) {
            const xVal = xSamples[i]!;
            const yVal = ySamples[i]!;
            const px = ((xVal - centerV + halfGridV) / (halfGridV * 2)) * width;
            const py = height - ((yVal - centerV + halfGridV) / (halfGridV * 2)) * height;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
          return;
        }

        // Normal or Math trace
        let traceData = samples;
        if (mathMode === "ADD" && chIdx === 0) {
          const s2 = samplesRef.current[1]!;
          traceData = samples.map((v, i) => v + (s2[i] ?? 0));
        } else if (mathMode === "SUB" && chIdx === 0) {
          const s2 = samplesRef.current[1]!;
          traceData = samples.map((v, i) => v - (s2[i] ?? 0));
        }

        ctx.beginPath();
        const horizOffsetPx = horizPos * colStep;
        const stepX = width / Math.min(traceData.length, 400);

        for (let i = 0; i < traceData.length; i++) {
          const v = traceData[i]!;
          const normalizedY = ((centerV - v) / ch.voltsPerDiv + ch.offset) / (GRID_ROWS / 2);
          const y = height / 2 + normalizedY * (height / 2);
          const x = i * stepX + horizOffsetPx;

          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      });

      // ─── Cursor Overlays ──────────
      if (cursorMode !== "OFF") {
        ctx.setLineDash([6, 3]);
        ctx.lineWidth = 1;

        if (cursorMode === "DV" || cursorMode === "BOTH") {
          ctx.strokeStyle = "rgba(245, 158, 11, 0.7)";
          const y1 = height * 0.3;
          const y2 = height * 0.7;
          ctx.beginPath();
          ctx.moveTo(0, y1); ctx.lineTo(width, y1);
          ctx.moveTo(0, y2); ctx.lineTo(width, y2);
          ctx.stroke();
        }

        if (cursorMode === "DT" || cursorMode === "BOTH") {
          ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
          const x1 = width * 0.3;
          const x2 = width * 0.7;
          ctx.beginPath();
          ctx.moveTo(x1, 0); ctx.lineTo(x1, height);
          ctx.moveTo(x2, 0); ctx.lineTo(x2, height);
          ctx.stroke();
        }

        ctx.setLineDash([]);
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [persist, intensity, focusWidth, channels, horizPos, triggerSource, triggerLevel, cursorMode, mathMode, timePerDiv]);

  // ─── ResizeObserver for canvas ──────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(() => {
      // canvas size updated in render loop
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // ─── Styles ──────────
  const bezelBg = "#18191B";
  const bezelBorder = "1px solid #2D3330";
  const deckBg = "#1E2022";
  const btnBase: React.CSSProperties = {
    background: "#252729",
    border: "1px solid #3B3E41",
    borderRadius: 4,
    color: "#D4D4D4",
    fontSize: 10,
    fontFamily: "'JetBrains Mono', ui-monospace, monospace",
    fontWeight: 600,
    padding: "3px 8px",
    cursor: "pointer",
    transition: "background 0.12s, border-color 0.12s",
    userSelect: "none" as const,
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
    textTransform: "uppercase" as const,
    fontFamily: "'JetBrains Mono', ui-monospace, monospace",
    marginBottom: 3,
    userSelect: "none" as const,
  };
  const selectStyle: React.CSSProperties = {
    background: "#252729",
    border: "1px solid #3B3E41",
    borderRadius: 4,
    color: "#D4D4D4",
    fontSize: 10,
    fontFamily: "'JetBrains Mono', ui-monospace, monospace",
    padding: "2px 4px",
    cursor: "pointer",
    outline: "none",
  };

  const ch = channels[activeChTab]!;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        width: "100%",
        background: bezelBg,
        color: "#D4D4D4",
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: 11,
        userSelect: "none",
        overflow: "hidden",
      }}
    >
      {/* ─── Top OSD Readout Bar ──────── */}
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
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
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
              background: triggerState === "TRIG'D" ? "#10B981" : triggerState === "STOP" ? "#EF4444" : "#374151",
              color: triggerState === "TRIG'D" ? "#021a0f" : "#E5E7EB",
            }}
          >
            {triggerState}
          </span>
          <span style={{ color: "#6B7280", fontSize: 10 }}>
            TIME/DIV: <span style={{ color: "#D4D4D4", fontVariantNumeric: "tabular-nums" }}>{timePerDiv >= 1 ? `${timePerDiv}ms` : `${timePerDiv * 1000}us`}</span>
          </span>
          <span style={{ color: "#6B7280", fontSize: 10 }}>
            SR: <span style={{ color: "#D4D4D4", fontVariantNumeric: "tabular-nums" }}>62.5 S/s</span>
          </span>
        </div>

        {/* Right OSD: Live measurements */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontVariantNumeric: "tabular-nums", fontSize: 10 }}>
          <span style={{ color: "#6B7280" }}>Vpp: <span style={{ color: "#10B981" }}>{measurements.vpp.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vmax: <span style={{ color: "#D4D4D4" }}>{measurements.vmax.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vmin: <span style={{ color: "#D4D4D4" }}>{measurements.vmin.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Vrms: <span style={{ color: "#D4D4D4" }}>{measurements.vrms.toFixed(2)}V</span></span>
          <span style={{ color: "#6B7280" }}>Freq: <span style={{ color: "#F59E0B" }}>{formatFreq(measurements.freq)}</span></span>
          <span style={{ color: "#6B7280" }}>Period: <span style={{ color: "#D4D4D4" }}>{formatTime(measurements.period)}</span></span>
          <span style={{ color: "#6B7280" }}>+Duty: <span style={{ color: "#D4D4D4" }}>{measurements.duty.toFixed(1)}%</span></span>
        </div>
      </div>

      {/* ─── Main Body: CRT Screen + Control Deck ──────── */}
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
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
            }}
          />

          {/* Bottom-left channel legend */}
          <div
            style={{
              position: "absolute",
              bottom: 6,
              left: 8,
              display: "flex",
              gap: 8,
              fontSize: 9,
              fontWeight: 600,
              pointerEvents: "none",
            }}
          >
            {channels.map((c, i) =>
              c.enabled ? (
                <span key={i} style={{ color: c.color, fontVariantNumeric: "tabular-nums" }}>
                  {c.label}: {c.voltsPerDiv}V/div {c.coupling}
                </span>
              ) : null,
            )}
          </div>
        </div>

        {/* ─── CRO Control Deck (Right Panel) ──────── */}
        <div
          style={{
            width: 280,
            minWidth: 260,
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
              flexWrap: "wrap",
              gap: 4,
              alignItems: "center",
            }}
          >
            <div style={labelStyle}>SWEEP & ACQUISITION</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, width: "100%" }}>
              <button
                type="button"
                style={isRunning ? btnActive : btnBase}
                onClick={() => {
                  setIsRunning(!isRunning);
                  if (!isRunning) {
                    singleCapturedRef.current = false;
                    setTriggerState("AUTO");
                  } else {
                    setTriggerState("STOP");
                  }
                }}
              >
                {isRunning ? <Square style={{ width: 10, height: 10 }} /> : <Play style={{ width: 10, height: 10 }} />}
                {isRunning ? "STOP" : "RUN"}
              </button>
              <button
                type="button"
                style={isSingleShot ? btnActive : btnBase}
                onClick={() => {
                  setIsSingleShot(!isSingleShot);
                  if (!isSingleShot) {
                    singleCapturedRef.current = false;
                    setIsRunning(true);
                  }
                }}
              >
                SINGLE
              </button>
              <button type="button" style={btnBase} onClick={handleAutoset}>
                <Target style={{ width: 10, height: 10 }} />
                AUTOSET
              </button>
              <button type="button" style={btnBase} onClick={handleClear}>
                <RotateCcw style={{ width: 10, height: 10 }} />
                CLEAR
              </button>
              <button type="button" style={btnBase} onClick={handleExportPNG}>
                <Download style={{ width: 10, height: 10 }} />
                PNG
              </button>
              <button type="button" style={btnBase} onClick={handleExportCSV}>
                <Download style={{ width: 10, height: 10 }} />
                CSV
              </button>
            </div>
          </div>

          {/* Scrollable Controls Area */}
          <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
            {/* Channel Tabs */}
            <div
              style={{
                display: "flex",
                borderBottom: "1px solid #2D3330",
              }}
            >
              {channels.map((c, i) => (
                <button
                  key={i}
                  type="button"
                  style={{
                    flex: 1,
                    padding: "5px 0",
                    fontSize: 10,
                    fontWeight: 700,
                    fontFamily: "'JetBrains Mono', monospace",
                    background: activeChTab === i ? c.color + "22" : "transparent",
                    borderBottom: activeChTab === i ? `2px solid ${c.color}` : "2px solid transparent",
                    color: c.enabled ? c.color : "#4B5563",
                    cursor: "pointer",
                    border: "none",
                    borderRight: i < 2 ? "1px solid #2D3330" : "none",
                    transition: "background 0.1s",
                  }}
                  onClick={() => setActiveChTab(i)}
                >
                  {c.label}
                  {c.enabled ? " ON" : " OFF"}
                </button>
              ))}
            </div>

            {/* Active Channel Vertical Controls */}
            <div style={{ padding: "6px 8px" }}>
              <div style={labelStyle}>CHANNEL {activeChTab + 1} - VERTICAL</div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 6 }}>
                <button
                  type="button"
                  style={ch.enabled ? btnActive : btnBase}
                  onClick={() => updateChannel(activeChTab, { enabled: !ch.enabled })}
                >
                  {ch.enabled ? "ON" : "OFF"}
                </button>

                <select
                  style={selectStyle}
                  value={ch.source}
                  onChange={(e) => updateChannel(activeChTab, { source: e.target.value })}
                >
                  {PIN_SOURCES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {/* Volts/Div */}
              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>VOLTS/DIV</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => {
                      const idx = VOLTS_PER_DIV_STEPS.indexOf(ch.voltsPerDiv);
                      if (idx > 0) updateChannel(activeChTab, { voltsPerDiv: VOLTS_PER_DIV_STEPS[idx - 1]! });
                    }}
                  >
                    <Minus style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 11, fontWeight: 700, color: ch.color, minWidth: 50, textAlign: "center" }}>
                    {ch.voltsPerDiv}V
                  </span>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => {
                      const idx = VOLTS_PER_DIV_STEPS.indexOf(ch.voltsPerDiv);
                      if (idx < VOLTS_PER_DIV_STEPS.length - 1) updateChannel(activeChTab, { voltsPerDiv: VOLTS_PER_DIV_STEPS[idx + 1]! });
                    }}
                  >
                    <Plus style={{ width: 10, height: 10 }} />
                  </button>
                </div>
              </div>

              {/* Vertical Position */}
              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>POSITION</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button type="button" style={btnBase} onClick={() => updateChannel(activeChTab, { offset: ch.offset + 0.5 })}>
                    <ChevronUp style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, minWidth: 36, textAlign: "center", color: "#D4D4D4" }}>
                    {ch.offset > 0 ? "+" : ""}{ch.offset.toFixed(1)}
                  </span>
                  <button type="button" style={btnBase} onClick={() => updateChannel(activeChTab, { offset: ch.offset - 0.5 })}>
                    <ChevronDown style={{ width: 10, height: 10 }} />
                  </button>
                  <button type="button" style={btnBase} onClick={() => updateChannel(activeChTab, { offset: 0 })}>
                    0V
                  </button>
                </div>
              </div>

              {/* Coupling, Invert */}
              <div style={{ display: "flex", gap: 4, marginBottom: 6, flexWrap: "wrap" }}>
                {(["DC", "AC", "GND"] as Coupling[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    style={ch.coupling === c ? btnActive : btnBase}
                    onClick={() => updateChannel(activeChTab, { coupling: c })}
                  >
                    {c}
                  </button>
                ))}
                <button
                  type="button"
                  style={ch.inverted ? btnActive : btnBase}
                  onClick={() => updateChannel(activeChTab, { inverted: !ch.inverted })}
                >
                  INV
                </button>
              </div>

              {/* Math / X-Y */}
              <div style={{ ...labelStyle, marginTop: 4 }}>MATH / X-Y</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 6 }}>
                {(["OFF", "ADD", "SUB", "XY"] as MathMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    style={mathMode === m ? btnActive : btnBase}
                    onClick={() => setMathMode(m)}
                  >
                    {m === "ADD" ? "CH1+CH2" : m === "SUB" ? "CH1-CH2" : m}
                  </button>
                ))}
              </div>
            </div>

            {/* ─── Horizontal Deck ──────── */}
            <div style={{ padding: "6px 8px", borderTop: "1px solid #2D3330" }}>
              <div style={labelStyle}>HORIZONTAL</div>

              {/* Time/Div */}
              <div style={{ marginBottom: 6 }}>
                <div style={{ ...labelStyle, marginBottom: 2 }}>TIME/DIV</div>
                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setTimePerDivIdx((prev) => Math.max(0, prev - 1))}
                  >
                    <Minus style={{ width: 10, height: 10 }} />
                  </button>
                  <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 11, fontWeight: 700, color: "#D4D4D4", minWidth: 60, textAlign: "center" }}>
                    {timePerDiv >= 1 ? `${timePerDiv}ms` : `${timePerDiv * 1000}us`}
                  </span>
                  <button
                    type="button"
                    style={btnBase}
                    onClick={() => setTimePerDivIdx((prev) => Math.min(TIME_PER_DIV_STEPS.length - 1, prev + 1))}
                  >
                    <Plus style={{ width: 10, height: 10 }} />
                  </button>
                </div>
              </div>

              {/* Horiz Pos */}
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ ...labelStyle, marginBottom: 0 }}>HORIZ POS</div>
                <button type="button" style={btnBase} onClick={() => setHorizPos((p) => p - 1)}>
                  &#9664;
                </button>
                <button type="button" style={btnBase} onClick={() => setHorizPos((p) => p + 1)}>
                  &#9654;
                </button>
                <button type="button" style={btnBase} onClick={() => setHorizPos(0)}>
                  Center
                </button>
              </div>
            </div>

            {/* ─── Trigger Deck ──────── */}
            <div style={{ padding: "6px 8px", borderTop: "1px solid #2D3330" }}>
              <div style={labelStyle}>TRIGGER</div>

              <div style={{ display: "flex", gap: 4, marginBottom: 4, flexWrap: "wrap" }}>
                {(["AUTO", "NORM", "SINGLE"] as TriggerMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    style={triggerMode === m ? btnActive : btnBase}
                    onClick={() => {
                      setTriggerMode(m);
                      if (m === "SINGLE") {
                        setIsSingleShot(true);
                        singleCapturedRef.current = false;
                        setIsRunning(true);
                      }
                    }}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 4, marginBottom: 4, alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>SOURCE</span>
                {channels.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    style={triggerSource === i ? { ...btnActive, background: c.color, color: "#021a0f" } : btnBase}
                    onClick={() => setTriggerSource(i)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div style={{ display: "flex", gap: 4, marginBottom: 4, alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>SLOPE</span>
                <button
                  type="button"
                  style={triggerSlope === "RISING" ? btnActive : btnBase}
                  onClick={() => setTriggerSlope("RISING")}
                >
                  Rising &#8599;
                </button>
                <button
                  type="button"
                  style={triggerSlope === "FALLING" ? btnActive : btnBase}
                  onClick={() => setTriggerSlope("FALLING")}
                >
                  Falling &#8600;
                </button>
              </div>

              <div style={{ display: "flex", gap: 4, alignItems: "center", marginBottom: 4 }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>LEVEL</span>
                <button type="button" style={btnBase} onClick={() => setTriggerLevel((l) => Math.max(0, l - 0.25))}>
                  <Minus style={{ width: 10, height: 10 }} />
                </button>
                <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, fontWeight: 700, color: "#F59E0B", minWidth: 40, textAlign: "center" }}>
                  {triggerLevel.toFixed(2)}V
                </span>
                <button type="button" style={btnBase} onClick={() => setTriggerLevel((l) => Math.min(5.0, l + 0.25))}>
                  <Plus style={{ width: 10, height: 10 }} />
                </button>
                <button type="button" style={btnBase} onClick={() => setTriggerLevel(2.5)}>
                  50%
                </button>
              </div>
            </div>

            {/* ─── Cursors & Display ──────── */}
            <div style={{ padding: "6px 8px", borderTop: "1px solid #2D3330" }}>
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
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 4 }}>
                <button type="button" style={persist ? btnActive : btnBase} onClick={() => setPersist(!persist)}>
                  PERSIST
                </button>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                <span style={{ ...labelStyle, marginBottom: 0, minWidth: 52 }}>INTENSITY</span>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                  style={{ width: 80, accentColor: "#10B981" }}
                />
                <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, color: "#D4D4D4" }}>{intensity}%</span>
              </div>

              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0, minWidth: 52 }}>FOCUS</span>
                <input
                  type="range"
                  min="10"
                  max="25"
                  value={Math.round(focusWidth * 10)}
                  onChange={(e) => setFocusWidth(Number(e.target.value) / 10)}
                  style={{ width: 80, accentColor: "#10B981" }}
                />
                <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 10, color: "#D4D4D4" }}>{focusWidth.toFixed(1)}px</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OscilloscopeView;
