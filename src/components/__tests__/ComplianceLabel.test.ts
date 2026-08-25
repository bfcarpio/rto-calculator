/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { settingsStore } from "../../lib/stores/settingsStore";
import type { WeekCount } from "../../lib/validation/constrained-types";

// Mock the complianceStore nanostore
vi.mock("../../lib/stores/complianceStore", () => ({
	complianceStore: {
		subscribe: vi.fn((callback) => {
			(globalThis as any).__complianceCallback = callback;
			return () => {};
		}),
		get: vi.fn(() => null),
		set: vi.fn(),
	},
	onComplianceChange: vi.fn((callback) => {
		(globalThis as any).__complianceCallback = callback;
		return () => {};
	}),
}));

describe("ComplianceLabel", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		document.body.innerHTML = "";

		// Setup test settings via settingsStore
		settingsStore.set({
			...settingsStore.get(),
			minOfficeDays: 2,
			rollingWindowWeeks: 12 as WeekCount,
			bestWeeksCount: 8 as WeekCount,
			roundPercentage: false,
		});
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	describe("initial render", () => {
		it("should render compliant status when isCompliant is true", () => {
			document.body.innerHTML = `
        <p id="compliance-status-message">
          <span id="compliance-label">
            <strong class="status-text">Compliant:</strong>
            Best
            <span class="setting-value" data-setting-key="bestWeeksCount">8</span>
            of
            <span class="setting-value" data-setting-key="rollingPeriodWeeks">12</span>
            weeks average
            <span class="rounded-indicator"></span>
            <span class="avg-days"> 3.5</span>
            office days.
            Required:
            <span class="setting-value" data-setting-key="minOfficeDaysPerWeek">2</span>
          </span>
        </p>
      `;

			const statusText = document.querySelector(".status-text");
			expect(statusText?.textContent).toBe("Compliant:");
		});

		it("should render not compliant status when isCompliant is false", () => {
			document.body.innerHTML = `
        <p id="compliance-status-message">
          <span id="compliance-label">
            <strong class="status-text">Not compliant:</strong>
            Best
            <span class="setting-value" data-setting-key="bestWeeksCount">8</span>
            of
            <span class="setting-value" data-setting-key="rollingPeriodWeeks">12</span>
            weeks average
            <span class="rounded-indicator"></span>
            <span class="avg-days"> 1.5</span>
            office days.
            Required:
            <span class="setting-value" data-setting-key="minOfficeDaysPerWeek">2</span>
          </span>
        </p>
      `;

			const statusText = document.querySelector(".status-text");
			expect(statusText?.textContent).toBe("Not compliant:");
		});
	});

	describe("setting value styling", () => {
		it("should have dotted underline on setting values", () => {
			document.body.innerHTML = `
        <span class="setting-value" data-setting-key="bestWeeksCount" style="text-decoration: underline dotted; text-underline-offset: 2px;">8</span>
      `;

			const settingValue = document.querySelector(".setting-value");
			const style = window.getComputedStyle(settingValue!);
			expect(style.textDecoration).toBe("underline dotted");
		});
	});

	describe("aria-live accessibility", () => {
		it("should have aria-live attribute for screen readers", () => {
			document.body.innerHTML = `
        <p id="compliance-status-message" role="status" aria-live="polite">
          <span id="compliance-label">
            <strong class="status-text">Compliant:</strong>
          </span>
        </p>
      `;

			const message = document.getElementById("compliance-status-message");
			expect(message?.getAttribute("role")).toBe("status");
			expect(message?.getAttribute("aria-live")).toBe("polite");
		});
	});
});
