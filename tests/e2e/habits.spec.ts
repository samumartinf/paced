import { test, expect } from '@playwright/test';

test.describe('Habits Flow', () => {
	test.beforeEach(async ({ page, context }) => {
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
		
		// Navigate to habits section
		await page.click('a[href="/app"]:has-text("Habits")');
		await expect(page).toHaveURL('/app');
	});

	test('should display habits list', async ({ page }) => {
		// Should show habits section
		await expect(page.getByRole('heading', { name: /habits/i })).toBeVisible();
		
		// Should show add habit button or empty state
		const addButton = page.getByText('Add Habit').or(page.getByText('New Habit'));
		await expect(addButton.first()).toBeVisible();
	});

	test('should create a new habit', async ({ page }) => {
		// Click new habit button
		await page.click('button:has-text("New Habit")');

		// Should open habit creation form
		await expect(page.getByPlaceholder('Habit name')).toBeVisible();

		// Fill in habit details
		await page.fill('input[placeholder="Habit name"]', 'Morning Meditation');
		await page.fill('textarea[placeholder*="description"]', 'Daily meditation practice');

		// Select an icon
		await page.click('[data-testid="icon-selector"]');
		await page.click('[data-testid="icon-option-sun"]');

		// Select a color
		await page.click('[data-testid="color-selector"] button[data-color="blue"]');

		// Set daily goal
		await page.fill('input[type="number"]', '1');

		// Save habit
		await page.click('button:has-text("Create Habit")');

		// Should show success message and return to habits list
		await expect(page.getByText('Habit created successfully')).toBeVisible();
		await expect(page.getByText('Morning Meditation')).toBeVisible();
	});

	test('should complete a habit', async ({ page }) => {
		// Assume we have a habit in the list
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await expect(habitCard).toBeVisible();

		// Click the complete button (circle/checkmark)
		await habitCard.locator('[data-testid="complete-button"]').click();

		// Should show completion animation/feedback
		await expect(page.getByText('Great job!')).toBeVisible();

		// Should update the habit's completion count
		await expect(habitCard.locator('[data-testid="completion-count"]')).not.toHaveText('0');
	});

	test('should undo habit completion', async ({ page }) => {
		// Complete a habit first
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await habitCard.locator('[data-testid="complete-button"]').click();
		
		// Wait for completion
		await expect(page.getByText('Great job!')).toBeVisible();

		// Click complete button again to undo
		await habitCard.locator('[data-testid="complete-button"]').click();

		// Should show undo feedback
		await expect(page.getByText('Completion removed')).toBeVisible();

		// Should reset completion count
		await expect(habitCard.locator('[data-testid="completion-count"]')).toHaveText('0');
	});

	test('should edit an existing habit', async ({ page }) => {
		// Find habit and click edit
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await habitCard.hover();
		await habitCard.locator('[data-testid="edit-button"]').click();

		// Should open edit form
		await expect(page.getByPlaceholder('Habit name')).toBeVisible();

		// Modify habit name
		await page.fill('input[placeholder="Habit name"]', 'Evening Meditation');

		// Save changes
		await page.click('button:has-text("Update Habit")');

		// Should show updated habit
		await expect(page.getByText('Evening Meditation')).toBeVisible();
		await expect(page.getByText('Habit updated successfully')).toBeVisible();
	});

	test('should delete a habit', async ({ page }) => {
		// Find habit and access delete option
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await habitCard.hover();
		await habitCard.locator('[data-testid="menu-button"]').click();
		await page.click('button:has-text("Delete")');

		// Should show confirmation dialog
		await expect(page.getByText('Are you sure?')).toBeVisible();
		await expect(page.getByText('This action cannot be undone')).toBeVisible();

		// Confirm deletion
		await page.click('button:has-text("Delete Habit")');

		// Should show success message and remove habit from list
		await expect(page.getByText('Habit deleted successfully')).toBeVisible();
		// Habit should no longer be visible
		await expect(habitCard).not.toBeVisible();
	});

	test('should view habit completion calendar', async ({ page }) => {
		// Click on a habit to view details
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await habitCard.click();

		// Should open habit details/calendar view
		await expect(page.getByText('Completion Calendar')).toBeVisible();
		
		// Should show calendar grid
		await expect(page.locator('[data-testid="calendar-grid"]')).toBeVisible();

		// Should show completion statistics
		await expect(page.getByText('Current Streak')).toBeVisible();
		await expect(page.getByText('Total Completions')).toBeVisible();
	});

	test('should filter habits by completion status', async ({ page }) => {
		// Look for filter controls
		const filterButton = page.getByText('Filter').or(page.locator('[data-testid="filter-button"]'));
		
		if (await filterButton.isVisible()) {
			await filterButton.click();

			// Filter by completed today
			await page.click('text=Completed Today');

			// Should show only habits completed today
			const visibleHabits = page.locator('[data-testid="habit-card"]:visible');
			await expect(visibleHabits).toHaveCount(0); // or however many were completed
		}
	});

	test('should show habit streaks correctly', async ({ page }) => {
		// Find a habit with streak data
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		
		// Should display streak information
		const streakElement = habitCard.locator('[data-testid="streak-count"]');
		await expect(streakElement).toBeVisible();
		
		// Streak should be a number
		const streakText = await streakElement.textContent();
		expect(streakText).toMatch(/\d+/);
	});

	test('should handle offline mode for habits', async ({ page }) => {
		// Go offline
		await page.context().setOffline(true);

		// Try to complete a habit
		const habitCard = page.locator('[data-testid="habit-card"]').first();
		await habitCard.locator('[data-testid="complete-button"]').click();

		// Should show offline indicator
		await expect(page.getByText('Offline')).toBeVisible();
		
		// Should still allow local completion
		await expect(page.getByText('Saved offline')).toBeVisible();

		// Go back online
		await page.context().setOffline(false);

		// Should sync automatically
		await expect(page.getByText('Synced')).toBeVisible();
	});

	test('should respect habit daily goals', async ({ page }) => {
		// Create habit with daily goal of 3
		await page.click('button:has-text("New Habit")');
		await page.fill('input[placeholder="Habit name"]', 'Push-ups');
		await page.fill('input[type="number"][placeholder*="daily"]', '3');
		await page.click('button:has-text("Create Habit")');

		const habitCard = page.locator('[data-testid="habit-card"]:has-text("Push-ups")');

		// Complete habit 3 times
		for (let i = 0; i < 3; i++) {
			await habitCard.locator('[data-testid="complete-button"]').click();
			await page.waitForTimeout(500); // Wait for animation
		}

		// Should show goal achieved
		await expect(habitCard.locator('[data-testid="goal-achieved"]')).toBeVisible();

		// Fourth completion should cycle back to 0
		await habitCard.locator('[data-testid="complete-button"]').click();
		await expect(habitCard.locator('[data-testid="completion-count"]')).toHaveText('1');
	});
});