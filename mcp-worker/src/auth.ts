export interface AuthResult {
	userId: string;
	token: string;
	userAuthToken: string;
}

/**
 * MCP tokens are `paced_mcp_` followed by 64 lowercase hex characters
 * (32 random bytes, generated in `SettingsAiAccess.svelte`).
 *
 * Validating the shape BEFORE the PocketBase query is the security boundary:
 * the token is interpolated into a PocketBase filter string, so anything
 * outside [0-9a-f] could otherwise rewrite the filter and match another
 * user's token row.
 */
export const MCP_TOKEN_RE = /^paced_mcp_[0-9a-f]{64}$/;

export function isValidMcpTokenFormat(token: unknown): token is string {
	return typeof token === 'string' && MCP_TOKEN_RE.test(token);
}

/** Length-safe, constant-time string comparison for token equality. */
export function safeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

/**
 * Validates an MCP token against the mcp_tokens PocketBase collection.
 *
 * MCP tokens have the format "paced_mcp_" + 64 hex chars. A token that does
 * not match that shape is rejected immediately, with no network call. We then
 * query the mcp_tokens collection for a non-revoked record matching the token,
 * re-check the returned record's token with a constant-time compare, extract
 * the associated user ID and their PocketBase auth token, and update last_used.
 *
 * The admin token is used only for this validation (read + PATCH on
 * mcp_tokens). The returned userAuthToken is used for all subsequent
 * data operations, so PocketBase RLS enforces user-level data isolation.
 */
export async function validateMcpToken(
	token: string,
	pbUrl: string,
	adminToken: string
): Promise<AuthResult | null> {
	if (!isValidMcpTokenFormat(token)) return null;

	try {
		const filter = encodeURIComponent(`token='${token}'&&revoked=false`);
		const queryUrl = `${pbUrl}/api/collections/mcp_tokens/records?filter=(${filter})&perPage=1`;

		const res = await fetch(queryUrl, {
			headers: { Authorization: adminToken }
		});
		if (!res.ok) return null;

		const data = (await res.json()) as {
			items: Array<{
				id: string;
				user: string;
				token?: string;
				revoked?: boolean;
				last_used?: string;
				userAuthToken: string;
			}>;
			totalItems: number;
		};

		if (!data.items || data.items.length === 0) return null;

		const record = data.items[0];

		// Defence in depth: never trust the filter alone. The record we got back
		// must carry exactly the token supplied and must not be revoked.
		if (record.revoked === true) return null;
		if (!safeEqual(String(record.token ?? ''), token)) return null;

		const userId = record.user;
		const userAuthToken = record.userAuthToken;
		if (!userId || !userAuthToken) return null;

		try {
			await fetch(`${pbUrl}/api/collections/mcp_tokens/records/${record.id}`, {
				method: 'PATCH',
				headers: {
					'Content-Type': 'application/json',
					Authorization: adminToken
				},
				body: JSON.stringify({ last_used: new Date().toISOString() })
			});
		} catch {
			// Best-effort: swallow PATCH failures so auth still succeeds
		}

		return { userId, token, userAuthToken };
	} catch {
		return null;
	}
}
