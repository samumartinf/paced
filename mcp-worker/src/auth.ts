export interface AuthResult {
  userId: string;
  token: string;
  userAuthToken: string;
}

/**
 * Validates an MCP token against the mcp_tokens PocketBase collection.
 *
 * MCP tokens have the format "paced_mcp_" + 32 hex chars.
 * We query the mcp_tokens collection for a non-revoked record matching
 * the token, extract the associated user ID and their PocketBase auth
 * token, and update last_used.
 *
 * The admin token is used only for this validation (read + PATCH on
 * mcp_tokens). The returned userAuthToken is used for all subsequent
 * data operations, so PocketBase RLS enforces user-level data isolation.
 */
export async function validateMcpToken(token: string, pbUrl: string, adminToken: string): Promise<AuthResult | null> {
  try {
    const filter = encodeURIComponent(`token='${token}'&&revoked=false`);
    const queryUrl = `${pbUrl}/api/collections/mcp_tokens/records?filter=(${filter})&perPage=1`;

    const res = await fetch(queryUrl, {
      headers: { Authorization: adminToken },
    });
    if (!res.ok) return null;

    const data = (await res.json()) as {
      items: Array<{ id: string; user: string; last_used: string; userAuthToken: string }>;
      totalItems: number;
    };

    if (!data.items || data.items.length === 0) return null;

    const record = data.items[0];

    const userId = record.user;
    const userAuthToken = record.userAuthToken;
    if (!userId || !userAuthToken) return null;

    try {
      await fetch(`${pbUrl}/api/collections/mcp_tokens/records/${record.id}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: adminToken,
        },
        body: JSON.stringify({ last_used: new Date().toISOString() }),
      });
    } catch {
      // Best-effort: swallow PATCH failures so auth still succeeds
    }

    return { userId, token, userAuthToken };
  } catch {
    return null;
  }
}
