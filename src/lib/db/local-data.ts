import { browser } from '$app/environment';
import { db } from '$lib/db/schema';

/**
 * localStorage keys that belong to the signed-in user. Device preferences
 * (theme, locale) are left alone; user content, onboarding state and nudges go.
 */
function isPersonalKey(key: string): boolean {
	return key.startsWith('paced') || key.startsWith('onboarding_timestamp_');
}

/** Changes that exist only on this device (queued, in flight, or failed). */
export async function countUnsyncedChanges(): Promise<number> {
	if (!browser) return 0;
	try {
		const all = await db.syncQueue.toArray();
		return all.filter((i) => i.status !== 'synced').length;
	} catch {
		return 0;
	}
}

/**
 * Wipe everything that belongs to the signed-in user: the local Dexie
 * database, Cache Storage (which may hold old responses) and personal
 * localStorage keys. Called on logout and after account deletion.
 */
export async function clearLocalUserData(): Promise<void> {
	if (!browser) return;

	try {
		await db.transaction('rw', db.tables, async () => {
			for (const table of db.tables) {
				await table.clear();
			}
		});
	} catch (error) {
		console.error('Failed to clear local database:', error);
	}

	try {
		if (typeof caches !== 'undefined') {
			for (const key of await caches.keys()) {
				await caches.delete(key);
			}
		}
	} catch (error) {
		console.error('Failed to clear cache storage:', error);
	}

	try {
		const keys: string[] = [];
		for (let i = 0; i < localStorage.length; i++) {
			const key = localStorage.key(i);
			if (key) keys.push(key);
		}
		for (const key of keys) {
			if (isPersonalKey(key)) localStorage.removeItem(key);
		}
	} catch (error) {
		console.error('Failed to clear local storage keys:', error);
	}
}
