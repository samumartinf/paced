/**
 * MCP access tokens.
 *
 * The token is generated in the browser and only its SHA-256 hash is stored in
 * PocketBase (`mcp_tokens.tokenHash`), so a database dump contains no usable
 * credential and the server never learns the secret. The worker validates a
 * bearer token by hashing it and looking up that hash.
 */

const TOKEN_BYTES = 32;
export const MCP_TOKEN_PREFIX = 'paced_mcp_';

/** Generates a new MCP token: `paced_mcp_` + 64 lowercase hex chars. */
export function generateMcpToken(): string {
	const bytes = new Uint8Array(TOKEN_BYTES);
	crypto.getRandomValues(bytes);
	return (
		MCP_TOKEN_PREFIX +
		Array.from(bytes)
			.map((b) => b.toString(16).padStart(2, '0'))
			.join('')
	);
}

/** Lowercase hex SHA-256 of the token — what gets stored and looked up. */
export async function hashMcpToken(token: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

/** Short display prefix shown in the token list, e.g. `paced_mcp_3f9a`. */
export function tokenDisplayPrefix(token: string): string {
	return token.slice(0, MCP_TOKEN_PREFIX.length + 4);
}
