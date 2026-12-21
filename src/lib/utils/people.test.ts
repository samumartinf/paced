import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$lib/pocketbase', () => ({
	pb: { send: vi.fn() }
}));

import { pb } from '$lib/pocketbase';
import {
	clearPeopleCache,
	emailLocalPart,
	getCachedName,
	isValidEmail,
	lookupPerson,
	normalizeEmail
} from './people';

const send = pb.send as unknown as ReturnType<typeof vi.fn>;

describe('people helpers', () => {
	beforeEach(() => {
		clearPeopleCache();
		localStorage.clear();
		send.mockReset();
	});

	it('normalises and validates emails', () => {
		expect(normalizeEmail('  Martina@Example.COM ')).toBe('martina@example.com');
		expect(isValidEmail('martina@example.com')).toBe(true);
		expect(isValidEmail(' Martina@Example.com ')).toBe(true);
		expect(isValidEmail('not-an-email')).toBe(false);
		expect(isValidEmail('missing@domain')).toBe(false);
		expect(isValidEmail('')).toBe(false);
	});

	it('derives the local part', () => {
		expect(emailLocalPart('Martina@Example.com')).toBe('martina');
	});

	it('looks up an exact email once and caches the hit', async () => {
		send.mockResolvedValue({ found: true, name: 'Martina' });

		const first = await lookupPerson('Martina@Example.com');
		expect(first).toEqual({ status: 'found', name: 'Martina' });
		expect(send).toHaveBeenCalledTimes(1);
		expect(send).toHaveBeenCalledWith('/api/paced/people/lookup', {
			method: 'POST',
			body: { email: 'martina@example.com' },
			requestKey: null
		});
		expect(getCachedName('martina@example.com')).toBe('Martina');

		const second = await lookupPerson('martina@example.com');
		expect(second).toEqual({ status: 'found', name: 'Martina' });
		expect(send).toHaveBeenCalledTimes(1);
	});

	it('caches a miss', async () => {
		send.mockResolvedValue({ found: false });

		expect(await lookupPerson('nobody@example.com')).toEqual({ status: 'not_found' });
		expect(getCachedName('nobody@example.com')).toBe('');
		expect(await lookupPerson('nobody@example.com')).toEqual({ status: 'not_found' });
		expect(send).toHaveBeenCalledTimes(1);
	});

	it('reports rate limiting without caching it', async () => {
		send.mockRejectedValue({ status: 429 });

		expect(await lookupPerson('someone@example.com')).toEqual({ status: 'rate_limited' });
		expect(getCachedName('someone@example.com')).toBeNull();
	});

	it('reports other failures as error', async () => {
		send.mockRejectedValue(new Error('network'));

		expect(await lookupPerson('someone@example.com')).toEqual({ status: 'error' });
	});

	it('never calls the API for an invalid email', async () => {
		expect(await lookupPerson('nope')).toEqual({ status: 'error' });
		expect(send).not.toHaveBeenCalled();
	});
});
