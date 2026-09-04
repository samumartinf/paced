import { defineConfig } from 'vitest/config';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	plugins: [sveltekit()],
	// Svelte 5: resolve the client (browser) build of Svelte in tests, otherwise
	// component tests fail with `lifecycle_function_unavailable` (server build
	// has no onMount/mount). Documented in the Svelte testing docs.
	resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
	test: {
		include: ['src/**/*.{test,spec}.{js,ts}'],
		environment: 'jsdom',
		setupFiles: ['./vitest-setup.ts'],
		globals: true,
		coverage: {
			reporter: ['text', 'json', 'html'],
			include: ['src/**/*.{js,ts,svelte}'],
			exclude: [
				'src/**/*.{test,spec}.{js,ts}',
				'src/**/*.stories.{js,ts}',
				'src/lib/types.ts',
			]
		}
	}
});