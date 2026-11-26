import { describe, it, expect } from 'vitest';
import { solveCircuitElectrically } from '../core/simulation/electricalSolver';
import type { CircuitComponent, CircuitConnection } from '../core/types/circuit';

describe('Electrical Solver - Ohm\'s Law and Nodal Analysis', () => {
  it('solves 5V across 220 ohm resistor (~22.73 mA)', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const resistor: CircuitComponent = {
      id: 'res-220',
      type: 'resistor',
      name: '220 Ohm Resistor',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 220 },
    };

    const connections: CircuitConnection[] = [
      {
        id: 'conn-1',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'res-220', pinId: 'terminal1' },
        color: '#ef4444',
      },
      {
        id: 'conn-2',
        from: { componentId: 'res-220', pinId: 'terminal2' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#000000',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard, resistor], connections);

    expect(result.success).toBe(true);
    expect(result.shortCircuitDetected).toBe(false);

    const branch = result.branchResults.get('res-220');
    expect(branch).toBeDefined();
    expect(branch?.voltageDrop).toBeCloseTo(5.0, 2);
    // 5V / 220 ohm = 0.022727... A = 22.73 mA
    expect(branch!.current).toBeCloseTo(5.0 / 220, 4);
    expect(branch!.current * 1000).toBeCloseTo(22.73, 1);
  });

  it('solves 5V across 470 ohm resistor (~10.64 mA)', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const resistor: CircuitComponent = {
      id: 'res-470',
      type: 'resistor',
      name: '470 Ohm Resistor',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 470 },
    };

    const connections: CircuitConnection[] = [
      {
        id: 'conn-1',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'res-470', pinId: 'terminal1' },
        color: '#ef4444',
      },
      {
        id: 'conn-2',
        from: { componentId: 'res-470', pinId: 'terminal2' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#000000',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard, resistor], connections);

    expect(result.success).toBe(true);
    const branch = result.branchResults.get('res-470');
    expect(branch).toBeDefined();
    expect(branch!.current * 1000).toBeCloseTo(10.64, 1);
  });

  it('solves 5V across 1000 ohm (1k) resistor (5.00 mA)', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const resistor: CircuitComponent = {
      id: 'res-1k',
      type: 'resistor',
      name: '1k Resistor',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 1000 },
    };

    const connections: CircuitConnection[] = [
      {
        id: 'conn-1',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'res-1k', pinId: 'terminal1' },
        color: '#ef4444',
      },
      {
        id: 'conn-2',
        from: { componentId: 'res-1k', pinId: 'terminal2' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#000000',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard, resistor], connections);

    expect(result.success).toBe(true);
    const branch = result.branchResults.get('res-1k');
    expect(branch).toBeDefined();
    expect(branch!.current * 1000).toBeCloseTo(5.00, 2);
  });

  it('solves 5V across 10000 ohm (10k) resistor (0.50 mA)', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const resistor: CircuitComponent = {
      id: 'res-10k',
      type: 'resistor',
      name: '10k Resistor',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: 1000 },
    };

    const connections: CircuitConnection[] = [
      {
        id: 'conn-1',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'res-10k', pinId: 'terminal1' },
        color: '#ef4444',
      },
      {
        id: 'conn-2',
        from: { componentId: 'res-10k', pinId: 'terminal2' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#000000',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard, resistor], connections);

    expect(result.success).toBe(true);
    const branch = result.branchResults.get('res-10k');
    expect(branch).toBeDefined();
    expect(branch!.current * 1000).toBeCloseTo(5.00, 2);
  });

  it('solves series LED (Vf=2.0V) and 220 ohm resistor correctly (~13.64 mA)', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const led: CircuitComponent = {
      id: 'led-1',
      type: 'led',
      name: 'Red LED',
      x: 100,
      y: 100,
      rotation: 0,
      properties: { color: 'red' },
    };

    const resistor: CircuitComponent = {
      id: 'res-220',
      type: 'resistor',
      name: '220 Ohm Resistor',
      x: 200,
      y: 100,
      rotation: 0,
      properties: { resistance: 220 },
    };

    const connections: CircuitConnection[] = [
      {
        id: 'c1',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'led-1', pinId: 'anode' },
        color: '#ef4444',
      },
      {
        id: 'c2',
        from: { componentId: 'led-1', pinId: 'cathode' },
        to: { componentId: 'res-220', pinId: 'terminal1' },
        color: '#eab308',
      },
      {
        id: 'c3',
        from: { componentId: 'res-220', pinId: 'terminal2' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#000000',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard, led, resistor], connections);

    expect(result.success).toBe(true);
    const ledBranch = result.branchResults.get('led-1');
    const resBranch = result.branchResults.get('res-220');

    expect(ledBranch?.isActive).toBe(true);
    // (5V - 2.0V) / 220 ohm = 3.0 / 220 = 0.013636... A = 13.64 mA
    expect(resBranch!.current * 1000).toBeCloseTo(13.64, 1);
  });

  it('detects direct 5V to GND short circuit', () => {
    const alphaBoard: CircuitComponent = {
      id: 'board-1',
      type: 'astronics-alpha',
      name: 'Astronics Alpha',
      x: 0,
      y: 0,
      rotation: 0,
      properties: {},
    };

    const connections: CircuitConnection[] = [
      {
        id: 'dead-short',
        from: { componentId: 'board-1', pinId: '5V' },
        to: { componentId: 'board-1', pinId: 'GND' },
        color: '#ef4444',
      },
    ];

    const result = solveCircuitElectrically([alphaBoard], connections);
    expect(result.shortCircuitDetected).toBe(true);
  });
});
