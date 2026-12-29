import { test, expect } from '@playwright/test';

// Same QA user the smoke test uses (tests/e2e/qa-user.mjs creates it in the CI
// PocketBase). Source modules are imported through the dev server, so every
// path is built at runtime with /* @vite-ignore */ — svelte-check must not try
// to resolve a /src module at build time.
const QA_EMAIL = process.env.E2E_EMAIL ?? 'qa-smoke@paced.test';
const QA_PASSWORD = process.env.E2E_PASSWORD ?? 'smoke-qa-pass-1234';

const AUTH_STORE_PATH = ['', 'src', 'lib', 'stores', 'auth-pocketbase.svelte.ts'].join('/');
const POCKETBASE_PATH = ['', 'src', 'lib', 'pocketbase.ts'].join('/');
const SCHEMA_PATH = ['', 'src', 'lib', 'db', 'schema.ts'].join('/');
const ENGINE_PATH = ['', 'src', 'lib', 'db', 'sync-engine.ts'].join('/');

async function login(page: import('@playwright/test').Page) {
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
}

// Phone viewport: the failed-changes pill used to sit at the bottom-left of the
// display, underneath the glass dock, so the tap landed on the dock instead.
test.use({ viewport: { width: 390, height: 844 } });

test('failed changes: pill clears the dock, retry keeps the sheet open with the reason', async ({
	page
}) => {
	await login(page);
	await page.goto('/app/todos', { waitUntil: 'load' });
	await expect(page.locator('.bottom-dock')).toBeVisible({ timeout: 15_000 });

	// Queue a completion the server is guaranteed to reject: the habit does not
	// exist, so PocketBase answers 400 validation_missing_rel_records.
	await page.evaluate(
		async ({ schemaPath, enginePath, pbPath }) => {
			const { db } = await import(/* @vite-ignore */ schemaPath);
			const { pb } = await import(/* @vite-ignore */ pbPath);
			const { syncEngine } = await import(/* @vite-ignore */ enginePath);
			const uid = pb.authStore.record?.id;
			await db.syncQueue.clear();
			await db.syncQueue.add({
				op: 'create',
				table: 'habit_completions',
				recordId: 'badhabcomp00001',
				payload: {
					id: 'badhabcomp00001',
					habitId: 'gonehabit000001',
					localDate: '2026-12-29',
					completionCount: 1,
					completedAt: new Date().toISOString(),
					timezoneOffsetInMinutes: 0,
					userId: uid
				},
				timestamp: Date.now(),
				retries: 0,
				status: 'pending'
			});
			await syncEngine.sync();
		},
		{ schemaPath: SCHEMA_PATH, enginePath: ENGINE_PATH, pbPath: POCKETBASE_PATH }
	);

	const pill = page.getByRole('button', { name: /need attention/i });
	await expect(pill).toBeVisible({ timeout: 15_000 });

	// The pill must sit clear of the dock, and a plain click must reach it
	// (Playwright retries and fails if another element intercepts the pointer).
	const pillBox = await pill.boundingBox();
	const dockBox = await page.locator('.bottom-dock').boundingBox();
	expect(pillBox).not.toBeNull();
	expect(dockBox).not.toBeNull();
	expect(pillBox!.y + pillBox!.height).toBeLessThanOrEqual(dockBox!.y);

	await pill.click();

	const sheet = page.locator('[role="dialog"]');
	await expect(sheet).toBeVisible();
	await expect(sheet).toContainText('Add habit check-in');
	// The classified reason, not just PocketBase's "Failed to create record."
	await expect(sheet).toContainText('no longer exists on the server');

	await sheet.getByRole('button', { name: 'Retry', exact: true }).click();
	// Retry waits for the replay: the sheet stays open with the item still
	// failing instead of closing and flickering back a poll later.
	await page.waitForTimeout(1500);
	await expect(sheet).toBeVisible();
	await expect(sheet).toContainText('Add habit check-in');

	await sheet.getByRole('button', { name: 'Discard', exact: true }).click();
	await expect(sheet).toBeHidden();

	const failed = await page.evaluate(async (schemaPath) => {
		const { db } = await import(/* @vite-ignore */ schemaPath);
		return (await db.syncQueue.toArray()).filter((i: { status: string }) => i.status === 'failed')
			.length;
	}, SCHEMA_PATH);
	expect(failed).toBe(0);
});
