import { browser } from '$app/environment';

// Network status store using Svelte 5 runes
class NetworkStore {
	private _isOnline = $state(true);
	private _wasOffline = $state(false);
	private _lastOfflineTime = $state<Date | null>(null);

	constructor() {
		if (browser) {
			// Initialize with current status
			this._isOnline = navigator.onLine;
			
			// Listen for network changes
			window.addEventListener('online', this.handleOnline);
			window.addEventListener('offline', this.handleOffline);
		}
	}

	private handleOnline = () => {
		this._isOnline = true;
		if (this._wasOffline) {
			console.log('Back online!');
		}
	};

	private handleOffline = () => {
		this._isOnline = false;
		this._wasOffline = true;
		this._lastOfflineTime = new Date();
		console.log('Gone offline');
	};

	// Getters
	get isOnline() {
		return this._isOnline;
	}

	get wasOffline() {
		return this._wasOffline;
	}

	get lastOfflineTime() {
		return this._lastOfflineTime;
	}

	// Methods
	clearOfflineStatus() {
		this._wasOffline = false;
		this._lastOfflineTime = null;
	}

	// Manual network check (useful for testing actual connectivity)
	async checkConnectivity(): Promise<boolean> {
		if (!browser) return true;
		
		try {
			const response = await fetch('/api/health', {
				method: 'HEAD',
				cache: 'no-store'
			});
			return response.ok;
		} catch {
			return false;
		}
	}
}

export const networkStore = new NetworkStore(); 