import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = {
	pref: 'system',
	system: 'dark' as 'dark' | 'light' | undefined,
	queryNext: undefined as 'dark' | 'light' | undefined
};
const query = vi.fn(() => {
	if (state.queryNext) state.system = state.queryNext;
});

vi.mock('mode-watcher', () => ({
	userPrefersMode: {
		get current() {
			return state.pref;
		}
	},
	systemPrefersMode: {
		get current() {
			return state.system;
		},
		query: () => query()
	}
}));

import { resyncTheme } from './theme-sync';

describe('resyncTheme', () => {
	beforeEach(() => {
		document.documentElement.className = '';
		document.documentElement.style.colorScheme = '';
		query.mockClear();
		state.pref = 'system';
		state.system = 'dark';
		state.queryNext = undefined;
	});

	it('applies the dark class and color-scheme for a dark system mode', () => {
		resyncTheme();
		expect(query).toHaveBeenCalledTimes(1); // re-reads the OS preference
		expect(document.documentElement.classList.contains('dark')).toBe(true);
		expect(document.documentElement.style.colorScheme).toBe('dark');
	});

	it('clears the dark class when the system is light', () => {
		document.documentElement.classList.add('dark');
		state.system = 'light';
		resyncTheme();
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(document.documentElement.style.colorScheme).toBe('light');
	});

	it('follows a manual dark preference without querying the system', () => {
		state.pref = 'dark';
		state.system = 'light';
		resyncTheme();
		expect(query).not.toHaveBeenCalled();
		expect(document.documentElement.classList.contains('dark')).toBe(true);
	});

	it('follows a manual light preference even when the system is dark', () => {
		document.documentElement.classList.add('dark');
		state.pref = 'light';
		resyncTheme();
		expect(query).not.toHaveBeenCalled();
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(document.documentElement.style.colorScheme).toBe('light');
	});

	it('picks up the re-read system value when the pref is system', () => {
		// the OS flipped while the app was backgrounded: query() now reads light
		state.queryNext = 'light';
		resyncTheme();
		expect(state.system).toBe('light');
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(document.documentElement.style.colorScheme).toBe('light');
	});
});
