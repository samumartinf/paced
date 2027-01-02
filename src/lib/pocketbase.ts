import PocketBase from 'pocketbase';
import type { TypedPocketBase } from './types';
import { getServerUrl } from './server-config';

// The backend URL is resolved at runtime (user's own server → runtime config →
// PUBLIC_POCKETBASE_URL build default) so the store apps can point at a
// self-hosted PocketBase without a rebuild.
const serverUrl = getServerUrl();
if (!serverUrl) {
	throw new Error('No PocketBase server URL configured (set PUBLIC_POCKETBASE_URL)');
}

// Pocketbase client instance
export const pb = new PocketBase(serverUrl) as TypedPocketBase;

// Configure request timeouts
const READ_TIMEOUT_MS = 5_000;
// Writes get longer: a write that times out may have landed anyway, and every
// timeout turns into a retry (on a slow data connection that is how a create
// reply gets lost in the first place). Creates are idempotent by client id;
// updates and deletes are idempotent by nature.
const WRITE_TIMEOUT_MS = 15_000;

pb.beforeSend = function (url: string, options: any) {
	const method = String(options.method || 'GET').toUpperCase();
	const isWrite = method !== 'GET' && method !== 'HEAD';
	options.signal = AbortSignal.timeout(isWrite ? WRITE_TIMEOUT_MS : READ_TIMEOUT_MS);
	return { url, options };
};

pb.afterSend = function (_response, data) {
	return Promise.resolve(data);
};
