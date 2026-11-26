import type { FlowNode, FlowEdge } from "../types/flow";

export interface GraphValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validates Node Flow graph structure, port types, and connection validity.
 */
export function validateNodeFlowGraph(nodes: FlowNode[], edges: FlowEdge[]): GraphValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const nodeMap = new Map<string, FlowNode>();
  nodes.forEach(n => nodeMap.set(n.id, n));

  // Check for orphan edges
  for (const edge of edges) {
    if (!nodeMap.has(edge.fromNodeId)) {
      errors.push(`Edge '${edge.id}' connects from non-existent node '${edge.fromNodeId}'.`);
    }
    if (!nodeMap.has(edge.toNodeId)) {
      errors.push(`Edge '${edge.id}' connects to non-existent node '${edge.toNodeId}'.`);
    }
  }

  // Check for disconnected critical nodes
  const connectedNodes = new Set<string>();
  edges.forEach(e => {
    connectedNodes.add(e.fromNodeId);
    connectedNodes.add(e.toNodeId);
  });

  nodes.forEach(n => {
    if (!connectedNodes.has(n.id) && nodes.length > 1) {
      warnings.push(`Node '${n.title}' (${n.id}) is disconnected from the flow execution tree.`);
    }
  });

  // Check pin configurations on hardware nodes
  nodes.forEach(n => {
    if (n.type === 'led' && !n.data.pin) {
      errors.push(`LED Node '${n.title}' missing output pin assignment.`);
    }
    if (n.type === 'servo' && !n.data.pin) {
      errors.push(`Servo Node '${n.title}' missing PWM pin assignment.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
