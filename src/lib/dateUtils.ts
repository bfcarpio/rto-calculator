/**
 * Date Utilities - Range calculations and date operations
 *
 * Calendar-agnostic date/date-fns wrappers for general use across the app.
 * Contains canonical implementations of week-oriented utilities used by
 * both validation logic and UI components.
 */

import {
	addDays,
	addWeeks,
	getDaysInMonth as dfGetDaysInMonth,
	isSameDay as dfIsSameDay,
	isWeekend as dfIsWeekend,
	differenceInDays,
	eachDayOfInterval,
	endOfWeek,
	format,
	getWeek,
	isValid,
	isWithinInterval,
	parse,
	startOfDay,
	startOfWeek,
} from "date-fns";
import type { DateString } from "../types/calendar-types";

const MIDNIGHT_REF = new Date(2000, 0, 1); // fixed midnight reference for parse()
const WEEKS_BACK = 12;
const WEEKS_FORWARD = 52;

export interface DateRange {
	startDate: Date;
	endDate: Date;
}

/**
 * Get today's date with time set to midnight
 */
export function getToday(): Date {
	return startOfDay(new Date());
}

/**
 * Get default date range for calendar display
 *
 * Calculates the date range spanning from WEEKS_BACK before today
 * to WEEKS_FORWARD after today, aligned to week boundaries (Sun-Sat).
 */
export function getDateRange(): DateRange {
	const today = getToday();
	const opts = { weekStartsOn: 0 as const };

	return {
		startDate: startOfWeek(addWeeks(today, -WEEKS_BACK), opts),
		endDate: endOfWeek(addWeeks(today, WEEKS_FORWARD), opts),
	};
}

/**
 * Check if date falls within specified range (inclusive)
 */
export function isDateInRange(date: Date, range: DateRange): boolean {
	return isWithinInterval(startOfDay(date), {
		start: startOfDay(range.startDate),
		end: startOfDay(range.endDate),
	});
}

/**
 * Format Date to ISO string (YYYY-MM-DD)
 */
export function formatDateISO(date: Date): string {
	return format(date, "yyyy-MM-dd");
}

/**
 * Format Date to ISO string (YYYY-MM-DD) with DateString return type
 */
export function formatDate(date: Date): DateString {
	return format(date, "yyyy-MM-dd") as DateString;
}

/**
 * Parse ISO string to Date, returning null for invalid dates
 */
export function parseDateISO(dateString: string): Date | null {
	const match = dateString.match(/^\d{4}-\d{2}-\d{2}$/);
	if (!match) return null;

	const date = parse(dateString, "yyyy-MM-dd", MIDNIGHT_REF);
	if (!isValid(date)) return null;

	// Validate round-trip (catches invalid dates like Feb 30)
	if (format(date, "yyyy-MM-dd") !== dateString) return null;

	return date;
}

/**
 * Parse ISO string to Date (throws on invalid input)
 */
export function parseDate(dateStr: DateString): Date {
	const date = parse(dateStr, "yyyy-MM-dd", MIDNIGHT_REF);
	if (!isValid(date)) {
		throw new Error(
			`Invalid date string format: ${dateStr}. Expected YYYY-MM-DD.`,
		);
	}
	return date;
}

/**
 * Get week number for a date (week starts on Sunday)
 */
export function getWeekNumber(date: Date): number {
	return getWeek(date, { weekStartsOn: 0 });
}

/**
 * Get week start (Sunday) and end (Saturday) dates
 */
export function getWeekStartEnd(date: Date): { start: Date; end: Date } {
	const opts = { weekStartsOn: 0 as const };
	return {
		start: startOfWeek(date, opts),
		end: endOfWeek(date, opts),
	};
}

/**
 * Check if two dates are the same calendar day
 */
export function isSameDay(date1: Date, date2: Date): boolean {
	return dfIsSameDay(date1, date2);
}

/**
 * Get first day of month (0=Sun, 6=Sat)
 */
export function getFirstDayOfMonth(date: Date): number {
	return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
}

/**
 * Get number of days in the month
 */
export function getDaysInMonth(date: Date): number {
	return dfGetDaysInMonth(date);
}

/**
 * Get array of Date objects for each day in an inclusive range
 */
export function getDateRangeArray(start: Date, end: Date): Date[] {
	if (start > end) {
		throw new Error(
			`Invalid date range: start (${start.toISOString()}) cannot be after end (${end.toISOString()})`,
		);
	}
	return eachDayOfInterval({ start, end });
}

/**
 * Get all weeks within a date range
 */
export function getWeeksInRange(
	range: DateRange,
): Array<{ start: Date; end: Date; weekNumber: number }> {
	const opts = { weekStartsOn: 0 as const };
	const weeks: Array<{ start: Date; end: Date; weekNumber: number }> = [];
	let current = new Date(range.startDate);

	while (current <= range.endDate) {
		const weekStart = startOfWeek(current, opts);
		const weekEnd = endOfWeek(weekStart, opts);

		weeks.push({
			start: new Date(weekStart),
			end: weekEnd > range.endDate ? new Date(range.endDate) : weekEnd,
			weekNumber: getWeek(weekStart, opts),
		});

		current = addDays(weekStart, 7);
	}

	return weeks;
}

