/**
 * Validation Module
 * Exports sliding window validation and constants
 *
 * @module validation
 */

// Re-export elementToDaySelection from dom-adapters for backward compatibility
// (was previously in rto-core, moved to keep validation pure)
export { elementToDaySelection } from "../dom-adapters";
export type { WindowSummary, WindowWeekDetail } from "./all-windows";
export { evaluateAllWindows } from "./all-windows";
export type {
	SolverConfig,
	TwoGroupCombo,
	WfhCombination,
} from "./combination-solver";
export {
	computeBestKAverage,
	DEFAULT_SOLVER_CONFIG,
	getTwoGroupCombinations,
} from "./combination-solver";
// Config constants are now canonical in rto-config.ts
// Import RTO_CONFIG, DEFAULT_POLICY, FRIDAY_OFFSET from "../rto-config" directly.
export type {
	RTOPolicyConfig,
	SingleWindowEvaluation,
	SlidingWindowResult,
	WeekCompliance,
} from "./rto-core";
export {
	DEFAULT_RTO_POLICY,
	evaluateSingleWindow,
	validateSlidingWindow,
} from "./rto-core";
