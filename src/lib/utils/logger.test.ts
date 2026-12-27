import { describe, it, expect } from 'vitest';
import { redact } from './logger';

describe('redact', () => {
	it('redacts sensitive keys', () => {
		const input = {
			token: 'abc',
			password: 'hunter2',
			passwordConfirm: 'hunter2',
			secret: 'shh',
			auth: 'value',
			otp: '123456',
			email: 'user@example.com',
			apiKey: 'key-1',
			'api-key': 'key-2'
		};

		expect(redact(input)).toEqual({
			token: '[redacted]',
			password: '[redacted]',
			passwordConfirm: '[redacted]',
			secret: '[redacted]',
			auth: '[redacted]',
			otp: '[redacted]',
			email: '[redacted]',
			apiKey: '[redacted]',
			'api-key': '[redacted]'
		});
	});

	it('walks nested objects and arrays', () => {
		const input = {
			user: { email: 'user@example.com', name: 'Ada' },
			records: [{ token: 'secret-token', title: 'Read' }, [{ password: 'x' }]]
		};

		expect(redact(input)).toEqual({
			user: { email: '[redacted]', name: 'Ada' },
			records: [{ token: '[redacted]', title: 'Read' }, [{ password: '[redacted]' }]]
		});
	});

	it('leaves safe fields untouched', () => {
		const input = {
			id: 'abc123def456ghi',
			title: 'Morning run',
			status: 'done',
			count: 3,
			active: true,
			deleted: false,
			note: null,
			updatedAt: '2026-01-01 09:00:00.000Z'
		};

		expect(redact(input)).toEqual(input);
	});

	it('redacts long token-like strings', () => {
		const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjEyMyJ9.signature';
		const alphanumeric = 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4';

		expect(redact({ jwt, apiValue: alphanumeric })).toEqual({
			jwt: '[redacted]',
			apiValue: '[redacted]'
		});
		expect(redact(jwt)).toBe('[redacted]');
	});

	it('keeps normal text', () => {
		const input = {
			title: 'Explore the Kanban board',
			description:
				'A fairly long but ordinary sentence with spaces in it and more than sixty four chars.'
		};

		expect(redact(input)).toEqual(input);
	});
});
