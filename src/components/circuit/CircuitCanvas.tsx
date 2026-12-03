import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";

import {
  type CircuitComponent,
  type CircuitConnection,
  type WirePoint,
  CIRCUIT_WIRE_COLORS,
} from "../../core/types/circuit";

import { addConnection, removeConnection } from "../../core/connections/connectionEngine";
import {
  evaluatePinGuidance,
  type CircuitSimulationState,
} from "../../core/simulation/circuitSimulationEngine";
import AstronicsBoard from "./AstronicsBoard";
import UsbPowerCable from "./UsbPowerCable";
import { useTheme } from "../../core/theme/ThemeContext";
import { useSettings } from "../../core/settings/SettingsContext";
import { calculateOrthogonalRoute } from "../../hardware/wiring-logic/wireRouter";
import {
  LedVisual,
  ResistorVisual,
  PushButtonVisual,
  UltrasonicVisual,
  ServoVisual,
  BuzzerVisual,
  BreadboardVisual,
  PotentiometerVisual,
  CapacitorVisual,
  DiodeVisual,
  RgbLedVisual,
  SlideSwitchVisual,
  PhotoresistorVisual,
  TransistorNpnVisual,
  DcMotorVisual,
  BatteryVisual,
  Lcd16x2Visual,
  OledVisual,
  Tm1637Visual,
  PirSensorVisual,
  Dht11Visual,
  KeypadVisual,
} from "./ComponentVisuals";

interface CircuitCanvasProps {
  components: CircuitComponent[];
  connections: CircuitConnection[];
  zoom: number;
  onZoomChange: (zoom: number) => void;
  simulationState?: CircuitSimulationState | undefined;
  onComponentsChange: (components: CircuitComponent[], skipHistory?: boolean) => void;
  onConnectionsChange: (connections: CircuitConnection[], skipHistory?: boolean) => void;
  onSelectComponent: (component: CircuitComponent | null) => void;
  selectedComponent?: CircuitComponent | null | undefined;
  selectedWireId?: string | null | undefined;
  onSelectWire?: ((wireId: string | null) => void) | undefined;
  onRotateComponent?: ((componentId: string) => void) | undefined;
  onResetBoard?: (() => void) | undefined;
  onButtonToggle?: ((componentId: string, isPressed: boolean) => void) | undefined;
  onPropertyChange?: ((componentId: string, propertyKey: string, value: string | number | boolean, skipHistory?: boolean) => void) | undefined;
  onDropComponent?: ((type: string, name: string, x: number, y: number) => void) | undefined;
  onDragEnd?: (() => void) | undefined;
  onAddBoard?: (() => void) | undefined;
  onLoadDemo?: (() => void) | undefined;
  isUploading?: boolean | undefined;
  centerTrigger?: number | undefined;
  onToggleSimulation?: (() => void) | undefined;
}

interface PinPosition {
  x: number;
  y: number;
}

// Automatic default wire color based on pin semantics if no custom color set
function getDefaultWireColor(fromPin: string, toPin: string): string {
  const p1 = fromPin.toUpperCase();
  const p2 = toPin.toUpperCase();

  if (p1.includes("GND") || p2.includes("GND") || p1.includes("CATHODE") || p2.includes("CATHODE") || p1 === "-") {
    return "#1e293b"; // Black
  }
  if (
    p1.includes("5V") ||
    p2.includes("5V") ||
    p1.includes("VIN") ||
    p2.includes("VIN") ||
    p1.includes("VCC") ||
    p2.includes("VCC") ||
    p1.includes("ANODE") ||
    p2.includes("ANODE") ||
    p1 === "+"
  ) {
    return "#ef4444"; // Red
  }
  if (p1.includes("3.3V") || p2.includes("3.3V") || p1.includes("3V3") || p2.includes("3V3")) {
    return "#f97316"; // Orange
  }
  if (p1.includes("SDA") || p2.includes("SDA") || p1.includes("TRIG") || p2.includes("TRIG")) {
    return "#3b82f6"; // Blue
  }
  if (p1.includes("SCL") || p2.includes("SCL") || p1.includes("ECHO") || p2.includes("ECHO")) {
    return "#10b981"; // Green
  }
  return "#10b981"; // Default vibrant green
}

// Distance from point P to line segment AB
function distanceToSegment(p: WirePoint, a: WirePoint, b: WirePoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

// Insert a new waypoint into an existing connection at the closest segment
function insertWaypoint(
  connection: CircuitConnection,
  newPoint: WirePoint,
  fromPos: WirePoint,
  toPos: WirePoint
): WirePoint[] {
  const current = connection.waypoints ?? [];
  if (current.length === 0) {
    return [newPoint];
  }
  const allPoints = [fromPos, ...current, toPos];
  let bestIndex = 0;
  let minDistance = Infinity;

  for (let i = 0; i < allPoints.length - 1; i++) {
    const p1 = allPoints[i];
    const p2 = allPoints[i + 1];
    if (!p1 || !p2) continue;
    const d = distanceToSegment(newPoint, p1, p2);
    if (d < minDistance) {
      minDistance = d;
      bestIndex = i;
    }
  }

  const result = [...current];
  result.splice(bestIndex, 0, newPoint);
  return result;
}

// Natural Curved Wire Path for 2-point connections
function getNaturalCatenaryPath(from: WirePoint, to: WirePoint): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);

  if (distance < 14) {
    return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  }

  // Steep diagonal or mostly vertical wire runs (e.g. board to breadboard or rail connections)
  if (Math.abs(dx) < Math.abs(dy) * 0.55) {
    // Gentle smooth vertical flow without wild downward drooping
    const cp1x = from.x + dx * 0.1;
    const cp1y = from.y + dy * 0.4;
    const cp2x = to.x - dx * 0.1;
    const cp2y = to.y - dy * 0.4;
    return `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;
  }

  // Horizontal or shallow diagonal runs: subtle, realistic catenary sag proportional to span
  const sag = Math.min(32, Math.max(3, distance * 0.12));
  const cp1x = from.x + dx * 0.25;
  const cp1y = from.y + dy * 0.15 + sag;
  const cp2x = to.x - dx * 0.25;
  const cp2y = to.y - dy * 0.15 + sag;

  return `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;
}

// Multi-Segment Wire Path with Rounded Fillet Corners
function getCurvedWireSplinePath(points: WirePoint[], cornerRadius = 10): string {
  if (points.length === 0) return "";
  const first = points[0];
  if (!first) return "";
  if (points.length === 1) return `M ${first.x} ${first.y}`;

  if (points.length === 2) {
    const second = points[1];
    if (!second) return `M ${first.x} ${first.y}`;
    return getNaturalCatenaryPath(first, second);
  }

  let path = `M ${first.x} ${first.y}`;

  for (let i = 1; i < points.length - 1; i++) {
    const pPrev = points[i - 1];
    const pCurr = points[i];
    const pNext = points[i + 1];

    if (!pPrev || !pCurr || !pNext) continue;

    const dx1 = pCurr.x - pPrev.x;
    const dy1 = pCurr.y - pPrev.y;
    const len1 = Math.hypot(dx1, dy1);

    const dx2 = pNext.x - pCurr.x;
    const dy2 = pNext.y - pCurr.y;
    const len2 = Math.hypot(dx2, dy2);

    if (len1 < 1e-3 || len2 < 1e-3) {
      path += ` L ${pCurr.x} ${pCurr.y}`;
      continue;
    }

    const r = Math.min(cornerRadius, len1 / 2, len2 / 2);
    const startX = pCurr.x - (dx1 / len1) * r;
    const startY = pCurr.y - (dy1 / len1) * r;
    const endX = pCurr.x + (dx2 / len2) * r;
    const endY = pCurr.y + (dy2 / len2) * r;

    path += ` L ${startX} ${startY} Q ${pCurr.x} ${pCurr.y} ${endX} ${endY}`;
  }

  const last = points[points.length - 1];
  if (last) {
    path += ` L ${last.x} ${last.y}`;
  }

  return path;
}

