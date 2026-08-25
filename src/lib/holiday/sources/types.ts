/**
 * Holiday Data Sources Type Definitions
 *
 * Re-exports all types from the canonical holiday-data-source module.
 * All holiday data source implementations use these types.
 */

export type {
	DataSourceStatistics,
	DataSourceStatus,
	DateRange,
	Holiday,
	HolidayCheckResult,
	HolidayDataSource,
	HolidayDataSourceConfig,
	HolidayDataSourceErrorType,
	HolidayDataSourceFactory,
	HolidayDataSourceProgressCallback,
	HolidayQueryOptions,
	HolidayQueryResult,
	HolidayType,
} from "../../../types/holiday-data-source";

export { isHolidayDataSource } from "../../../types/holiday-data-source";
