import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useDexieReads } from './flags';

describe('useDexieReads', () => {
	const key = 'paced:useDexieReads';

	beforeEach(() => {
		localStorage.clear();
	});

	it('returns true when flag is not set', () => {
		expect(useDexieReads()).toBe(true);
	});

	it('returns true when flag is set to "true"', () => {
		localStorage.setItem(key, 'true');
		expect(useDexieReads()).toBe(true);
	});

	it('returns false when flag is set to "false"', () => {
		localStorage.setItem(key, 'false');
		expect(useDexieReads()).toBe(false);
	});

	it('handles missing localStorage gracefully', () => {
		const orig = globalThis.localStorage;
		delete (globalThis as any).localStorage;
		expect(useDexieReads()).toBe(true);
		(globalThis as any).localStorage = orig;
	});
});
