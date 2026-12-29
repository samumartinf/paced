import { defineConfig, devices } from '@playwright/test';

// The smoke test logs in by dynamic-importing the auth store from /src, which
// only works against the dev server (not build + preview) — hence `pnpm dev`.
// Point PUBLIC_POCKETBASE_URL at a throwaway local PocketBase (see
// tests/e2e/qa-user.mjs and .github/workflows/e2e.yml).
const PORT = Number(process.env.E2E_PORT ?? 5180);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const POCKETBASE_URL = process.env.PUBLIC_POCKETBASE_URL ?? 'http://127.0.0.1:8090';

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: '**/*.spec.ts',
	timeout: 60_000,
	expect: { timeout: 15_000 },
	fullyParallel: false,
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	use: {
		baseURL: BASE_URL,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure'
	},
	projects: [
		{
			name: 'chromium',
			// Reduced motion: the tab pager slides in and the header button moves for
			// 320 ms after navigation, so a click issued straight after `goto` could
			// land on the pager overlay instead (intermittent "element is not stable" /
			// "nav-pager intercepts pointer events"). The app honours the setting.
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
				reducedMotion: 'reduce'
			}
		}
	],
	webServer: {
		command: `pnpm dev --port ${PORT} --host 127.0.0.1`,
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		env: { PUBLIC_POCKETBASE_URL: POCKETBASE_URL }
	}
});
