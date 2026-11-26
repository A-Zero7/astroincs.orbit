import { describe, it, expect } from "vitest";
import { identifyBoardFromPort, webSerialHardware } from "../core/hardware/webSerialHardware";

describe("Hardware Microcontroller Port & Board Detection", () => {
  it("identifies official Arduino Uno R3 by VID:PID (0x2341:0x0043)", () => {
    const board = identifyBoardFromPort(0x2341, 0x0043, 1);
    expect(board.company).toBe("Arduino");
    expect(board.model).toBe("Arduino Uno R3");
    expect(board.mcu).toBe("ATmega328P");
    expect(board.portLabel).toBe("COM3");
    expect(board.baudRate).toBe(115200);
    expect(board.protocol).toBe("stk500v1");
  });

  it("identifies official Arduino Mega 2560 by VID:PID (0x2341:0x0042)", () => {
    const board = identifyBoardFromPort(0x2341, 0x0042, 2);
    expect(board.company).toBe("Arduino");
    expect(board.model).toBe("Arduino Mega 2560 R3");
    expect(board.mcu).toBe("ATmega2560");
    expect(board.portLabel).toBe("COM4");
    expect(board.protocol).toBe("stk500v2");
  });

  it("identifies Raspberry Pi Pico by VID:PID (0x2e8a:0x0003)", () => {
    const board = identifyBoardFromPort(0x2e8a, 0x0003, 1);
    expect(board.company).toBe("Raspberry Pi");
    expect(board.model).toContain("Pico");
    expect(board.mcu).toBe("RP2040");
  });

  it("identifies CH340/CH341 UART interface as Astronics Alpha", () => {
    const board = identifyBoardFromPort(0x1a86, 0x7523, 1);
    expect(board.company).toBe("Astronics");
    expect(board.model).toBe("Astronics Alpha");
    expect(board.mcu).toBe("ATmega328P");
    expect(board.baudRate).toBe(115200);
  });

  it("strictly defaults to Astronics Alpha if it cannot find what board is connected", () => {
    // Completely undefined VID/PID
    const fallbackUndef = identifyBoardFromPort(undefined, undefined, 1);
    expect(fallbackUndef.company).toBe("Astronics");
    expect(fallbackUndef.model).toBe("Astronics Alpha");
    expect(fallbackUndef.mcu).toBe("ATmega328P");

    // Unknown random USB device
    const fallbackUnknown = identifyBoardFromPort(0x9999, 0x8888, 1);
    expect(fallbackUnknown.company).toBe("Astronics");
    expect(fallbackUnknown.model).toBe("Astronics Alpha");
    expect(fallbackUnknown.mcu).toBe("ATmega328P");
  });

  it("allows setting board override and subscribing to state updates", () => {
    const custom = {
      company: "Arduino",
      model: "Arduino Nano",
      mcu: "ATmega328P",
      portLabel: "COM5",
      baudRate: 115200,
      protocol: "stk500v1" as const,
    };

    let receivedBoard: any = null;
    const unsub = webSerialHardware.subscribe((state) => {
      receivedBoard = state.board;
    });

    webSerialHardware.setBoardOverride(custom);
    expect(receivedBoard?.model).toBe("Arduino Nano");
    expect(webSerialHardware.getBoard()?.company).toBe("Arduino");

    unsub();
  });
});