const CircuitCanvas = React.memo(function CircuitCanvas({
  components,
  connections,
  zoom,
  onZoomChange,
  simulationState,
  onComponentsChange,
  onConnectionsChange,
  onSelectComponent,
  selectedComponent,
  selectedWireId: propSelectedWireId,
  onSelectWire,
  onRotateComponent,
  onResetBoard,
  onButtonToggle,
  onPropertyChange,
  onDropComponent,
  onDragEnd,
  onAddBoard,
  onLoadDemo,
  isUploading,
  centerTrigger,
  onToggleSimulation,
}: CircuitCanvasProps) {
  const { isDark: _isDark } = useTheme();
  const { settings } = useSettings();
  // Infinite canvas pan state
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<{ x: number; y: number } | null>(null);
  // Invisible canvas center point coordinates (anchor for recentering)
  const CANVAS_CENTER_X = 500;
  const CANVAS_CENTER_Y = 350;

  // Component dragging state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState<{
    pointerX: number;
    pointerY: number;
    compX: number;
    compY: number;
  } | null>(null);

  // Interactive wiring state
  const [selectedPin, setSelectedPin] = useState<{
    componentId: string;
    pinId: string;
  } | null>(null);

  const [inProgressWaypoints, setInProgressWaypoints] = useState<WirePoint[]>([]);

  const [hoveredPin, setHoveredPin] = useState<{
    componentId: string;
    pinId: string;
  } | null>(null);

  const [liveCursorPos, setLiveCursorPos] = useState<PinPosition | null>(null);

  // Alignment guide state for magnetic grid snapping
  const [alignGuides, setAlignGuides] = useState<{
    h: boolean;  // horizontal alignment active
    v: boolean;  // vertical alignment active
    anchorX: number;
    anchorY: number;
  } | null>(null);
  const [internalSelectedWireId, setInternalSelectedWireId] = useState<string | null>(null);
  const selectedWireId = propSelectedWireId !== undefined ? propSelectedWireId : internalSelectedWireId;

  const setSelectedWireId = useCallback(
    (id: string | null) => {
      setInternalSelectedWireId(id);
      onSelectWire?.(id);
    },
    [onSelectWire]
  );
  const [pinPositions, setPinPositions] = useState<Record<string, PinPosition>>({});
  const pinPositionsRef = useRef<Record<string, PinPosition>>({});

  // Synchronize pinPositionsRef with React state when idle
  useEffect(() => {
    if (!draggingIdRef.current && !draggingWaypointRef.current) {
      pinPositionsRef.current = pinPositions;
    }
  }, [pinPositions]);

  // Waypoint dragging for existing wires
  const [draggingWaypoint, setDraggingWaypoint] = useState<{
    wireId: string;
    index: number;
  } | null>(null);

  // Active drag-and-drop hover state for visual feedback
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  // Ref to distinguish clean canvas click vs pan drag
  const pointerDownPosRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const gridLayerRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<Record<string, HTMLElement | null>>({});

  // Direct DOM references for 120 FPS Zero-VDOM hardware compositor updates
  const componentElementRefs = useRef<Record<string, HTMLDivElement | null>>({});
  interface WireDomElements {
    hit: SVGPathElement | null;
    shadow: SVGPathElement | null;
    body: SVGPathElement | null;
    fromOuter: SVGCircleElement | null;
    fromInner: SVGCircleElement | null;
    toOuter: SVGCircleElement | null;
    toInner: SVGCircleElement | null;
  }
  const wireElementRefs = useRef<Record<string, WireDomElements>>({});
  const waypointHandleRefs = useRef<Record<string, SVGCircleElement | null>>({});

  const setWireDomEl = (
    connId: string,
    key: keyof WireDomElements,
    el: SVGPathElement | SVGCircleElement | null
  ) => {
    let entry = wireElementRefs.current[connId];
    if (!entry) {
      entry = { hit: null, shadow: null, body: null, fromOuter: null, fromInner: null, toOuter: null, toInner: null };
      wireElementRefs.current[connId] = entry;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (entry as any)[key] = el;
  };

  const componentsRef = useRef(components);
  componentsRef.current = components;

  const connectionsRef = useRef(connections);
  connectionsRef.current = connections;

  const hasDraggedCompRef = useRef(false);
  const hasDraggedWaypointRef = useRef(false);

  const draggingIdRef = useRef<string | null>(null);
  draggingIdRef.current = draggingId;

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    compX: number;
    compY: number;
  } | null>(null);
  dragStartRef.current = dragStart;

  const draggingWaypointRef = useRef<{ wireId: string; index: number } | null>(null);
  draggingWaypointRef.current = draggingWaypoint;

  const initialDragPinPositionsRef = useRef<Record<string, PinPosition>>({});
  const dragRafRef = useRef<number | null>(null);
  const pendingDragPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const waypointRafRef = useRef<number | null>(null);
  const pendingWaypointPointerRef = useRef<{ clientX: number; clientY: number } | null>(null);

  const canvasRectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);

  // Direct GPU Transform Panning for locked 120 FPS with 0 layout reflows
  const schedulePan = useCallback((x: number, y: number) => {
    panRef.current = { x, y };
    if (viewportRef.current) {
      viewportRef.current.style.transform = `translate(${x}px, ${y}px) scale(${zoomFactorRef.current})`;
    }
    if (gridLayerRef.current) {
      gridLayerRef.current.style.backgroundPosition = `${x}px ${y}px`;
    }
  }, []);

  const zoomFactor = Math.max(0.2, zoom / 100);
  const zoomFactorRef = useRef(zoomFactor);
  zoomFactorRef.current = zoomFactor;

  // Dynamic Workspace Grid Styling (Lines, Dots, or None for plain green board)
  const gridLayerStyle = useMemo<React.CSSProperties>(() => {
    const cellSize = 24 * zoomFactor;

    if (settings.grid === "none") {
      return {
        display: "none",
        opacity: 0,
        backgroundImage: "none",
        border: "none",
      };
    }

    if (settings.grid === "dots") {
      const dotRadius = Math.max(0.65, Math.min(1.25, 0.8 * Math.sqrt(zoomFactor)));
      const softRadius = dotRadius + 0.35;
      return {
        backgroundPosition: `${pan.x}px ${pan.y}px`,
        backgroundSize: `${cellSize}px ${cellSize}px`,
        backgroundImage: `radial-gradient(circle at 1px 1px, var(--canvas-grid-dot, #52d689) ${dotRadius.toFixed(2)}px, transparent ${softRadius.toFixed(2)}px)`,
      };
    }

    // Default "lines": follows the current grid pattern
    return {
      backgroundPosition: `${pan.x}px ${pan.y}px`,
      backgroundSize: `${cellSize}px ${cellSize}px`,
      backgroundImage: `linear-gradient(to right, var(--canvas-grid-line, rgba(58, 131, 100, 0.45)) 1px, transparent 1px), linear-gradient(to bottom, var(--canvas-grid-line, rgba(58, 131, 100, 0.45)) 1px, transparent 1px)`,
    };
  }, [settings.grid, pan.x, pan.y, zoomFactor]);

  const registerPinRef = useCallback((key: string, el: HTMLElement | null) => {
    pinRefs.current[key] = el;
  }, []);

  const getPinKey = (componentId: string, pinId: string) => `${componentId}:${pinId}`;

  const panRef = useRef(pan);
  panRef.current = pan;

  const pinUpdateRafRef = useRef<number | null>(null);

  // Update pin coordinates dynamically relative to infinite canvas space
  const updatePinPositions = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const canvasRect = canvas.getBoundingClientRect();
    const currentPan = panRef.current;
    const currentZoom = zoomFactorRef.current;
    const positions: Record<string, PinPosition> = {};

    Object.entries(pinRefs.current).forEach(([key, element]) => {
      if (!element) return;

      const rect = element.getBoundingClientRect();
      positions[key] = {
        x: (rect.left - canvasRect.left - currentPan.x + rect.width / 2) / currentZoom,
        y: (rect.top - canvasRect.top - currentPan.y + rect.height / 2) / currentZoom,
      };
    });

    pinPositionsRef.current = positions;
    setPinPositions(positions);
  }, []);

  // Ultra-Smooth 120 FPS Direct-DOM Component Dragging (0 React reconciliation overhead)
  const performComponentDrag = useCallback(() => {
    const curDraggingId = draggingIdRef.current;
    const curDragStart = dragStartRef.current;
    const coords = pendingDragPointerRef.current;
    if (!curDraggingId || !curDragStart || !coords) return;

    const deltaX = (coords.clientX - curDragStart.pointerX) / zoomFactorRef.current;
    const deltaY = (coords.clientY - curDragStart.pointerY) / zoomFactorRef.current;

    let newX = Math.round(curDragStart.compX + deltaX);
    let newY = Math.round(curDragStart.compY + deltaY);
    if (settings.snapToGrid) {
      newX = Math.round(newX / 12) * 12;
      newY = Math.round(newY / 12) * 12;
    }

    // Constrain within workspace mat boundaries using cached rect (0 layout thrashing!)
    const canvasRect = canvasRectRef.current;
    if (settings.grid !== "none" && canvasRect) {
      const targetComp = componentsRef.current.find((c) => c.id === curDraggingId);
      const compW = targetComp?.type === "astronics-alpha" ? 420 : targetComp?.type === "breadboard" ? 528 : 100;
      const compH = targetComp?.type === "astronics-alpha" ? 366 : targetComp?.type === "breadboard" ? 274 : 90;

      const minCanvasX = Math.round((32 - panRef.current.x) / zoomFactorRef.current - compW + 28);
      const maxCanvasX = Math.round((canvasRect.width - 32 - panRef.current.x) / zoomFactorRef.current - 28);
      const minCanvasY = Math.round((32 - panRef.current.y) / zoomFactorRef.current - compH + 28);
      const maxCanvasY = Math.round((canvasRect.height - 32 - panRef.current.y) / zoomFactorRef.current - 28);

      if (maxCanvasX > minCanvasX) {
        newX = Math.max(minCanvasX, Math.min(maxCanvasX, newX));
      }
      if (maxCanvasY > minCanvasY) {
        newY = Math.max(minCanvasY, Math.min(maxCanvasY, newY));
      }
    }

    if (newX !== curDragStart.compX || newY !== curDragStart.compY) {
      hasDraggedCompRef.current = true;
    }

    // 1. DIRECT DOM COMPONENT TRANSLATION (0 React VDOM diffing, locked 120 FPS!)
    const compEl = componentElementRefs.current[curDraggingId];
    if (compEl) {
      compEl.style.left = `${newX}px`;
      compEl.style.top = `${newY}px`;
    }

    // Synchronize connected USB cable if dragging the board
    const usbEl = document.getElementById(`usb-power-assembly-${curDraggingId}`);
    if (usbEl) {
      usbEl.style.transform = `translate(${newX - curDragStart.compX}px, ${newY - curDragStart.compY}px)`;
    }

    // Update componentsRef in place for instantaneous consistency
    componentsRef.current = componentsRef.current.map((c) =>
      c.id === curDraggingId ? { ...c, x: newX, y: newY } : c
    );

    // 2. DIRECT MATHEMATICAL PIN SHIFT & DIRECT SVG PATH UPDATES
    const deltaCompX = newX - curDragStart.compX;
    const deltaCompY = newY - curDragStart.compY;
    const initialPins = initialDragPinPositionsRef.current;
    if (initialPins && Object.keys(initialPins).length > 0) {
      for (const k in initialPins) {
        const pin = initialPins[k];
        if (pin) {
          pinPositionsRef.current[k] = {
            x: pin.x + deltaCompX,
            y: pin.y + deltaCompY,
          };
        }
      }
    }

    const allPins = pinPositionsRef.current;
    for (const conn of connectionsRef.current) {
      const fromTouches = conn.from.componentId === curDraggingId;
      const toTouches = conn.to.componentId === curDraggingId;
      if (!fromTouches && !toTouches) continue;

      const wireDom = wireElementRefs.current[conn.id];
      if (!wireDom) continue;

      const fromKey = getPinKey(conn.from.componentId, conn.from.pinId);
      const toKey = getPinKey(conn.to.componentId, conn.to.pinId);
      const fromPt = allPins[fromKey];
      const toPt = allPins[toKey];
      if (!fromPt || !toPt) continue;

      const points: WirePoint[] = [fromPt, ...(conn.waypoints ?? []), toPt];
      const updatedPath = getCurvedWireSplinePath(points);

      if (wireDom.hit) wireDom.hit.setAttribute("d", updatedPath);
      if (wireDom.shadow) wireDom.shadow.setAttribute("d", updatedPath);
      if (wireDom.body) wireDom.body.setAttribute("d", updatedPath);

      if (fromTouches) {
        const fxStr = String(fromPt.x);
        const fyStr = String(fromPt.y);
        if (wireDom.fromOuter) {
          wireDom.fromOuter.setAttribute("cx", fxStr);
          wireDom.fromOuter.setAttribute("cy", fyStr);
        }
        if (wireDom.fromInner) {
          wireDom.fromInner.setAttribute("cx", fxStr);
          wireDom.fromInner.setAttribute("cy", fyStr);
        }
      }

      if (toTouches) {
        const txStr = String(toPt.x);
        const tyStr = String(toPt.y);
        if (wireDom.toOuter) {
          wireDom.toOuter.setAttribute("cx", txStr);
          wireDom.toOuter.setAttribute("cy", tyStr);
        }
        if (wireDom.toInner) {
          wireDom.toInner.setAttribute("cx", txStr);
          wireDom.toInner.setAttribute("cy", tyStr);
        }
      }
    }
  }, [settings.snapToGrid, settings.grid]);

  const scheduleComponentDrag = useCallback((clientX: number, clientY: number) => {
    pendingDragPointerRef.current = { clientX, clientY };
    if (dragRafRef.current === null) {
      dragRafRef.current = requestAnimationFrame(() => {
        dragRafRef.current = null;
        performComponentDrag();
      });
    }
  }, [performComponentDrag]);

  // Ultra-Smooth 120 FPS Direct-DOM Waypoint Dragging
  const performWaypointDrag = useCallback(() => {
    const curDraggingWaypoint = draggingWaypointRef.current;
    const coords = pendingWaypointPointerRef.current;
    if (!curDraggingWaypoint || !coords) return;

    const canvasRect = canvasRectRef.current;
    if (!canvasRect) return;

    const rawCanvasX = Math.round((coords.clientX - canvasRect.left - panRef.current.x) / zoomFactorRef.current);
    const rawCanvasY = Math.round((coords.clientY - canvasRect.top - panRef.current.y) / zoomFactorRef.current);
    const wpX = settings.snapToGrid ? Math.round(rawCanvasX / 12) * 12 : rawCanvasX;
    const wpY = settings.snapToGrid ? Math.round(rawCanvasY / 12) * 12 : rawCanvasY;

    hasDraggedWaypointRef.current = true;

    connectionsRef.current = connectionsRef.current.map((c) => {
      if (c.id !== curDraggingWaypoint.wireId || !c.waypoints) return c;
      const updated = [...c.waypoints];
      updated[curDraggingWaypoint.index] = { x: wpX, y: wpY };
      return { ...c, waypoints: updated };
    });

    const targetConn = connectionsRef.current.find((c) => c.id === curDraggingWaypoint.wireId);
    if (targetConn) {
      const wireDom = wireElementRefs.current[targetConn.id];
      const fromKey = getPinKey(targetConn.from.componentId, targetConn.from.pinId);
      const toKey = getPinKey(targetConn.to.componentId, targetConn.to.pinId);
      const fromPt = pinPositionsRef.current[fromKey];
      const toPt = pinPositionsRef.current[toKey];
      if (fromPt && toPt && wireDom) {
        const points: WirePoint[] = [fromPt, ...(targetConn.waypoints ?? []), toPt];
        const updatedPath = getCurvedWireSplinePath(points);
        if (wireDom.hit) wireDom.hit.setAttribute("d", updatedPath);
        if (wireDom.shadow) wireDom.shadow.setAttribute("d", updatedPath);
        if (wireDom.body) wireDom.body.setAttribute("d", updatedPath);
      }

      const handleCircle = waypointHandleRefs.current[`${targetConn.id}:${curDraggingWaypoint.index}`];
      if (handleCircle) {
        handleCircle.setAttribute("cx", String(wpX));
        handleCircle.setAttribute("cy", String(wpY));
      }
    }
  }, [settings.snapToGrid]);

  const scheduleWaypointDrag = useCallback((clientX: number, clientY: number) => {
    pendingWaypointPointerRef.current = { clientX, clientY };
    if (waypointRafRef.current === null) {
      waypointRafRef.current = requestAnimationFrame(() => {
        waypointRafRef.current = null;
        performWaypointDrag();
      });
    }
  }, [performWaypointDrag]);

  useEffect(() => {
    // Skip expensive DOM layout thrashing when dragging a component or waypoint
    if (draggingIdRef.current || draggingWaypointRef.current) return;

    updatePinPositions();
    const rafId = requestAnimationFrame(updatePinPositions);
    const timer1 = setTimeout(updatePinPositions, 40);
    const timer2 = setTimeout(updatePinPositions, 150);

    window.addEventListener("resize", updatePinPositions);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer1);
      clearTimeout(timer2);
      window.removeEventListener("resize", updatePinPositions);
    };
  }, [components, connections, zoom, updatePinPositions]);

  // Clean up RAF timers on unmount only
  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      if (waypointRafRef.current !== null) {
        cancelAnimationFrame(waypointRafRef.current);
        waypointRafRef.current = null;
      }
      if (pinUpdateRafRef.current !== null) {
        cancelAnimationFrame(pinUpdateRafRef.current);
        pinUpdateRafRef.current = null;
      }
    };
  }, []);

  const centerCanvasAt = useCallback((customTargetX?: number, customTargetY?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const currentZoomFactor = zoomFactorRef.current;
    let targetX = CANVAS_CENTER_X;
    let targetY = CANVAS_CENTER_Y;

    if (typeof customTargetX === "number" && typeof customTargetY === "number") {
      targetX = customTargetX;
      targetY = customTargetY;
    } else if (componentsRef.current.length > 0) {
      // Center bounding box of placed components
      const comps = componentsRef.current;
      const minX = Math.min(...comps.map((c) => c.x));
      const maxX = Math.max(...comps.map((c) => c.x + (c.type === "astronics-alpha" ? 420 : 100)));
      const minY = Math.min(...comps.map((c) => c.y));
      const maxY = Math.max(...comps.map((c) => c.y + (c.type === "astronics-alpha" ? 366 : 100)));
      targetX = Math.round((minX + maxX) / 2);
      targetY = Math.round((minY + maxY) / 2);
    } else {
      targetX = CANVAS_CENTER_X;
      targetY = CANVAS_CENTER_Y;
    }

    const targetPanX = Math.round(rect.width / 2 - targetX * currentZoomFactor);
    const targetPanY = Math.round(rect.height / 2 - targetY * currentZoomFactor);

    setPan({ x: targetPanX, y: targetPanY });
  }, []);

  // Recenter whenever user clicks Recenter button
  const lastCenterTriggerRef = useRef(centerTrigger);
  useEffect(() => {
    if (centerTrigger && centerTrigger !== lastCenterTriggerRef.current) {
      lastCenterTriggerRef.current = centerTrigger;
      centerCanvasAt();
    }
  }, [centerTrigger, centerCanvasAt]);

  // Initial & responsive centering while empty so placed boards always land in view
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    centerCanvasAt();
    const ro = new ResizeObserver(() => {
      if (componentsRef.current.length === 0) {
        centerCanvasAt(CANVAS_CENTER_X, CANVAS_CENTER_Y);
      }
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [centerCanvasAt]);

  // Recenter ONLY when workspace transitions to empty (components change from > 0 to 0)
  const prevComponentsCountRef = useRef(components.length);
  useEffect(() => {
    const prevCount = prevComponentsCountRef.current;
    const currentCount = components.length;
    prevComponentsCountRef.current = currentCount;

    if (prevCount > 0 && currentCount === 0) {
      centerCanvasAt(CANVAS_CENTER_X, CANVAS_CENTER_Y);
    }
  }, [components.length, centerCanvasAt]);

  // =========================================================
  // MOUSE WHEEL ZOOM & KEYBOARD CONTROLS
  // =========================================================
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      const zoomStep = e.deltaY < 0 ? 8 : -8;
      const newZoom = Math.min(300, Math.max(30, zoom + zoomStep));
      if (newZoom === zoom) return;

      const canvasRect = canvas.getBoundingClientRect();
      const pointerX = e.clientX - canvasRect.left;
      const pointerY = e.clientY - canvasRect.top;

      const currentScale = zoom / 100;
      const newScale = newZoom / 100;

      // Center zoom around mouse cursor
      const newPanX = pointerX - (pointerX - pan.x) * (newScale / currentScale);
      const newPanY = pointerY - (pointerY - pan.y) * (newScale / currentScale);

      setPan({ x: Math.round(newPanX), y: Math.round(newPanY) });
      onZoomChange(newZoom);
    };

    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [zoom, pan, onZoomChange]);

  // Keyboard Shortcuts: Escape (Cancel/Unhold), Delete/Backspace, Zoom
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const activeEl = document.activeElement;
      if (
        (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) ||
        (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || (activeEl as HTMLElement).isContentEditable))
      ) {
        return;
      }

      if (e.ctrlKey && (e.key === "+" || e.key === "=")) {
        e.preventDefault();
        onZoomChange(Math.min(300, zoom + 15));
      } else if (e.ctrlKey && e.key === "-") {
        e.preventDefault();
        onZoomChange(Math.max(30, zoom - 15));
      } else if (e.key === "Escape") {
        // UNHOLD / CANCEL EVERYTHING IMMEDIATELY
        e.preventDefault();
        if (selectedPin) {
          setSelectedPin(null);
          setInProgressWaypoints([]);
          setAlignGuides(null);
          setHoveredPin(null);
        }
        setSelectedWireId(null);
        onSelectComponent(null);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedPin) {
          e.preventDefault();
          // Remove last placed bend waypoint if any, or cancel wire
          if (inProgressWaypoints.length > 0) {
            setInProgressWaypoints((prev) => prev.slice(0, -1));
          } else {
            setSelectedPin(null);
            setHoveredPin(null);
          }
        } else if (selectedWireId) {
          e.preventDefault();
          onConnectionsChange(removeConnection(connections, selectedWireId));
          setSelectedWireId(null);
        }
      } else if (e.key.toLowerCase() === "r" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (selectedComponent) {
          e.preventDefault();
          onRotateComponent?.(selectedComponent.id);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    zoom,
    onZoomChange,
    selectedPin,
    inProgressWaypoints,
    selectedWireId,
    connections,
    onConnectionsChange,
    onSelectComponent,
    selectedComponent,
    onRotateComponent,
  ]);

  // =========================================================
  // CANVAS POINTER INTERACTIONS (CLICKS, BENDS & PANNING)
  // =========================================================
  const handleCanvasPointerDown = (e: React.PointerEvent) => {
    // Right click is handled by onContextMenu
    if (e.button === 2) return;

    pointerDownPosRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
    };

    // Check if pointer down hit an interactive control or circuit element
    const target = e.target as HTMLElement | null;
    const isInteractiveButton = Boolean(target?.closest("button, a, input, select, textarea"));
    const isComponent = Boolean(target?.closest(".orbit-component"));
    const isWire = Boolean(target?.closest(".orbit-wire, .orbit-waypoint-handle, .orbit-wire-color-picker-bar"));
    const isPin = Boolean(
      target?.closest(".orbit-pin, .orbit-pin-socket-group, [data-pin-id]") ||
      target?.closest("g")?.querySelector("[data-pin-id]")
    );

    // Pan canvas if middle click, or left click on empty canvas / mat / empty card background
    if (e.button === 1 || (e.button === 0 && !selectedPin && !isInteractiveButton && !isComponent && !isWire && !isPin)) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handlePointerMove = (event: React.PointerEvent) => {
    // 1. FAST PATH: Component dragging has highest priority, 0 layout calls
    if (draggingIdRef.current && dragStartRef.current) {
      scheduleComponentDrag(event.clientX, event.clientY);
      return;
    }

    // 2. FAST PATH: Canvas Panning (RAF/direct compositor coalesced)
    if (isPanning && panStart) {
      schedulePan(event.clientX - panStart.x, event.clientY - panStart.y);
      return;
    }

    // 3. FAST PATH: Waypoint Dragging
    if (draggingWaypointRef.current) {
      scheduleWaypointDrag(event.clientX, event.clientY);
      return;
    }

    // Skip expensive getBoundingClientRect() layout reads on idle mouse hover
    if (!selectedPin) {
      if (alignGuides) setAlignGuides(null);
      if (liveCursorPos) setLiveCursorPos(null);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const canvasRect = canvas.getBoundingClientRect();

    // Track live cursor in canvas coordinate space
    const rawCanvasX = Math.round((event.clientX - canvasRect.left - pan.x) / zoomFactor);
    const rawCanvasY = Math.round((event.clientY - canvasRect.top - pan.y) / zoomFactor);
    let canvasX = settings.snapToGrid ? Math.round(rawCanvasX / 12) * 12 : rawCanvasX;
    let canvasY = settings.snapToGrid ? Math.round(rawCanvasY / 12) * 12 : rawCanvasY;

    // Alignment guide snapping — snap to straight H/V when close to anchor
    const ALIGN_SNAP_PX = 8;
    const startKey = getPinKey(selectedPin.componentId, selectedPin.pinId);
    const anchor = inProgressWaypoints.length > 0
      ? inProgressWaypoints[inProgressWaypoints.length - 1]
      : pinPositions[startKey];
    if (anchor) {
      const snapH = Math.abs(canvasY - anchor.y) < ALIGN_SNAP_PX;
      const snapV = Math.abs(canvasX - anchor.x) < ALIGN_SNAP_PX;
      if (snapH) canvasY = anchor.y;
      if (snapV) canvasX = anchor.x;
      setAlignGuides(snapH || snapV ? { h: snapH, v: snapV, anchorX: anchor.x, anchorY: anchor.y } : null);
    } else {
      setAlignGuides(null);
    }
    setLiveCursorPos({ x: canvasX, y: canvasY });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent) => {
    if (draggingWaypoint) {
      if (waypointRafRef.current !== null) {
        cancelAnimationFrame(waypointRafRef.current);
        waypointRafRef.current = null;
      }
      if (hasDraggedWaypointRef.current) {
        onConnectionsChange(connectionsRef.current, false);
      }
      setDraggingWaypoint(null);
      hasDraggedWaypointRef.current = false;
      onDragEnd?.();
    }

    if (isPanning) {
      setIsPanning(false);
      setPanStart(null);
      setPan({ ...panRef.current });
      updatePinPositions();
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }

    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }

    if (draggingId) {
      const usbEl = document.getElementById(`usb-power-assembly-${draggingId}`);
      if (usbEl) {
        usbEl.style.transform = "";
      }
      if (hasDraggedCompRef.current) {
        onComponentsChange(componentsRef.current, false);
        setPinPositions({ ...pinPositionsRef.current });
      }
      setDraggingId(null);
      setDragStart(null);
      hasDraggedCompRef.current = false;
      initialDragPinPositionsRef.current = {};
      requestAnimationFrame(updatePinPositions);
      onDragEnd?.();
    }

    // Distinguish clean click vs drag (< 6px movement)
    if (pointerDownPosRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerDownPosRef.current.clientX,
        e.clientY - pointerDownPosRef.current.clientY
      );
      pointerDownPosRef.current = null;

      if (dist < 6) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const canvasRect = canvas.getBoundingClientRect();
        let clickX = Math.round((e.clientX - canvasRect.left - pan.x) / zoomFactor);
        let clickY = Math.round((e.clientY - canvasRect.top - pan.y) / zoomFactor);
        if (settings.snapToGrid) {
          clickX = Math.round(clickX / 12) * 12;
          clickY = Math.round(clickY / 12) * 12;
        }

        if (selectedPin) {
          // Free-Shape Routing: Drop a bend waypoint at this location!
          const targetPt = liveCursorPos ? { x: liveCursorPos.x, y: liveCursorPos.y } : { x: clickX, y: clickY };
          setInProgressWaypoints((prev) => [...prev, targetPt]);
        } else {
          // Do not deselect if clicking inside a component, pin, or wire toolbar
          const target = e.target as HTMLElement | null;
          if (
            target &&
            (target.closest(".orbit-component") ||
              target.closest(".orbit-realistic-component-wrapper") ||
              target.closest(".orbit-wire-color-picker-bar") ||
              target.closest(".orbit-pin") ||
              target.closest(".orbit-pin-socket-group") ||
              target.closest("[data-pin-id]") ||
              target.closest("g")?.querySelector("[data-pin-id]"))
          ) {
            return;
          }
          // Deselect wire and component on empty canvas click
          setSelectedWireId(null);
          onSelectComponent(null);
        }
      }
    }
  };

  // Global window pointermove & pointerup capture to ensure drag commits cleanly across entire window
  useEffect(() => {
    if (!draggingId && !draggingWaypoint && !isPanning) return;

    const handleWindowPointerMove = (e: PointerEvent) => {
      if (draggingId && dragStart) {
        scheduleComponentDrag(e.clientX, e.clientY);
      } else if (isPanning && panStart) {
        schedulePan(e.clientX - panStart.x, e.clientY - panStart.y);
      } else if (draggingWaypoint) {
        scheduleWaypointDrag(e.clientX, e.clientY);
      }
    };

    const handleWindowPointerUp = () => {
      if (draggingWaypoint) {
        if (waypointRafRef.current !== null) {
          cancelAnimationFrame(waypointRafRef.current);
          waypointRafRef.current = null;
        }
        if (hasDraggedWaypointRef.current) {
          onConnectionsChange(connectionsRef.current, false);
        }
        setDraggingWaypoint(null);
        hasDraggedWaypointRef.current = false;
        onDragEnd?.();
      }

      if (isPanning) {
        setIsPanning(false);
        setPanStart(null);
        setPan({ ...panRef.current });
        updatePinPositions();
      }

      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }

      if (draggingId) {
        const usbEl = document.getElementById(`usb-power-assembly-${draggingId}`);
        if (usbEl) {
          usbEl.style.transform = "";
        }
        if (hasDraggedCompRef.current) {
          onComponentsChange(componentsRef.current, false);
          setPinPositions({ ...pinPositionsRef.current });
        }
        setDraggingId(null);
        setDragStart(null);
        hasDraggedCompRef.current = false;
        initialDragPinPositionsRef.current = {};
        requestAnimationFrame(updatePinPositions);
        onDragEnd?.();
      }
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
    };
  }, [
    draggingId,
    dragStart,
    draggingWaypoint,
    isPanning,
    onComponentsChange,
    onConnectionsChange,
    onDragEnd,
    panStart,
    scheduleComponentDrag,
    schedulePan,
    scheduleWaypointDrag,
    updatePinPositions,
  ]);

  // Right-click: UNHOLD / CANCEL IMMEDIATELY / EXIT CUSTOMIZATION
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (selectedPin) {
      setSelectedPin(null);
      setInProgressWaypoints([]);
      setAlignGuides(null);
      setHoveredPin(null);
    }
    setSelectedWireId(null);
    onSelectComponent(null);
  };

  // Component pointer down
  const handlePointerDownComponent = (
    event: React.PointerEvent,
    component: CircuitComponent
  ) => {
    if (event.button === 2) return;
    const target = event.target as HTMLElement | SVGElement | null;
    if (
      target?.closest(
        ".orbit-pin, .orbit-pin-socket-group, [data-pin-id], .orbit-interactive-button, .orbit-interactive-control, button, input"
      ) ||
      target?.closest("g")?.querySelector("[data-pin-id]")
    ) {
      return;
    }
    event.stopPropagation();
    hasDraggedCompRef.current = false;
    setDraggingId(component.id);
    setDragStart({
      pointerX: event.clientX,
      pointerY: event.clientY,
      compX: component.x,
      compY: component.y,
    });
    if (canvasRef.current) {
      const r = canvasRef.current.getBoundingClientRect();
      canvasRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
    // Cache current pin positions for this component for 0-DOM drag interpolation
    const prefix = `${component.id}:`;
    const initialPins: Record<string, PinPosition> = {};
    const currentPins = pinPositionsRef.current;
    for (const key in currentPins) {
      if (key.startsWith(prefix)) {
        const pos = currentPins[key];
        if (pos) {
          initialPins[key] = { x: pos.x, y: pos.y };
        }
      }
    }
    initialDragPinPositionsRef.current = initialPins;

    onSelectComponent(component);
    setSelectedWireId(null);
  };

  // =========================================================
  // PIN CLICK & WIRING
  // =========================================================
  const handlePinClick = (
    event: React.MouseEvent,
    componentId: string,
    pinId: string
  ) => {
    event.stopPropagation();

    // Guard against disabled pins (e.g. ICSP programming header)
    if (pinId.toUpperCase().startsWith("ICSP")) {
      return;
    }

    // If starting a new wire
    if (!selectedPin) {
      setSelectedPin({ componentId, pinId });
      setInProgressWaypoints([]);
      setSelectedWireId(null);
      return;
    }

    // If clicking the same start pin: cancel and unhold wire!
    if (
      selectedPin.componentId === componentId &&
      selectedPin.pinId === pinId
    ) {
      setSelectedPin(null);
      setInProgressWaypoints([]);
      setAlignGuides(null);
      setHoveredPin(null);
      return;
    }

    // Complete wire connection with all intermediate waypoints!
    let wireWaypoints = inProgressWaypoints.length > 0 ? inProgressWaypoints : undefined;
    if (!wireWaypoints && settings.autoRouteWires) {
      const startKey = getPinKey(selectedPin.componentId, selectedPin.pinId);
      const endKey = getPinKey(componentId, pinId);
      const startPos = pinPositions[startKey];
      const endPos = pinPositions[endKey];
      if (startPos && endPos) {
        const route = calculateOrthogonalRoute(startPos, endPos);
        if (route.length > 2) {
          wireWaypoints = route.slice(1, -1);
        }
      }
    }

    const defaultColor = getDefaultWireColor(selectedPin.pinId, pinId);
    const newConnections = addConnection(
      connections,
      selectedPin,
      { componentId, pinId },
      defaultColor,
      wireWaypoints
    );

    onConnectionsChange(newConnections);
    setSelectedPin(null);
    setInProgressWaypoints([]);
    setAlignGuides(null);
    setHoveredPin(null);
  };

  // =========================================================
  // DRAG & DROP FROM SIDEBAR PALETTE
  // =========================================================
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = "copy";
    if (!isDragOverCanvas) {
      setIsDragOverCanvas(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!canvasRef.current?.contains(e.relatedTarget as Node)) {
      setIsDragOverCanvas(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverCanvas(false);

    let type = "";
    let name = "";

    const rawData = e.dataTransfer.getData("application/orbit-component");
    if (rawData) {
      try {
        const parsed = JSON.parse(rawData);
        type = parsed.type || "";
        name = parsed.name || "";
      } catch {
        // Ignored
      }
    }

    if (!type) {
      type =
        e.dataTransfer.getData("componentType") ||
        e.dataTransfer.getData("text/plain") ||
        "";
      name = e.dataTransfer.getData("componentName") || type;
    }

    if (!type) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const canvasRect = canvas.getBoundingClientRect();

    // Visual footprint centering offsets
    let offsetX = 35;
    let offsetY = 30;

    if (type === "astronics-alpha") {
      offsetX = 210;
      offsetY = 187;
    } else if (type === "breadboard") {
      offsetX = 180;
      offsetY = 75;
    } else if (type === "battery-9v") {
      offsetX = 45;
      offsetY = 55;
    } else if (type === "lcd-16x2") {
      offsetX = 130;
      offsetY = 45;
    } else if (type === "oled") {
      offsetX = 64;
      offsetY = 45;
    } else if (type === "tm1637") {
      offsetX = 98;
      offsetY = 50;
    } else if (type === "keypad-4x4") {
      offsetX = 70;
      offsetY = 70;
    }

    let clientX = e.clientX;
    let clientY = e.clientY;
    if (settings.grid !== "none") {
      // Keep dropped component within the cutting mat grid boundaries
      const minX = canvasRect.left + 36 + offsetX;
      const maxX = canvasRect.right - 36 - offsetX;
      const minY = canvasRect.top + 36 + offsetY;
      const maxY = canvasRect.bottom - 36 - offsetY;
      if (maxX > minX) {
        clientX = Math.max(minX, Math.min(maxX, clientX));
      }
      if (maxY > minY) {
        clientY = Math.max(minY, Math.min(maxY, clientY));
      }
    }

    let dropX = Math.round((clientX - canvasRect.left - pan.x) / zoomFactor - offsetX);
    let dropY = Math.round((clientY - canvasRect.top - pan.y) / zoomFactor - offsetY);
    if (settings.snapToGrid) {
      dropX = Math.round(dropX / 12) * 12;
      dropY = Math.round(dropY / 12) * 12;
    }

    if (onDropComponent) {
      onDropComponent(type, name || type, Math.max(20, dropX), Math.max(20, dropY));
    }
  };

  // Compute live connection guidance
  const activeGuidance =
    selectedPin && hoveredPin
      ? evaluatePinGuidance(selectedPin, hoveredPin, components)
      : null;

  // Find selected wire object
  const activeSelectedWire = connections.find((c) => c.id === selectedWireId);

  return (
    <div
      ref={canvasRef}
      className={`orbit-circuit-canvas ${isDragOverCanvas ? "orbit-canvas-drag-active" : ""}`}
      style={{
        cursor: isPanning ? "grabbing" : selectedPin ? "crosshair" : "default",
      }}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleCanvasPointerUp}
      onContextMenu={handleContextMenu}
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Authentic Cutting Mat Grid with Solid Outer Perimeter & Rounded Inner Boundary */}
      {settings.grid !== "none" && (
        <div
          ref={gridLayerRef}
          className="orbit-mat-grid-layer"
          data-grid={settings.grid}
          style={{ ...gridLayerStyle, zIndex: 0 }}
        />
      )}

      {/* Workspace Viewport Container with Dynamic Grid Cutting Mat Boundaries */}
      <div
        className="orbit-canvas-clipping-wrapper"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          clipPath: settings.grid === "none" ? "none" : "inset(28px round 20px)",
          zIndex: 5,
        }}
      >
        {/* Empty Workspace Card — Always centered inside the active Canvas viewport */}
        {components.length === 0 && (
          <div
            className="orbit-empty-canvas-state"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <div className="flex items-center justify-center">
              <svg
                width="48"
                height="48"
                viewBox="0 0 48 48"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                style={{ shapeRendering: "geometricPrecision" }}
              >
                <g transform="rotate(90 24 24)">
                  <path
                    d="M 24 5 L 41 14.8 V 33.2 L 24 43 L 7 33.2 V 14.8 Z"
                    stroke="var(--card-accent, #52d689)"
                    strokeWidth="2.4"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  <line x1="21" y1="5.5" x2="21" y2="12" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="27" y1="5.5" x2="27" y2="12" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="21" y1="36" x2="21" y2="42.5" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="27" y1="36" x2="27" y2="42.5" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="7" y1="20" x2="14" y2="20" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="7" y1="24" x2="15.5" y2="24" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="7" y1="28" x2="14" y2="28" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="34" y1="20" x2="41" y2="20" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="32.5" y1="24" x2="41" y2="24" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <line x1="34" y1="28" x2="41" y2="28" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="24" cy="24" r="5.5" stroke="var(--card-accent, #52d689)" strokeWidth="2.2" />
                  <circle cx="24" cy="24" r="2" fill="var(--card-accent, #52d689)" />
                </g>
              </svg>
            </div>
            <h3 className="orbit-empty-title">Workspace is Empty</h3>
            <p className="orbit-empty-desc">
              Drag the <strong>Astronics Alpha</strong> board or components from the library to begin designing.
            </p>
            <div className="orbit-empty-actions">
              {onAddBoard && (
                <button
                  type="button"
                  className="orbit-empty-btn-primary"
                  onClick={onAddBoard}
                >
                  + Place Astronics Alpha Board
                </button>
              )}
              {onLoadDemo && (
                <button
                  type="button"
                  className="orbit-empty-btn-secondary"
                  onClick={onLoadDemo}
                >
                  <span>Load Demo Circuit</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Infinite Transformed Canvas Viewport */}
        <div
          ref={viewportRef}
          className="orbit-canvas-viewport"
          style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomFactor})`,
          transformOrigin: "0 0",
          willChange: "transform",
          width: "100%",
          height: "100%",
          position: "absolute",
          top: 0,
          left: 0,
        }}
      >
        {/* =========================================================
            INVISIBLE CANVAS CENTER POINT ANCHOR
        ========================================================= */}
        <div
          id="orbit-canvas-center-point"
          style={{
            position: "absolute",
            left: `${CANVAS_CENTER_X}px`,
            top: `${CANVAS_CENTER_Y}px`,
            width: "1px",
            height: "1px",
            visibility: "hidden",
            pointerEvents: "none",
            opacity: 0,
          }}
          aria-hidden="true"
        />

        {/* =========================================================
            RENDER CIRCUIT COMPONENTS & ASTRONIA BOARD
        ========================================================= */}
        {components.map((component) => {
          const isAstronicsBoard = component.type === "astronics-alpha";
          const isSelected = selectedComponent?.id === component.id;

          if (isAstronicsBoard) {
            return (
              <div
                key={component.id}
                ref={(el) => {
                  componentElementRefs.current[component.id] = el;
                }}
                className={`orbit-component orbit-board-wrapper-draggable ${draggingId === component.id ? "is-dragging" : ""}`}
                style={{
                  left: component.x,
                  top: component.y,
                  transform: `rotate(${component.rotation}deg)`,
                  width: "420px",
                  height: "366px",
                  position: "absolute",
                  zIndex: draggingId === component.id ? 12 : isSelected ? 7 : 5,
                  pointerEvents: "none",
                }}
                onPointerDown={(e) => handlePointerDownComponent(e, component)}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectComponent(component);
                  setSelectedWireId(null);
                }}
              >
                <AstronicsBoard
                  component={component}
                  selectedPinId={
                    selectedPin?.componentId === component.id
                      ? selectedPin.pinId
                      : null
                  }
                  onPinClick={handlePinClick}
                  onResetClick={onResetBoard}
                  registerPinRef={registerPinRef}
                  showPinLabels={settings.showPinLabels}
                  highlightPowerRails={settings.highlightPowerRails}
                  ledStates={{
                    led1: Boolean(
                      simulationState?.mcuPinStates?.["D13"] ??
                      simulationState?.mcuPinStates?.["13"]
                    ),
                    led2: Boolean(simulationState?.isSimulating),
                    led3: isUploading || Boolean(simulationState?.isSimulating && (simulationState?.activeLeds.size ?? 0) > 0),
                  }}
                  isUploading={isUploading}
                />
              </div>
            );
          }

          // Electronic Components
          const currentSelectedPinId =
            selectedPin?.componentId === component.id ? selectedPin.pinId : null;

          return (
            <div
              key={component.id}
              ref={(el) => {
                componentElementRefs.current[component.id] = el;
              }}
              className={`orbit-component orbit-realistic-component-wrapper ${draggingId === component.id ? "is-dragging" : ""}`}
              style={{
                left: component.x,
                top: component.y,
                transform: `rotate(${component.rotation}deg)`,
                position: "absolute",
                zIndex: draggingId === component.id ? 12 : isSelected ? 8 : component.type === "breadboard" ? 4 : 6,
                background: "transparent",
                border: "none",
                pointerEvents: "none",
                padding: 0,
              }}
              onPointerDown={(event) => handlePointerDownComponent(event, component)}
              onClick={(event) => {
                event.stopPropagation();
                onSelectComponent(component);
                setSelectedWireId(null);
              }}
            >
              {component.type === "led" && (
                <LedVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isGlowing={simulationState?.activeLeds.has(component.id) ?? false}
                  isBurst={simulationState?.burstLeds?.has(component.id) ?? false}
                  burstReason={simulationState?.burstLedReasons?.[component.id]}
                />
              )}

              {component.type === "resistor" && (
                <ResistorVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                />
              )}

              {component.type === "push-button" && (
                <PushButtonVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isPressed={Boolean(
                    (simulationState?.buttonStates && simulationState.buttonStates[component.id]) ||
                    component.properties["isPressed"] ||
                    component.properties["pressed"] ||
                    component.properties["state"] === "pressed" ||
                    component.properties["state"] === "on"
                  )}
                  onButtonToggle={onButtonToggle}
                />
              )}

              {component.type === "ultrasonic" && (
                <UltrasonicVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeSensors.has(component.id) ?? false}
                  onPropertyChange={onPropertyChange}
                />
              )}

              {component.type === "servo" && (
                <ServoVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeServos.has(component.id) ?? false}
                  servoAngle={simulationState?.servoAngles?.[component.id]}
                />
              )}

              {component.type === "buzzer" && (
                <BuzzerVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeBuzzers.has(component.id) ?? false}
                />
              )}

              {component.type === "breadboard" && (
                <BreadboardVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  showPinLabels={settings.showPinLabels}
                  highlightPowerRails={settings.highlightPowerRails}
                />
              )}

              {component.type === "potentiometer" && (
                <PotentiometerVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  onPropertyChange={onPropertyChange}
                />
              )}

              {component.type === "capacitor" && (
                <CapacitorVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                />
              )}

              {component.type === "diode" && (
                <DiodeVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                />
              )}

              {component.type === "rgb-led" && (
                <RgbLedVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  activeChannels={simulationState?.rgbLedChannels?.[component.id]}
                  isBurst={simulationState?.burstLeds?.has(component.id) ?? false}
                  burstReason={simulationState?.burstLedReasons?.[component.id]}
                />
              )}

              {component.type === "slide-switch" && (
                <SlideSwitchVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  onPropertyChange={onPropertyChange}
                />
              )}

              {component.type === "photoresistor" && (
                <PhotoresistorVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  onPropertyChange={onPropertyChange}
                  isActive={simulationState?.activeSensors.has(component.id) ?? false}
                />
              )}

              {component.type === "transistor-npn" && (
                <TransistorNpnVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeTransistors?.has(component.id) ?? false}
                />
              )}

              {component.type === "dc-motor" && (
                <DcMotorVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeMotors?.has(component.id) ?? false}
                />
              )}

              {component.type === "battery-9v" && (
                <BatteryVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={Boolean(
                    simulationState?.isSimulating &&
                      connections.some(
                        (c) =>
                          c.from.componentId === component.id || c.to.componentId === component.id
                      )
                  )}
                />
              )}

              {component.type === "lcd-16x2" && (
                <Lcd16x2Visual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeLcds?.has(component.id) ?? false}
                  lcdText={simulationState?.lcdOutputs?.[component.id]}
                />
              )}

              {component.type === "oled" && (
                <OledVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeLcds?.has(component.id) ?? false}
                  lcdText={simulationState?.lcdOutputs?.[component.id]}
                  onPropertyChange={onPropertyChange}
                />
              )}

              {component.type === "tm1637" && (
                <Tm1637Visual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeLcds?.has(component.id) ?? false}
                  tm1637Output={simulationState?.tm1637Outputs?.[component.id]}
                  onPropertyChange={onPropertyChange}
                />
              )}

              {component.type === "pir-sensor" && (
                <PirSensorVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  onPropertyChange={onPropertyChange}
                  isActive={simulationState?.activeSensors.has(component.id) ?? false}
                />
              )}

              {component.type === "dht11" && (
                <Dht11Visual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  isActive={simulationState?.activeSensors.has(component.id) ?? false}
                />
              )}

              {component.type === "keypad-4x4" && (
                <KeypadVisual
                  component={component}
                  selectedPinId={currentSelectedPinId}
                  onPinClick={handlePinClick}
                  registerPinRef={registerPinRef}
                  onPropertyChange={onPropertyChange}
                />
              )}
            </div>
          );
        })}

        {/* =========================================================
            USB TYPE-B POWER SOURCE CABLE
            Connects from the top workbench to the board USB port
        ========================================================= */}
        {components
          .filter((c) => c.type === "astronics-alpha")
          .map((board) => (
            <UsbPowerCable
              key={`usb-power-${board.id}`}
              board={board}
              isSimulating={Boolean(simulationState?.isSimulating)}
              onToggleSimulating={onToggleSimulation}
            />
          ))}

        {/* =========================================================
            FREE-SHAPE WIRES (With Bend Waypoints & Handles)
        ========================================================= */}
        <svg
          className="orbit-wires"
          width="100%"
          height="100%"
          style={{ position: "absolute", top: 0, left: 0, overflow: "visible", pointerEvents: "none", zIndex: 15 }}
        >
          {connections.map((connection) => {
            const fromKey = getPinKey(
              connection.from.componentId,
              connection.from.pinId
            );
            const toKey = getPinKey(
              connection.to.componentId,
              connection.to.pinId
            );

            if (
              connection.from.pinId.toUpperCase().startsWith("ICSP") ||
              connection.to.pinId.toUpperCase().startsWith("ICSP")
            ) {
              return null;
            }

            const from = pinPositions[fromKey];
            const to = pinPositions[toKey];

            if (!from || !to) return null;

            const isSelected = selectedWireId === connection.id;
            const wireColor =
              connection.color ??
              getDefaultWireColor(connection.from.pinId, connection.to.pinId);

            // Construct points sequence: Start Pin -> Waypoints -> End Pin
            const points: WirePoint[] = [from, ...(connection.waypoints ?? []), to];
            const pathData = getCurvedWireSplinePath(points);

            return (
              <g
                key={connection.id}
                style={{ pointerEvents: selectedPin ? "none" : "auto" }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSelectedWireId(null);
                  onSelectComponent(null);
                }}
                onPointerDown={(e) => {
                  if (e.button === 2) return;
                  if (!selectedPin) {
                    e.stopPropagation();
                  }
                }}
                onPointerUp={(e) => {
                  if (e.button === 2) return;
                  if (!selectedPin) {
                    e.stopPropagation();
                  }
                }}
              >
                {/* Slim click/hover boundary that does not block neighboring pins */}
                <path
                  ref={(el) => setWireDomEl(connection.id, "hit", el)}
                  d={pathData}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="10"
                  style={{ cursor: "pointer" }}
                  onPointerDown={(e) => {
                    if (e.button === 2) return;
                    e.stopPropagation();
                  }}
                  onPointerUp={(e) => {
                    if (e.button === 2) return;
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedWireId(connection.id);
                    onSelectComponent(null);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    const canvas = canvasRef.current;
                    if (!canvas) return;
                    const canvasRect = canvas.getBoundingClientRect();
                    let clickX = Math.round((e.clientX - canvasRect.left - pan.x) / zoomFactor);
                    let clickY = Math.round((e.clientY - canvasRect.top - pan.y) / zoomFactor);
                    if (settings.snapToGrid) {
                      clickX = Math.round(clickX / 12) * 12;
                      clickY = Math.round(clickY / 12) * 12;
                    }

                    // Insert new bend point at double-clicked coordinates
                    const updatedWaypoints = insertWaypoint(
                      connection,
                      { x: clickX, y: clickY },
                      from,
                      to
                    );
                    const updatedConns = connections.map((c) =>
                      c.id === connection.id ? { ...c, waypoints: updatedWaypoints } : c
                    );
                    connectionsRef.current = updatedConns;
                    onConnectionsChange(updatedConns);
                    setSelectedWireId(connection.id);
                  }}
                />

                {/* Wire Outer Drop Shadow / Selection Halo */}
                <path
                  ref={(el) => setWireDomEl(connection.id, "shadow", el)}
                  d={pathData}
                  fill="none"
                  stroke={isSelected ? "#38bdf8" : "rgba(0,0,0,0.3)"}
                  strokeWidth={isSelected ? "4.5" : "3.0"}
                  strokeLinecap="round"
                />

                {/* Slim Rubber Insulation Wire Body */}
                <path
                  ref={(el) => setWireDomEl(connection.id, "body", el)}
                  d={pathData}
                  fill="none"
                  stroke={wireColor}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  className="orbit-wire"
                />

                {/* Terminal Connector Collars (Crimp Ferrules at both pin ends) */}
                <circle
                  ref={(el) => setWireDomEl(connection.id, "fromOuter", el)}
                  cx={from.x}
                  cy={from.y}
                  r="3.2"
                  fill="#0f172a"
                  stroke="#475569"
                  strokeWidth="0.8"
                  style={{ pointerEvents: "none" }}
                />
                <circle
                  ref={(el) => setWireDomEl(connection.id, "fromInner", el)}
                  cx={from.x}
                  cy={from.y}
                  r="1.8"
                  fill={wireColor}
                  style={{ pointerEvents: "none" }}
                />

                <circle
                  ref={(el) => setWireDomEl(connection.id, "toOuter", el)}
                  cx={to.x}
                  cy={to.y}
                  r="3.2"
                  fill="#0f172a"
                  stroke="#475569"
                  strokeWidth="0.8"
                  style={{ pointerEvents: "none" }}
                />
                <circle
                  ref={(el) => setWireDomEl(connection.id, "toInner", el)}
                  cx={to.x}
                  cy={to.y}
                  r="1.8"
                  fill={wireColor}
                  style={{ pointerEvents: "none" }}
                />

                {/* Interactive Waypoint Handles (Visible when wire is selected) */}
                {isSelected &&
                  connection.waypoints?.map((wp, wpIndex) => {
                    if (typeof wp?.x !== "number" || typeof wp?.y !== "number" || !isFinite(wp.x) || !isFinite(wp.y)) {
                      return null;
                    }
                    const isBeingDragged =
                      draggingWaypoint?.wireId === connection.id && draggingWaypoint?.index === wpIndex;

                    return (
                      <g key={wpIndex} style={{ pointerEvents: "auto" }}>
                        <circle
                          ref={(el) => {
                            waypointHandleRefs.current[`${connection.id}:${wpIndex}`] = el;
                          }}
                          cx={wp.x}
                          cy={wp.y}
                          r="6.5"
                          fill="#ffffff"
                          stroke={isBeingDragged ? "#0284c7" : "#0284c7"}
                          strokeWidth="2.5"
                          className="orbit-waypoint-handle"
                          style={{ cursor: isBeingDragged ? "grabbing" : "grab" }}
                          onPointerDown={(e) => {
                            if (e.button === 2) return;
                            e.stopPropagation();
                            if (canvasRef.current) {
                              const r = canvasRef.current.getBoundingClientRect();
                              canvasRectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
                            }
                            setDraggingWaypoint({ wireId: connection.id, index: wpIndex });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            // Double-click waypoint to remove this bend!
                            const filtered = connection.waypoints?.filter((_, i) => i !== wpIndex);
                            onConnectionsChange(
                              connections.map((c) =>
                                c.id === connection.id ? { ...c, waypoints: filtered } : c
                              )
                            );
                          }}
                          aria-label="Drag to reshape wire • Double-click to remove bend"
                        />
                      </g>
                    );
                  })}
              </g>
            );
          })}

          {/* =========================================================
              LIVE DRAWING WIRE (Elastic Band with Custom Bends)
          ========================================================= */}
          {selectedPin && liveCursorPos && (
            (() => {
              const startKey = getPinKey(selectedPin.componentId, selectedPin.pinId);
              const startPos = pinPositions[startKey];
              if (!startPos) return null;

              const livePoints: WirePoint[] = [
                startPos,
                ...inProgressWaypoints,
                liveCursorPos,
              ];
              const livePath = getCurvedWireSplinePath(livePoints);
              const liveColor = getDefaultWireColor(selectedPin.pinId, "TEMP");

              return (
                <g style={{ pointerEvents: "none" }}>
                  {/* ── Alignment Guide Lines ── */}
                  {alignGuides && alignGuides.v && (
                    <line
                      x1={alignGuides.anchorX} y1={-10000}
                      x2={alignGuides.anchorX} y2={10000}
                      stroke="#38bdf8" strokeWidth="0.8" opacity="0.55"
                      strokeDasharray="6 4"
                    />
                  )}
                  {alignGuides && alignGuides.h && (
                    <line
                      x1={-10000} y1={alignGuides.anchorY}
                      x2={10000} y2={alignGuides.anchorY}
                      stroke="#38bdf8" strokeWidth="0.8" opacity="0.55"
                      strokeDasharray="6 4"
                    />
                  )}
                  {/* Alignment crosshair asterisk at snap intersection */}
                  {alignGuides && (alignGuides.h || alignGuides.v) && (
                    <g transform={`translate(${liveCursorPos.x},${liveCursorPos.y})`}>
                      <line x1={-4} y1={0} x2={4} y2={0} stroke="#fbbf24" strokeWidth="1.2" />
                      <line x1={0} y1={-4} x2={0} y2={4} stroke="#fbbf24" strokeWidth="1.2" />
                      <line x1={-3} y1={-3} x2={3} y2={3} stroke="#fbbf24" strokeWidth="1" />
                      <line x1={-3} y1={3} x2={3} y2={-3} stroke="#fbbf24" strokeWidth="1" />
                    </g>
                  )}
                  <path
                    d={livePath}
                    fill="none"
                    stroke="rgba(0,0,0,0.3)"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <path
                    d={livePath}
                    fill="none"
                    stroke={liveColor}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray="5 3"
                  />
                  {/* Start Ferrule */}
                  <circle cx={startPos.x} cy={startPos.y} r="3.2" fill="#0f172a" stroke="#6ee7b7" strokeWidth="1" />

                  {/* Intermediate Placed Waypoint Joint Nodes */}
                  {inProgressWaypoints.map((wp, i) => (
                    <circle
                      key={i}
                      cx={wp.x}
                      cy={wp.y}
                      r="3.5"
                      fill="#ffffff"
                      stroke={liveColor}
                      strokeWidth="1.8"
                    />
                  ))}

                  {/* Cursor Lead Node */}
                  <circle cx={liveCursorPos.x} cy={liveCursorPos.y} r="3.5" fill={liveColor} stroke="#ffffff" strokeWidth="1.2" />
                </g>
              );
            })()
          )}
        </svg>
      </div>
      </div>

      {/* Cutting Mat Border Frame Overlay (drawn on top of components so components slide under it) */}
      {settings.grid !== "none" && (
        <div
          className="orbit-mat-border-overlay"
          style={{
            position: "absolute",
            inset: "28px",
            borderRadius: "20px",
            border: "1.5px solid var(--canvas-mat-border, rgba(58, 131, 100, 0.75))",
            background: "transparent",
            pointerEvents: "none",
            zIndex: 20,
          }}
          aria-hidden="true"
        />
      )}

      {/* =========================================================
          FLOATING WIRE COLOR PICKER TOOLBAR
      ========================================================= */}
      {activeSelectedWire && (
        <div
          className="orbit-wire-color-picker-bar"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <span style={{ fontSize: "11px", fontWeight: 700, color: "#cbd5e1", marginRight: "6px" }}>
            Wire Color:
          </span>
          {CIRCUIT_WIRE_COLORS.map((item) => (
            <button
              key={item.color}
              type="button"
              className="orbit-color-swatch"
              style={{
                backgroundColor: item.color,
                border: activeSelectedWire.color === item.color ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.3)",
              }}
              aria-label={item.label}
              onPointerDown={(e) => e.stopPropagation()}
              onPointerUp={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onConnectionsChange(
                  connections.map((c) =>
                    c.id === activeSelectedWire.id ? { ...c, color: item.color } : c
                  )
                );
              }}
            />
          ))}

          <div style={{ width: "1px", height: "18px", background: "#334155", margin: "0 6px" }} />

          <button
            type="button"
            className="orbit-btn-danger"
            style={{ width: "auto", padding: "4px 8px", marginTop: 0 }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onConnectionsChange(removeConnection(connections, activeSelectedWire.id));
              setSelectedWireId(null);
            }}
          >
            Delete Wire
          </button>
        </div>
      )}



      {activeGuidance && (
        <div className={`orbit-guidance-toast ${activeGuidance.status}`}>
          {activeGuidance.message}
        </div>
      )}
    </div>
  );
});

export default CircuitCanvas;