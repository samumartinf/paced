// Display-name lookup for shared-project members.
//
// Backed by POST /api/paced/people/lookup (pb_hooks/people_lookups.pb.js):
// authenticated, exact email only, rate limited per user and per IP.
//
// Lookup is cosmetic — sharing never depends on it. Results and misses are
// cached in localStorage so re-opening a Share sheet does not burn the quota.

import { pb } from '$lib/pocketbase';

const CACHE_KEY = 'paced.people.v1';
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type PersonResult =
	| { status: 'found'; name: string }
	| { status: 'not_found' }
	| { status: 'rate_limited' }
	| { status: 'error' };

type Entry = { name: string; at: number }; // name '' => looked up, no account

let memo: Record<string, Entry> | null = null;

function storage(): Storage | null {
	try {
		return typeof localStorage !== 'undefined' ? localStorage : null;
	} catch {
		return null;
	}
}

function load(): Record<string, Entry> {
	if (memo) return memo;
	try {
		const raw = storage()?.getItem(CACHE_KEY);
		const parsed = raw ? JSON.parse(raw) : {};
		memo = parsed && typeof parsed === 'object' ? (parsed as Record<string, Entry>) : {};
	} catch {
		memo = {};
	}
	return memo as Record<string, Entry>;
}

function persist(cache: Record<string, Entry>) {
	try {
		storage()?.setItem(CACHE_KEY, JSON.stringify(cache));
	} catch {
		// storage full / private mode — cache stays in memory only
	}
}

export function normalizeEmail(value: string): string {
	return (value || '').trim().toLowerCase();
}

const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

export function isValidEmail(value: string): boolean {
	return EMAIL_RE.test(normalizeEmail(value));
}

export function emailLocalPart(email: string): string {
	const key = normalizeEmail(email);
	const at = key.indexOf('@');
	return at > 0 ? key.slice(0, at) : key;
}

/** Cached display name; '' when the last lookup said "no account"; null when unknown/stale. */
export function getCachedName(email: string): string | null {
	const entry = load()[normalizeEmail(email)];
	if (!entry || Date.now() - entry.at > TTL_MS) return null;
	return entry.name;
}

export async function lookupPerson(email: string): Promise<PersonResult> {
	const key = normalizeEmail(email);
	if (!isValidEmail(key)) return { status: 'error' };

	const cached = getCachedName(key);
	if (cached !== null) {
		return cached ? { status: 'found', name: cached } : { status: 'not_found' };
	}

	try {
		const res = (await pb.send('/api/paced/people/lookup', {
			method: 'POST',
			body: { email: key },
			requestKey: null
		})) as { found?: boolean; name?: string } | null;

		const cache = load();
		if (res?.found) {
			const name = String(res.name || '');
			cache[key] = { name, at: Date.now() };
			persist(cache);
			return { status: 'found', name };
		}
		cache[key] = { name: '', at: Date.now() };
		persist(cache);
		return { status: 'not_found' };
	} catch (err: unknown) {
		const status = (err as { status?: number } | null)?.status;
		if (status === 429) return { status: 'rate_limited' };
		return { status: 'error' };
	}
}

export function clearPeopleCache() {
	memo = {};
	try {
		storage()?.removeItem(CACHE_KEY);
	} catch {
		// ignore
	}
}
