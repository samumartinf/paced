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
	// Add timeout to prevent hanging requests (reduced for Android)
	options.signal = AbortSignal.timeout(5000); // 10 second timeout for Android

	// Add debugging for Android issues
	console.log('PocketBase request:', url, options);

	// Add retry logic for failed requests
	if (options.retry === undefined) {
		options.retry = 2;
	}

	return { url, options };
};

// Add response debugging
pb.afterSend = function (response, data) {
	console.log('PocketBase response:', response.status, data);
	return Promise.resolve(data);
};