/**
 * Calculate total days in a date range (inclusive)
 */
export function getTotalDaysInRange(range: DateRange): number {
	return differenceInDays(range.endDate, range.startDate) + 1;
}

/**
 * Get total number of weeks in default calendar range
 */
export function getWeeksCount(): number {
	return WEEKS_BACK + WEEKS_FORWARD + 1;
}

// ─── Week-Oriented Utilities ───────────────────────────────────────

/**
 * Get the start of the work week (Sunday) for a given date.
 *
 * Returns the Sunday at or before the given date, with time set to midnight.
 * Always uses Sunday as week start (weekStartsOn: 0).
 * This is the canonical implementation used across validation and UI code.
 */
export function getStartOfWeek(date: Date): Date {
	return startOfWeek(date, { weekStartsOn: 0 });
}

/**
 * Check if a date is a weekday (Monday-Friday).
 *
 * Returns true for Mon-Fri, false for Sat/Sun.
 * This is the canonical implementation used across validation and UI code.
 */
export function isWeekday(date: Date): boolean {
	return !dfIsWeekend(date);
}

/**
 * Check if a date is a weekend (Saturday or Sunday).
 *
 * Returns true for Sat/Sun, false for Mon-Fri.
 * Convenience wrapper around date-fns isWeekend.
 */
export function isWeekend(date: Date): boolean {
	return dfIsWeekend(date);
}

/**
 * Get all 7 dates (Sun-Sat) for the week starting from the given Sunday.
 *
 * IMPORTANT: This returns all 7 days of the week (Sunday through Saturday).
 * For weekday-only results (Mon-Fri), use getWeekdayDates from utils/dateUtils.
 *
 * @param weekStart - The Sunday start of the week (as returned by getStartOfWeek)
 * @returns Array of 7 Date objects, Sunday through Saturday
 */
export function getFullWeekDates(weekStart: Date): Date[] {
	const dates: Date[] = [];
	for (let i = 0; i < 7; i++) {
		const d = new Date(weekStart);
		d.setDate(weekStart.getDate() + i);
		dates.push(d);
	}
	return dates;
}

// ─── Display Formatting ─────────────────────────────────────────

const MONTH_ABBRS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

/** Format as "Jan 6, 2025" */
export function fmtDate(d: Date): string {
	return `${MONTH_ABBRS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** Format as "Jan 6" (no year) */
export function fmtShort(d: Date): string {
	return `${MONTH_ABBRS[d.getMonth()]} ${d.getDate()}`;
}

/**
 * Parse "YYYY-MM-DD" as local midnight, not UTC midnight.
 *
 * BUG PATTERN: new Date("2025-03-22") parses as UTC midnight.
 * In negative-UTC timezones (EST, CST, PST), this shows as the previous day.
 * Example: new Date("2025-03-22") → Sat Mar 21 7pm EST (WRONG day)
 *          parseLocalDate("2025-03-22") → Sun Mar 22 midnight local (CORRECT)
 */
export function parseLocalDate(isoString: string): Date {
	const parts = isoString.split("-");
	if (parts.length !== 3) {
		throw new Error(
			`Invalid date string: "${isoString}". Expected "YYYY-MM-DD".`,
		);
	}
	const [year, month, day] = parts.map(Number);
	if (
		!year ||
		!month ||
		!day ||
		Number.isNaN(year) ||
		Number.isNaN(month) ||
		Number.isNaN(day)
	) {
		throw new Error(
			`Invalid date string: "${isoString}". Expected "YYYY-MM-DD" with numeric values.`,
		);
	}
	const date = new Date(year, month - 1, day);
	// JS auto-corrects overflow (e.g., month 13 → next Jan), so verify the date matches
	if (
		date.getFullYear() !== year ||
		date.getMonth() !== month - 1 ||
		date.getDate() !== day
	) {
		throw new Error(
			`Invalid date string: "${isoString}". Date values out of range.`,
		);
	}
	return date;
}

/**
 * Assert that a Date is Sunday midnight local time.
 * Catches UTC-midnight dates that would have getDay() !== 0 in negative-UTC timezones.
 */
export function assertSundayMidnight(date: Date, context: string): void {
	if (date.getDay() !== 0) {
		throw new Error(
			`Expected Sunday, got day=${date.getDay()} (${date.toDateString()}) in ${context}`,
		);
	}
	if (
		date.getHours() !== 0 ||
		date.getMinutes() !== 0 ||
		date.getSeconds() !== 0
	) {
		throw new Error(
			`Expected midnight local time, got ${date.getHours()}:${date.getMinutes()}:${date.getSeconds()} in ${context}`,
		);
	}
}

/**
 * Format a Date as "YYYY-MM-DD" using local time components.
 *
 * BUG PATTERN: date.toISOString().split("T")[0] converts to UTC first,
 * which shifts dates backward for users in negative-UTC timezones.
 * Example: new Date(2025, 2, 22) in EST → toISOString() gives "2025-03-21T05:00:00.000Z"
 *          → .split("T")[0] gives "2025-03-21" (WRONG — off by one day)
 *          → formatLocalDate(date) gives "2025-03-22" (CORRECT — uses local time)
 */
export function formatLocalDate(date: Date): string {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}
