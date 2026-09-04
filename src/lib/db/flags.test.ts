import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useDexieReads } from './flags';

// Node >= 26 exposes a global `localStorage` that is undefined unless the
// process runs with --localstorage-file, which shadows jsdom's
// implementation. Provide a minimal in-memory stub in that case so the
// suite is green on both Node 22 (jsdom localStorage) and Node 26+.
function hasWorkingLocalStorage(): boolean {
	try {
		return typeof globalThis.localStorage?.clear === 'function';
	} catch {
		return false;
	}
}

function memoryStorage(): Storage {
	const map = new Map<string, string>();
	return {
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
		key: (i: number) => Array.from(map.keys())[i] ?? null,
		removeItem: (k: string) => void map.delete(k),
		setItem: (k: string, v: string) => void map.set(k, v)
	} as Storage;
}

describe('useDexieReads', () => {
	const key = 'paced:useDexieReads';
	let stubbed = false;

	beforeEach(() => {
		if (!hasWorkingLocalStorage()) {
			vi.stubGlobal('localStorage', memoryStorage());
			stubbed = true;
		} else {
			localStorage.clear();
		}
	});

	afterEach(() => {
		if (stubbed) {
			vi.unstubAllGlobals();
			stubbed = false;
		}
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
