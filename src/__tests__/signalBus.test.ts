import { describe, it, expect } from 'vitest';
import { SignalBus, parseSerialPlotterLine } from '../core/signals/signalBus';
import { SignalHistoryRingBuffer } from '../core/signals/signalHistory';

describe('Signal Bus & Circular Ring Buffer', () => {
  it('bounds ring buffer capacity and overwrites oldest samples', () => {
    const ring = new SignalHistoryRingBuffer(4);
    expect(ring.getCapacity()).toBe(64); // minimum 64 to prevent thrashing

    const small = new SignalHistoryRingBuffer(64);
    for (let i = 0; i < 70; i++) {
      small.push({ timestampUs: i * 1000, value: i });
    }
    expect(small.getCount()).toBe(64);
    const recent = small.getRecent(5);
    expect(recent.length).toBe(5);
    expect(recent[recent.length - 1]?.value).toBe(69);
  });

  it('computes telemetry metrics correctly across sample stream', () => {
    const bus = new SignalBus(128);
    const pinId = 'test_d13';

    // Simulate 50 Hz square wave between 0V and 5.0V
    for (let i = 0; i < 100; i++) {
      const isHigh = Math.floor(i / 10) % 2 === 0;
      bus.publishSample(pinId, {
        timestampUs: i * 1000,
        value: isHigh ? 5.0 : 0.0,
      });
    }

    const telem = bus.getTelemetry(pinId);
    expect(telem.min).toBe(0.0);
    expect(telem.max).toBe(5.0);
    expect(telem.pkpk).toBe(5.0);
    expect(telem.avg).toBeCloseTo(2.5, 1);
  });

  it('notifies subscribers upon sample publish and cleans up on unsubscribe', () => {
    const bus = new SignalBus(128);
    let sampleVal = 0;
    const unsub = bus.subscribe('adc_a0', (_source, sample) => {
      sampleVal = sample.value;
    });

    bus.publishSample('adc_a0', { timestampUs: 100, value: 3.3 });
    expect(sampleVal).toBe(3.3);

    unsub();
    bus.publishSample('adc_a0', { timestampUs: 200, value: 4.8 });
    expect(sampleVal).toBe(3.3); // Did not receive after unsubscribe
  });

  it('parses single, multi-series, and label:value serial plotter streams while ignoring non-numeric logs', () => {
    expect(parseSerialPlotterLine('512')).toEqual([{ label: 'Series 1', value: 512 }]);
    expect(parseSerialPlotterLine('10, 20.5, -3')).toEqual([
      { label: 'Series 1', value: 10 },
      { label: 'Series 2', value: 20.5 },
      { label: 'Series 3', value: -3 },
    ]);
    expect(parseSerialPlotterLine('Temp:24.5, Hum:50')).toEqual([
      { label: 'Temp', value: 24.5 },
      { label: 'Hum', value: 50 },
    ]);
    expect(parseSerialPlotterLine('[Boot] Astronics Alpha reset (ATmega328P @ 16MHz).')).toEqual([]);

    const bus = new SignalBus(64);
    expect(bus.publishSerialLine('[12:00:00] A0: 640')).toBe(true);
    expect(bus.getSerialSeriesNames()).toEqual(['A0']);
    expect(bus.getSerialPlotPoints()[0]?.values['A0']).toBe(640);
    bus.reset();
    expect(bus.getSerialPlotPoints()).toEqual([]);
  });
});
