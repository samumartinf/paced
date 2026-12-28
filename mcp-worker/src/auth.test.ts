import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	isValidMcpTokenFormat,
	MCP_TOKEN_RE,
	safeEqual,
	sha256Hex,
	validateMcpToken
} from './auth';

const VALID = 'paced_mcp_' + 'a'.repeat(64);
const OTHER = 'paced_mcp_' + 'b'.repeat(64);
const PB_URL = 'https://pb.example.test';
const ADMIN = 'admin-token';

function json(body: unknown, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json' }
	});
}

describe('MCP token format', () => {
	it('accepts paced_mcp_ + 64 lowercase hex chars', () => {
		expect(MCP_TOKEN_RE.test(VALID)).toBe(true);
		expect(isValidMcpTokenFormat(VALID)).toBe(true);
	});

	it('accepts the real generator output shape (32 random bytes)', () => {
		const generated =
			'paced_mcp_' +
			Array.from(crypto.getRandomValues(new Uint8Array(32)))
				.map((b) => b.toString(16).padStart(2, '0'))
				.join('');
		expect(generated).toHaveLength(74);
		expect(isValidMcpTokenFormat(generated)).toBe(true);
	});

	it('rejects non-strings', () => {
		expect(isValidMcpTokenFormat(undefined)).toBe(false);
		expect(isValidMcpTokenFormat(null)).toBe(false);
		expect(isValidMcpTokenFormat(42)).toBe(false);
	});
});

describe('sha256Hex', () => {
	it('matches a known vector', async () => {
		expect(await sha256Hex('abc')).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});
});

describe('validateMcpToken — malformed tokens never reach PocketBase', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const malformed: Array<[string, string]> = [
		['empty token', ''],
		['prefix only', 'paced_mcp_'],
		['short token (32 hex, the old documented length)', 'paced_mcp_' + 'a'.repeat(32)],
		['one hex character too many', 'paced_mcp_' + 'a'.repeat(65)],
		['one hex character too few', 'paced_mcp_' + 'a'.repeat(63)],
		['uppercase hex', 'paced_mcp_' + 'A'.repeat(64)],
		['wrong prefix', 'paced_' + 'a'.repeat(64)],
		['no prefix', 'a'.repeat(64)],
		['trailing whitespace', VALID + ' '],
		['leading whitespace', ' ' + VALID],
		['trailing newline', VALID.slice(0, -1) + '\n'],
		['single quote', "paced_mcp_' OR 1=1"],
		['quote closing the filter value', VALID + "'"],
		['filter injection: always true', `${VALID}'||token!=''`],
		['filter injection: revoked rewrite', `${VALID}'&&revoked=true&&token='`],
		['PocketBase operator', 'paced_mcp_a && token != ""'],
		['wildcard', 'paced_mcp_%'],
		['sql-ish comment', VALID + '--']
	];

	for (const [label, token] of malformed) {
		it(`rejects ${label} without calling fetch`, async () => {
			expect(await validateMcpToken(token, PB_URL, ADMIN)).toBeNull();
			expect(fetchMock).not.toHaveBeenCalled();
		});
	}
});

