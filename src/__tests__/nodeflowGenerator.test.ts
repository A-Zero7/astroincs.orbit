import { describe, it, expect } from 'vitest';
import { generateCppFromNodeGraph } from '../core/nodeflow/codeGenerator';
import { validateNodeFlowGraph } from '../core/nodeflow/graphValidation';
import type { FlowNode, FlowEdge } from '../core/types/flow';

describe('Node Flow Code Generator & Graph Validator', () => {
  it('generates compile-ready Arduino C++ from node flow graph', () => {
    const nodes: FlowNode[] = [
      {
        id: 'node-led-1',
        type: 'led',
        title: 'LED On D13',
        category: 'actuator',
        x: 100,
        y: 100,
        data: { pin: 'D13', state: 'HIGH' },
      },
      {
        id: 'node-servo-1',
        type: 'servo',
        title: 'Servo On D9',
        category: 'actuator',
        x: 200,
        y: 100,
        data: { pin: 'D9', angle: 90 },
      },
    ];

    const edges: FlowEdge[] = [];

    const cpp = generateCppFromNodeGraph(nodes, edges);
    expect(cpp).toContain('void setup()');
    expect(cpp).toContain('void loop()');
    expect(cpp).toContain('pinMode(13, OUTPUT)');
    expect(cpp).toContain('digitalWrite(13, HIGH)');
    expect(cpp).toContain('#include <Servo.h>');
    expect(cpp).toContain('.attach(9)');
    expect(cpp).toContain('.write(90)');
  });

  it('validates disconnected nodes and returns warnings', () => {
    const nodes: FlowNode[] = [
      {
        id: 'n1',
        type: 'led',
        title: 'LED 1',
        category: 'actuator',
        x: 0,
        y: 0,
        data: { pin: 'D13' },
      },
      {
        id: 'n2',
        type: 'led',
        title: 'LED 2',
        category: 'actuator',
        x: 100,
        y: 0,
        data: { pin: 'D12' },
      },
    ];

    const edges: FlowEdge[] = [];

    const val = validateNodeFlowGraph(nodes, edges);
    expect(val.valid).toBe(true);
    expect(val.warnings.length).toBe(2);
  });
});
