import { describe, it, expect } from 'vitest';
import { generateRecordId, isValidRecordId } from './record-id';

describe('generateRecordId', () => {
	it('returns a valid PocketBase id every time', () => {
		for (let i = 0; i < 500; i++) {
			expect(isValidRecordId(generateRecordId())).toBe(true);
		}
	});

	it('is 15 lowercase alphanumeric characters', () => {
		const id = generateRecordId();
		expect(id).toHaveLength(15);
		expect(id).toMatch(/^[a-z0-9]+$/);
	});

	it('does not repeat (2000 ids)', () => {
		const seen = new Set<string>();
		for (let i = 0; i < 2000; i++) seen.add(generateRecordId());
		expect(seen.size).toBe(2000);
	});
});

describe('isValidRecordId', () => {
	it('accepts 15 chars of [a-z0-9]', () => {
		expect(isValidRecordId('abcdefghij12345')).toBe(true);
	});

	it('rejects uuids, uppercase, wrong lengths and non-strings', () => {
		expect(isValidRecordId('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
		expect(isValidRecordId('ABCDEFGHIJ12345')).toBe(false);
		expect(isValidRecordId('abcdefghij1234')).toBe(false);
		expect(isValidRecordId('abcdefghij123456')).toBe(false);
		expect(isValidRecordId(null)).toBe(false);
		expect(isValidRecordId(undefined)).toBe(false);
	});
});
