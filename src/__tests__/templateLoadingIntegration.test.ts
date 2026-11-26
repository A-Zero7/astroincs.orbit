import { describe, it, expect } from "vitest";
import { PROJECT_PRESETS } from "../core/templates/projectTemplates";
import { astronicsAlpha } from "../core/components/alpha";
import { componentRegistry } from "../core/components/registry";

describe("Template Loading & Wiring Resolution Integration", () => {
  const alphaPinIds = new Set<string>(astronicsAlpha.pins.map((p) => p.id));
  // Add registered board aliases
  alphaPinIds.add("GND");
  alphaPinIds.add("GND_DIGITAL");
  alphaPinIds.add("VCC");
  alphaPinIds.add("5V");
  alphaPinIds.add("3.3V");
  alphaPinIds.add("3V3");
  alphaPinIds.add("SDA");
  alphaPinIds.add("SCL");
  for (let i = 0; i <= 13; i++) {
    alphaPinIds.add(String(i));
    alphaPinIds.add(`D${i}`);
  }

  const registryPinMap = new Map<string, Set<string>>(
    componentRegistry.map((c) => {
      const pinSet = new Set(c.pins.map((p) => p.id));
      // Component-specific aliases handled in visuals
      if (c.id === "ultrasonic") {
        pinSet.add("trigger");
        pinSet.add("trig");
      }
      return [c.id, pinSet];
    })
  );

  const presetEntries = Object.entries(PROJECT_PRESETS);

  it("should have all starter templates populated and non-empty", () => {
    expect(presetEntries.length).toBeGreaterThanOrEqual(12);
  });

  presetEntries.forEach(([presetId, preset]) => {
    describe(`Template: ${preset.name} (${presetId})`, () => {
      it("should deep clone cleanly without mutating original template", () => {
        const clonedComps = JSON.parse(JSON.stringify(preset.components));
        const clonedConns = JSON.parse(JSON.stringify(preset.connections));
        expect(clonedComps).toHaveLength(preset.components.length);
        expect(clonedConns).toHaveLength(preset.connections.length);

        // Mutating clone should not mutate preset
        if (clonedComps[0]) {
          clonedComps[0].x += 999;
          expect(preset.components[0]?.x).not.toBe(clonedComps[0].x);
        }
      });

      it("should have valid C++ firmware with setup() and loop()", () => {
        expect(preset.code).toBeDefined();
        expect(preset.code.length).toBeGreaterThan(10);
        expect(preset.code).toMatch(/void\s+setup\s*\(/);
        expect(preset.code).toMatch(/void\s+loop\s*\(/);
      });

      it("should resolve all connection pin endpoints to valid board or component pins", () => {
        const compMap = new Map(preset.components.map((c) => [c.id, c]));

        for (const conn of preset.connections) {
          // Verify 'from' endpoint
          const fromComp = compMap.get(conn.from.componentId);
          expect(
            fromComp,
            `In ${presetId}, connection ${conn.id} references missing 'from' component "${conn.from.componentId}"`
          ).toBeDefined();

          if (fromComp?.type === "astronics-alpha") {
            expect(
              alphaPinIds.has(conn.from.pinId),
              `In ${presetId}, connection ${conn.id} references invalid board pin "${conn.from.pinId}"`
            ).toBe(true);
          } else if (fromComp) {
            const validPins = registryPinMap.get(fromComp.type);
            expect(
              validPins?.has(conn.from.pinId),
              `In ${presetId}, connection ${conn.id} references invalid pin "${conn.from.pinId}" on component "${fromComp.type}"`
            ).toBe(true);
          }

          // Verify 'to' endpoint
          const toComp = compMap.get(conn.to.componentId);
          expect(
            toComp,
            `In ${presetId}, connection ${conn.id} references missing 'to' component "${conn.to.componentId}"`
          ).toBeDefined();

          if (toComp?.type === "astronics-alpha") {
            expect(
              alphaPinIds.has(conn.to.pinId),
              `In ${presetId}, connection ${conn.id} references invalid board pin "${conn.to.pinId}"`
            ).toBe(true);
          } else if (toComp) {
            const validPins = registryPinMap.get(toComp.type);
            expect(
              validPins?.has(conn.to.pinId),
              `In ${presetId}, connection ${conn.id} references invalid pin "${conn.to.pinId}" on component "${toComp.type}"`
            ).toBe(true);
          }
        }
      });
    });
  });
});

