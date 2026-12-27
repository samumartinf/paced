/**
 * Rating nudge — asks engaged users to rate Paced or send feedback.
 *
 * Heuristic: 15+ tasks moved to "done". Shows once, then re-checks after 120 days
 * if dismissed. If user actually rates (picks stars), never shows again.
 */
import { browser } from '$app/environment';
import { logger } from '$lib/utils/logger';

const STORAGE_KEY_SHOWN = 'paced_rating_shown_at';
const STORAGE_KEY_RATED = 'paced_rating_completed';
const STORAGE_KEY_COUNT = 'paced_tip_completed_tasks'; // shares counter with tip-nudge
const RATING_THRESHOLD = 15;
const RECHECK_AFTER_MS = 120 * 24 * 60 * 60 * 1000; // 120 days

export const APP_STORE_REVIEW_URL =
	'https://apps.apple.com/gb/app/paced/id6751472381?action=write-review';
export const FEEDBACK_EMAIL = 'hello@paced.app';

function getShownAt(): number | null {
	if (!browser) return null;
	try {
		const val = localStorage.getItem(STORAGE_KEY_SHOWN);
		return val ? parseInt(val, 10) : null;
	} catch {
		return null;
	}
}

function setShownAt(ts: number) {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY_SHOWN, String(ts));
	} catch {
		/* noop */
	}
}

function getRated(): boolean {
	if (!browser) return false;
	try {
		return localStorage.getItem(STORAGE_KEY_RATED) === 'true';
	} catch {
		return false;
	}
}

function setRated() {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY_RATED, 'true');
	} catch {
		/* noop */
	}
}

/**
 * Should we show the rating nudge right now?
 * Requires the tip-nudge threshold (30) to have been reached OR its own threshold
 * check, and the user hasn't already rated or dismissed recently.
 *
 * We call this after onTaskCompleted fires, which means the tip-nudge counter
 * already tracks completions.
 */
export function shouldShowRating(): boolean {
	if (!browser) return false;
	if (getRated()) return false;

	// Check threshold
	let count = 0;
	try {
		count = parseInt(localStorage.getItem(STORAGE_KEY_COUNT) || '0', 10);
	} catch {
		/* noop */
	}
	if (count < RATING_THRESHOLD) return false;

	const shownAt = getShownAt();
	if (shownAt && Date.now() - shownAt < RECHECK_AFTER_MS) {
		return false;
	}

	return true;
}

/**
 * Mark the rating nudge as shown (regardless of outcome).
 */
export function markRatingShown() {
	setShownAt(Date.now());
}

/**
 * Recording that the user completed the rating flow (picked a star rating).
 * Prevents the nudge from ever showing again.
 */
export function markRatingCompleted() {
	setRated();
	setShownAt(Date.now());
}

// ── Reactive trigger ──────────────────────────────────────────────

let _trigger = $state(0);

/** Incrementing counter — when it changes, the consumer should call shouldShowRating() */
export function getRatingTrigger() {
	return _trigger;
}

/** Call this from the tasks store when a task completes to tick the nudge check */
export function tickRatingCheck() {
	if (!browser) return;
	_trigger++;
}

// ── Debug —────────────────────────────────────────────────────────

if (browser) {
	(window as any).__paced ??= {};
	(window as any).__paced.triggerRatingNudge = () => {
		_trigger++;
	};
	(window as any).__paced.resetRatingNudge = () => {
		try {
			localStorage.removeItem(STORAGE_KEY_SHOWN);
			localStorage.removeItem(STORAGE_KEY_RATED);
		} catch {
			/* noop */
		}
		logger.debug('Rating nudge reset. Refresh the page and check again.');
	};
	(window as any).__paced.getRatingState = () => ({
		shownAt: getShownAt(),
		rated: getRated(),
		shouldShow: shouldShowRating(),
		completedTasks: (() => {
			try {
				return parseInt(localStorage.getItem(STORAGE_KEY_COUNT) || '0', 10);
			} catch {
				return 0;
			}
		})()
	});
}
