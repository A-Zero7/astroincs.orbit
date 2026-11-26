import type {
  CircuitConnection,
  ConnectionEndpoint,
  WirePoint,
} from "../types/circuit";

export function createConnection(
  from: ConnectionEndpoint,
  to: ConnectionEndpoint,
  color?: string | undefined,
  waypoints?: WirePoint[] | undefined
): CircuitConnection {
  return {
    id: `connection-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    from,
    to,
    ...(color !== undefined ? { color } : {}),
    ...(waypoints && waypoints.length > 0 ? { waypoints } : {}),
  };
}

export function connectionExists(
  connections: CircuitConnection[],
  from: ConnectionEndpoint,
  to: ConnectionEndpoint
): boolean {
  return connections.some(
    (connection) =>
      (
        connection.from.componentId === from.componentId &&
        connection.from.pinId === from.pinId &&
        connection.to.componentId === to.componentId &&
        connection.to.pinId === to.pinId
      ) ||
      (
        connection.from.componentId === to.componentId &&
        connection.from.pinId === to.pinId &&
        connection.to.componentId === from.componentId &&
        connection.to.pinId === from.pinId
      )
  );
}

export function addConnection(
  connections: CircuitConnection[],
  from: ConnectionEndpoint,
  to: ConnectionEndpoint,
  color?: string | undefined,
  waypoints?: WirePoint[] | undefined
): CircuitConnection[] {
  if (connectionExists(connections, from, to)) {
    return connections;
  }

  return [
    ...connections,
    createConnection(from, to, color, waypoints),
  ];
}

export function removeConnection(
  connections: CircuitConnection[],
  connectionId: string
): CircuitConnection[] {
  return connections.filter(
    (connection) => connection.id !== connectionId
  );
}