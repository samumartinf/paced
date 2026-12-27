import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

import { readStoredTheme, storeTheme, MODE_STORAGE_KEY } from './theme-preference';

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
	getItem: (k: string) => (k in store ? store[k] : null),
	setItem: (k: string, v: string) => {
		store[k] = v;
	}
});

describe('theme preference', () => {
	beforeEach(() => {
		for (const k of Object.keys(store)) delete store[k];
	});

	it('reads the mode-watcher key the app uses', () => {
		store[MODE_STORAGE_KEY] = 'dark';
		expect(readStoredTheme()).toBe('dark');
	});

	it('falls back to the legacy theme key', () => {
		store['theme'] = 'light';
		expect(readStoredTheme()).toBe('light');
	});

	it('returns null for system/unset so the caller uses prefers-color-scheme', () => {
		store[MODE_STORAGE_KEY] = 'system';
		expect(readStoredTheme()).toBeNull();
	});

	it('stores into the mode-watcher key, not the legacy one', () => {
		storeTheme(true);
		expect(store[MODE_STORAGE_KEY]).toBe('dark');
		expect(store['theme']).toBeUndefined();
	});
});
