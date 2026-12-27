import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isValidMcpTokenFormat, MCP_TOKEN_RE, safeEqual, validateMcpToken } from './auth';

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

describe('validateMcpToken — response verification', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('queries PocketBase with the exact token when the format is valid', async () => {
		fetchMock.mockResolvedValueOnce(json({ items: [], totalItems: 0 }));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const url = String(fetchMock.mock.calls[0][0]);
		expect(url.startsWith(`${PB_URL}/api/collections/mcp_tokens/records?filter=(`)).toBe(true);
		expect(decodeURIComponent(url)).toContain(`token='${VALID}'&&revoked=false`);
	});

	it('returns null when no record matches', async () => {
		fetchMock.mockResolvedValueOnce(json({ items: [], totalItems: 0 }));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when PocketBase answers non-200', async () => {
		fetchMock.mockResolvedValueOnce(json({ message: 'boom' }, 500));
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the returned record carries a different token', async () => {
		fetchMock.mockResolvedValueOnce(
			json({
				items: [{ id: 'rec1', user: 'user1', token: OTHER, revoked: false, userAuthToken: 'uat' }],
				totalItems: 1
			})
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
		expect(fetchMock).toHaveBeenCalledTimes(1); // no last_used PATCH
	});

	it('returns null when the returned record has no token field', async () => {
		fetchMock.mockResolvedValueOnce(
			json({
				items: [{ id: 'rec1', user: 'user1', revoked: false, userAuthToken: 'uat' }],
				totalItems: 1
			})
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the returned record is revoked', async () => {
		fetchMock.mockResolvedValueOnce(
			json({
				items: [{ id: 'rec1', user: 'user1', token: VALID, revoked: true, userAuthToken: 'uat' }],
				totalItems: 1
			})
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('returns null when the record is missing a user or auth token', async () => {
		fetchMock.mockResolvedValueOnce(
			json({ items: [{ id: 'rec1', token: VALID, revoked: false }], totalItems: 1 })
		);
		expect(await validateMcpToken(VALID, PB_URL, ADMIN)).toBeNull();
	});

	it('accepts a matching, non-revoked record and updates last_used', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [
						{
							id: 'rec1',
							user: 'user1',
							token: VALID,
							revoked: false,
							userAuthToken: 'user-auth-token'
						}
					],
					totalItems: 1
				})
			)
			.mockResolvedValueOnce(json({ id: 'rec1' }));

		const result = await validateMcpToken(VALID, PB_URL, ADMIN);

		expect(result).toEqual({
			userId: 'user1',
			token: VALID,
			userAuthToken: 'user-auth-token'
		});
		expect(fetchMock).toHaveBeenCalledTimes(2);
		const [patchUrl, patchInit] = fetchMock.mock.calls[1];
		expect(String(patchUrl)).toBe(`${PB_URL}/api/collections/mcp_tokens/records/rec1`);
		expect(patchInit.method).toBe('PATCH');
		expect(JSON.parse(String(patchInit.body))).toHaveProperty('last_used');
	});

	it('still authenticates when the last_used PATCH fails', async () => {
		fetchMock
			.mockResolvedValueOnce(
				json({
					items: [
						{ id: 'rec1', user: 'user1', token: VALID, revoked: false, userAuthToken: 'uat' }
					],
					totalItems: 1
				})
			)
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
