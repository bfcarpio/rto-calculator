/**
 * Calendar Data Reader Layer
 *
 * Pure function layer that reads calendar data from datepainter API and returns typed data structures.
 * This layer extracts data from the calendar manager for validation and statistics.
 *
 * @module calendar-data-reader
 */

import type { CalendarInstance } from "../../packages/datepainter/src/types";
import type { DayInfo, WeekInfo } from "../types/index";
import { logger } from "../utils/logger";
import {
	assertSundayMidnight,
	getDateRange,
	getStartOfWeek,
	isWeekday,
} from "./dateUtils";
import { getHolidayDatesForValidation } from "./holiday/CalendarHolidayIntegration";
import { RTO_CONFIG } from "./rto-config";
import type { DaysPerWeek } from "./validation/constrained-types";
import type { WeekCompliance } from "./validation/rto-core";

/** Number of weekdays in a standard work week */
const WEEKDAY_COUNT = 5;

/**
 * Configuration for calendar reading
 */
export interface CalendarReaderConfig {
	minOfficeDaysPerWeek: number;
	totalWeekdaysPerWeek: number;
	DEBUG: boolean;
	weekendBonus?: boolean;
}

/**
 * Default configuration for calendar data reading
 */
export const DEFAULT_CALENDAR_READER_CONFIG: CalendarReaderConfig = {
	minOfficeDaysPerWeek: RTO_CONFIG.minOfficeDaysPerWeek,
	totalWeekdaysPerWeek: RTO_CONFIG.totalWeekdaysPerWeek,
	DEBUG: RTO_CONFIG.DEBUG,
};

/**
 * Calendar data read result containing weeks and metadata
 */
export interface CalendarDataResult {
	weeks: WeekInfo[];
	totalWeeks: number;
	totalHolidayDays: number;
	readTimeMs: number;
}

import { settingsStore } from "./stores/settingsStore";

/**
 * Read calendar data from datepainter API into pure data structure
 *
 * This function queries the calendar manager's internal state and builds a complete data model.
 * Iterates through ALL weeks in the calendar range, not just painted dates.
 * Integrates holiday dates to properly treat holidays as non-office days.
 *
 * @param calendarManager - CalendarInstance providing access to calendar state
 * @param config - Configuration options for reading
 * @returns Promise resolving to calendar data result
 * @throws {Error} If calendarManager is null or undefined
 */
