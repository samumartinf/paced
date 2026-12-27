import { browser } from '$app/environment';
import { toast } from 'svelte-sonner';

/**
 * Offline-aware toast helper.
 *
 * The old localStorage queue that lived here (`addToOfflineQueue`,
 * `syncAllActions`, `offlineAwareFetch`, …) was never written to by the app —
 * offline edits go through the Dexie `syncQueue` in `$lib/db/sync-queue`. Sync
 * status is derived from that queue (see `OfflineIndicator.svelte`).
 */
export function showOfflineToast(
	message: string,
	type: 'info' | 'warning' | 'error' = 'info',
	options?: {
		description?: string;
		action?: { label: string; onClick: () => void };
		duration?: number;
	}
) {
	if (!browser) return;

	switch (type) {
		case 'error':
			toast.error(message, {
				description: options?.description,
				action: options?.action,
				duration: options?.duration || 6000
			});
			break;
		case 'warning':
			toast.warning(message, {
				description: options?.description,
				action: options?.action,
				duration: options?.duration || 5000
			});
			break;
		case 'info':
		default:
			toast.info(message, {
				description: options?.description,
				action: options?.action,
				duration: options?.duration || 4000
			});
			break;
	}
}
