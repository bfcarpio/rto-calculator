// Import holiday data source types and classes

import type {
	CompliancePercent,
	DayOfWeek,
	DaysPerWeek,
	Timezone,
	WeekCount,
} from "../lib/validation/constrained-types";
import type {
	Holiday as DataSourceHoliday,
	DataSourceStatistics,
	DataSourceStatus,
	HolidayCheckResult,
	HolidayDataSource,
	HolidayDataSourceConfig,
	HolidayDataSourceErrorType,
	HolidayDataSourceFactory as HolidayDataSourceFactoryType,
	HolidayDataSourceProgressCallback,
	DateRange as HolidayDateRange,
	HolidayQueryOptions,
	HolidayQueryResult,
	HolidayType,
} from "./holiday-data-source";
import {
	HolidayDataSourceError,
	isHolidayDataSource,
} from "./holiday-data-source";

// Re-export types
export type {
	HolidayType,
	DataSourceHoliday,
	HolidayDateRange,
	HolidayDataSourceConfig,
	HolidayQueryOptions,
	HolidayCheckResult,
	HolidayQueryResult,
	DataSourceStatus,
	DataSourceStatistics,
	HolidayDataSource,
	HolidayDataSourceFactoryType,
	HolidayDataSourceErrorType,
	HolidayDataSourceProgressCallback,
};

// Re-export error class and type guard
export { HolidayDataSourceError, isHolidayDataSource };

/**
 * Represents a single day in the calendar
 */
export interface DayData {
	date: Date;
	isOfficeDay: boolean;
	isValid: boolean;
	validationMessage?: string;
	isHoliday?: boolean;
	holidayName?: string;
	isUserSelected?: boolean;
}

/**
 * Represents a single day with embedded DOM element reference
 * Used in validation system for efficient DOM updates
 */
export interface DayInfo {
	date: Date;
	element: HTMLElement | null; // DOM reference, null when reading from data layer
	isWeekday: boolean;
	isSelected: boolean;
	selectionType: "out-of-office" | "office" | null;
	isHoliday: boolean;
}

/**
 * Week status types for validation feedback
 */
export type WeekStatus =
	| "compliant"
	| "invalid"
	| "pending"
	| "excluded"
	| "ignored";

/**
 * Represents a week's compliance data
 */
export interface WeekData {
	startDate: Date;
	officeDays: DaysPerWeek;
	totalDays: DaysPerWeek;
	compliance: CompliancePercent;
	violations: string[];
}

/**
 * Represents a week with embedded DOM element references
 * Used in validation system for efficient UI updates
 */
export interface WeekInfo {
	weekStart: Date;
	weekNumber: number;
	days: DayInfo[];
	oofCount: DaysPerWeek;
	officeCount: DaysPerWeek;
	holidayCount: DaysPerWeek;
	sickCount: DaysPerWeek;
	/** Weekend days marked as office/worked that counted toward officeDays via the weekend bonus. */
	weekendOfficeCount: number;
	officeDays: DaysPerWeek;
	totalDays: DaysPerWeek;
	oofDays: DaysPerWeek;
	wfhCount: DaysPerWeek;
	isCompliant: boolean;
	isUnderEvaluation: boolean;
	status: WeekStatus;
}

/**
 * Represents rolling period evaluation data
 */
export interface RollingPeriodData {
	weeks: WeekData[];
	overallCompliance: number;
	lastValidated: Date;
	trend: "improving" | "stable" | "declining";
}

/**
 * RTO-specific holiday data structure (for calendar display and validation)
 * This is different from DataSourceHoliday which is used for API data
 */
export interface RTOHoliday {
	date: Date;
	name: string;
	type: "company" | "public";
	recurring?: boolean;
	countryCode?: string; // ISO 3166-1 alpha-2 country code
	localName?: string; // Local name of the holiday
	source?: "nager-date" | "manual" | "company"; // Where this holiday data came from
}

/**
 * User preferences
 */
export interface UserPreferences {
	theme: "light" | "dark" | "high-contrast";
	/**
	 * Color scheme option combining palette (tol-bright, tol-vibrant, tol-muted) with mode (light, dark)
	 * Format: "tol-{palette}-{mode}"
	 * - tol-bright-light / tol-bright-dark: High saturation, CVD-safe
	 * - tol-vibrant-light / tol-vibrant-dark: Vibrant colors, CVD-safe
	 * - tol-muted-light / tol-muted-dark: Softer, professional
	 */
	colorScheme:
		| "tol-bright-light"
		| "tol-bright-dark"
		| "tol-vibrant-light"
		| "tol-vibrant-dark"
		| "tol-muted-light"
		| "tol-muted-dark";
	language: string;
	timezone: Timezone;
	firstDayOfWeek: 0 | 1;
	defaultPattern: DayOfWeek[] | null; // Array of day indices [0-6] to always select
}

/**
 * Default color scheme - Tol Muted Light
 */
export const DEFAULT_COLOR_SCHEME: UserPreferences["colorScheme"] =
	"tol-muted-light";

/**
 * Calendar state for localStorage
 * Selected dates are stored as "YYYY-MM-DD:selectionType" strings
 * where selectionType is "work-from-home" or "office"
 */
export interface CalendarState {
	selectedDates: string[]; // Format: "YYYY-MM-DD:selectionType"
	lastUpdated: string;
}

/**
 * Validation configuration options
 * Used by HistoryManager for undo snapshots and settingsStore for UI settings
 */
export interface ValidationConfig {
	minOfficeDaysPerWeek: DaysPerWeek;
	totalWeekdaysPerWeek: 5;
	rollingPeriodWeeks: WeekCount;
	thresholdPercentage: number;
	debug: boolean;
}
