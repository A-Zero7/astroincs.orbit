export type FlowNodeType =
  | "while-loop"
  | "servo"
  | "oled"
  | "led"
  | "delay"
  | "sensor"
  | "dc-motor"
  | "lcd"
  | "button"
  | "ultrasonic";

export interface FlowNode {
  id: string;
  type: FlowNodeType;
  title: string;
  category: "control" | "actuator" | "display" | "sensor";
  x: number;
  y: number;
  data: Record<string, any>;
}

export interface FlowEdge {
  id: string;
  fromNodeId: string;
  fromPort: string;
  toNodeId: string;
  toPort: string;
}

