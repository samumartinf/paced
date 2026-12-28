import { test, expect } from '@playwright/test';
import fs from 'node:fs';

// Same QA user as smoke.spec.ts (created by tests/e2e/qa-user.mjs before the run).
const QA_EMAIL = process.env.E2E_EMAIL ?? 'qa-smoke@paced.test';
const QA_PASSWORD = process.env.E2E_PASSWORD ?? 'smoke-qa-pass-1234';
// Built at runtime so svelte-check does not resolve the dev-server-only module.
const AUTH_STORE_PATH = ['', 'src', 'lib', 'stores', 'auth-pocketbase.svelte.ts'].join('/');

test('export downloads a Paced JSON file and importing it adds records', async ({ page }) => {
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

	// Settings → Data → Export & import
	await page.goto('/app/settings?section=transfer', { waitUntil: 'load' });
	await expect(page.getByRole('heading', { name: 'Export & import' })).toBeVisible({
		timeout: 15_000
	});

	// Export: one JSON file with the envelope and the four tables.
	const downloadPromise = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Export data' }).click();
	const download = await downloadPromise;
	expect(download.suggestedFilename()).toMatch(/^paced-export-\d{4}-\d{2}-\d{2}\.json$/);
	const path = await download.path();
	const exp = JSON.parse(fs.readFileSync(path, 'utf8'));
	expect(exp.format).toBe('paced-export');
	expect(exp.version).toBe(1);
	expect(exp.data).toHaveProperty('projects');
	expect(exp.data).toHaveProperty('habits');
	expect(exp.data).toHaveProperty('tasks');
	expect(exp.data).toHaveProperty('habitCompletions');
	const text = JSON.stringify(exp);
	expect(text).not.toContain('"userId"');
	expect(text).not.toContain('"_synced"');

	// Import the same file: preview dialog, confirm, result.
	await page.locator('input[type="file"]').setInputFiles(path);
	await expect(page.getByText('Import this file?')).toBeVisible({ timeout: 10_000 });
	await expect(page.getByText(/Everything is added as new records/)).toBeVisible();
	await page.getByRole('button', { name: /^Add \d+ records$/ }).click();
	await expect(page.getByText('Import complete')).toBeVisible({ timeout: 20_000 });
	await expect(page.getByText(/Added \d+ records/)).toBeVisible();
});
