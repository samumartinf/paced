const REDACTED = '[redacted]';
const MAX_DEPTH = 6;
const SENSITIVE_KEY = /token|password|secret|auth|otp|email|api[-_]?key/i;
const TOKEN_LIKE = /^[A-Za-z0-9_\-+/=]+$/;

function isTokenLike(value: string): boolean {
	if (value.startsWith('eyJ')) return true;
	if (value.length > 64 && !/\s/.test(value)) return true;
	return value.length >= 20 && TOKEN_LIKE.test(value);
}

function redactValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
	if (typeof value === 'string') {
		return isTokenLike(value) ? REDACTED : value;
	}
	if (value === null || typeof value !== 'object') {
		return value;
	}
	if (depth >= MAX_DEPTH || seen.has(value)) {
		return REDACTED;
	}
	seen.add(value);

	if (Array.isArray(value)) {
		return value.map((item) => redactValue(item, depth + 1, seen));
	}

	const out: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
		out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactValue(item, depth + 1, seen);
	}
	return out;
}

/**
 * Recursively strips secrets and personal data from a value before logging.
 */
export function redact(value: unknown): unknown {
	return redactValue(value, 0, new WeakSet<object>());
}

export const logger = {
	debug(...args: unknown[]) {
		if (!import.meta.env?.DEV) return;
		// eslint-disable-next-line no-console -- the logger is the single sanctioned console wrapper
		console.debug(...args.map(redact));
	},
	info(...args: unknown[]) {
		if (!import.meta.env?.DEV) return;
		// eslint-disable-next-line no-console -- the logger is the single sanctioned console wrapper
		console.info(...args.map(redact));
	},
	warn(...args: unknown[]) {
		console.warn(...args.map(redact));
	},
	error(...args: unknown[]) {
		console.error(...args.map(redact));
	}
};
