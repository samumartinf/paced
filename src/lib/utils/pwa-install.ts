export interface PWAInstallState {
	isInstallable: boolean;
	isInstalled: boolean;
	platform: 'android' | 'ios' | 'macos' | 'windows' | 'unknown';
}

let deferredPrompt: any = null;
let installState: PWAInstallState = {
	isInstallable: false,
	isInstalled: false,
	platform: 'unknown'
};

// Initialize PWA install detection
export function initPWAInstall() {
	// Check if PWA is already installed
	if (typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches) {
		installState.isInstalled = true;
		return;
	}

	// Detect platform
	installState.platform = getPlatform();

	// Listen for beforeinstallprompt event
	if (typeof window !== 'undefined') {
		window.addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			deferredPrompt = e;
			installState.isInstallable = true;
		});

		// Listen for appinstalled event
		window.addEventListener('appinstalled', () => {
			installState.isInstalled = true;
			installState.isInstallable = false;
			deferredPrompt = null;
		});
	}
}

export function getPlatform(): 'android' | 'ios' | 'macos' | 'windows' | 'unknown' {
	if (typeof navigator === 'undefined') return 'unknown';
	
	const userAgent = navigator.userAgent;
	if (/Android/i.test(userAgent)) return 'android';
	if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
	if (/Macintosh/i.test(userAgent)) return 'macos';
	if (/Windows/i.test(userAgent)) return 'windows';
	return 'unknown';
}

export async function installPWA(): Promise<boolean> {
	// If we have a deferred prompt (Android/Windows), use it
	if (deferredPrompt) {
		deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === 'accepted') {
			installState.isInstalled = true;
			installState.isInstallable = false;
			deferredPrompt = null;
			return true;
		}
		deferredPrompt = null;
		installState.isInstallable = false;
		return false;
	}
	
	return false;
}

export function getInstallState(): PWAInstallState {
	return { ...installState };
}

export function getInstallMessage(): string {
	const platform = installState.platform;
	switch (platform) {
		case 'android':
			return 'Install Paced on your Android device for a better experience';
		case 'ios':
			return 'Add Paced to your Home Screen for quick access';
		case 'macos':
			return 'Install Paced on your Mac for a native app experience';
		case 'windows':
			return 'Install Paced on your Windows PC for a native app experience';
		default:
			return 'Install Paced for a better experience';
	}
}

export function shouldShowInstallPrompt(): boolean {
	const shouldShow = !installState.isInstalled && 
		   installState.platform !== 'unknown' && 
		   (installState.isInstallable || installState.platform === 'ios' || installState.platform === 'macos');
	
	return shouldShow;
}

// Initialize on module load
if (typeof window !== 'undefined') {
	initPWAInstall();
} 