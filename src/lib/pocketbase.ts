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

// Configure request timeouts and retry logic
pb.beforeSend = function (url: string, options: any) {
	// Abort slow requests quickly (Android data connections). A create that
	// times out may still have landed on the server; that is safe now because
	// creates carry a client-generated id and a retry is idempotent (SYNC-3).
	options.signal = AbortSignal.timeout(5000);

	// Add retry logic for failed requests
	if (options.retry === undefined) {
		options.retry = 2;
	}

	return { url, options };
};

pb.afterSend = function (_response, data) {
	return Promise.resolve(data);
};
