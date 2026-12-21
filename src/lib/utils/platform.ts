import { isTauri } from '$lib/stores/tauri.svelte';

/**
 * True on Android devices, both inside the Tauri shell and in a browser / installed PWA.
 * Used to apply bottom safe-area padding (Android gesture / 3-button nav overlaps the
 * webview when running edge-to-edge), while iOS keeps its full-bleed layout.
 */
export function isAndroidDevice(): boolean {
	if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
		return true;
	}
	try {
		return isTauri() && /android/i.test(navigator.userAgent);
	} catch {
		return false;
	}
}
