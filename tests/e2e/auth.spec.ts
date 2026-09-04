import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
	test.beforeEach(async ({ page }) => {
		// Clear any existing auth state
		await page.context().clearCookies();
		await page.goto('/');
	});

	test('should display login form for unauthenticated users', async ({ page }) => {
		await expect(page).toHaveURL('/');
		
		// Should show login form elements
		await expect(page.getByPlaceholder('Email')).toBeVisible();
		await expect(page.getByText('Continue with Email')).toBeVisible();
		await expect(page.getByText('Continue with Google')).toBeVisible();
	});

	test('should show OTP mode for valid email', async ({ page }) => {
		// Enter a test email
		await page.fill('input[placeholder="Email"]', 'test@example.com');
		await page.click('button:has-text("Continue with Email")');

		// Should switch to OTP mode
		await expect(page.getByText('Enter verification code')).toBeVisible();
		await expect(page.getByText('We sent a code to test@example.com')).toBeVisible();
		
		// Should show OTP input fields
		const otpInputs = page.locator('[data-testid="otp-input"] input');
		await expect(otpInputs).toHaveCount(6);
	});

	test('should handle Apple review mode correctly', async ({ page }) => {
		// Enter Apple review email
		await page.fill('input[placeholder="Email"]', 'apple@apple.com');
		await page.click('button:has-text("Continue with Email")');

		// Should show password input instead of OTP
		await expect(page.getByPlaceholder('Password')).toBeVisible();
		await expect(page.getByText('Sign In')).toBeVisible();
	});

	test('should show error for invalid OTP', async ({ page }) => {
		// Enter email and get to OTP mode
		await page.fill('input[placeholder="Email"]', 'test@example.com');
		await page.click('button:has-text("Continue with Email")');

		// Wait for OTP mode
		await expect(page.getByText('Enter verification code')).toBeVisible();

		// Enter invalid OTP
		const otpInputs = page.locator('[data-testid="otp-input"] input');
		for (let i = 0; i < 6; i++) {
			await otpInputs.nth(i).fill('1');
		}

		// Should show error message
		await expect(page.getByText('Invalid verification code')).toBeVisible();
	});

	test('should allow going back from OTP mode', async ({ page }) => {
		// Get to OTP mode
		await page.fill('input[placeholder="Email"]', 'test@example.com');
		await page.click('button:has-text("Continue with Email")');
		
		await expect(page.getByText('Enter verification code')).toBeVisible();

		// Click back button
		await page.click('button[aria-label="Go back"]');

		// Should return to email input
		await expect(page.getByPlaceholder('Email')).toBeVisible();
		await expect(page.getByPlaceholder('Email')).toHaveValue('test@example.com');
	});

	test('should handle resend OTP', async ({ page }) => {
		// Get to OTP mode
		await page.fill('input[placeholder="Email"]', 'test@example.com');
		await page.click('button:has-text("Continue with Email")');
		
		await expect(page.getByText('Enter verification code')).toBeVisible();

		// Wait for resend button to be available (after countdown)
		await page.waitForTimeout(3000);
		
		// Click resend
		const resendButton = page.getByText('Resend code');
		if (await resendButton.isVisible()) {
			await resendButton.click();
			await expect(page.getByText('Code sent!')).toBeVisible();
		}
	});

	test('should redirect to app after successful login', async ({ page, context }) => {
		// Mock successful authentication by setting cookies/localStorage
		await context.addCookies([
			{
				name: 'pb_auth',
				value: 'mock-auth-token',
				domain: 'localhost',
				path: '/'
			}
		]);

		// Visit the app
		await page.goto('/');

		// Should redirect to app
		await expect(page).toHaveURL('/app');
	});

	test('should logout successfully', async ({ page, context }) => {
		// Set up authenticated state
		await context.addCookies([
			{
				name: 'pb_auth', 
				value: 'mock-auth-token',
				domain: 'localhost',
				path: '/'
			}
		]);

		await page.goto('/app');
		
		// Find and click logout button (might be in a menu)
		await page.click('[data-testid="user-menu"]');
		await page.click('text=Logout');

		// Should redirect to login page
		await expect(page).toHaveURL('/');
		await expect(page.getByPlaceholder('Email')).toBeVisible();
	});

	test('should handle network errors gracefully', async ({ page }) => {
		// Block network requests to simulate offline
		await page.route('**/*', route => route.abort());

		await page.fill('input[placeholder="Email"]', 'test@example.com');
		await page.click('button:has-text("Continue with Email")');

		// Should show network error message
		await expect(page.getByText(/Can't.*while offline|Network error/)).toBeVisible();
	});
});