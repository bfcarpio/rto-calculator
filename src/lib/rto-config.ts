/**
 * Centralized RTO Configuration
 *
 * Contains all configuration constants used across the RTO validation system.
 * This ensures consistency and eliminates configuration duplication.
 *
 * @module rto-config
 */

import type { WeekCount } from "./validation/constrained-types";

/**
 * Default RTO configuration constants
 */
/** Offset from week start (Sunday) to Friday */
export const FRIDAY_OFFSET = 5;

export const RTO_CONFIG = {
	/** Minimum number of office days required per week for compliance */
	minOfficeDaysPerWeek: 3,

	/** Total number of weekdays in a standard work week */
	totalWeekdaysPerWeek: 5,

	/** Debug mode flag for verbose logging */
	DEBUG: false,
} as const;

export const DEFAULT_POLICY = {
	/** Minimum office days per week threshold */
	minOfficeDaysPerWeek: RTO_CONFIG.minOfficeDaysPerWeek,

	/** Total weekdays per week for calculations */
	totalWeekdaysPerWeek: RTO_CONFIG.totalWeekdaysPerWeek,

	/** Compliance threshold percentage (0.6 = 60%) */
	thresholdPercentage: 0.6,

	/** Rolling period in weeks for sliding window validation */
	rollingPeriodWeeks: 12 as WeekCount,

	/** Number of top weeks to check for compliance */
	topWeeksToCheck: 8 as WeekCount,

	/** Whether to round percentage display values */
	roundPercentage: true,

	/** Weekend bonus flag (for future use) */
	weekendBonus: false,
};
