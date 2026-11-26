export interface CircuitComponent {
  id: string;
  type: string;
  name: string;
  x: number;
  y: number;
  rotation: number;
  properties: Record<string, string | number | boolean>;
}

export interface ConnectionEndpoint {
  componentId: string;
  pinId: string;
}

export interface WirePoint {
  x: number;
  y: number;
}

export interface CircuitConnection {
  id: string;
  from: ConnectionEndpoint;
  to: ConnectionEndpoint;
  color?: string | undefined;
  waypoints?: WirePoint[] | undefined;
}

export interface CircuitProject {
  id: string;
  name: string;
  boardId: string;
  components: CircuitComponent[];
  connections: CircuitConnection[];
}

export const CIRCUIT_WIRE_COLORS = [
  { label: "Green", color: "#10b981" },
  { label: "Yellow", color: "#eab308" },
  { label: "Red", color: "#ef4444" },
  { label: "Black", color: "#1e293b" },
  { label: "Blue", color: "#3b82f6" },
  { label: "Orange", color: "#f97316" },
  { label: "White", color: "#f8fafc" },
  { label: "Brown", color: "#78350f" },
  { label: "Pink", color: "#ec4899" },
  { label: "Purple", color: "#a855f7" },
];