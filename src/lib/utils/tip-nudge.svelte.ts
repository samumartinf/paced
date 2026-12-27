/**
 * Tip nudge — gently encourages users to support Paced after they've used it enough.
 *
 * Heuristic: 30+ tasks moved to "done". Counter persists in localStorage.
 * Dismissed nudges stay quiet for 90 days, then re-evaluate.
 */
import { toast } from 'svelte-sonner';
import { browser } from '$app/environment';
import { isIOSDevice } from '$lib/utils/platform';
import { logger } from '$lib/utils/logger';

const STORAGE_KEY_COUNT = 'paced_tip_completed_tasks';
const STORAGE_KEY_DISMISSED = 'paced_tip_dismissed_at';
const THRESHOLD = 30;
const RECHECK_AFTER_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const BUY_ME_COFFEE_URL = 'https://www.buymeacoffee.com/samumartinf';

function getCount(): number {
	if (!browser) return 0;
	try {
		return parseInt(localStorage.getItem(STORAGE_KEY_COUNT) || '0', 10);
	} catch {
		return 0;
	}
}

function setCount(n: number) {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY_COUNT, String(n));
	} catch {
		/* noop */
	}
}

function getDismissedAt(): number | null {
	if (!browser) return null;
	try {
		const val = localStorage.getItem(STORAGE_KEY_DISMISSED);
		return val ? parseInt(val, 10) : null;
	} catch {
		return null;
	}
}

function setDismissedAt(ts: number) {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY_DISMISSED, String(ts));
	} catch {
		/* noop */
	}
}

function shouldShow(): boolean {
	const count = getCount();
	if (count < THRESHOLD) return false;

	const dismissedAt = getDismissedAt();
	if (dismissedAt && Date.now() - dismissedAt < RECHECK_AFTER_MS) {
		return false;
	}

	return true;
}

function showNudge() {
	if (isIOSDevice()) return;
	toast('☕ Enjoying Paced?', {
		description: 'If Paced helps you stay organized, consider supporting indie development.',
		action: {
			label: 'Buy me a coffee',
			onClick: () => window.open(BUY_ME_COFFEE_URL, '_blank')
		},
		duration: 12000,
		onDismiss: () => setDismissedAt(Date.now()),
		onAutoClose: () => setDismissedAt(Date.now())
	});
}

/**
 * Call this every time a task is moved to 'done'.
 * Handles counting, threshold check, and showing the nudge.
 */
export function onTaskCompleted() {
	if (!browser || isIOSDevice()) return;

	const prev = getCount();
	const next = prev + 1;
	setCount(next);

	// Show nudge exactly when threshold is crossed,
	// or if threshold was already passed and enough time has passed
	if (prev < THRESHOLD && next >= THRESHOLD) {
		showNudge();
	} else if (next > THRESHOLD && shouldShow()) {
		showNudge();
	}
}

/**
 * Returns the current completed task count (for debugging / testing).
 */
export function getCompletedTaskCount(): number {
	return getCount();
}

// ── Debug —────────────────────────────────────────────────────────

if (browser) {
	(window as any).__paced ??= {};
	(window as any).__paced.triggerTipNudge = () => {
		// Force the count to threshold so shouldShow() passes
		setCount(THRESHOLD);
		showNudge();
	};
	(window as any).__paced.resetTipNudge = () => {
		try {
			localStorage.removeItem(STORAGE_KEY_COUNT);
			localStorage.removeItem(STORAGE_KEY_DISMISSED);
		} catch {
			/* noop */
		}
		logger.debug('Tip nudge reset. The counter is back to 0.');
	};
	(window as any).__paced.getTipState = () => ({
		count: getCount(),
		dismissedAt: getDismissedAt(),
		threshold: THRESHOLD,
		recheckAfterDays: RECHECK_AFTER_MS / (24 * 60 * 60 * 1000),
		shouldShow: shouldShow()
	});
}
