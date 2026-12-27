import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from './index';

const ENV = {
	POCKETBASE_URL: 'https://pb.example.test',
	POCKETBASE_ADMIN_TOKEN: 'admin-token'
};

function post(token: string): Request {
	return new Request('https://mcp.example.test/', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${token}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })
	});
}

describe('worker fetch — authentication', () => {
	let fetchMock: ReturnType<typeof vi.fn>;

	beforeEach(() => {
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const badTokens: Array<[string, string]> = [
		['short token', 'paced_mcp_abcd'],
		['quote-bearing token', "paced_mcp_' OR 1=1"],
		['filter operator', 'paced_mcp_a && revoked=false'],
		['missing prefix', 'a'.repeat(64)]
	];

	for (const [label, token] of badTokens) {
		it(`rejects a ${label} with a 400 JSON-RPC error and no PocketBase call`, async () => {
			const res = await worker.fetch(post(token), ENV);

			expect(res.status).toBe(400);
			const body = (await res.json()) as { error: { code: number; message: string } };
			expect(body.error.code).toBe(-32600);
			expect(body.error.message).toBe('Invalid or expired MCP token');
			expect(fetchMock).not.toHaveBeenCalled();
		});
	}

	it('rejects an empty bearer value without touching PocketBase', async () => {
		const res = await worker.fetch(post(''), ENV);

		// The HTTP header layer trims "Bearer " to "Bearer", so the handler
		// reports a missing bearer rather than an invalid token — either way
		// the request stops before PocketBase.
		expect(res.status).toBe(400);
		const body = (await res.json()) as { error: { message: string } };
		expect(body.error.message).toBe('Missing Bearer token');
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('rejects a missing Authorization header without touching PocketBase', async () => {
		const req = new Request('https://mcp.example.test/', { method: 'POST', body: '{}' });
		const res = await worker.fetch(req, ENV);

		expect(res.status).toBe(400);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('rejects a valid-looking token that PocketBase does not recognise', async () => {
		fetchMock.mockResolvedValueOnce(
			new Response(JSON.stringify({ items: [], totalItems: 0 }), {
				status: 200,
				headers: { 'Content-Type': 'application/json' }
			})
		);

		const res = await worker.fetch(post('paced_mcp_' + 'a'.repeat(64)), ENV);

		expect(res.status).toBe(400);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
