// Decouples the data layer from the sync engine.
//
// Writes go: local Dexie row → syncQueue.enqueue() → triggerDrain(). The queue
// is the only writer to PocketBase (SYNC-3): the engine registers its drain
// here at module load, so data-layer can kick it without importing the engine
// (which imports data-layer for replaceLocalId — an import cycle).
type DrainFn = () => Promise<void>;

let drain: DrainFn | null = null;

export function registerDrain(fn: DrainFn): void {
	drain = fn;
}

/** Test seam: forget the registered drain. */
export function resetDrain(): void {
	drain = null;
}

/**
 * Ask the engine to flush the outbox now. Resolves when that drain finishes;
 * never throws (a failed drain leaves the items queued for the next sync) and
 * is a no-op while offline.
 */
export async function triggerDrain(): Promise<void> {
	if (!drain) return;
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	try {
		await drain();
	} catch (e) {
		console.warn('[sync] drain after write failed:', e);
	}
}
