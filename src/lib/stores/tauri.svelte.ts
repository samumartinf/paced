// Utility file to store Tauri related functions

import { platform } from "@tauri-apps/plugin-os";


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
export function isTauri() {
    if ('__TAURI__' in window) {
        return true;
    } else {
        return false;
    }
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