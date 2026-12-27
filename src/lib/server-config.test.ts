import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('$app/environment', () => ({ browser: true }));

import {
	databaseNameForServer,
	getDefaultServerUrl,
	getServerUrl,
	isCustomServer,
	isLocalNetworkHost,
	normalizeServerUrl,
	SERVER_URL_KEY,
	setServerUrl,
	clearServerUrl,
	validateServerUrl
} from './server-config';

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
	getItem: (k: string) => (k in store ? store[k] : null),
	setItem: (k: string, v: string) => {
		store[k] = v;
	},
	removeItem: (k: string) => {
		delete store[k];
	}
});
vi.stubGlobal('window', { __PACED_CONFIG__: {} });

describe('server-config', () => {
	beforeEach(() => {
		for (const k of Object.keys(store)) delete store[k];
		vi.stubEnv('PUBLIC_POCKETBASE_URL', 'https://paced-pb.example.com');
	});

	it('uses PUBLIC_POCKETBASE_URL as the build-time default', () => {
		expect(getDefaultServerUrl()).toBe('https://paced-pb.example.com');
		expect(getServerUrl()).toBe('https://paced-pb.example.com');
		expect(databaseNameForServer('https://paced-pb.example.com')).toBe('PacedDB');
	});

	it('normalises pasted addresses', () => {
		expect(normalizeServerUrl('paced.example.com')).toBe('https://paced.example.com');
		expect(normalizeServerUrl('https://paced.example.com/')).toBe('https://paced.example.com');
		expect(normalizeServerUrl('https://paced.example.com/api')).toBe('https://paced.example.com');
		expect(normalizeServerUrl('http://192.168.1.20:8090/')).toBe('http://192.168.1.20:8090');
		expect(normalizeServerUrl('')).toBeNull();
		expect(normalizeServerUrl('ftp://x')).toBeNull();
	});

	it('recognises local networks', () => {
		expect(isLocalNetworkHost('localhost')).toBe(true);
		expect(isLocalNetworkHost('127.0.0.1')).toBe(true);
		expect(isLocalNetworkHost('192.168.1.5')).toBe(true);
		expect(isLocalNetworkHost('10.0.0.7')).toBe(true);
		expect(isLocalNetworkHost('172.16.4.2')).toBe(true);
		expect(isLocalNetworkHost('paced.local')).toBe(true);
		expect(isLocalNetworkHost('paced.example.com')).toBe(false);
	});

	it('requires https except on local networks', () => {
		expect(validateServerUrl('https://paced.example.com')).toEqual({
			ok: true,
			url: 'https://paced.example.com'
		});
		expect(validateServerUrl('http://paced.example.com')).toEqual({
			ok: false,
			reason: 'https_required'
		});
		expect(validateServerUrl('http://localhost:8090')).toEqual({
			ok: true,
			url: 'http://localhost:8090'
		});
		expect(validateServerUrl('not a url')).toEqual({ ok: false, reason: 'invalid' });
	});

	it('stored server wins over the default, and clearing restores it', () => {
		const fallback = getServerUrl();
		setServerUrl('https://own.example.com/');
		expect(getServerUrl()).toBe('https://own.example.com');
		expect(isCustomServer()).toBe(true);
		expect(store[SERVER_URL_KEY]).toBe('https://own.example.com');
		clearServerUrl();
		expect(getServerUrl()).toBe(fallback);
		expect(isCustomServer()).toBe(false);
	});

	it('gives a custom server its own local database and keeps PacedDB for the default', () => {
		const fallback = getServerUrl();
		expect(databaseNameForServer(fallback)).toBe('PacedDB');
		expect(databaseNameForServer('https://paced-pb.example.com')).toBe('PacedDB');
		expect(databaseNameForServer('')).toBe('PacedDB');
		const own = databaseNameForServer('https://own.example.com');
		expect(own).toMatch(/^PacedDB_[0-9a-f]{8}$/);
		expect(databaseNameForServer('https://other.example.com')).not.toBe(own);
		expect(databaseNameForServer('https://own.example.com')).toBe(own);
	});
});