describe('validateMcpToken — hash lookup and impersonation', () => {
	let fetchMock: ReturnType<typeof vi.fn>;
	let validHash: string;
	let otherHash: string;

	beforeEach(async () => {
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		validHash = await sha256Hex(VALID);
		otherHash = await sha256Hex(OTHER);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('looks the token up by its SHA-256 hash, never the plaintext', async () => {
		fetchMock.mockResolvedValueOnce(json({ items: [], totalItems: 0 }));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const url = String(fetchMock.mock.calls[0][0]);
		expect(url.startsWith(`${PB_URL}/api/collections/mcp_tokens/records?filter=(`)).toBe(true);
		const decoded = decodeURIComponent(url);
		expect(decoded).toContain(`tokenHash='${validHash}'&&revoked=false`);
		expect(decoded).not.toContain(VALID);
	});

	it('returns null when no record matches', async () => {
		fetchMock.mockResolvedValueOnce(json({ items: [], totalItems: 0 }));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when PocketBase answers non-200', async () => {
		fetchMock.mockResolvedValueOnce(json({ message: 'boom' }, 500));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the returned row carries a different hash', async () => {
		fetchMock.mockResolvedValueOnce(
			json({
				items: [{ id: 'rec1', user: 'user1', tokenHash: otherHash, revoked: false }],
				totalItems: 1
			})
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1); // no impersonate, no PATCH
	});

	it('returns null when the returned row has no hash field', async () => {
		fetchMock.mockResolvedValueOnce(
			json({ items: [{ id: 'rec1', user: 'user1', revoked: false }], totalItems: 1 })
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the returned row is revoked', async () => {
		fetchMock.mockResolvedValueOnce(
			json({
				items: [{ id: 'rec1', user: 'user1', tokenHash: validHash, revoked: true }],
				totalItems: 1
			})
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the row has no user', async () => {
		fetchMock.mockResolvedValueOnce(
			json({ items: [{ id: 'rec1', tokenHash: validHash, revoked: false }], totalItems: 1 })
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('mints a user token through impersonation and updates last_used', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [{ id: 'rec1', user: 'user1', tokenHash: validHash, revoked: false }],
					totalItems: 1
				})
			)
			.mockResolvedValueOnce(json({ token: 'impersonated-user-token', record: { id: 'user1' } }))
			.mockResolvedValueOnce(json({ id: 'rec1' }));

		const result = await validateMcpToken(VALID, PB_URL, ADMIN);

		expect(result).toEqual({
			userId: 'user1',
			token: VALID,
			userAuthToken: 'impersonated-user-token',
			readOnly: false
		});
		expect(fetchMock).toHaveBeenCalledTimes(3);

		const [impostorUrl, impostorInit] = fetchMock.mock.calls[1];
		expect(String(impostorUrl)).toBe(`${PB_URL}/api/collections/users/impersonate/user1`);
		expect(impostorInit.method).toBe('POST');
		expect(impostorInit.headers.Authorization).toBe(ADMIN);

		const [patchUrl, patchInit] = fetchMock.mock.calls[2];
		expect(String(patchUrl)).toBe(`${PB_URL}/api/collections/mcp_tokens/records/rec1`);
		expect(patchInit.method).toBe('PATCH');
		expect(JSON.parse(String(patchInit.body))).toHaveProperty('last_used');
	});

	it('carries the token readOnly flag through (default false)', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [
						{ id: 'rec1', user: 'user1', tokenHash: validHash, revoked: false, readOnly: true }
					],
					totalItems: 1
				})
			)
			.mockResolvedValueOnce(json({ token: 'uat' }))
			.mockResolvedValueOnce(json({ id: 'rec1' }));

		const result = await validateMcpToken(VALID, PB_URL, ADMIN);
		expect(result?.readOnly).toBe(true);
	});

	it('returns null when impersonation is refused', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [{ id: 'rec1', user: 'user1', tokenHash: validHash, revoked: false }],
					totalItems: 1
				})
			)
			.mockResolvedValueOnce(json({ message: 'Only superusers can perform this action.' }, 403));

		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('still authenticates when the last_used PATCH fails', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [{ id: 'rec1', user: 'user1', tokenHash: validHash, revoked: false }],
					totalItems: 1
				})
			)
			.mockResolvedValueOnce(json({ token: 'uat' }))
			.mockRejectedValueOnce(new Error('network down'));

		const result = await validateMcpToken(VALID, PB_URL, ADMIN);
		expect(result?.userId).toBe('user1');
	});
});

describe('safeEqual', () => {
	it('compares strings of equal length by value', () => {
		expect(safeEqual('abc', 'abc')).toBe(true);
		expect(safeEqual('abc', 'abd')).toBe(false);
	});

	it('rejects different lengths without reading past the end', () => {
		expect(safeEqual('abc', 'abcd')).toBe(false);
		expect(safeEqual('', 'a')).toBe(false);
	});

	it('treats empty strings as equal', () => {
		expect(safeEqual('', '')).toBe(true);
	});
});
