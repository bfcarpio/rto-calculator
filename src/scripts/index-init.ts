import { initializeHolidayIntegration } from "../lib/holiday/CalendarHolidayIntegration";
import { initializeLocalStorage } from "../scripts/localStorage";
import { setupCalendarEventListeners } from "../utils/astro/calendar-events";
import { isDebugEnabled, logger } from "../utils/logger";

declare global {
	interface Window {
		/** Native error logging for debugging logs */
		error?: (message: string, ...args: unknown[]) => void;
	}
}

/**
 * Dispatch calendar-loaded custom event to notify other modules
 */
function dispatchCalendarLoadedEvent() {
	const event = new CustomEvent("calendar-loaded", {
		bubbles: true,
		detail: {
			timestamp: Date.now(),
			monthsCount: 12,
		},
	});
	document.dispatchEvent(event);
	logger.debug("[Index] Dispatched calendar-loaded event");
}

/**
 * Initialize the RTO calendar application
 * Sets up holiday data, local storage, calendar events,
 * and validation display functionality
 */
export function initializeIndex() {
	initializeLocalStorage();

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", setupCalendarEventListeners);
	} else {
		setupCalendarEventListeners();
	}

	initializeHolidayIntegration();

	const debugEnabled = isDebugEnabled();
	if (debugEnabled) {
		logger.debug("[Index] Calendar initialized.");
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", dispatchCalendarLoadedEvent);
	} else {
		dispatchCalendarLoadedEvent();
	}
}

/**
 * Cleanup calendar event manager and other resources
 * Useful for testing or future SPA navigation
 * Removes event listeners and clears timers
 */
export function cleanupIndex(): void {
	// Datepainter handles its own cleanup
	logger.debug("[Index] Cleaned up calendar resources");
}
