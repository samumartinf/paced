import { test, expect } from '@playwright/test';

// Matches tests/e2e/qa-user.mjs — the CI job creates this user in the local
// PocketBase before Playwright starts the dev server.
const QA_EMAIL = process.env.E2E_EMAIL ?? 'qa-smoke@paced.test';
const QA_PASSWORD = process.env.E2E_PASSWORD ?? 'smoke-qa-pass-1234';
// Built at runtime so svelte-check does not try to resolve the dev-server-only
// /src module as a literal import path.
const AUTH_STORE_PATH = ['', 'src', 'lib', 'stores', 'auth-pocketbase.svelte.ts'].join('/');

test('app loads, QA user signs in, tabs render and a task can be created', async ({ page }) => {
	// 1. App loads: the login screen renders its email field.
	await page.goto('/auth/login', { waitUntil: 'load' });
	await expect(page.locator('input[type="email"]').first()).toBeVisible({ timeout: 15_000 });

	// 2. Log in as the QA user through the auth store. The UI login is OTP-only;
	// the store's password action is the reliable route (works on the dev
	// server only, because we dynamic-import the source module).
	await page
		.evaluate(
			async ({ modPath, email, password }) => {
				const auth = await import(/* @vite-ignore */ modPath);
				await auth.authActions.login(email, password);
			},
			{ modPath: AUTH_STORE_PATH, email: QA_EMAIL, password: QA_PASSWORD }
		)
		.catch((err) => {
			// The login action can trigger a client navigation mid-evaluate.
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

	// 3. Tabbed app renders: Tasks pane + the bottom dock with three tabs.
	await page.goto('/app/todos', { waitUntil: 'load' });
	await expect(page).toHaveURL(/\/app\/todos$/);
	await expect(page.locator('.bottom-dock')).toBeVisible({ timeout: 15_000 });
	await expect(page.locator('.tabbar-capsule a.tabbar-tab')).toHaveCount(3);
	await expect(page.locator('a.tabbar-tab[href="/app/todos"]')).toHaveAttribute(
		'aria-current',
		'page'
	);
	await expect(page.locator('h1', { hasText: 'Tasks' })).toBeVisible({ timeout: 15_000 });

	// 4. Write flow: create a task and see it listed.
	const title = `Smoke task ${Date.now()}`;
	// Two controls answer to "Add Task": the header button and the dock's plus,
	// which is hidden on wide screens (hideOnWide) and sits outside the viewport
	// at 1440×900 — .last() grabbed the dock one and the click timed out. Click
	// whichever one is actually visible for this viewport.
	await page.getByRole('button', { name: 'Add Task' }).filter({ visible: true }).first().click();
	const titleInput = page.locator('textarea[placeholder="Make a difference today"]');
	await expect(titleInput).toBeVisible({ timeout: 10_000 });
	await titleInput.fill(title);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	// Offline-first create shows the optimistic row (local uuid) and the synced
	// PocketBase record (server id) for a moment, then reconciles to one row.
	const taskRow = page.locator('[data-task-id]').filter({ hasText: title });
	await expect(taskRow.first()).toBeVisible({ timeout: 15_000 });
	await expect(taskRow).toHaveCount(1, { timeout: 15_000 });

	// 5. Reach the dashboard and habits tabs through the dock.
	await page.locator('a.tabbar-tab[href="/app/dashboard"]').click();
	await expect(page).toHaveURL(/\/app\/dashboard$/, { timeout: 10_000 });
	await expect(page.getByRole('heading', { name: 'Tasks', exact: true }).first()).toBeVisible({
		timeout: 10_000
	});

	await page.locator('a.tabbar-tab[href="/app/habits"]').click();
	await expect(page).toHaveURL(/\/app\/habits$/, { timeout: 10_000 });
	await expect(page.locator('.dock-plus[aria-label="New Habit"]')).toBeVisible({
		timeout: 10_000
	});
});
