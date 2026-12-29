import { test, expect } from '@playwright/test';

// Same QA user as smoke.spec.ts (created by tests/e2e/qa-user.mjs before the run).
const QA_EMAIL = process.env.E2E_EMAIL ?? 'qa-smoke@paced.test';
const QA_PASSWORD = process.env.E2E_PASSWORD ?? 'smoke-qa-pass-1234';
// Built at runtime so svelte-check does not resolve the dev-server-only module.
const AUTH_STORE_PATH = ['', 'src', 'lib', 'stores', 'auth-pocketbase.svelte.ts'].join('/');

test('dark mode holds across screens with charts and landing-login theme keys', async ({
	page
}) => {
	await page.goto('/auth/login', { waitUntil: 'load' });
	await page
		.evaluate(
			async ({ modPath, email, password }) => {
				const auth = await import(/* @vite-ignore */ modPath);
				await auth.authActions.login(email, password);
			},
			{ modPath: AUTH_STORE_PATH, email: QA_EMAIL, password: QA_PASSWORD }
		)
		.catch((err) => {
			if (!/Execution context was destroyed/.test(String(err))) throw err;
		});

	await expect
		.poll(
			async () =>
				page
					.evaluate(async (modPath) => {
						const auth = await import(/* @vite-ignore */ modPath);
						return auth.getIsAuthenticated();
					}, AUTH_STORE_PATH)
					.catch(() => false),
			{ timeout: 20_000 }
		)
		.toBe(true);

	// The user picked Dark in Settings; an old install may also still carry the
	// legacy `theme` key. svelte-ux's SpringValue used to read that key on Home
	// and Habits and strip the `dark` class — leaving white text on white.
	await page.evaluate(() => {
		localStorage.setItem('mode-watcher-mode', 'dark');
		localStorage.setItem('theme', 'light');
	});

	await page.goto('/app/dashboard', { waitUntil: 'load' });
	await expect(page.locator('html')).toHaveClass(/dark/);
	await expect
		.poll(() =>
			page
				.locator('.bg-background')
				.first()
				.evaluate((el) => getComputedStyle(el).backgroundColor)
		)
		.toBe('rgb(9, 9, 11)');

	// Habits (habit arcs / charts) and back: still dark, never stripped.
	await page.goto('/app/habits', { waitUntil: 'load' });
	await expect(page.locator('html')).toHaveClass(/dark/);
	await page.goto('/app/dashboard', { waitUntil: 'load' });
	await expect(page.locator('html')).toHaveClass(/dark/);

	// Settings → Appearance shows the stored preference, not the effective mode:
	// with "System" stored and a dark OS, System is the selected row.
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.evaluate(() => localStorage.setItem('mode-watcher-mode', 'system'));
	await page.goto('/app/settings?section=appearance', { waitUntil: 'load' });
	await expect(page.locator('html')).toHaveClass(/dark/);
	await expect(page.getByRole('button', { name: 'System', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Manual light still wins over a dark OS.
	await page.evaluate(() => localStorage.setItem('mode-watcher-mode', 'light'));
	await page.goto('/app/dashboard', { waitUntil: 'load' });
	await expect(page.locator('html')).not.toHaveClass(/dark/);
	await expect
		.poll(() =>
			page
				.locator('.bg-background')
				.first()
				.evaluate((el) => getComputedStyle(el).backgroundColor)
		)
		.toBe('rgb(255, 255, 255)');
});
