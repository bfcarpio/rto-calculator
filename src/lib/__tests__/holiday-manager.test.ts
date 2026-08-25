/**
 * Holiday Manager Tests
 *
 * Unit tests for the HolidayManager class which manages holiday data
 * fetching, caching, and filtering with company-specific policies.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
	Holiday,
	HolidayDataSource,
} from "../../types/holiday-data-source";
import { parseLocalDate } from "../dateUtils";
import { HolidayManager } from "../holiday/HolidayManager";
import { HolidayDataSourceFactory } from "../holiday/sources";
import type { CountryCode } from "../validation/constrained-types";

// Mock the factory module — only getDataSource is used by HolidayManager.initialize()
vi.mock("../holiday/sources", () => ({
	HolidayDataSourceFactory: {
		getInstance: vi.fn(),
	},
}));

// Mock company filters JSON — controls getCompanyHolidays() filtering
vi.mock("../holiday/data/company-filters.json", () => ({
	default: {
		US: {
			name: "United States",
			companies: {
				Amazon: { holidays: ["New Year's Day", "Christmas Day"] },
				Google: { holidays: ["New Year's Day"] },
			},
		},
	},
}));

// Mock holiday data for testing
const mockHolidays: Record<string, Holiday[]> = {
	"US-2024": [
		{
			date: new Date(2024, 0, 1),
			name: "New Year's Day",
			countryCode: "US" as CountryCode,
			localName: "New Year's Day",
			types: ["Public"],
			global: true,
		},
		{
			date: new Date(2024, 6, 4),
			name: "Independence Day",
			countryCode: "US" as CountryCode,
			localName: "Independence Day",
			types: ["Public"],
			global: true,
		},
		{
			date: new Date(2024, 11, 25),
			name: "Christmas Day",
			countryCode: "US" as CountryCode,
			localName: "Christmas Day",
			types: ["Public"],
			global: true,
		},
	],
	"US-2025": [
		{
			date: new Date(2025, 0, 1),
			name: "New Year's Day",
			countryCode: "US" as CountryCode,
			localName: "New Year's Day",
			types: ["Public"],
			global: true,
		},
	],
	"CA-2024": [
		{
			date: new Date(2024, 6, 1),
			name: "Canada Day",
			countryCode: "CA" as CountryCode,
			localName: "Canada Day",
			types: ["Public"],
			global: true,
		},
	],
};

describe("HolidayManager", () => {
	let manager: HolidayManager;
	let mockDataSource: HolidayDataSource;

	beforeEach(async () => {
		// Clear any existing instance
		(
			HolidayManager as unknown as { instance: HolidayManager | null }
		).instance = null;

		// Create mock data source implementing HolidayDataSource interface
		mockDataSource = {
			name: "mock-data-source",
			description: "Mock data source",
			config: {},
			getHolidaysByYear: vi.fn(),
			getHolidaysForDateRange: vi.fn(),
			getUpcomingHolidays: vi.fn(),
			isHoliday: vi.fn(),
			isTodayHoliday: vi.fn(),
			queryHolidays: vi.fn(),
			clearCache: vi.fn(),
			updateConfig: vi.fn(),
			checkAvailability: vi.fn(),
		};

		// Configure the factory mock to return our mock data source
		vi.mocked(HolidayDataSourceFactory.getInstance).mockResolvedValue({
			getDataSource: vi.fn().mockReturnValue(mockDataSource),
		} as unknown as HolidayDataSourceFactory);

		manager = await HolidayManager.getInstance();
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("Singleton Pattern", () => {
		it("should return the same instance on multiple calls", async () => {
			const instance1 = await HolidayManager.getInstance();
			const instance2 = await HolidayManager.getInstance();
			expect(instance1).toBe(instance2);
		});
	});

	describe("Configuration Management", () => {
		it("should get default configuration", () => {
			const config = manager.getConfig();
			expect(config).toEqual({
				countryCode: null,
				companyName: null,
			});
		});

		it("should set configuration", () => {
			manager.setConfig({
				countryCode: "US",
				companyName: "Amazon",
			});

			const config = manager.getConfig();
			expect(config.countryCode).toBe("US");
			expect(config.companyName).toBe("Amazon");
		});

		it("should create a copy of configuration when getting", () => {
			manager.setConfig({
				countryCode: "US",
				companyName: "Amazon",
			});

			const config1 = manager.getConfig();
			const config2 = manager.getConfig();
			expect(config1).not.toBe(config2);
		});
	});

	describe("Cache Management", () => {
		it("should clear cache and cause subsequent fetch to call data source", async () => {
			// Setup mock to return holidays
			vi.mocked(mockDataSource.getHolidaysByYear).mockResolvedValue(
				mockHolidays["US-2024"] || [],
			);

			// First fetch populates cache
			await manager.fetchHolidays({ countryCode: "US", years: [2024] });
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledTimes(1);

			// Clear cache
			manager.clearCache();

			// Second fetch should call data source again (cache miss)
			await manager.fetchHolidays({ countryCode: "US", years: [2024] });
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledTimes(2);
		});
	});

	describe("Fetching Holidays", () => {
		beforeEach(() => {
			// Setup mock to return different holidays based on year/country
			vi.mocked(mockDataSource.getHolidaysByYear).mockImplementation(
				async (year: number, countryCode: string) => {
					const key = `${countryCode}-${year}`;
					return mockHolidays[key as keyof typeof mockHolidays] || [];
				},
			);
		});

		it("should fetch holidays for a single year", async () => {
			const result = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
			});

			expect(result.holidays).toHaveLength(3);
			expect(result.countryCode).toBe("US");
			expect(result.years).toEqual([2024]);
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2024, "US");
		});

		it("should fetch holidays for multiple years", async () => {
			const result = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024, 2025],
			});

			expect(result.holidays).toHaveLength(4);
			expect(result.years).toEqual([2024, 2025]);
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2024, "US");
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2025, "US");
		});

		it("should count weekday holidays correctly", async () => {
			const result = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
				onlyWeekdays: true,
			});

			// Jan 1, 2024 is a Monday (weekday)
			// July 4, 2024 is a Thursday (weekday)
			// Dec 25, 2024 is a Wednesday (weekday)
			expect(result.weekdayHolidays).toBe(3);
		});

		it("should return empty result on API error", async () => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockRejectedValue(
				new Error("API Error"),
			);

			const result = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
			});

			expect(result.holidays).toHaveLength(0);
			expect(result.totalHolidays).toBe(0);
		});

		it("should use cache for repeated requests", async () => {
			await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
			});

			const result1 = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
			});

			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledTimes(1);
			expect(result1.holidays).toHaveLength(3);
		});

		describe("Company Filtering", () => {
			it("should filter holidays by company name", async () => {
				const result = await manager.fetchHolidays({
					countryCode: "US",
					companyName: "Amazon",
					years: [2024],
				});

				expect(result.holidays).toHaveLength(2);
				expect(result.holidays[0]?.name).toBe("New Year's Day");
				expect(result.holidays[1]?.name).toBe("Christmas Day");
				expect(result.filteredCount).toBe(1);
			});

			it.each([
				null,
				"",
			])("should return all holidays when company is %s", async (companyName) => {
				const result = await manager.fetchHolidays({
					countryCode: "US",
					companyName,
					years: [2024],
				});

				expect(result.holidays).toHaveLength(3);
				expect(result.filteredCount).toBe(0);
			});
		});
	});

	describe("Getting Holiday Dates", () => {
		beforeEach(() => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockImplementation(
				async (year: number, countryCode: string) => {
					const key = `${countryCode}-${year}`;
					return mockHolidays[key as keyof typeof mockHolidays] || [];
				},
			);
		});

		it("should return holiday dates as a Set", async () => {
			const holidayDates = await manager.getHolidayDates("US", null, [2024]);

			expect(holidayDates).toBeInstanceOf(Set);
			expect(holidayDates.size).toBe(3);
		});

		it("should filter by company when specified", async () => {
			const holidayDates = await manager.getHolidayDates(
				"US",
				"Google",
				[2024],
			);

			expect(holidayDates.size).toBe(1);
		});

		it("should only return weekday holidays when requested", async () => {
			const holidayDates = await manager.getHolidayDates(
				"US",
				null,
				[2024],
				true,
			);

			// All 3 holidays in 2024 are on weekdays
			expect(holidayDates.size).toBe(3);
		});
	});

	describe("Checking if Date is Holiday", () => {
		beforeEach(() => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockImplementation(
				async (year: number, countryCode: string) => {
					const key = `${countryCode}-${year}`;
					return mockHolidays[key as keyof typeof mockHolidays] || [];
				},
			);
		});

		it("should return true for a known holiday", async () => {
			const isHoliday = await manager.isHoliday(new Date(2024, 0, 1), "US");

			expect(isHoliday).toBe(true);
		});

		it("should return false for a non-holiday", async () => {
			const isHoliday = await manager.isHoliday(new Date(2024, 0, 2), "US");

			expect(isHoliday).toBe(false);
		});

		it("should check multiple years for safety", async () => {
			// Check a date in 2023 when we only have 2024 data
			const isHoliday = await manager.isHoliday(new Date(2023, 6, 4), "US");

			expect(isHoliday).toBe(false);
			// Should check year before, current year, and year after
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2022, "US");
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2023, "US");
			expect(mockDataSource.getHolidaysByYear).toHaveBeenCalledWith(2024, "US");
		});

		it("should filter by company when specified", async () => {
			// Independence Day is not in Amazon's company filter
			const isHoliday = await manager.isHoliday(
				parseLocalDate("2024-07-04"),
				"US",
				"Amazon",
			);

			expect(isHoliday).toBe(false);
		});
	});

	describe("Applying Holidays to Calendar", () => {
		beforeEach(() => {
			// Setup DOM environment
			document.body.innerHTML = `
        <div class="calendar-day" data-year="2024" data-month="0" data-day="1">1</div>
        <div class="calendar-day" data-year="2024" data-month="0" data-day="2">2</div>
        <div class="calendar-day" data-year="2024" data-month="6" data-day="4">4</div>
        <div class="calendar-day" data-year="2024" data-month="11" data-day="25">25</div>
      `;

			vi.mocked(mockDataSource.getHolidaysByYear).mockImplementation(
				async (year: number, countryCode: string) => {
					const key = `${countryCode}-${year}`;
					return mockHolidays[key as keyof typeof mockHolidays] || [];
				},
			);
		});

		afterEach(() => {
			document.body.innerHTML = "";
		});

		it("should add holiday class to holiday cells", async () => {
			await manager.applyHolidaysToCalendar("US", null, [2024]);

			const holidayCells = document.querySelectorAll(".calendar-day.holiday");
			expect(holidayCells).toHaveLength(3);

			// Check specific cells
			const jan1 = document.querySelector(
				'[data-year="2024"][data-month="0"][data-day="1"]',
			);
			expect(jan1?.classList.contains("holiday")).toBe(true);
		});

		it("should add holiday name as data attribute", async () => {
			await manager.applyHolidaysToCalendar("US", null, [2024]);

			const jul4 = document.querySelector(
				'[data-year="2024"][data-month="6"][data-day="4"]',
			) as HTMLElement;

			expect(jul4?.dataset.holidayName).toBe("Independence Day");
			expect(jul4?.dataset.holidayCountry).toBe("US");
		});

		it("should update aria-label with holiday info", async () => {
			await manager.applyHolidaysToCalendar("US", null, [2024]);

			const dec25 = document.querySelector(
				'[data-year="2024"][data-month="11"][data-day="25"]',
			);

			const label = dec25?.getAttribute("aria-label");
			expect(label).toContain("Christmas Day");
			expect(label).toContain("Holiday");
		});

		it("should add title attribute for tooltip", async () => {
			await manager.applyHolidaysToCalendar("US", null, [2024]);

			const jul4 = document.querySelector(
				'[data-year="2024"][data-month="6"][data-day="4"]',
			);

			expect(jul4?.getAttribute("title")).toContain("Independence Day");
			expect(jul4?.getAttribute("title")).toContain("(US)");
		});

		it("should filter by company when applying", async () => {
			await manager.applyHolidaysToCalendar("US", "Google", [2024]);

			const holidayCells = document.querySelectorAll(".calendar-day.holiday");
			expect(holidayCells).toHaveLength(1);

			const cell = holidayCells[0] as HTMLElement;
			expect(cell.dataset.holidayName).toBe("New Year's Day");
		});
	});

	describe("Removing Holidays from Calendar", () => {
		beforeEach(() => {
			document.body.innerHTML = `
        <div class="calendar-day holiday" data-year="2024" data-month="0" data-day="1"
          data-holiday="true" data-holiday-name="New Year's Day"
          aria-label="Jan 1, 2024. New Year's Day (Holiday)"
          title="New Year's Day (US)">1</div>
        <div class="calendar-day" data-year="2024" data-month="0" data-day="2">2</div>
      `;
		});

		afterEach(() => {
			document.body.innerHTML = "";
		});

		it("should remove holiday class from all cells", () => {
			manager.removeHolidaysFromCalendar();

			const holidayCells = document.querySelectorAll(".calendar-day.holiday");
			expect(holidayCells).toHaveLength(0);
		});

		it("should remove holiday data attributes", () => {
			manager.removeHolidaysFromCalendar();

			const cell = document.querySelector(
				'[data-year="2024"][data-month="0"][data-day="1"]',
			) as HTMLElement;
			expect(cell?.dataset.holiday).toBeUndefined();
			expect(cell?.dataset.holidayName).toBeUndefined();
			expect(cell?.dataset.holidayCountry).toBeUndefined();
		});

		it("should remove holiday suffix from aria-label", () => {
			manager.removeHolidaysFromCalendar();

			const cell = document.querySelector(
				'[data-year="2024"][data-month="0"][data-day="1"]',
			);
			const label = cell?.getAttribute("aria-label");
			expect(label).not.toContain("Holiday");
		});

		it("should remove title attribute", () => {
			manager.removeHolidaysFromCalendar();

			const cell = document.querySelector(
				'[data-year="2024"][data-month="0"][data-day="1"]',
			);
			expect(cell?.getAttribute("title")).toBe("");
		});
	});

	describe("Refreshing Calendar Holidays", () => {
		beforeEach(() => {
			document.body.innerHTML = `
        <div class="calendar-day holiday" data-year="2024" data-month="0" data-day="1"
          data-holiday="true" data-holiday-name="Old Holiday">1</div>
        <div class="calendar-day" data-year="2024" data-month="0" data-day="2">2</div>
        <div class="calendar-day" data-year="2024" data-month="6" data-day="4">4</div>
        <div class="calendar-day" data-year="2024" data-month="11" data-day="25">25</div>
      `;

			vi.mocked(mockDataSource.getHolidaysByYear).mockImplementation(
				async (year: number, countryCode: string) => {
					const key = `${countryCode}-${year}`;
					return mockHolidays[key as keyof typeof mockHolidays] || [];
				},
			);
		});

		afterEach(() => {
			document.body.innerHTML = "";
		});

		it("should remove existing holidays before applying new ones", async () => {
			manager.setConfig({ countryCode: "US", companyName: null });

			await manager.refreshCalendarHolidays([2024]);

			const holidayCells = document.querySelectorAll(".calendar-day.holiday");
			// Should have new holidays, not the old one
			expect(holidayCells).toHaveLength(3);
		});

		it("should not apply holidays when no country is selected", async () => {
			manager.setConfig({ countryCode: null, companyName: null });

			await manager.refreshCalendarHolidays([2024]);

			const holidayCells = document.querySelectorAll(".calendar-day.holiday");
			expect(holidayCells).toHaveLength(0);
		});
	});

	describe("Holiday Summary", () => {
		it("should generate summary for holidays", async () => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockResolvedValue(
				mockHolidays["US-2024"]!,
			);

			const result = await manager.fetchHolidays({
				countryCode: "US",
				years: [2024],
			});

			const summary = manager.getHolidaySummary(result);

			expect(summary).toContain("3 holiday");
			expect(summary).toContain("US");
			expect(summary).toContain("3 on weekdays");
		});

		it("should generate summary for filtered holidays", async () => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockResolvedValue(
				mockHolidays["US-2024"]!,
			);

			const result = await manager.fetchHolidays({
				countryCode: "US",
				companyName: "Google",
				years: [2024],
			});

			const summary = manager.getHolidaySummary(result);

			expect(summary).toContain("1 holiday");
			expect(summary).toContain("filtered by Google");
		});

		it("should generate summary for no holidays", async () => {
			vi.mocked(mockDataSource.getHolidaysByYear).mockResolvedValue([]);

			const result = await manager.fetchHolidays({
				countryCode: "XX",
				years: [2024],
			});

			const summary = manager.getHolidaySummary(result);

			expect(summary).toContain("No holidays found");
			expect(summary).toContain("XX");
		});
	});

	describe("Getting Available Companies", () => {
		it("should return companies for a country with filters", () => {
			const companies = manager.getAvailableCompanies("US");

			expect(Array.isArray(companies)).toBe(true);
			expect(companies.length).toBeGreaterThan(0);
			expect(companies).toContain("Amazon");
		});

		it("should return empty array for country without filters", () => {
			const companies = manager.getAvailableCompanies("XX");

			expect(companies).toEqual([]);
		});
	});

	describe("Checking Company Filter Availability", () => {
		it("should return true for country with company filters", () => {
			const hasFilters = manager.hasCompanyFilters("US");
			expect(hasFilters).toBe(true);
		});

		it("should return false for country without company filters", () => {
			const hasFilters = manager.hasCompanyFilters("XX");
			expect(hasFilters).toBe(false);
		});
	});
});
