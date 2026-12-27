import { browser } from '$app/environment';

/** mode-watcher's storage key — the app reads its theme from here. */
export const MODE_STORAGE_KEY = 'mode-watcher-mode';
const LEGACY_KEY = 'theme';

export type StoredTheme = 'dark' | 'light' | null;

/**
 * Theme saved by the app (mode-watcher key) or by the old marketing/login
 * toggle (legacy `theme` key). Returns null for `system`/unset so the caller
 * falls back to prefers-color-scheme.
 */
export function readStoredTheme(): StoredTheme {
	if (!browser) return null;
	try {
		const mode = localStorage.getItem(MODE_STORAGE_KEY);
		if (mode === 'dark' || mode === 'light') return mode;
		const legacy = localStorage.getItem(LEGACY_KEY);
		if (legacy === 'dark' || legacy === 'light') return legacy;
	} catch {
		// storage unavailable (private mode etc.)
	}
	return null;
}

/** Save the theme where the app reads it (mode-watcher key). */
export function storeTheme(dark: boolean): void {
	if (!browser) return;
	try {
		localStorage.setItem(MODE_STORAGE_KEY, dark ? 'dark' : 'light');
	} catch {
		// storage unavailable
	}
}
