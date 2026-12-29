import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

import { isRotateTasksEnabled, setRotateTasksEnabled, ROTATE_TASKS_KEY } from './rotate-preference';

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
	getItem: (k: string) => (k in store ? store[k] : null),
	setItem: (k: string, v: string) => {
		store[k] = v;
	},
	removeItem: (k: string) => {
		delete store[k];
	}
});

describe('rotate preference', () => {
	beforeEach(() => {
		for (const k of Object.keys(store)) delete store[k];
	});

	it('is off when unset', () => {
		expect(isRotateTasksEnabled()).toBe(false);
	});

	it('round-trips on and off through the client flag', () => {
		setRotateTasksEnabled(true);
		expect(store[ROTATE_TASKS_KEY]).toBe('1');
		expect(isRotateTasksEnabled()).toBe(true);
		setRotateTasksEnabled(false);
		expect(store[ROTATE_TASKS_KEY]).toBeUndefined();
		expect(isRotateTasksEnabled()).toBe(false);
	});

	it('treats any other stored value as off', () => {
		store[ROTATE_TASKS_KEY] = '0';
		expect(isRotateTasksEnabled()).toBe(false);
	});
});
