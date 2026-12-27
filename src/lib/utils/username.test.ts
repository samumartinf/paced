import { describe, it, expect } from 'vitest';
import { generateUsername } from './username';

describe('generateUsername', () => {
	it('matches the expected format', () => {
		expect(generateUsername()).toMatch(/^user_[0-9a-f]{12}$/);
	});

	it('is valid for the users.username schema length', () => {
		const username = generateUsername();
		expect(username.length).toBeGreaterThanOrEqual(3);
		expect(username.length).toBeLessThanOrEqual(100);
	});

	it('returns a different value on each call', () => {
		expect(generateUsername()).not.toBe(generateUsername());
	});
});
