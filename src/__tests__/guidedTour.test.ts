import { describe, it, expect, beforeEach, vi } from "vitest";
import { GuidedTour } from "../tour/GuidedTour";
import { createTourStorage } from "../tour/storage";
import { TOUR_STEPS } from "../tour/steps";
import { DESIGN_STEPS } from "../tour/steps/design";
import { DEVELOP_STEPS } from "../tour/steps/develop";
import { EXPLORE_STEPS } from "../tour/steps/explore";
import type { TourHost, WorkspaceId } from "../tour/types";

describe("Guided Tour Engine and Steps", () => {
  let mockStore: Record<string, string> = {};

  beforeEach(() => {
    mockStore = {};
    const mockLocalStorage = {
      getItem: vi.fn((key: string) => mockStore[key] ?? null),
      setItem: vi.fn((key: string, val: string) => {
        mockStore[key] = val;
      }),
      removeItem: vi.fn((key: string) => {
        delete mockStore[key];
      }),
      clear: vi.fn(() => {
        mockStore = {};
      }),
    };
    vi.stubGlobal("localStorage", mockLocalStorage);
  });

  describe("Tour Steps Validation", () => {
    it("should assemble steps across all three workspaces in correct sequence", () => {
      expect(DESIGN_STEPS.length).toBeGreaterThan(0);
      expect(DEVELOP_STEPS.length).toBeGreaterThan(0);
      expect(EXPLORE_STEPS.length).toBeGreaterThan(0);
      expect(TOUR_STEPS.length).toBe(DESIGN_STEPS.length + DEVELOP_STEPS.length + EXPLORE_STEPS.length);
    });

    it("every step should conform to the 3-part educational structure without emojis", () => {
      for (const step of TOUR_STEPS) {
        expect(step.id).toBeDefined();
        expect(step.id.length).toBeGreaterThan(0);
        expect(step.section).toBeDefined();
        expect(step.title).toBeDefined();
        expect(step.what).toBeDefined();
        expect(step.what.length).toBeGreaterThan(5);
        expect(step.use).toBeDefined();
        expect(step.use.length).toBeGreaterThan(5);
        expect(step.how).toBeDefined();
        expect(step.how.length).toBeGreaterThan(5);

        // Verify zero emojis across step texts
        const emojiRegex = /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
        expect(emojiRegex.test(step.title)).toBe(false);
        expect(emojiRegex.test(step.what)).toBe(false);
        expect(emojiRegex.test(step.use)).toBe(false);
        expect(emojiRegex.test(step.how)).toBe(false);
      }
    });

    it("Explore workspace steps should include all planned elements", () => {
      const exploreIds = EXPLORE_STEPS.map((s) => s.id);
      expect(exploreIds).toContain("explore-canvas");
      expect(exploreIds).toContain("explore-objects");
      expect(exploreIds).toContain("explore-search");
      expect(exploreIds).toContain("explore-views");
      expect(exploreIds).toContain("explore-zoom");
      expect(exploreIds).toContain("explore-nav-modes");
      expect(exploreIds).toContain("explore-turntable");
      expect(exploreIds).toContain("explore-toggles");
      expect(exploreIds).toContain("explore-sync");
      expect(exploreIds).toContain("explore-toolbar");
    });

    it("all step targets should be valid non-empty selector strings or arrays", () => {
      for (const step of TOUR_STEPS) {
        if (step.target) {
          const targets = Array.isArray(step.target) ? step.target : [step.target];
          for (const tgt of targets) {
            expect(typeof tgt).toBe("string");
            expect(tgt.length).toBeGreaterThan(0);
          }
        }
      }
    });
  });

  describe("Tour Storage Persistence", () => {
    it("defaults to not_started when localStorage is empty", () => {
      const storage = createTourStorage("test.orbit.tour");
      expect(storage.get()).toBe("not_started");
    });

    it("correctly sets and retrieves completed and skipped states", () => {
      const storage = createTourStorage("test.orbit.tour");
      storage.set("in_progress");
      expect(storage.get()).toBe("in_progress");
      storage.set("completed");
      expect(storage.get()).toBe("completed");
      storage.set("skipped");
      expect(storage.get()).toBe("skipped");
    });

    it("falls back to memory if localStorage throws", () => {
      vi.stubGlobal("localStorage", {
        getItem: () => {
          throw new Error("QuotaExceeded");
        },
        setItem: () => {
          throw new Error("QuotaExceeded");
        },
      });
      const storage = createTourStorage("test.orbit.fallback");
      expect(storage.get()).toBe("not_started");
      storage.set("completed");
      expect(storage.get()).toBe("completed");
    });
  });

  describe("GuidedTour Lifecycle & Host Integration", () => {
    let currentWorkspace: WorkspaceId = "design";
    const host: TourHost = {
      getWorkspace: () => currentWorkspace,
      setWorkspace: (ws) => {
        currentWorkspace = ws;
      },
      isDark: true,
    };

    it("registers host and initializes state to not_started", () => {
      const tour = new GuidedTour({
        steps: TOUR_STEPS,
        storageKey: "test.tour.lifecycle",
      });
      tour.setHost(host);
      expect(tour.state).toBe("not_started");
    });

    it("ignores onStudioEntered if entry source is not open-studio", () => {
      const tour = new GuidedTour({ steps: TOUR_STEPS, storageKey: "test.tour.source" });
      tour.setHost(host);

      tour.onStudioEntered({ source: "template-load" });
      expect(tour.isActive).toBe(false);
    });

    it("ignores onStudioEntered if already completed or skipped", () => {
      mockStore["test.tour.completed"] = "completed";
      const tour = new GuidedTour({ steps: TOUR_STEPS, storageKey: "test.tour.completed" });
      tour.setHost(host);

      tour.onStudioEntered({ source: "open-studio" });
      expect(tour.isActive).toBe(false);

      mockStore["test.tour.skipped"] = "skipped";
      const tourSkipped = new GuidedTour({ steps: TOUR_STEPS, storageKey: "test.tour.skipped" });
      tourSkipped.setHost(host);

      tourSkipped.onStudioEntered({ source: "open-studio" });
      expect(tourSkipped.isActive).toBe(false);
    });
  });
});
