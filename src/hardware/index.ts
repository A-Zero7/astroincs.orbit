/**
 * =========================================================
 * ASTRONIA HARDWARE DOMAIN ENGINE
 * Unified Public API for Circuit Logic, Board Layouts,
 * Wiring Systems, and Component Architecture.
 * =========================================================
 */

// 1. Circuit Logic
export * from "./circuit-logic/electricalRules";
export * from "./circuit-logic/netlist";
export * from "./circuit-logic/faultDetection";

// 2. Board Layouts
export * from "./board-layouts/types";
export * from "./board-layouts/astronicsAlpha";
export * from "./board-layouts/breadboardLayout";
export * from "./board-layouts/boardRegistry";

// 3. Wiring Logic
export * from "./wiring-logic/wireRouter";
export * from "./wiring-logic/connectionValidator";
export * from "./wiring-logic/wireSemantics";

// 4. Component Architecture
export * from "./component-architecture/types";
export * from "./component-architecture/models/passives";
export * from "./component-architecture/models/sensors";
export * from "./component-architecture/models/actuators";
export * from "./component-architecture/models/displays";
export * from "./component-architecture/models/semiconductors";
export * from "./component-architecture/componentRegistry";

