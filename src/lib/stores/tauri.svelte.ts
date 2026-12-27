// Utility file to store Tauri related functions

import { platform } from '@tauri-apps/plugin-os';

/*
platform returns a string describing the specific operating system in use. The value is set at compile time.
Possible values are linux, macos, ios, freebsd, dragonfly, netbsd, openbsd, solaris, android, windows.
*/
export function getPlatform() {
	if (isTauri()) {
		return platform();
	} else {
		return 'unknown';
	}
}
// Tauri v2 always injects __TAURI_INTERNALS__; the __TAURI__ global only
// exists when app.withGlobalTauri is enabled (it is off). Accept both so
// older builds and the existing tests keep working.
export function isTauri() {
	return (
		typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window)
	);
}

export function isAndroid() {
	if (isTauri() && getPlatform() === 'android') {
		return true;
	} else {
		return false;
	}
}

export function isIOS() {
	if (isTauri() && getPlatform() === 'ios') {
		return true;
	} else {
		return false;
	}
}

export function isMacOS() {
	if (isTauri() && getPlatform() === 'macos') {
		return true;
	} else {
		return false;
	}
}

export function isWindows() {
	if (isTauri() && getPlatform() === 'windows') {
		return true;
	} else {
		return false;
	}
}
