import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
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

const PRESET_BOARDS: { company: string; model: string; mcu: string; baudRate: number; protocol: FlashProtocol }[] = [
  { company: "Astronics", model: "Astronics Alpha", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Uno R3", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Nano", mcu: "ATmega328P @ 16MHz", baudRate: 115200, protocol: "stk500v1" },
  { company: "Arduino", model: "Arduino Mega 2560", mcu: "ATmega2560 @ 16MHz", baudRate: 115200, protocol: "stk500v2" },
  { company: "Raspberry Pi", model: "Raspberry Pi Pico", mcu: "RP2040 Dual ARM", baudRate: 115200, protocol: "uf2" },
  { company: "Espressif", model: "ESP32-S3 Dev Module", mcu: "Xtensa LX7 Dual Core", baudRate: 921600, protocol: "esptool" },
];

const getDisplayBoardTitle = (boardInfo: DetectedBoardInfo | null) => {
  if (!boardInfo) return "Astronics Alpha";
  const company = (boardInfo.company || "").trim();
  const model = (boardInfo.model || "").trim();
  if (!company) return model || "Astronics Alpha";
  if (!model) return company;
  if (model.toLowerCase().startsWith(company.toLowerCase())) {
    return model;
  }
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

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Close dropdown on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleConnectPort = async () => {
    try {
      const connected = await webSerialHardware.requestAndConnect();
      if (connected) {
        onShowNotification?.(`Connected to ${getDisplayBoardTitle(connected)} (${connected.portLabel})`);
      }
      setIsOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to select port";
      onShowNotification?.(`Connection error: ${msg}`);
    }
  };

  const handleDisconnect = async () => {
    await webSerialHardware.disconnect();
    onShowNotification?.("Hardware board disconnected.");
    setIsOpen(false);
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
    setIsOpen(false);
  };

  const activeLabel = board
    ? `${getDisplayBoardTitle(board)} (${board.portLabel})`
    : isConnected
    ? "Astronics Alpha (COM3)"
    : "Astronics Alpha (COM3)";

  const isFlashing = flashStatus.status === "flashing" || flashStatus.status === "syncing" || flashStatus.status === "connecting";

  return (
    <div className="relative inline-flex items-center" ref={menuRef}>
      {/* Board & Port Pill Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Hardware Board & Port Selector"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={activeLabel}
        style={{ paddingLeft: 10, paddingRight: 10 }}
        className={`h-7 rounded-[4px] border flex items-center gap-2 text-xs font-semibold cursor-pointer transition select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
          isDark
            ? isConnected
              ? "bg-[#161616] border-white/20 text-white hover:bg-[#222222]"
              : "bg-[#121212] border-white/10 text-neutral-300 hover:bg-[#1c1c1c] hover:text-white"
            : isConnected
            ? "bg-[#e2ede6] border-emerald-600/40 text-emerald-900 hover:bg-[#d5e7dc]"
            : "bg-[#f3ede4] border-[#cfbea9] text-[#2d1d14] hover:bg-[#eae1d5]"
        }`}
      >
        <span className="flex items-center gap-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-[2px] ${
              isConnected
                ? isDark ? "bg-white" : "bg-emerald-600"
                : isDark ? "bg-neutral-500" : "bg-amber-600"
            }`}
          />
          <span className="truncate max-w-[170px]">{activeLabel}</span>
        </span>
        <ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Flashing Progress Bar Indicator */}
      {isFlashing && (
        <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-neutral-800 overflow-hidden rounded-[2px]">
          <div
            className={`h-full transition-all duration-200 ${isDark ? "bg-white" : "bg-emerald-500"}`}
            style={{ width: `${flashStatus.progress}%` }}
          />
        </div>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Hardware microcontroller and target board"
          className={`absolute left-0 top-full w-[360px] max-h-[calc(100vh-80px)] overflow-y-auto rounded-xl shadow-2xl z-50 text-xs border ${
            isDark
              ? "bg-[#0a0a0a] border-white/12 text-white"
              : "bg-[#faf6f0] border-[#cfbea9] text-[#2d1d14]"
          }`}
          style={{
            padding: 20,
            marginTop: 8,
            boxShadow: isDark
              ? "0 20px 50px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.08)"
              : "0 20px 40px rgba(45, 29, 20, 0.18), 0 0 0 1px rgba(207, 190, 169, 0.6)",
          }}
        >
          <div className="flex flex-col" style={{ gap: 16 }}>
            {/* Header: Centered Label & Status Badge */}
            <div data-tour="hw-status" className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`text-[11px] font-bold tracking-[0.14em] uppercase ${
                  isDark ? "text-neutral-300" : "text-[#725743]"
                }`}
              >
                Hardware Microcontroller
              </div>
              <div
                style={{ padding: "3px 10px" }}
                className={`inline-flex items-center gap-1.5 rounded-[4px] text-[10px] font-semibold tracking-wide border ${
                  isConnected
                    ? isDark
                      ? "bg-emerald-950/40 text-emerald-300 border-emerald-800/40"
                      : "bg-emerald-50 text-emerald-800 border-emerald-300/60"
                    : isDark
                    ? "bg-neutral-900 text-neutral-300 border-neutral-700"
                    : "bg-[#efe7dc] text-[#7a6452] border-[#dfd3c3]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-[2px] ${
                    isConnected
                      ? isDark
                        ? "bg-emerald-400"
                        : "bg-emerald-600"
                      : isDark
                      ? "bg-neutral-500"
                      : "bg-[#9a8471]"
                  }`}
                />
                <span>{isConnected ? "online / connected" : "virtual / offline"}</span>
              </div>
            </div>

            {/* Active Device Card - Clear Inset Margin & Spacing */}
            <div
              data-tour="hw-status"
              style={{ padding: 14, gap: 4 }}
              className={`rounded-lg border flex flex-col ${
                isDark
                  ? "bg-[#141414] border-white/10"
                  : "bg-[#f2e9dc] border-[#cfbea9]/80"
              }`}
            >
              <div className="font-bold text-sm tracking-tight text-inherit">
                {getDisplayBoardTitle(board)}
              </div>
              <div className={`text-xs ${isDark ? "text-neutral-300" : "text-[#785c47]"}`}>
                MCU: {board?.mcu || "ATmega328P @ 16MHz"}
              </div>
              <div style={{ marginTop: 2 }} className={`text-[11px] font-mono ${isDark ? "text-neutral-400" : "text-[#7a6452]"}`}>
                Port: {board?.portLabel || "COM3"} · Baud: {board?.baudRate || 115200}
              </div>
            </div>

            {/* Flash Status Bar if active */}
            {flashStatus.status !== "idle" && (
              <div
                style={{ padding: 12 }}
                className={`rounded-lg border ${
                  flashStatus.status === "error"
                    ? isDark
                      ? "bg-[#181818] border-white/15 text-neutral-200"
                      : "bg-rose-50 border border-rose-200 text-rose-800"
                    : isDark
                    ? "bg-[#181818] border-white/15 text-white"
                    : "bg-emerald-50 border border-emerald-200 text-emerald-800"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>{flashStatus.message}</span>
                  <span className="font-mono text-[11px]">{flashStatus.progress}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/40 rounded-[2px] overflow-hidden" style={{ marginTop: 8 }}>
                  <div
                    className={`h-full transition-all duration-200 ${
                      isDark ? "bg-white" : flashStatus.status === "error" ? "bg-rose-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${flashStatus.progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Action Buttons: Strictly NOT Pill Shaped (rounded-md), Clean Gap */}
            <div className="flex flex-col" style={{ gap: 10 }}>
              <button
                type="button"
                data-tour="hw-connect"
                onClick={handleConnectPort}
                disabled={!isSupported}
                style={{ padding: "10px 12px 10px 14px" }}
                className={`w-full rounded-md flex items-center justify-between transition cursor-pointer text-xs font-semibold border disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                  isDark
                    ? "bg-[#161616] hover:bg-[#202020] text-neutral-200 border-white/10"
                    : "bg-[#eee5d8] hover:bg-[#e4dacd] text-[#2d1d14] border-[#cfbea9]"
                }`}
              >
                <span>{isConnected ? "Change Serial Port (Web Serial)..." : "Connect Board (Web Serial)..."}</span>
                <span
                  style={{ padding: "1px 6px" }}
                  className={`text-[10px] font-mono rounded-[3px] border ${
                    isDark ? "text-neutral-300 border-white/20" : "text-[#725743] border-[#cfbea9]"
                  }`}
                >
                  UART
                </span>
              </button>

              {isConnected && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  style={{ padding: "8px 12px 8px 14px" }}
                  className={`w-full rounded-md text-left transition cursor-pointer text-xs font-semibold border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    isDark
                      ? "bg-[#1a1414] hover:bg-[#261818] text-neutral-300 border-neutral-800"
                      : "bg-[#fbeeee] hover:bg-[#f5dddd] text-rose-700 border-rose-200"
                  }`}
                >
                  Disconnect Hardware Board
                </button>
              )}

              <div data-tour="hw-upload" className="flex flex-col items-center w-full" style={{ gap: 4 }}>
                <button
                  type="button"
                  disabled={!isSupported || isFlashing}
                  onClick={() => {
                    setIsOpen(false);
                    if (onFlashCode) {
                      onFlashCode();
                    } else {
                      window.dispatchEvent(new CustomEvent("astronia:flash-hardware"));
                    }
                  }}
                  style={{ paddingTop: 0, paddingBottom: 0 }}
                  className={`w-[200px] h-[28px] rounded-md flex items-center justify-center font-bold text-[11px] tracking-wide cursor-pointer transition shadow-xs border disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                    isDark
                      ? "bg-white text-black hover:bg-neutral-200 border-white"
                      : "bg-[#2d1d14] text-[#faf6f0] hover:bg-[#432616] border-[#2d1d14]"
                  }`}
                >
                  Upload Directly to Hardware
                </button>
                {!isSupported ? (
                  <p
                    style={{ margin: 0 }}
                    className={`text-[10.5px] text-center leading-snug ${
                      isDark ? "text-amber-300/90" : "text-amber-800"
                    }`}
                  >
                    {unsupportedReason || "Physical USB flashing requires Chromium over HTTPS or localhost."}
                  </p>
                ) : !isConnected ? (
                  <p
                    style={{ margin: 0 }}
                    className={`text-[10.5px] text-center leading-snug ${
                      isDark ? "text-neutral-400" : "text-[#7a6452]"
                    }`}
                  >
                    Not connected — click to select COM port &amp; connect
                  </p>
                ) : null}
              </div>
            </div>

            {/* Subtle Divider */}
            <div className={`w-full h-px ${isDark ? "bg-white/10" : "bg-[#cfbea9]/60"}`} />

            {/* Target Architecture Section: Centered Header & Spaced Board Cards */}
            <div data-tour="hw-architecture" className="flex flex-col" style={{ gap: 12 }}>
              <div className="text-center">
                <span
                  className={`text-[11px] font-bold tracking-[0.12em] uppercase ${
                    isDark ? "text-neutral-300" : "text-[#725743]"
                  }`}
                >
                  Select Target Board Architecture
                </span>
              </div>

              <div
                role="listbox"
                aria-label="Target board architecture"
                className="max-h-52 overflow-y-auto overscroll-contain custom-scrollbar flex flex-col"
                style={{ gap: 8, paddingRight: 4 }}
              >
                {PRESET_BOARDS.map((p) => {
                  const isCurrent = (board?.model || "Astronics Alpha") === p.model;
                  return (
                    <button
                      key={p.model}
                      type="button"
                      role="option"
                      aria-selected={isCurrent}
                      onClick={() => handleSelectPreset(p)}
                      style={{ padding: "10px 12px 10px 14px", flexShrink: 0 }}
                      className={`w-full rounded-md text-left transition cursor-pointer flex items-center justify-between border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                        isCurrent
                          ? isDark
                            ? "bg-[#222222] text-white font-semibold border-white/30"
                            : "bg-[#e8decb] text-[#2d1d14] font-semibold border-[#a4886e]"
                          : isDark
                          ? "bg-[#121212] hover:bg-[#1b1b1b] text-neutral-300 border-white/6"
                          : "bg-[#f5efe5] hover:bg-[#ebe1d2] text-[#2d1d14] border-[#dfd2bf]"
                      }`}
                    >
                      <div className="flex flex-col" style={{ gap: 2 }}>
                        <div className="text-xs font-semibold">{p.model}</div>
                        <div
                          className={`text-[10.5px] ${
                            isDark ? "text-neutral-300" : "text-[#7a6452]"
                          }`}
                        >
                          {p.mcu}
                        </div>
                      </div>
                      {isCurrent && (
                        <span
                          style={{ padding: "2px 8px" }}
                          className={`inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider rounded-[4px] border flex-shrink-0 ${
                            isDark
                              ? "bg-white/15 text-white border-white/30"
                              : "bg-[#2d1d14]/10 text-[#2d1d14] border-[#2d1d14]/25"
                          }`}
                        >
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!isSupported && (
              <div
                style={{ paddingTop: 8 }}
                className={`border-t text-[10.5px] text-center ${
                  isDark
                    ? "border-white/10 text-neutral-400"
                    : "border-[#cfbea9]/60 text-amber-700"
                }`}
              >
                {unsupportedReason || "Web Serial requires a Chromium browser over HTTPS or localhost."}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default HardwarePortSelector;
