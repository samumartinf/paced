import { networkStore } from '$lib/stores/network.svelte';
import { browser } from '$app/environment';
import { toast } from 'svelte-sonner';
import { logger } from '$lib/utils/logger';

export interface OfflineAwareRequestOptions {
	showOfflineMessage?: boolean;
	fallbackMessage?: string;
	queueForSync?: boolean; // Whether to queue this action for later sync
	syncKey?: string; // Unique key for this type of action
}

export interface OfflineAction {
	id: string;
	timestamp: number;
	url: string;
	method: string;
	data?: any;
	headers?: Record<string, string>;
	syncKey?: string;
	attempts: number;
	lastAttempt?: number;
	metadata?: Record<string, any>;
}

export interface OfflineLog {
	id: string;
	timestamp: number;
	level: 'info' | 'warning' | 'error';
	message: string;
	action?: string;
	url?: string;
	metadata?: Record<string, any>;
}

// Storage keys for localStorage
const OFFLINE_QUEUE_KEY = 'paced_offline_queue';
const OFFLINE_LOGS_KEY = 'paced_offline_logs';

// Utility functions for localStorage
function getStorageItem<T>(key: string): T[] {
	if (!browser) return [];
	try {
		const item = localStorage.getItem(key);
		return item ? JSON.parse(item) : [];
	} catch (error) {
		console.error(`Error reading from localStorage key ${key}:`, error);
		return [];
	}
}

function setStorageItem<T>(key: string, value: T[]): void {
	if (!browser) return;
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch (error) {
		console.error(`Error writing to localStorage key ${key}:`, error);
	}
}

/**
 * Generate a unique ID for actions and logs
 */
