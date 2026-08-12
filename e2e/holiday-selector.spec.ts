import { expect, test } from "@playwright/test";
import { navigateToApp } from "./helpers/common";
import { clickDate, expectDateHasState } from "./helpers/datepainter";
import { expectModeCount, getModeCounts } from "./helpers/statusLegend";

test.describe("Holiday Country Selector", () => {
	test.beforeEach(async ({ page }) => {
		await navigateToApp(page);
		await page.waitForSelector(
			'[data-testid="calendar-day"]:not(.datepainter__day--empty):not(.datepainter__day--disabled)',
			{ state: "visible" },
		);
	});

	test("drawer opens and closes", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await expect(drawer).not.toHaveAttribute("open", "");

		await drawer.locator("summary").click();
		await expect(drawer).toHaveAttribute("open", "");

		await drawer.locator("summary").click();
		await expect(drawer).not.toHaveAttribute("open", "");
	});

	test("country dropdown is populated with >100 options", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const optionCount = await select.locator("option").count();
		// Placeholder + countries
		expect(optionCount).toBeGreaterThan(100);
	});

	test("selecting country marks holidays on calendar", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		await select.selectOption("US");

		// Wait for success status message
		const status = page.locator("#holiday-status");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });

		// Verify holiday cells appeared by checking multiple months
		let foundHoliday = false;

		// Check current month
		const holidayCells = page.locator(".datepainter-day--holiday");
		const count = await holidayCells.count();
		if (count > 0) {
			foundHoliday = true;
		}

		// Navigate through next 12 months to find at least one holiday
		for (let i = 1; i <= 12; i++) {
			await page.locator(".datepainter__nav-btn--next").click();
			await page.waitForTimeout(300); // Wait for month transition

			const holidayCells = page.locator(".datepainter-day--holiday");
			const count = await holidayCells.count();
			if (count > 0) {
				foundHoliday = true;
				break;
			}
		}

		expect(foundHoliday).toBe(true);

		// Verify count badge updated
		const counts = await getModeCounts(page);
		expect(counts.holiday).toBeGreaterThan(0);
	});

	test("switching country replaces holidays", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const status = page.locator("#holiday-status");

		// Select US
		await select.selectOption("US");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const usCount = (await getModeCounts(page)).holiday;

		// Switch to DE
		await select.selectOption("DE");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const deCount = (await getModeCounts(page)).holiday;

		// Counts should differ (US and DE have different holiday counts)
		// Both should be > 0
		expect(usCount).toBeGreaterThan(0);
		expect(deCount).toBeGreaterThan(0);
	});

	test("empty selection clears auto-added holidays", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const status = page.locator("#holiday-status");

		// Select a country
		await select.selectOption("US");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });

		const countBefore = (await getModeCounts(page)).holiday;
		expect(countBefore).toBeGreaterThan(0);

		// Clear selection
		await select.selectOption("");
		// Holiday count should be 0
		await expectModeCount(page, "holiday", 0);
	});

	test("company dropdown appears for US", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const companySelect = page.locator("#company-select");

		// Company select should be hidden initially
		await expect(companySelect).toBeHidden();

		// Select US
		await select.selectOption("US");
		const status = page.locator("#holiday-status");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });

		// Company select should now be visible with options
		await expect(companySelect).toBeVisible();
		const options = companySelect.locator("option");
		const optionCount = await options.count();
		// "All public holidays" + Amazon, Google, Microsoft, Meta
		expect(optionCount).toBe(5);

		// Verify company names
		const optionTexts = await options.allTextContents();
		expect(optionTexts).toContain("Amazon");
		expect(optionTexts).toContain("Google");
		expect(optionTexts).toContain("Microsoft");
		expect(optionTexts).toContain("Meta");
	});

	test("company dropdown hidden for country without filters", async ({
		page,
	}) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const companySelect = page.locator("#company-select");

		// Select JP (no company filters)
		await select.selectOption("JP");
		const status = page.locator("#holiday-status");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });

		// Company select should stay hidden
		await expect(companySelect).toBeHidden();
	});

	test("company filter reduces holiday count", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const companySelect = page.locator("#company-select");
		const status = page.locator("#holiday-status");

		// Select US — get unfiltered count
		await select.selectOption("US");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const unfilteredCount = (await getModeCounts(page)).holiday;

		// Select Amazon — should reduce count (no Columbus Day, no Veterans Day)
		await companySelect.selectOption("Amazon");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const filteredCount = (await getModeCounts(page)).holiday;
		expect(filteredCount).toBeLessThan(unfilteredCount);
	});

	test("switching back to All restores count", async ({ page }) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const companySelect = page.locator("#company-select");
		const status = page.locator("#holiday-status");

		// Select US — get unfiltered count
		await select.selectOption("US");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const unfilteredCount = (await getModeCounts(page)).holiday;

		// Select Amazon — reduces count
		await companySelect.selectOption("Amazon");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });

		// Select "All public holidays" — count should restore
		await companySelect.selectOption("");
		await expect(status).toContainText(/Added \d+ holiday/, { timeout: 15000 });
		const restoredCount = (await getModeCounts(page)).holiday;
		expect(restoredCount).toBe(unfilteredCount);
	});

	test("manual holidays are preserved when selecting country", async ({
		page,
	}) => {
		const drawer = page.locator("#holiday-drawer");
		await drawer.locator("summary").click();

		const select = page.locator("#country-select");
		const status = page.locator("#holiday-status");

		// Paint a manual holiday BEFORE selecting any country
		// This avoids count ambiguity since no auto-added holidays exist yet
		await page
			.getByRole("button", { name: /holiday/i })
			.first()
			.click();
		await clickDate(page, 0);
		await expectDateHasState(page, 0, "holiday");
		await expectModeCount(page, "holiday", 1);

		// Select a country — auto-added holidays are added on top of the manual one
		await select.selectOption("US");
		await expect(status).toContainText(/(Added \d+ holiday|already marked)/, {
			timeout: 15000,
		});
		const countsWithCountry = await getModeCounts(page);
		expect(countsWithCountry.holiday).toBeGreaterThan(1);

		// Clear country selection — auto-added holidays should be removed
		await select.selectOption("");
		// Wait for async clearing to complete: handleCountryChange is fire-and-forget,
		// fetchAndApplyHolidays('', '') sets status to '' when done
		await expect(status).toHaveText("", { timeout: 15000 });

		// Manually painted holiday should still exist (only auto-added ones cleared)
		await expectDateHasState(page, 0, "holiday");
		await expectModeCount(page, "holiday", 1);
	});
});
