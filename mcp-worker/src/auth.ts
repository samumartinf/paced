export interface AuthResult {
	userId: string;
	token: string;
	userAuthToken: string;
	/** Token minted as read-only: the worker registers list tools only. */
	readOnly: boolean;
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

/** Length-safe, constant-time string comparison for digest equality. */
export function safeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

/** Lowercase hex SHA-256 of the token — matches the app's `tokenHash`. */
export async function sha256Hex(input: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

/**
 * Validates an MCP token against the mcp_tokens PocketBase collection.
 *
 * The table stores only the SHA-256 hash of each token (`tokenHash`), so the
 * bearer token is hashed and looked up by hash. A matching, non-revoked row
 * gives the user id; the worker then mints a fresh, non-refreshable user auth
 * token through PocketBase's superuser impersonation endpoint and uses that
 * for the request's data operations (so per-user API rules still apply).
 *
 * Nothing user-specific is stored on the token row, so revoking the row takes
 * effect on the next request.
 *
 * The admin token is used only for this validation (read + PATCH on
 * mcp_tokens, POST impersonate).
 */
export async function validateMcpToken(
	token: string,
	pbUrl: string,
	adminToken: string
): Promise<AuthResult | null> {
	if (!isValidMcpTokenFormat(token)) return null;

	try {
		const tokenHash = await sha256Hex(token);
		const filter = encodeURIComponent(`tokenHash='${tokenHash}'&&revoked=false`);
		const queryUrl = `${pbUrl}/api/collections/mcp_tokens/records?filter=(${filter})&perPage=1`;

		const res = await fetch(queryUrl, {
			headers: { Authorization: adminToken }
		});
		if (!res.ok) return null;

		const data = (await res.json()) as {
			items: Array<{
				id: string;
				user: string;
				tokenHash?: string;
				revoked?: boolean;
				readOnly?: boolean;
				last_used?: string;
			}>;
			totalItems: number;
		};

		if (!data.items || data.items.length === 0) return null;

		const record = data.items[0];

		// Defence in depth: never trust the filter alone. The row we got back
		// must carry exactly the hash we computed and must not be revoked.
		if (record.revoked === true) return null;
		if (!safeEqual(String(record.tokenHash ?? ''), tokenHash)) return null;

		const userId = record.user;
		if (!userId) return null;

		const impostorRes = await fetch(`${pbUrl}/api/collections/users/impersonate/${userId}`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: adminToken
			},
			body: '{}'
		});
		if (!impostorRes.ok) return null;

		const impostorData = (await impostorRes.json()) as { token?: string };
		const userAuthToken = impostorData?.token;
		if (!userAuthToken) return null;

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

		return { userId, token, userAuthToken, readOnly: record.readOnly === true };
	} catch {
		return null;
	}
}
