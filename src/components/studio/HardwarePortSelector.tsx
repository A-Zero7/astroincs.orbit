import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, Check, Usb, Upload, Unplug, RefreshCw, AlertTriangle } from "lucide-react";
import {
  webSerialHardware,
  type DetectedBoardInfo,
  type FlashProtocol,
  type HardwareFlashStatus
} from "../../core/hardware/webSerialHardware";

interface HardwarePortSelectorProps {
  isDark: boolean;
  onFlashCode?: (() => void) | undefined;
  onShowNotification?: ((message: string) => void) | undefined;
}

const DEFAULT_BOARD = "Astronics Alpha";

const PRESET_BOARDS: { company: string; model: string; mcu: string; baudRate: number; protocol: FlashProtocol }[] = [
  { company: "Astronics", model: "Astronics Alpha", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Uno R3", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Nano", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Mega 2560", mcu: "ATmega2560 @ 16MHz", baudRate: 115200, protocol: "stk500v2" },
  { company: "Raspberry Pi", model: "Raspberry Pi Pico", mcu: "RP2040 Dual ARM", baudRate: 115200, protocol: "uf2" },
  { company: "Espressif", model: "ESP32-S3 Dev Module", mcu: "Xtensa LX7 Dual Core", baudRate: 921600, protocol: "esptool" },
];

const getDisplayBoardTitle = (boardInfo: DetectedBoardInfo | null) => {
  if (!boardInfo) return DEFAULT_BOARD;
  const company = (boardInfo.company || "").trim();
  const model = (boardInfo.model || "").trim();
  if (!company) return model || DEFAULT_BOARD;
  if (!model) return company;
  if (model.toLowerCase().startsWith(company.toLowerCase())) return model;
  return `${company} ${model}`;
};

export const HardwarePortSelector: React.FC<HardwarePortSelectorProps> = ({
  isDark,
  onFlashCode,
  onShowNotification,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [unsupportedReason, setUnsupportedReason] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [board, setBoard] = useState<DetectedBoardInfo | null>(null);
  const [flashStatus, setFlashStatus] = useState<HardwareFlashStatus>({
    status: "idle",
    progress: 0,
    message: "Ready",
  });
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = webSerialHardware.subscribe((state) => {
      setIsSupported(state.isSupported);
      setUnsupportedReason(state.unsupportedReason);
      setIsConnected(state.isConnected);
      setBoard(state.board);
      setFlashStatus(state.flashStatus);
    });
    return unsubscribe;
  }, []);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen]);

  const handleConnectPort = async () => {
    try {
      const connected = await webSerialHardware.requestAndConnect();
      if (connected) {
        onShowNotification?.(`Connected to ${getDisplayBoardTitle(connected)} (${connected.portLabel})`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to select port";
      onShowNotification?.(`Connection error: ${msg}`);
    }
  };

  const handleDisconnect = async () => {
    await webSerialHardware.disconnect();
    onShowNotification?.("Hardware board disconnected.");
  };

  const handleUpload = () => {
    setIsOpen(false);
    if (onFlashCode) onFlashCode();
    else window.dispatchEvent(new CustomEvent("astronia:flash-hardware"));
  };

  const handleSelectPreset = (preset: (typeof PRESET_BOARDS)[0]) => {
    const updated: DetectedBoardInfo = {
      company: preset.company,
      model: preset.model,
      mcu: preset.mcu,
      portLabel: board?.portLabel || "COM3",
      baudRate: preset.baudRate,
      protocol: preset.protocol,
    };
    webSerialHardware.setBoardOverride(updated);
    onShowNotification?.(`Target board set to ${preset.model}`);
  };

  const boardTitle = getDisplayBoardTitle(board);
  const portLabel = board?.portLabel || "COM3";
  const mcu = board?.mcu || "ATmega328P @ 16MHz";
  const baud = board?.baudRate || 115200;
  const activeModel = board?.model || DEFAULT_BOARD;

  const isFlashing =
    flashStatus.status === "flashing" ||
    flashStatus.status === "syncing" ||
    flashStatus.status === "connecting";
  const isError = flashStatus.status === "error";
  const showProgress = flashStatus.status !== "idle";

  // Theme tokens
  const t = isDark
    ? {
        panel: "bg-[#0b0b0c] border-white/10 text-white",
        label: "text-neutral-400",
        card: "bg-[#151516] border-white/10",
        cardHover: "hover:bg-[#1d1d1f] hover:border-white/20",
        cardActive: "bg-[#1f2a24] border-emerald-400/60",
        sub: "text-neutral-400",
        ghost: "text-neutral-300 hover:bg-white/8",
        danger: "text-rose-300 hover:bg-rose-500/10",
        trigger: "bg-[#121212] border-white/12 text-neutral-200 hover:bg-[#1c1c1c]",
        triggerOn: "bg-[#0f1f18] border-emerald-400/40 text-emerald-100 hover:bg-[#13291f]",
      }
    : {
        panel: "bg-[#fffaf3] border-[#cfbea9] text-[#2d1d14]",
        label: "text-[#8a6f5a]",
        card: "bg-[#f6eee2] border-[#dccdb8]",
        cardHover: "hover:bg-[#efe4d3] hover:border-[#bfa88d]",
        cardActive: "bg-[#e3f3e8] border-emerald-600/60",
        sub: "text-[#7a6452]",
        ghost: "text-[#5d4636] hover:bg-[#2d1d14]/8",
        danger: "text-rose-700 hover:bg-rose-500/10",
        trigger: "bg-[#f3ede4] border-[#cfbea9] text-[#2d1d14] hover:bg-[#eae1d5]",
        triggerOn: "bg-[#e2f2e8] border-emerald-600/40 text-emerald-900 hover:bg-[#d5ebdd]",
      };

  const primaryLabel = isFlashing
    ? `Uploading… ${flashStatus.progress}%`
    : isConnected
    ? "Upload to board"
    : "Connect board";

  const primaryAction = isConnected ? handleUpload : handleConnectPort;

  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      {/* ── Trigger ── */}
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        aria-label="Hardware board and port"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={`${boardTitle} (${portLabel})`}
        style={{ paddingLeft: 10, paddingRight: 10 }}
        className={`h-7 rounded-full border flex items-center gap-2 text-xs font-semibold cursor-pointer transition select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
          isConnected ? t.triggerOn : t.trigger
        }`}
      >
        <span className="relative flex w-2 h-2">
          {isConnected && (
            <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
          )}
          <span
            className={`relative inline-flex w-2 h-2 rounded-full ${
              isConnected ? "bg-emerald-500" : isDark ? "bg-neutral-500" : "bg-amber-500"
            }`}
          />
        </span>
        <span className="truncate max-w-[150px]">{boardTitle}</span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isFlashing && (
        <div className="absolute -bottom-1 left-2 right-2 h-0.5 bg-neutral-800/60 overflow-hidden rounded-full">
          <div
            className="h-full bg-emerald-500 transition-all duration-200"
            style={{ width: `${flashStatus.progress}%` }}
          />
        </div>
      )}

      {/* ── Popover ── */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Hardware board and port"
          className={`absolute left-0 top-full w-[340px] max-h-[calc(100vh-80px)] overflow-y-auto rounded-2xl border z-50 text-xs ${t.panel}`}
          style={{
            padding: 14,
            marginTop: 8,
            boxShadow: isDark
              ? "0 24px 60px rgba(0,0,0,0.9)"
              : "0 24px 50px rgba(45,29,20,0.22)",
          }}
        >
          <div className="flex flex-col" style={{ gap: 12 }}>
            {/* Hero: what's connected, at a glance */}
            <div
              data-tour="hw-status"
              className="relative overflow-hidden rounded-xl text-white"
              style={{
                padding: 16,
                background: isConnected
                  ? "linear-gradient(135deg, #064e3b 0%, #047857 55%, #10b981 130%)"
                  : "linear-gradient(135deg, #1c1917 0%, #292524 60%, #44403c 130%)",
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]"
                  style={{ opacity: 0.9 }}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isConnected ? "bg-emerald-300 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  {isConnected ? "Connected" : "Not connected"}
                </span>
                <Usb className="w-4 h-4" style={{ opacity: 0.7 }} />
              </div>
              <div className="text-lg font-extrabold tracking-tight" style={{ marginTop: 10 }}>
                {boardTitle}
              </div>
              <div className="font-mono text-[11px]" style={{ marginTop: 2, opacity: 0.8 }}>
                {mcu} · {portLabel} · {baud}
              </div>
            </div>

            {/* Flash progress / result */}
            {showProgress && (
              <div
                className={`rounded-xl border ${
                  isError
                    ? isDark
                      ? "bg-rose-950/40 border-rose-500/30 text-rose-200"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                    : isDark
                    ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-200"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
                style={{ padding: 12 }}
              >
                <div className="flex items-start justify-between gap-2 font-semibold">
                  <span className="min-w-0 break-words leading-snug">{flashStatus.message}</span>
                  <span className="font-mono text-[11px] shrink-0 tabular-nums">{flashStatus.progress}%</span>
                </div>
                <div
                  className={`w-full h-1.5 rounded-full overflow-hidden ${
                    isDark ? "bg-black/40" : "bg-white/70"
                  }`}
                  style={{ marginTop: 8 }}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isError ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${flashStatus.progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* One primary action */}
            <div className="flex flex-col" style={{ gap: 6 }}>
              <button
                type="button"
                data-tour={isConnected ? "hw-upload" : "hw-connect"}
                onClick={primaryAction}
                disabled={!isSupported || isFlashing}
                style={{ height: 44 }}
                className={`w-full rounded-xl flex items-center justify-center gap-2 text-sm font-bold transition cursor-pointer shadow-lg disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                  isConnected
                    ? "bg-emerald-500 hover:bg-emerald-400 text-white"
                    : isDark
                    ? "bg-white hover:bg-neutral-200 text-black"
                    : "bg-[#2d1d14] hover:bg-[#432616] text-[#fffaf3]"
                }`}
              >
                {isConnected ? <Upload className="w-4 h-4" /> : <Usb className="w-4 h-4" />}
                {primaryLabel}
              </button>

              {isConnected && (
                <div className="flex items-center justify-center" style={{ gap: 4 }}>
                  <button
                    type="button"
                    data-tour="hw-connect"
                    onClick={handleConnectPort}
                    disabled={!isSupported || isFlashing}
                    style={{ padding: "5px 10px" }}
                    className={`rounded-md flex items-center gap-1.5 font-semibold transition cursor-pointer disabled:opacity-50 ${t.ghost}`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    Change port
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    disabled={isFlashing}
                    style={{ padding: "5px 10px" }}
                    className={`rounded-md flex items-center gap-1.5 font-semibold transition cursor-pointer disabled:opacity-50 ${t.danger}`}
                  >
                    <Unplug className="w-3 h-3" />
                    Disconnect
                  </button>
                </div>
              )}

              {!isSupported && (
                <div
                  className={`flex items-start gap-2 rounded-lg text-[11px] leading-snug ${
                    isDark ? "bg-amber-500/10 text-amber-300" : "bg-amber-100 text-amber-800"
                  }`}
                  style={{ padding: 10 }}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ marginTop: 1 }} />
                  <span>
                    {unsupportedReason || "USB upload needs a Chromium browser over HTTPS or localhost."}
                  </span>
                </div>
              )}
            </div>

            {/* Board picker */}
            <div data-tour="hw-architecture" className="flex flex-col" style={{ gap: 8 }}>
              <div className={`text-[10px] font-bold uppercase tracking-[0.14em] ${t.label}`}>
                Target board
              </div>
              <div
                role="listbox"
                aria-label="Target board"
                className="grid grid-cols-2 max-h-44 overflow-y-auto overscroll-contain custom-scrollbar"
                style={{ gap: 6, paddingRight: 2 }}
              >
                {PRESET_BOARDS.map((p) => {
                  const isCurrent = activeModel === p.model;
                  return (
                    <button
                      key={p.model}
                      type="button"
                      role="option"
                      aria-selected={isCurrent}
                      onClick={() => handleSelectPreset(p)}
                      style={{ padding: "8px 10px" }}
                      className={`relative rounded-lg border text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        isCurrent ? t.cardActive : `${t.card} ${t.cardHover}`
                      }`}
                    >
                      <div className="text-[11.5px] font-semibold leading-tight pr-4">
                        {p.model.replace(/^Arduino |^Raspberry Pi |^Astronics /, "")}
                      </div>
                      <div className={`text-[10px] ${t.sub}`} style={{ marginTop: 2 }}>
                        {p.company}
                      </div>
                      {isCurrent && (
                        <Check
                          className="absolute w-3.5 h-3.5 text-emerald-500"
                          strokeWidth={3}
                          style={{ top: 8, right: 8 }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HardwarePortSelector;
