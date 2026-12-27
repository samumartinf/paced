import { browser } from '$app/environment';

/** localStorage key holding a user-chosen backend URL ("Use my own server"). */
export const SERVER_URL_KEY = 'paced_server_url';

declare global {
	interface Window {
		/** Written by `static/config.js` so a self-hosted web build can be
		 *  configured at runtime without rebuilding. */
		__PACED_CONFIG__?: { pocketbaseUrl?: string };
	}
}

/**
 * Normalise a user-typed server address: accept `host`, `https://host`, with a
 * trailing slash or a pasted `/api`. Returns null when it is not a usable
 * http(s) URL.
 */
export function normalizeServerUrl(raw: string): string | null {
	const trimmed = (raw || '').trim();
	if (!trimmed) return null;
	let candidate = trimmed;
	if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) candidate = `https://${candidate}`;
	let url: URL;
	try {
		url = new URL(candidate);
	} catch {
		return null;
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
	if (!url.hostname) return null;
	let path = url.pathname.replace(/\/+$/, '');
	if (path.endsWith('/api')) path = path.slice(0, -4);
	return url.origin + path;
}

/** localhost, loopback, .local and RFC1918 addresses may use plain http. */
export function isLocalNetworkHost(hostname: string): boolean {
	const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
	if (h === 'localhost' || h === '::1' || h === '0.0.0.0') return true;
	if (h.endsWith('.local') || h.endsWith('.localhost')) return true;
	if (/^127\./.test(h)) return true;
	if (/^10\./.test(h)) return true;
	if (/^192\.168\./.test(h)) return true;
	if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
	return false;
}

export type ServerUrlCheck =
	{ ok: true; url: string } | { ok: false; reason: 'invalid' | 'https_required' };

/** Validate what the user typed: valid http(s) URL, https unless on a local network. */
export function validateServerUrl(raw: string): ServerUrlCheck {
	const url = normalizeServerUrl(raw);
	if (!url) return { ok: false, reason: 'invalid' };
	const parsed = new URL(url);
	if (parsed.protocol === 'http:' && !isLocalNetworkHost(parsed.hostname)) {
		return { ok: false, reason: 'https_required' };
	}
	return { ok: true, url };
}

/**
 * The server this build points at by default: `window.__PACED_CONFIG__`
 * (runtime, written by static/config.js) wins over PUBLIC_POCKETBASE_URL
 * (build time).
 */
export function getDefaultServerUrl(): string {
	if (browser && typeof window !== 'undefined' && window.__PACED_CONFIG__?.pocketbaseUrl) {
		const fromConfig = normalizeServerUrl(window.__PACED_CONFIG__.pocketbaseUrl);
		if (fromConfig) return fromConfig;
	}
	return String(import.meta.env.PUBLIC_POCKETBASE_URL || '')
		.trim()
		.replace(/\/+$/, '');
}

/** Active backend: the user's own server if chosen, else the build/config default. */
export function getServerUrl(): string {
	if (browser) {
		try {
			const stored = localStorage.getItem(SERVER_URL_KEY);
			if (stored) {
				const normalized = normalizeServerUrl(stored);
				if (normalized) return normalized;
			}
		} catch {
			// storage unavailable
		}
	}
	return getDefaultServerUrl();
}

export function isCustomServer(): boolean {
	if (!browser) return false;
	try {
		const stored = localStorage.getItem(SERVER_URL_KEY);
		return !!stored && normalizeServerUrl(stored) !== null;
	} catch {
		return false;
	}
}

export function setServerUrl(url: string): void {
	if (!browser) return;
	const normalized = normalizeServerUrl(url);
	if (!normalized) throw new Error('Invalid server URL');
	localStorage.setItem(SERVER_URL_KEY, normalized);
}

export function clearServerUrl(): void {
	if (!browser) return;
	localStorage.removeItem(SERVER_URL_KEY);
}

/** Ask the address whether a PocketBase API answers at /api/health. */
export async function checkServerHealth(
	url: string,
	timeoutMs = 5000
): Promise<{ ok: boolean; isPocketBase: boolean }> {
	try {
		const res = await fetch(`${url}/api/health`, {
			signal: AbortSignal.timeout(timeoutMs),
			headers: { Accept: 'application/json' }
		});
		if (!res.ok) return { ok: false, isPocketBase: false };
		const body = (await res.json().catch(() => null)) as { code?: number; message?: string } | null;
		return {
			ok: true,
			isPocketBase: !!body && (body.code === 200 || typeof body.message === 'string')
		};
	} catch {
		return { ok: false, isPocketBase: false };
	}
}

/**
 * Each server gets its own local database, so switching servers never mixes
 * or deletes another server's data. The default server keeps the original
 * `PacedDB` name (existing installs keep their data).
 */
export function databaseNameForServer(url: string): string {
	if (!url || url === getDefaultServerUrl()) return 'PacedDB';
	let hash = 0x811c9dc5;
	for (let i = 0; i < url.length; i++) {
		hash ^= url.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return `PacedDB_${hash.toString(16).padStart(8, '0')}`;
}
