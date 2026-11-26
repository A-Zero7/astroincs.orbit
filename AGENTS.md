# ORBIT Project Development Guidelines

Welcome to the ORBIT project (a part of Astronics). This workspace contains the unified electronics prototyping studio, SPICE electrical simulator, embedded AVR C++ firmware IDE, and 3D WebGL digital twin.

---

## 1. Core Architecture & Tech Stack

- **Framework**: React 18, TypeScript (strict mode with `exactOptionalPropertyTypes: true`), Vite, Tailwind CSS.
- **Key Modules**:
  - `src/components/circuit/`: 2D Circuit Canvas, breadboard wiring matrix, solderless jumpers, and physical component models.
  - `src/components/studio/`: TopControlCenter, DesignWorkspace, ExploreWorkspace (3D Digital Twin), ComponentInspector, and AI Assistant.
  - `src/components/home/`: ORBIT website, interactive navigation, "Your recents" saved workspaces, and circuit starters.
  - `src/core/simulation/`: SPICE/Kirchhoff nodal electrical solver and AVR ATmega328P simulation runtime.
  - `src/core/auth/` & `src/core/project/`: LocalStorage-persisted `userAuthStore.ts` and `savedProjectsStore.ts`.

---

## 2. Branding & Typography Standards

- **Brand Name**: Strictly **ORBIT** in all capital letters (software/studio platform).
- **Parent Company**: **Astronics** ("ORBIT is a part of Astronics").
- **Logo & Wordmark**:
  - Render via `<AstroniaLogo />` (`src/components/common/AstroniaLogo.tsx`).
  - Uses the official orbital mark and the ultra-bold geometric wordmark **ORBIT** in all capital letters.
- **Board Silkscreen & Hardware**:
  - Board title: `ASTRONICS ALPHA`.
  - MCU IC label: `ASTRONICS MCU • 16MHz`.

---

## 3. UI, Theming & Aesthetic Standards

- **Color Palette**:
  - Page Background: `#070d12` / `rgb(7, 13, 18)`.
  - Cards & Containers: Solid dark slate `#0f1626` / `linear-gradient(145deg, rgba(22,26,34,.88), rgba(13,16,22,.92))`.
  - Border Lines: Subtle 1px translucent borders (`rgba(255, 255, 255, 0.10)`).
- **No Glowing / Blooming Effects**:
  - Do NOT apply neon cyan/blue/gold halos, heavy blooming drop-shadows, or blurred glowing filters on cards, buttons, or shapes.
  - Primary buttons (`.btn-primary`) are crisp solid white with dark text and standard dark drop-shadows (`box-shadow: 0 2px 6px rgba(0,0,0,0.35)`).

---

## 4. Circuit Canvas & Zero-Overlap Guarantee

- All components, breadboards, MCUs, sensors, and actuators placed on the 2D canvas must have **0 bounding-box overlap**.
- Starter circuit templates in `src/core/templates/projectTemplates.ts` must maintain strict non-overlapping layout coordinates validated by unit tests.

---

## 5. Verification Protocol

Before finishing any task or making commits, always execute:
1. `npm run typecheck` (`tsc -b`) - Zero TypeScript errors.
2. `npx vitest run src` - All unit tests must pass.
3. `npm run build` - Production bundle must build cleanly.
