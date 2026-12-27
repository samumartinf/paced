import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$lib/stores/tauri.svelte', () => ({ isTauri: () => false }));

import { isIOSDevice } from './platform';

function setNavigator(userAgent: string, platform: string, maxTouchPoints: number) {
	Object.defineProperty(navigator, 'userAgent', { value: userAgent, configurable: true });
	Object.defineProperty(navigator, 'platform', { value: platform, configurable: true });
	Object.defineProperty(navigator, 'maxTouchPoints', { value: maxTouchPoints, configurable: true });
}

describe('isIOSDevice', () => {
	const originalUserAgent = navigator.userAgent;
	const originalPlatform = navigator.platform;
	const originalMaxTouchPoints = navigator.maxTouchPoints;

	afterEach(() => {
		setNavigator(originalUserAgent, originalPlatform, originalMaxTouchPoints);
	});

	it('is true for iPhone and iPad user agents', () => {
		setNavigator(
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
			'iPhone',
			5
		);
		expect(isIOSDevice()).toBe(true);

		setNavigator('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15', 'iPad', 5);
		expect(isIOSDevice()).toBe(true);
	});

	it('is true for iPadOS desktop user agent with touch points', () => {
		setNavigator(
			'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
			'MacIntel',
			5
		);
		expect(isIOSDevice()).toBe(true);
	});

	it('is false for desktop and Android browsers', () => {
		setNavigator(
			'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0',
			'MacIntel',
			0
		);
		expect(isIOSDevice()).toBe(false);

		setNavigator(
			'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0',
			'Linux armv8l',
			5
		);
		expect(isIOSDevice()).toBe(false);
	});
});
