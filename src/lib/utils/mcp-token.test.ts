import { describe, expect, it } from 'vitest';
import { generateMcpToken, hashMcpToken, tokenDisplayPrefix, MCP_TOKEN_PREFIX } from './mcp-token';

describe('generateMcpToken', () => {
	it('returns paced_mcp_ + 64 lowercase hex chars', () => {
		expect(generateMcpToken()).toMatch(/^paced_mcp_[0-9a-f]{64}$/);
	});

	it('returns a different token each call', () => {
		expect(generateMcpToken()).not.toBe(generateMcpToken());
	});
});

describe('hashMcpToken', () => {
	it('returns the SHA-256 hex digest (known vector)', async () => {
		// sha256("abc")
		expect(await hashMcpToken('abc')).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});

	it('produces a 64-char lowercase hex string for a generated token', async () => {
		const hash = await hashMcpToken(generateMcpToken());
		expect(hash).toMatch(/^[0-9a-f]{64}$/);
	});

	it('is deterministic and changes with the input', async () => {
		const a = generateMcpToken();
		const b = generateMcpToken();
		expect(await hashMcpToken(a)).toBe(await hashMcpToken(a));
		expect(await hashMcpToken(a)).not.toBe(await hashMcpToken(b));
	});
});

describe('tokenDisplayPrefix', () => {
	it('keeps the prefix and the first 4 hex chars', () => {
		const prefix = tokenDisplayPrefix('paced_mcp_3f9a' + '0'.repeat(60));
		expect(prefix).toBe('paced_mcp_3f9a');
		expect(prefix.startsWith(MCP_TOKEN_PREFIX)).toBe(true);
	});
});
