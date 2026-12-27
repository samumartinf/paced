/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />
import { build, files, version } from '$service-worker';

// Create a unique cache name for this deployment
const CACHE = `cache-${version}`;

const ASSETS = [
	...build, // the app itself
	...files, // everything in `static`
	'/offline.html' // offline fallback page
];

self.addEventListener('install', (event) => {
	const installEvent = event as ExtendableEvent;
	// Create a new cache and add all files to it
	async function addFilesToCache() {
		const cache = await caches.open(CACHE);
		await cache.addAll(ASSETS);
	}

	// Force the waiting service worker to become the active service worker
	installEvent.waitUntil(
		addFilesToCache().then(() => {
			return (self as any).skipWaiting();
		})
	);
});

self.addEventListener('activate', (event) => {
	const activateEvent = event as ExtendableEvent;
	// Remove previous cached data from disk
	async function deleteOldCaches() {
		for (const key of await caches.keys()) {
			if (key !== CACHE) await caches.delete(key);
		}
	}

	// Take control of all pages immediately
	activateEvent.waitUntil(
		deleteOldCaches().then(() => {
			return (self as any).clients.claim();
		})
	);
});

// Listen for messages from the app to force cache clearing
self.addEventListener('message', (event) => {
	if (event.data && event.data.type === 'SKIP_WAITING') {
		(self as any).skipWaiting();
	}
	if (event.data && event.data.type === 'CLEAR_CACHE') {
		(event as any).waitUntil(
			caches.keys().then((cacheNames) => {
				return Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
			})
		);
	}
});

// self.addEventListener('push', function(event) {
// 	const notificationEvent = event as NotificationEvent;
//   const data = JSON.parse(notificationEvent.notification.data.text());
//   console.log("push notification heard.");
//   console.log("data", data);

//   notificationEvent.waitUntil(
//     registration.showNotification(data.title, {
//       body: data.message,
//       icon: 'assets/media/toast.jpg'
//     })
//   );
// });

// // Push notifications
// self.addEventListener('push', (event) => {
// 	const notificationEvent = event as NotificationEvent;
//   notificationEvent.waitUntil(
//     showNotification('Notification Title', {
//       body: 'Notification Body Text',
//       icon: 'custom-notification-icon.png',
//     });
//   );
// });

self.addEventListener('fetch', (event) => {
	const fetchEvent = event as FetchEvent;
	// ignore POST requests etc
	if (fetchEvent.request.method !== 'GET') return;

	// Only same-origin app assets are cached. PocketBase/API responses and
	// third-party requests must never be stored in Cache Storage — they hold
	// personal data and would survive logout.
	const requestUrl = new URL(fetchEvent.request.url);
	if (requestUrl.origin !== self.location.origin) return;
	if (requestUrl.pathname.startsWith('/api/') || requestUrl.pathname.startsWith('/_/')) return;

	async function respond() {
		const url = new URL(fetchEvent.request.url);
		const cache = await caches.open(CACHE);

		// For app assets (JS, CSS, HTML), try network first to get updates
		// This ensures users always get the latest version when online
		if (ASSETS.includes(url.pathname)) {
			try {
				const response = await fetch(fetchEvent.request);

				if (!(response instanceof Response)) {
					throw new Error('invalid response from fetch');
				}

				// Cache the new version for offline use
				if (response.status === 200) {
					cache.put(fetchEvent.request, response.clone());
				}

				return response;
			} catch (err) {
				// If offline, fall back to cache
				const cachedResponse = await cache.match(url.pathname);
				if (cachedResponse) {
					return cachedResponse;
				}
				throw err;
			}
		}

		// for everything else, try the network first, but
		// fall back to the cache if we're offline
		try {
			const response = await fetch(fetchEvent.request);

			// if we're offline, fetch can return a value that is not a Response
			// instead of throwing - and we can't pass this non-Response to respondWith
			if (!(response instanceof Response)) {
				throw new Error('invalid response from fetch');
			}

			if (response.status === 200) {
				cache.put(fetchEvent.request, response.clone());
			}

			return response;
		} catch (err) {
			const response = await cache.match(fetchEvent.request);

			if (response) {
				return response;
			}

			// If there's no cache and this is a navigation request, serve the offline page
			if (fetchEvent.request.mode === 'navigate') {
				const offlineResponse = await cache.match('/offline.html');
				if (offlineResponse) {
					return offlineResponse;
				}
			}

			// For API requests, return a JSON error response
			if (url.pathname.startsWith('/api/')) {
				return new Response(
					JSON.stringify({
						error: 'Offline',
						message: 'You are currently offline. Please check your connection and try again.'
					}),
					{
						status: 503,
						statusText: 'Service Unavailable',
						headers: {
							'Content-Type': 'application/json'
						}
					}
				);
			}

			// if there's no cache, then just error out
			// as there is nothing we can do to respond to this request
			throw err;
		}
	}

	fetchEvent.respondWith(respond());
});
