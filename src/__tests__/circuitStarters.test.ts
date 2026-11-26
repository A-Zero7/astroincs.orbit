import { describe, it, expect } from "vitest";
import { PROJECT_PRESETS } from "../core/templates/projectTemplates";

// Component bounding box dimensions based on ComponentVisuals SVG and board layout
const COMPONENT_DIMENSIONS: Record<string, { width: number; height: number }> = {
  "astronics-alpha": { width: 420, height: 374 },
  "breadboard": { width: 528, height: 274 },
  "ultrasonic": { width: 160, height: 100 },
  "servo": { width: 130, height: 120 },
  "dc-motor": { width: 120, height: 114 },
  "battery-9v": { width: 100, height: 120 },
  "led": { width: 100, height: 120 },
  "resistor": { width: 130, height: 50 },
  "push-button": { width: 90, height: 90 },
  "buzzer": { width: 100, height: 100 },
  "dht11": { width: 90, height: 100 },
  "oled": { width: 190, height: 150 },
  "potentiometer": { width: 100, height: 110 },
  "photoresistor": { width: 90, height: 90 },
  "slide-switch": { width: 90, height: 70 },
  "lcd-16x2": { width: 200, height: 100 },
};

function doBoxesIntersect(
  boxA: { left: number; top: number; right: number; bottom: number },
  boxB: { left: number; top: number; right: number; bottom: number }
): boolean {
  return !(
    boxA.right <= boxB.left ||
    boxA.left >= boxB.right ||
    boxA.bottom <= boxB.top ||
    boxA.top >= boxB.bottom
  );
}

describe("Circuit Starters (2D Design & IDE Firmware)", () => {
  const STARTER_IDS = [
    "template-smart",
    "template-rover",
    "template-traffic-light",
    "template-traffic",
    "template-sensor",
    "template-weather",
    "template-theremin",
    "template-servo-sweep",
    "template-blank",
    "template-motor",
    "template-drone",
    "template-blink",
    "proj-smart-home",
    "proj-temp-logger",
    "proj-motor-ctrl",
    "proj-led-matrix",
  ];

  it("should have all 16 circuit starters registered in PROJECT_PRESETS", () => {
    for (const id of STARTER_IDS) {
      expect(PROJECT_PRESETS[id], `Missing starter preset: ${id}`).toBeDefined();
    }
  });

  STARTER_IDS.forEach((starterId) => {
    describe(`Starter: ${starterId}`, () => {
      const preset = PROJECT_PRESETS[starterId]!;

      it("should have metadata, valid components and connections", () => {
        expect(preset.name).toBeTruthy();
        expect(preset.description).toBeTruthy();
        expect(preset.components.length).toBeGreaterThanOrEqual(2);
        expect(preset.code).toContain("setup()");
        expect(preset.code).toContain("loop()");
      });

      it("should NOT overlap any component with any other component (Zero Bounding-Box Overlap)", () => {
        const comps = preset.components;

        for (let i = 0; i < comps.length; i++) {
          const compA = comps[i]!;
          const dimA = COMPONENT_DIMENSIONS[compA.type] ?? { width: 100, height: 100 };
          const boxA = {
            left: compA.x,
            top: compA.y,
            right: compA.x + dimA.width,
            bottom: compA.y + dimA.height,
          };

          for (let j = i + 1; j < comps.length; j++) {
            const compB = comps[j]!;
            const dimB = COMPONENT_DIMENSIONS[compB.type] ?? { width: 100, height: 100 };
            const boxB = {
              left: compB.x,
              top: compB.y,
              right: compB.x + dimB.width,
              bottom: compB.y + dimB.height,
            };

            const overlaps = doBoxesIntersect(boxA, boxB);
            expect(
              overlaps,
              `Collision detected between "${compA.name}" (${compA.type} at [${compA.x}, ${compA.y}]) and "${compB.name}" (${compB.type} at [${compB.x}, ${compB.y}]) in ${starterId}`
            ).toBe(false);
          }
        }
      });

      it("should have valid connection endpoints referring to existing components", () => {
        const compIds = new Set(preset.components.map((c) => c.id));
        for (const conn of preset.connections) {
          expect(
            compIds.has(conn.from.componentId),
            `Connection ${conn.id} from.componentId '${conn.from.componentId}' not found in ${starterId}`
          ).toBe(true);
          expect(
            compIds.has(conn.to.componentId),
            `Connection ${conn.id} to.componentId '${conn.to.componentId}' not found in ${starterId}`
          ).toBe(true);
        }
      });
    });
  });
});
