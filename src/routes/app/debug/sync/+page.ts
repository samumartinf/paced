// Keep debug routes out of production builds.
import { error } from '@sveltejs/kit';
import { dev } from '$app/environment';

export function load() {
	if (!dev) {
		throw error(404);
	}
}
