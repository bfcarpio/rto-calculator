/**
 * Settings Constants
 *
 * Shared types and constants for app settings — no localStorage access.
 * These were extracted from settings-reader.ts during the nanostore migration
 * to eliminate the dependency on localStorage-based reads/writes.
 */

import { DEFAULT_POLICY, RTO_CONFIG } from "./rto-config";
import type {
	CountryCode,
	DaysPerWeek,
	DayOfWeek,
	WeekCount,
} from "./validation/constrained-types";

export const SETTINGS_KEY = "rto-calculator-settings";

export interface AppSettings {
	debug: boolean;
	saveData: boolean;
	minOfficeDays: DaysPerWeek;
	rollingWindowWeeks: WeekCount;
	bestWeeksCount: WeekCount;
	sickDaysPenalize: boolean;
	holidayPenalize: boolean;
	weekendBonus: boolean;
	startingWeek: string | null;
	defaultPattern: DayOfWeek[] | null;
	roundPercentage: boolean;
	holidays: {
		countryCode: CountryCode | null;
		holidaysAsOOF: boolean;
		companyName?: string | null;
	};
}

export const DEFAULTS: AppSettings = {
	debug: false,
	saveData: false,
	minOfficeDays: RTO_CONFIG.minOfficeDaysPerWeek,
	rollingWindowWeeks: DEFAULT_POLICY.rollingPeriodWeeks,
	bestWeeksCount: DEFAULT_POLICY.topWeeksToCheck,
	sickDaysPenalize: true,
	holidayPenalize: true,
	weekendBonus: false,
	startingWeek: null,
	defaultPattern: null,
	roundPercentage: true,
	holidays: { countryCode: null, holidaysAsOOF: true, companyName: null },
};
