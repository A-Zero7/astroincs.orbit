import { describe, it, expect, vi } from "vitest";
import type { CircuitComponent } from "../core/types/circuit";

describe("Component Inspector Preview and Revert Logic", () => {
  interface ComponentSnapshot {
    id: string;
    name: string;
    rotation: number;
    properties: Record<string, any>;
  }

  // Model helper mirroring the snapshot and preview mechanics in ComponentInspector
  class InspectorController {
    public committedSnapshot: ComponentSnapshot | null = null;
    public hasUnappliedChanges = false;
    public callHistory: Array<{
      id: string;
      key: string;
      value: any;
      skipHistory?: boolean;
    }> = [];

    constructor(
      public component: CircuitComponent,
      private externalOnPropertyChange: (
        id: string,
        key: string,
        value: any,
        skipHistory?: boolean
      ) => void
    ) {
      this.committedSnapshot = {
        id: component.id,
        name: component.name || "",
        rotation: component.rotation || 0,
        properties: { ...(component.properties || {}) },
      };
    }

    public onPropertyChange(
      componentId: string,
      key: string,
      value: any,
      skipHistory = true
    ) {
      this.hasUnappliedChanges = true;
      this.callHistory.push({ id: componentId, key, value, skipHistory });
      this.externalOnPropertyChange(componentId, key, value, skipHistory);
      if (key === "name") {
        this.component.name = String(value);
      } else if (key === "rotation") {
        this.component.rotation = Number(value);
      } else {
        this.component.properties = {
          ...this.component.properties,
          [key]: value,
        };
      }
    }

    public applyCurrentConfiguration() {
      if (!this.component) return;
      this.callHistory.push({
        id: this.component.id,
        key: "name",
        value: this.component.name,
        skipHistory: false,
      });
      this.externalOnPropertyChange(
        this.component.id,
        "name",
        this.component.name,
        false
      );
      this.externalOnPropertyChange(
        this.component.id,
        "rotation",
        this.component.rotation,
        false
      );
      Object.entries(this.component.properties || {}).forEach(([k, v]) => {
        this.externalOnPropertyChange(this.component.id, k, v, false);
      });

      this.committedSnapshot = {
        id: this.component.id,
        name: this.component.name || "",
        rotation: this.component.rotation || 0,
        properties: { ...(this.component.properties || {}) },
      };
      this.hasUnappliedChanges = false;
    }

    public handleReset() {
      if (!this.committedSnapshot) return;
      this.revertToSnapshot(this.committedSnapshot);
      this.hasUnappliedChanges = false;
    }

    public handleClose() {
      if (this.hasUnappliedChanges && this.committedSnapshot) {
        this.revertToSnapshot(this.committedSnapshot);
        this.hasUnappliedChanges = false;
      }
    }

    private revertToSnapshot(snapshot: ComponentSnapshot) {
      this.externalOnPropertyChange(snapshot.id, "name", snapshot.name, true);
      this.externalOnPropertyChange(snapshot.id, "rotation", snapshot.rotation, true);
      this.component.name = snapshot.name;
      this.component.rotation = snapshot.rotation;
      this.component.properties = { ...snapshot.properties };
      Object.entries(snapshot.properties).forEach(([k, v]) => {
        this.externalOnPropertyChange(snapshot.id, k, v, true);
      });
    }
  }

  it("should record live preview modifications with skipHistory: true without committing", () => {
    const mockChange = vi.fn();
    const component: CircuitComponent = {
      id: "resistor-1",
      type: "resistor",
      name: "Resistor 1",
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: "1k", powerRating: "0.25W" },
    };

    const controller = new InspectorController(component, mockChange);
    expect(controller.hasUnappliedChanges).toBe(false);

    // User slides resistance
    controller.onPropertyChange(component.id, "resistance", "220");
    expect(controller.hasUnappliedChanges).toBe(true);
    expect(mockChange).toHaveBeenCalledWith("resistor-1", "resistance", "220", true);
    expect(component.properties.resistance).toBe("220");
  });

  it("should revert unapplied changes back to initial snapshot on reset", () => {
    const mockChange = vi.fn();
    const component: CircuitComponent = {
      id: "resistor-1",
      type: "resistor",
      name: "Resistor 1",
      x: 100,
      y: 100,
      rotation: 0,
      properties: { resistance: "1k", powerRating: "0.25W" },
    };

    const controller = new InspectorController(component, mockChange);
    controller.onPropertyChange(component.id, "resistance", "470");
    controller.onPropertyChange(component.id, "rotation", 90);
    expect(component.properties.resistance).toBe("470");
    expect(component.rotation).toBe(90);
    expect(controller.hasUnappliedChanges).toBe(true);

    // Reset clicked
    controller.handleReset();
    expect(controller.hasUnappliedChanges).toBe(false);
    expect(component.properties.resistance).toBe("1k");
    expect(component.rotation).toBe(0);
    expect(mockChange).toHaveBeenLastCalledWith("resistor-1", "powerRating", "0.25W", true);
  });

  it("should revert unapplied changes back to initial snapshot if closed without applying", () => {
    const mockChange = vi.fn();
    const component: CircuitComponent = {
      id: "pot-1",
      type: "potentiometer",
      name: "Potentiometer 1",
      x: 200,
      y: 150,
      rotation: 0,
      properties: { totalResistance: "10k", wiperPosition: 50 },
    };

    const controller = new InspectorController(component, mockChange);
    controller.onPropertyChange(component.id, "wiperPosition", 85);
    expect(component.properties.wiperPosition).toBe(85);
    expect(controller.hasUnappliedChanges).toBe(true);

    // User closes panel
    controller.handleClose();
    expect(controller.hasUnappliedChanges).toBe(false);
    expect(component.properties.wiperPosition).toBe(50);
  });

  it("should commit permanently with skipHistory: false when Apply Changes is clicked", () => {
    const mockChange = vi.fn();
    const component: CircuitComponent = {
      id: "led-1",
      type: "led",
      name: "LED 1",
      x: 300,
      y: 200,
      rotation: 0,
      properties: { color: "red" },
    };

    const controller = new InspectorController(component, mockChange);
    controller.onPropertyChange(component.id, "color", "blue");
    expect(controller.hasUnappliedChanges).toBe(true);

    // Apply Changes clicked
    controller.applyCurrentConfiguration();
    expect(controller.hasUnappliedChanges).toBe(false);
    expect(mockChange).toHaveBeenCalledWith("led-1", "color", "blue", false);
    expect(controller.committedSnapshot?.properties.color).toBe("blue");

    // Clicking close afterwards does NOT revert
    controller.handleClose();
    expect(component.properties.color).toBe("blue");
  });

  it("should guard against connecting to ICSP programming header pins", () => {
    const isIcspPin = (pinId: string) => pinId.toUpperCase().startsWith("ICSP");

    expect(isIcspPin("ICSP_MISO")).toBe(true);
    expect(isIcspPin("ICSP_SCK")).toBe(true);
    expect(isIcspPin("ICSP_RST")).toBe(true);
    expect(isIcspPin("ICSP_5V")).toBe(true);
    expect(isIcspPin("ICSP_MOSI")).toBe(true);
    expect(isIcspPin("ICSP_GND")).toBe(true);

    expect(isIcspPin("13")).toBe(false);
    expect(isIcspPin("5V")).toBe(false);
    expect(isIcspPin("GND")).toBe(false);
    expect(isIcspPin("A0")).toBe(false);
  });
});

