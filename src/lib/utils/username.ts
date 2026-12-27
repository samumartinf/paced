/**
 * Generates a random username that satisfies the `users.username` schema
 * constraints (required, 3–100 chars). Returns `user_` + 12 lowercase hex chars.
 */
export function generateUsername(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
	return `user_${hex}`;
}