export async function readCalendarData(
	calendarManager: CalendarInstance,
	config: Partial<CalendarReaderConfig> = {},
): Promise<CalendarDataResult> {
	// Guard clause - validate calendarManager
	if (!calendarManager) {
		throw new Error("calendarManager is required");
	}

	const mergedConfig = { ...DEFAULT_CALENDAR_READER_CONFIG, ...config };
	const startTime = performance.now();

	// Get holiday dates for validation (holidays are non-office days)
	const holidayDates = await getHolidayDatesForValidation();
	const holidaySet = new Set(
		Array.from(holidayDates).map((d: Date) => d.toDateString()),
	);

	// Build lookup map from datepainter state: dateString -> DateState
	const allDates = calendarManager.getAllDates();
	const dateStateLookup = new Map<string, string>();
	for (const [dateString, state] of allDates) {
		dateStateLookup.set(dateString, state);
	}

	// Get the full calendar range
	const range = getDateRange();

	// Read penalize settings from nanostore
	const appSettings = settingsStore.get();
	const sickDaysPenalize = appSettings.sickDaysPenalize;
	const holidayPenalize = appSettings.holidayPenalize;
	const weekendBonus = appSettings.weekendBonus;
	const countMode = appSettings.countMode ?? "wfh";

	// Iterate through ALL Sunday-aligned weeks in the calendar range
	const weeks: WeekInfo[] = [];
	let totalHolidayDays = 0;

	// Start from the first Sunday on or after the range start
	let weekStart = getStartOfWeek(range.startDate);
	assertSundayMidnight(weekStart, "readCalendarData initial weekStart");
	// If weekStart is before range start, advance to next Sunday
	if (weekStart < range.startDate) {
		weekStart = new Date(weekStart);
		weekStart.setDate(weekStart.getDate() + 7);
		assertSundayMidnight(weekStart, "readCalendarData advanced weekStart");
	}

	while (weekStart <= range.endDate) {
		const days: DayInfo[] = [];
		let oofCount = 0;
		let officeCount = 0;
		let holidayCount = 0;
		let sickCount = 0;
		let weekendOfficeCount = 0;

		// Check each day in this week (isWeekday filters to Mon-Fri)
		for (let i = 0; i < 7; i++) {
			const date = new Date(weekStart);
			date.setDate(weekStart.getDate() + i);

			// Skip days beyond the range
			if (date > range.endDate) break;

			const weekday = isWeekday(date);

			// Weekend bonus: count office-marked weekend days before skipping
			if (!weekday) {
				if (weekendBonus) {
					const year = date.getFullYear();
					const month = String(date.getMonth() + 1).padStart(2, "0");
					const day = String(date.getDate()).padStart(2, "0");
					const dateKey = `${year}-${month}-${day}`;

					const state = dateStateLookup.get(dateKey) ?? null;
					// Office mode: only explicit "office" marks count as weekend bonus.
					// WFH mode: any mark counts — WFH is meaningless on a weekend,
					// so painting a weekend day (including "oof") reads as "worked".
					const countsAsWeekendOffice =
						countMode === "office" ? state === "office" : state !== null;
					if (countsAsWeekendOffice) {
						weekendOfficeCount++;
					}
				}
				continue;
			}

			// Format as YYYY-MM-DD to match datepainter keys
			const year = date.getFullYear();
			const month = String(date.getMonth() + 1).padStart(2, "0");
			const day = String(date.getDate()).padStart(2, "0");
			const dateKey = `${year}-${month}-${day}`;

			const state = dateStateLookup.get(dateKey) ?? null;
			const isHoliday =
				holidaySet.has(date.toDateString()) || state === "holiday";

			const selectionType = state === "oof" ? "out-of-office" : null;
			const isSelected = state !== null;

			const dayInfo: DayInfo = {
				date,
				element: null,
				isWeekday: weekday,
				isSelected,
				selectionType,
				isHoliday,
			};

			days.push(dayInfo);

			// Count deductions (don't double-count holiday+painted)
			if (isHoliday) {
				holidayCount++;
			} else if (state === "oof") {
				oofCount++;
			} else if (state === "sick") {
				sickCount++;
			} else if (state === "office") {
				officeCount++;
			}
		}

		if (days.length > 0) {
			totalHolidayDays += holidayCount;

			// Office days depend on countMode:
			// - "wfh":    officeDays = 5 - oofCount (- penalties). User marks WFH days.
			// - "office": officeDays = officeCount (- penalties). User marks in-office days.
			// Penalize ON: day type reduces officeDays (counts against you)
			// Penalize OFF: day type reduces totalEffectiveDays (excused absence)
			let officeDays =
				countMode === "office" ? officeCount : WEEKDAY_COUNT - oofCount;
			let totalEffectiveDays = WEEKDAY_COUNT;

			if (holidayPenalize) {
				officeDays -= holidayCount;
			} else {
				totalEffectiveDays -= holidayCount;
			}

			if (sickDaysPenalize) {
				officeDays -= sickCount;
			} else {
				totalEffectiveDays -= sickCount;
			}

			// Weekend bonus: add weekend office days to numerator only
			if (weekendBonus && weekendOfficeCount > 0) {
				officeDays += weekendOfficeCount;
				// totalEffectiveDays stays the same (denominator unchanged)
			}

			const isCompliant = officeDays >= mergedConfig.minOfficeDaysPerWeek;

			const weekInfo: WeekInfo = {
				weekStart: new Date(weekStart),
				weekNumber: weeks.length + 1,
				days,
				oofCount: oofCount as DaysPerWeek,
				officeCount: officeCount as DaysPerWeek,
				holidayCount: holidayCount as DaysPerWeek,
				sickCount: sickCount as DaysPerWeek,
				weekendOfficeCount:
					weekendBonus && weekendOfficeCount > 0 ? weekendOfficeCount : 0,
				officeDays: officeDays as DaysPerWeek,
				totalDays: totalEffectiveDays as DaysPerWeek,
				oofDays: oofCount as DaysPerWeek,
				wfhCount: oofCount as DaysPerWeek,
				isCompliant,
				isUnderEvaluation: true,
				status: isCompliant ? "compliant" : "invalid",
			};

			weeks.push(weekInfo);
		}

		// Advance to next Sunday
		weekStart = new Date(weekStart);
		weekStart.setDate(weekStart.getDate() + 7);
		assertSundayMidnight(weekStart, "readCalendarData loop advancement");
	}

	const readTimeMs = performance.now() - startTime;

	if (mergedConfig.DEBUG) {
		logger.debug(
			`[Calendar Data Reader] Calendar data read in ${readTimeMs.toFixed(2)}ms`,
		);
		logger.debug(`[Calendar Data Reader]   Found ${weeks.length} weeks`);
		logger.debug(
			`[Calendar Data Reader]   Total holidays across all weeks: ${totalHolidayDays}`,
		);
	}

	return {
		weeks,
		totalWeeks: weeks.length,
		totalHolidayDays,
		readTimeMs,
	};
}

/**
 * Convert WeekInfo to WeekCompliance format for validation
 *
 * @param weekInfo - The week information to convert
 * @returns WeekCompliance object for use in validation functions
 */
export function weekInfoToWeekCompliance(weekInfo: WeekInfo): WeekCompliance {
	return {
		weekNumber: weekInfo.weekNumber,
		weekStart: weekInfo.weekStart,
		officeDays: weekInfo.officeDays,
		totalDays: weekInfo.totalDays,
		oofDays: weekInfo.oofDays,
		wfhDays: weekInfo.oofCount,
		isCompliant: weekInfo.isCompliant,
		status: weekInfo.isCompliant ? "compliant" : "violation",
	};
}

/**
 * Convert all weeks to compliance format for validation
 *
 * @param weeks - Array of week information
 * @returns Array of WeekCompliance objects
 */
export function convertWeeksToCompliance(weeks: WeekInfo[]): WeekCompliance[] {
	return weeks.map(weekInfoToWeekCompliance);
}
