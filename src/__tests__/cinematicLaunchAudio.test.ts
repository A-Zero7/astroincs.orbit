import { describe, it, expect, beforeEach, vi } from "vitest";
import { CinematicLaunchAudioEngine } from "../core/audio/cinematicLaunchAudio";

describe("CinematicLaunchAudioEngine", () => {
  let engine: CinematicLaunchAudioEngine;
  let mockStore: Record<string, string> = {};

  beforeEach(() => {
    mockStore = {};
    const mockLocalStorage = {
      getItem: vi.fn((key: string) => mockStore[key] || null),
      setItem: vi.fn((key: string, value: string) => {
        mockStore[key] = value;
      }),
      removeItem: vi.fn((key: string) => {
        delete mockStore[key];
      }),
      clear: vi.fn(() => {
        mockStore = {};
      }),
    };

    // @ts-expect-error Mocking global localStorage
    globalThis.localStorage = mockLocalStorage;
    // Cast window safely
    (globalThis as unknown as { window: { localStorage: typeof mockLocalStorage } }).window = {
      localStorage: mockLocalStorage,
    };

    engine = new CinematicLaunchAudioEngine();
  });

  it("initializes with sound enabled by default", () => {
    expect(engine.isSoundMuted()).toBe(false);
  });

  it("toggles mute state and saves to localStorage", () => {
    const isMutedNow = engine.toggleMute();
    expect(isMutedNow).toBe(true);
    expect(engine.isSoundMuted()).toBe(true);
    expect(mockStore["astronia_launch_sound_muted"]).toBe("true");

    const unmutedNow = engine.toggleMute();
    expect(unmutedNow).toBe(false);
    expect(engine.isSoundMuted()).toBe(false);
    expect(mockStore["astronia_launch_sound_muted"]).toBe("false");
  });

  it("handles deep space background intro, mechanical typing, and all sound methods gracefully in environments without AudioContext", () => {
    expect(() => engine.playDeepSpaceIntro()).not.toThrow();
    expect(() => engine.playEmblemGlide()).not.toThrow();
    expect(() => engine.playMechanicalKeystroke(0)).not.toThrow();
    expect(() => engine.playMechanicalKeystroke(8)).not.toThrow();
    expect(() => engine.playLetterReveal(0)).not.toThrow();
    expect(() => engine.playLetterChirp(0)).not.toThrow();
    expect(() => engine.playTelemetryStep(0)).not.toThrow();
    expect(() => engine.playTelemetryStep(3)).not.toThrow();
    expect(() => engine.playSystemReadyClimax()).not.toThrow();
    expect(() => engine.playSkipWarp()).not.toThrow();
    expect(() => engine.playWindyHover()).not.toThrow();
    expect(() => engine.playButtonTap()).not.toThrow();
    expect(() => engine.playUsbPlugIn()).not.toThrow();
    expect(() => engine.playUsbUnplug()).not.toThrow();
    expect(() => engine.attachGlobalButtonHoverListener()).not.toThrow();
    expect(() => engine.attachGlobalButtonTapListener()).not.toThrow();
    expect(() => engine.dispose()).not.toThrow();
  });

  it("runs synthesis when Web Audio API mock is provided", () => {
    const mockParam = {
      setValueAtTime: vi.fn(),
      linearRampToValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
      cancelScheduledValues: vi.fn(),
      value: 1,
    };

    const mockNode = {
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      frequency: mockParam,
      gain: mockParam,
      Q: mockParam,
      type: "sine",
      threshold: mockParam,
      knee: mockParam,
      ratio: mockParam,
      attack: mockParam,
      release: mockParam,
      loop: false,
    };

    const mockContext = {
      currentTime: 10,
      sampleRate: 44100,
      state: "running",
      createOscillator: vi.fn(() => ({ ...mockNode })),
      createGain: vi.fn(() => ({ ...mockNode })),
      createBiquadFilter: vi.fn(() => ({ ...mockNode })),
      createDynamicsCompressor: vi.fn(() => ({ ...mockNode })),
      createBufferSource: vi.fn(() => ({ ...mockNode })),
      createBuffer: vi.fn(() => ({
        duration: 0.6,
        sampleRate: 44100,
        getChannelData: vi.fn(() => new Float32Array(1024)),
      })),
      destination: {},
      resume: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };

    // @ts-expect-error Mocking window.AudioContext constructor
    globalThis.window.AudioContext = vi.fn(function () {
      return mockContext;
    });

    const testEngine = new CinematicLaunchAudioEngine();
    testEngine.playDeepSpaceIntro();
    testEngine.playEmblemGlide();
    testEngine.playMechanicalKeystroke(3);
    testEngine.playTelemetryStep(2);
    testEngine.playSystemReadyClimax();
    testEngine.playSkipWarp();
    testEngine.playWindyHover();
    testEngine.playButtonTap();

    expect(mockContext.createOscillator).toHaveBeenCalled();
    expect(mockContext.createGain).toHaveBeenCalled();
    expect(mockContext.createDynamicsCompressor).toHaveBeenCalled();
    expect(mockContext.createBuffer).toHaveBeenCalled();
    expect(mockContext.createBufferSource).toHaveBeenCalled();

    testEngine.dispose();
  });

  it("plays button tap when clicking on an interactive button or card", () => {
    let capturedListener: ((e: any) => void) | null = null;
    const mockDocument = {
      addEventListener: vi.fn((event: string, handler: any) => {
        if (event === "pointerdown") {
          capturedListener = handler;
        }
      }),
      removeEventListener: vi.fn(),
    };

    // @ts-expect-error Mocking global document
    globalThis.document = mockDocument;

    const playTapSpy = vi.spyOn(engine, "playButtonTap");

    const cleanup = engine.attachGlobalButtonTapListener();
    expect(mockDocument.addEventListener).toHaveBeenCalledWith(
      "pointerdown",
      expect.any(Function),
      { capture: true, passive: true }
    );
    expect(capturedListener).not.toBeNull();

    const mockButton: any = {
      tagName: "BUTTON",
      hasAttribute: vi.fn(() => false),
      getAttribute: vi.fn(() => null),
      classList: { contains: vi.fn(() => false) },
      closest: vi.fn(() => mockButton),
    };

    const mockChildTitle: any = {
      closest: vi.fn((sel: string) => {
        if (sel.includes("button")) {
          return mockButton;
        }
        return null;
      }),
    };

    // Trigger primary click (button 0)
    capturedListener!({
      button: 0,
      target: mockChildTitle,
    });

    expect(playTapSpy).toHaveBeenCalledTimes(1);

    cleanup();
    // @ts-expect-error Reset global document
    delete globalThis.document;
  });

  it("strictly suppresses rapid duplicate button taps within 120ms cooldown", () => {
    const mockContext: any = {
      state: "running",
      currentTime: 10,
      sampleRate: 44100,
      destination: {},
      createOscillator: vi.fn(() => ({
        type: "triangle",
        frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      })),
      createGain: vi.fn(() => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
      createBiquadFilter: vi.fn(() => ({
        type: "lowpass",
        frequency: { setValueAtTime: vi.fn() },
        Q: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
      createBuffer: vi.fn(() => ({
        getChannelData: vi.fn(() => new Float32Array(4410)),
        duration: 0.1,
      })),
      createBufferSource: vi.fn(() => ({
        buffer: null,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      })),
      createDynamicsCompressor: vi.fn(() => ({
        threshold: { setValueAtTime: vi.fn() },
        knee: { setValueAtTime: vi.fn() },
        ratio: { setValueAtTime: vi.fn() },
        attack: { setValueAtTime: vi.fn() },
        release: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
      })),
    };

    // @ts-expect-error Mock window
    globalThis.window = {
      AudioContext: vi.fn(function () {
        return mockContext;
      }),
    };

    const engineInstance = new CinematicLaunchAudioEngine();

    // Call twice immediately (0ms delta)
    engineInstance.playButtonTap();
    engineInstance.playButtonTap();

    // Only one single tap played: 2 oscillators (1 snapOsc + 1 bodyOsc), NOT 4
    expect(mockContext.createOscillator).toHaveBeenCalledTimes(2);

    engineInstance.dispose();
  });
});