function generateId(): string {
	return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Add a log entry
 */
export function addOfflineLog(
	level: OfflineLog['level'],
	message: string,
	metadata?: Record<string, any>
): void {
	const log: OfflineLog = {
		id: generateId(),
		timestamp: Date.now(),
		level,
		message,
		metadata
	};

	const logs = getStorageItem<OfflineLog>(OFFLINE_LOGS_KEY);
	logs.push(log);

	// Keep only last 1000 logs to prevent storage overflow
	if (logs.length > 1000) {
		logs.splice(0, logs.length - 1000);
	}

	setStorageItem(OFFLINE_LOGS_KEY, logs);
	logger.debug(`[OFFLINE ${level.toUpperCase()}]`, message, metadata);
}

/**
 * Get all offline logs
 */
export function getOfflineLogs(): OfflineLog[] {
	return getStorageItem<OfflineLog>(OFFLINE_LOGS_KEY);
}

/**
 * Clear all offline logs
 */
export function clearOfflineLogs(): void {
	setStorageItem<OfflineLog>(OFFLINE_LOGS_KEY, []);
	addOfflineLog('info', 'Offline logs cleared');
}

/**
 * Add action to offline queue
 */
export function addToOfflineQueue(
	action: Omit<OfflineAction, 'id' | 'timestamp' | 'attempts'>
): void {
	const fullAction: OfflineAction = {
		...action,
		id: generateId(),
		timestamp: Date.now(),
		attempts: 0
	};

	const queue = getStorageItem<OfflineAction>(OFFLINE_QUEUE_KEY);
	queue.push(fullAction);
	setStorageItem(OFFLINE_QUEUE_KEY, queue);

	addOfflineLog('info', `Action queued for sync: ${action.method} ${action.url}`, {
		actionId: fullAction.id,
		syncKey: action.syncKey
	});

	// Show toast notification to user
	showOfflineToast('Change saved offline', 'info', {
		description: 'Your change will sync when you reconnect to the internet.',
		duration: 3000
	});
}

/**
 * Get all queued offline actions
 */
export function getOfflineQueue(): OfflineAction[] {
	return getStorageItem<OfflineAction>(OFFLINE_QUEUE_KEY);
}

/**
 * Remove action from queue
 */
export function removeFromOfflineQueue(actionId: string): void {
	const queue = getStorageItem<OfflineAction>(OFFLINE_QUEUE_KEY);
	const filteredQueue = queue.filter((action) => action.id !== actionId);
	setStorageItem(OFFLINE_QUEUE_KEY, filteredQueue);

	addOfflineLog('info', `Action removed from sync queue`, { actionId });
}

/**
 * Clear entire offline queue
 */
export function clearOfflineQueue(): void {
	const queue = getOfflineQueue();
	setStorageItem<OfflineAction>(OFFLINE_QUEUE_KEY, []);
	addOfflineLog('info', `Offline queue cleared`, { removedCount: queue.length });
}

/**
 * Wrapper for fetch that handles offline scenarios gracefully
 */
export async function offlineAwareFetch(
	url: string,
	options: RequestInit = {},
	offlineOptions: OfflineAwareRequestOptions = {}
): Promise<Response | null> {
	const {
		showOfflineMessage = true,
		fallbackMessage = 'This action requires an internet connection',
		queueForSync = false,
		syncKey
	} = offlineOptions;

	// Check if we're offline first
	if (!networkStore.isOnline) {
		if (showOfflineMessage) {
			addOfflineLog('warning', `Attempted network request while offline: ${url}`);
		}

		// Queue the action for sync if requested
		if (
			queueForSync &&
			(options.method === 'POST' || options.method === 'PUT' || options.method === 'DELETE')
		) {
			addToOfflineQueue({
				url,
				method: options.method || 'GET',
				data: options.body ? JSON.parse(options.body as string) : undefined,
				headers: options.headers as Record<string, string>,
				syncKey,
				metadata: { queuedWhileOffline: true }
			});

			addOfflineLog('info', `Action queued for sync: ${options.method} ${url}`, { syncKey });
			throw new Error(`${fallbackMessage} (queued for sync)`);
		}

		throw new Error(fallbackMessage);
	}

	try {
		const response = await fetch(url, {
			...options,
			// Add cache headers to ensure fresh data when online
			headers: {
				'Cache-Control': 'no-cache',
				...options.headers
			}
		});

		if (!response.ok) {
			addOfflineLog('error', `HTTP ${response.status}: ${response.statusText}`, {
				url,
				method: options.method
			});
			throw new Error(`HTTP ${response.status}: ${response.statusText}`);
		}

		addOfflineLog('info', `Successful request: ${options.method || 'GET'} ${url}`);
		return response;
	} catch (error) {
		// If fetch fails, it might be due to connectivity issues
		// Check if we can reach our health endpoint
		const isConnected = await networkStore.checkConnectivity();

		if (!isConnected) {
			addOfflineLog('error', `Network connection lost during request: ${url}`, {
				error: String(error)
			});
			throw new Error('Network connection lost. Please check your internet connection.');
		}

		// If we're connected but request failed, re-throw the original error
		addOfflineLog('error', `Request failed: ${url}`, { error: String(error) });
		throw error;
	}
}

/**
 * Shows appropriate error message based on network status
 */
export function getOfflineErrorMessage(error: any): string {
	if (!networkStore.isOnline) {
		return 'You are currently offline. This action will be available when you reconnect.';
	}

	if (error.message?.includes('Network connection lost')) {
		return 'Connection lost. Please check your internet connection and try again.';
	}

	return error.message || 'An unexpected error occurred. Please try again.';
}

/**
 * Attempt to sync a single action from the queue
 */
export async function syncAction(action: OfflineAction): Promise<boolean> {
	try {
		addOfflineLog('info', `Attempting to sync action: ${action.method} ${action.url}`, {
			actionId: action.id,
			attempt: action.attempts + 1
		});

		const response = await fetch(action.url, {
			method: action.method,
			headers: {
				'Content-Type': 'application/json',
				...action.headers
			},
			body: action.data ? JSON.stringify(action.data) : undefined
		});

		if (!response.ok) {
			throw new Error(`HTTP ${response.status}: ${response.statusText}`);
		}

		addOfflineLog('info', `Successfully synced action: ${action.method} ${action.url}`, {
			actionId: action.id,
			syncKey: action.syncKey
		});

		removeFromOfflineQueue(action.id);
		return true;
	} catch (error) {
		// Update attempt count and last attempt time
		const queue = getOfflineQueue();
		const actionIndex = queue.findIndex((a) => a.id === action.id);

		if (actionIndex !== -1) {
			queue[actionIndex].attempts += 1;
			queue[actionIndex].lastAttempt = Date.now();
			setStorageItem(OFFLINE_QUEUE_KEY, queue);
		}

		addOfflineLog('error', `Failed to sync action: ${action.method} ${action.url}`, {
			actionId: action.id,
			error: String(error),
			attempts: action.attempts + 1
		});

		return false;
	}
}

/**
 * Sync all queued actions
 */
export async function syncAllActions(): Promise<{ success: number; failed: number }> {
	const queue = getOfflineQueue();

	if (queue.length === 0) {
		addOfflineLog('info', 'No actions to sync');
		return { success: 0, failed: 0 };
	}

	addOfflineLog('info', `Starting sync of ${queue.length} queued actions`);

	let success = 0;
	let failed = 0;

	// Process actions in chronological order
	const sortedQueue = [...queue].sort((a, b) => a.timestamp - b.timestamp);

	for (const action of sortedQueue) {
		// Skip actions that have failed too many times
		if (action.attempts >= 3) {
			addOfflineLog(
				'warning',
				`Skipping action with too many failed attempts: ${action.method} ${action.url}`,
				{
					actionId: action.id,
					attempts: action.attempts
				}
			);

			// Show toast for permanently failed actions
			if (failed === 0) {
				// Only show once per sync session
				showOfflineToast("Some changes couldn't sync", 'warning', {
					description: 'Some offline changes failed to sync after multiple attempts.',
					duration: 5000
				});
			}
			failed++;
			continue;
		}

		const synced = await syncAction(action);
		if (synced) {
			success++;
		} else {
			failed++;
		}

		// Add small delay between requests to avoid overwhelming the server
		await new Promise((resolve) => setTimeout(resolve, 100));
	}

	addOfflineLog('info', `Sync completed: ${success} successful, ${failed} failed`);
	return { success, failed };
}

/**
 * Get sync statistics
 */
export function getSyncStats(): {
	queuedActions: number;
	recentLogs: number;
	failedActions: number;
	oldestAction?: Date;
} {
	const queue = getOfflineQueue();
	const logs = getOfflineLogs();
	const failedActions = queue.filter((action) => action.attempts > 0).length;
	const oldestAction =
		queue.length > 0 ? new Date(Math.min(...queue.map((a) => a.timestamp))) : undefined;

	return {
		queuedActions: queue.length,
		recentLogs: logs.filter((log) => log.timestamp > Date.now() - 24 * 60 * 60 * 1000).length,
		failedActions,
		oldestAction
	};
}

/**
 * Utility for showing offline-aware notifications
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

	// Log to console for debugging
	logger.debug(`[OFFLINE ${type.toUpperCase()}]`, message);

	// Show toast notification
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
