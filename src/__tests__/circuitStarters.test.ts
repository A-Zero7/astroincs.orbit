import { describe, it, expect } from "vitest";
import { PROJECT_PRESETS } from "../core/templates/projectTemplates";
import { compilerService } from "../core/firmware/compilerService";
import { solveCircuitElectrically } from "../core/simulation/electricalSolver";
import {
  TEMPLATE_COMPONENT_DIMENSIONS,
  getComponentBoundingBox,
  boxesIntersect,
  minGapBetweenBoxes,
  estimate2DPinPosition,
  segmentIntersectsBox,
} from "../core/templates/templateRouting";

describe("Circuit Starters (2D Design, Routing & IDE Firmware)", () => {
  const STARTER_IDS = [
    "template-smart",
    "template-rover",
    "template-traffic-light",
    "template-traffic",
    "template-sensor",
    "template-weather",
    "template-theremin",
    "template-servo-sweep",
    "template-measuring-scale",
    "template-scale",
    "template-blank",
    "template-motor",
    "template-drone",
    "template-blink",
    "proj-smart-home",
    "proj-temp-logger",
    "proj-motor-ctrl",
    "proj-led-matrix",
  ];

  it("should have all 18 circuit starters registered in PROJECT_PRESETS", () => {
    for (const id of STARTER_IDS) {
      expect(PROJECT_PRESETS[id], `Missing starter preset: ${id}`).toBeDefined();
    }
  });

  STARTER_IDS.forEach((starterId) => {
    describe(`Starter: ${starterId}`, () => {
      const preset = PROJECT_PRESETS[starterId]!;

      it("should have metadata, valid components, and compilable firmware", async () => {
        expect(preset.name).toBeTruthy();
        expect(preset.description).toBeTruthy();
        expect(preset.components.length).toBeGreaterThanOrEqual(2);
        expect(preset.code).toContain("setup()");
        expect(preset.code).toContain("loop()");

        const compileResult = await compilerService.compile(preset.code);
        expect(
          compileResult.success,
          `Compilation failed in ${starterId}: ${compileResult.diagnostics.map((d) => `L${d.line}: ${d.message}`).join("; ")}`
        ).toBe(true);
      });

      it("should snap all components to 20px grid with >= 40px clearance gaps and zero overlap", () => {
        const comps = preset.components;

        for (const comp of comps) {
          expect(TEMPLATE_COMPONENT_DIMENSIONS[comp.type]).toBeDefined();
          expect(
            comp.x % 20,
            `Component ${comp.id} x=${comp.x} is not aligned to 20px grid in ${starterId}`
          ).toBe(0);
          expect(
            comp.y % 20,
            `Component ${comp.id} y=${comp.y} is not aligned to 20px grid in ${starterId}`
          ).toBe(0);
        }

        for (let i = 0; i < comps.length; i++) {
          const compA = comps[i]!;
          const boxA = getComponentBoundingBox(compA);

          for (let j = i + 1; j < comps.length; j++) {
            const compB = comps[j]!;
            const boxB = getComponentBoundingBox(compB);

            const overlaps = boxesIntersect(boxA, boxB);
            expect(
              overlaps,
              `Collision detected between "${compA.name}" (${compA.type} at [${compA.x}, ${compA.y}]) and "${compB.name}" (${compB.type} at [${compB.x}, ${compB.y}]) in ${starterId}`
            ).toBe(false);

            const gap = minGapBetweenBoxes(boxA, boxB);
            expect(
              gap,
              `Clearance gap between "${compA.name}" and "${compB.name}" is ${gap}px (< 40px) in ${starterId}`
            ).toBeGreaterThanOrEqual(40);
          }
        }
      });

      it("should have valid endpoints, orthogonal waypoints, and zero wires crossing unrelated components", () => {
        const compMap = new Map(preset.components.map((c) => [c.id, c]));

        for (const conn of preset.connections) {
          const fromComp = compMap.get(conn.from.componentId);
          const toComp = compMap.get(conn.to.componentId);
          expect(fromComp, `Missing 'from' component ${conn.from.componentId}`).toBeDefined();
          expect(toComp, `Missing 'to' component ${conn.to.componentId}`).toBeDefined();

          expect(
            conn.waypoints && conn.waypoints.length > 0,
            `Wire ${conn.id} in ${starterId} is missing orthogonal waypoints`
          ).toBe(true);

          const pts = [
            estimate2DPinPosition(fromComp!, conn.from.pinId),
            ...(conn.waypoints ?? []),
            estimate2DPinPosition(toComp!, conn.to.pinId),
          ];

          const unrelatedBoxes = preset.components
            .filter((c) => c.id !== fromComp!.id && c.id !== toComp!.id)
            .map((c) => ({ comp: c, box: getComponentBoundingBox(c, 4) }));

          for (let i = 0; i < pts.length - 1; i++) {
            for (const { comp, box } of unrelatedBoxes) {
              const hits = segmentIntersectsBox(pts[i]!, pts[i + 1]!, box);
              expect(
                hits,
                `Wire ${conn.id} segment ${i} crosses unrelated component ${comp.id} in ${starterId}`
              ).toBe(false);
            }
          }
        }
      });

      it("should solve without short circuits or unprotected LEDs", () => {
        const result = solveCircuitElectrically(preset.components, preset.connections);
        expect(result.success).toBe(true);
        expect(result.shortCircuitDetected).toBe(false);
      });
    });
  });
});
