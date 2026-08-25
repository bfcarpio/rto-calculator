/**
 * Shared constrained types for the RTO validation system.
 *
 * These types replace loose `number` and `string` fields with compile-time
 * constraints where the valid range is known and enforced at runtime.
 * No runtime cost — pure compile-time safety.
 */

/** Days within a standard 5-day work week */
export type DaysPerWeek = 0 | 1 | 2 | 3 | 4 | 5;

/** Day-of-week index (JS Date.getDay()) */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Month index (JS Date.getMonth()) */
export type MonthIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

/** ISO 3166-1 alpha-2 country code */
export type CountryCode = string & { readonly __brand: "CountryCode" };

/** IANA timezone identifier */
export type Timezone = string & { readonly __brand: "Timezone" };

/** Compliance percentage (0-100) */
export type CompliancePercent = number & {
	readonly __brand: "CompliancePercent";
};

/** Week count (1-52) */
export type WeekCount = number & { readonly __brand: "WeekCount" };

/** Week status in validation system */
export type WeekStatus =
	| "compliant"
	| "violation"
	| "pending"
	| "excluded"
	| "ignored";

/** Compliance status string */
export type ComplianceStatus = "compliant" | "violation";
