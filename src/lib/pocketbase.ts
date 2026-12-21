import PocketBase from 'pocketbase';
import { env } from '$env/dynamic/public';
import type { TypedPocketBase } from './types';

// Validate that the required environment variable is set
if (!env.PUBLIC_POCKETBASE_URL) {
	throw new Error('PUBLIC_POCKETBASE_URL environment variable is required');
}

// Pocketbase client instance
export const pb = new PocketBase(env.PUBLIC_POCKETBASE_URL) as TypedPocketBase;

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
