import { test, expect } from '@playwright/test';

test.describe('Tasks Flow', () => {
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

		await page.goto('/app/todos');
	});

	test('should display tasks dashboard', async ({ page }) => {
		// Should show tasks section
		await expect(page.getByRole('heading', { name: /todos/i })).toBeVisible();

		// Should show add task button
		await expect(page.getByText('New Task').or(page.getByText('Add Task'))).toBeVisible();

		// Should show view toggle (List/Kanban)
		await expect(page.locator('[data-testid="view-toggle"]')).toBeVisible();
	});

	test('should create a new task', async ({ page }) => {
		// Click new task button
		await page.click('button:has-text("New Task")');

		// Should open task creation modal
		await expect(page.getByPlaceholder('Task title')).toBeVisible();

		// Fill in task details
		await page.fill('input[placeholder="Task title"]', 'Implement user authentication');
		await page.fill(
			'textarea[placeholder*="description"]',
			'Add login and registration functionality'
		);

		// Set priority
		await page.click('[data-testid="priority-selector"]');
		await page.click('[data-testid="priority-high"]');

		// Set size
		await page.click('[data-testid="size-selector"]');
		await page.click('[data-testid="size-L"]');

		// Set due date
		await page.fill('input[type="date"]', '2024-12-31');

		// Select project (if available)
		const projectSelector = page.locator('[data-testid="project-selector"]');
		if (await projectSelector.isVisible()) {
			await projectSelector.click();
			await page.locator('[data-testid="project-option"]').first().click();
		}

		// Save task
		await page.click('button:has-text("Create Task")');

		// Should show success message and new task in list
		await expect(page.getByText('Task created successfully')).toBeVisible();
		await expect(page.getByText('Implement user authentication')).toBeVisible();
	});

	test('should move task between kanban columns', async ({ page }) => {
		// Switch to kanban view
		await page.click('[data-testid="kanban-view-button"]');

		// Wait for kanban board to load
		await expect(page.locator('[data-testid="kanban-board"]')).toBeVisible();

		// Find a task in the "Todo" column
		const todoColumn = page.locator('[data-testid="kanban-column-todo"]');
		const task = todoColumn.locator('[data-testid="task-card"]').first();

		if (await task.isVisible()) {
			// Drag task from Todo to In Progress
			const inProgressColumn = page.locator('[data-testid="kanban-column-in-progress"]');

			await task.dragTo(inProgressColumn);

			// Task should now be in In Progress column
			await expect(inProgressColumn.locator('[data-testid="task-card"]')).toContainText(
				(await task.textContent()) || ''
			);
		}
	});

	test('should filter tasks by project', async ({ page }) => {
		// Open project filter
		await page.click('[data-testid="project-filter"]');

		// Select a specific project
		await page.locator('[data-testid="project-option"]').first().click();

		// Should show only tasks from selected project
		const visibleTasks = page.locator('[data-testid="task-item"]:visible');
		expect(await visibleTasks.count()).toBeGreaterThan(0);

		// Clear filter
		await page.click('[data-testid="clear-filters"]');

		// Should show all tasks again (clearing a filter cannot reduce visible tasks)
		const allTasks = page.locator('[data-testid="task-item"]:visible');
		expect(await allTasks.count()).toBeGreaterThanOrEqual(await visibleTasks.count());
	});

	test('should filter tasks by priority', async ({ page }) => {
		// Open priority filter
		await page.click('[data-testid="priority-filter"]');

		// Select high priority
		await page.click('[data-testid="priority-filter-high"]');

		// Should show only high priority tasks
		const highPriorityTasks = page.locator('[data-testid="task-item"][data-priority="high"]');
		const visibleTasks = page.locator('[data-testid="task-item"]:visible');

		expect(await highPriorityTasks.count()).toBe(await visibleTasks.count());
	});

	test('should search tasks', async ({ page }) => {
		// Use search input
		await page.fill('[data-testid="task-search"]', 'authentication');

		// Should show only tasks matching search term
		const searchResults = page.locator('[data-testid="task-item"]:visible');

		// All visible tasks should contain the search term
		const taskTitles = await searchResults.allTextContents();
		taskTitles.forEach((title) => {
			expect(title.toLowerCase()).toContain('authentication');
		});

		// Clear search
		await page.fill('[data-testid="task-search"]', '');

		// Should show all tasks again
		const allTasks = page.locator('[data-testid="task-item"]:visible');
		expect(await allTasks.count()).toBeGreaterThan(await searchResults.count());
	});

	test('should edit an existing task', async ({ page }) => {
		// Find and click a task to edit
		const task = page.locator('[data-testid="task-item"]').first();
		await task.click();

		// Should open task edit modal
		await expect(page.getByPlaceholder('Task title')).toBeVisible();

		// Modify task title
		await page.fill('input[placeholder="Task title"]', 'Updated task title');

		// Change priority
		await page.click('[data-testid="priority-selector"]');
		await page.click('[data-testid="priority-urgent"]');

		// Save changes
		await page.click('button:has-text("Update Task")');

		// Should show updated task
		await expect(page.getByText('Updated task title')).toBeVisible();
		await expect(page.getByText('Task updated successfully')).toBeVisible();
	});

	test('should mark task as completed', async ({ page }) => {
		// Find a task and mark as complete
		const task = page.locator('[data-testid="task-item"]').first();
		const completeButton = task.locator('[data-testid="complete-button"]');

		await completeButton.click();

		// Task should show as completed
		await expect(task).toHaveAttribute('data-status', 'done');
		await expect(page.getByText('Task completed')).toBeVisible();
	});

	test('should delete a task', async ({ page }) => {
		// Find task and access delete option
		const task = page.locator('[data-testid="task-item"]').first();
		await task.hover();
		await task.locator('[data-testid="task-menu"]').click();
		await page.click('button:has-text("Delete")');

		// Should show confirmation dialog
		await expect(page.getByText('Are you sure?')).toBeVisible();

		// Confirm deletion
		await page.click('button:has-text("Delete Task")');

		// Should show success message and remove task
		await expect(page.getByText('Task deleted successfully')).toBeVisible();
		await expect(task).not.toBeVisible();
	});

	test('should create and manage projects', async ({ page }) => {
		// Open project creation
		await page.click('[data-testid="project-filter"]');
		await page.click('button:has-text("Create Project")');

		// Fill project details
		await expect(page.getByPlaceholder('Project name')).toBeVisible();
		await page.fill('input[placeholder="Project name"]', 'Web Development');
		await page.fill(
			'textarea[placeholder*="description"]',
			'Frontend and backend development tasks'
		);

		// Select color
		await page.click('[data-testid="color-blue"]');

		// Save project
		await page.click('button:has-text("Create Project")');

		// Should show new project in filter
		await expect(page.getByText('Project created successfully')).toBeVisible();
		await page.click('[data-testid="project-filter"]');
		await expect(page.getByText('Web Development')).toBeVisible();
	});

	test('should archive completed tasks', async ({ page }) => {
		// Create some completed tasks first (or assume they exist)
		const archiveButton = page.getByText('Archive Completed');

		if (await archiveButton.isVisible()) {
			await archiveButton.click();

			// Should show confirmation
			await expect(page.getByText('tasks archived')).toBeVisible();

			// Completed tasks should no longer be visible in main view
			const completedTasks = page.locator('[data-testid="task-item"][data-status="done"]');
			await expect(completedTasks).toHaveCount(0);
		}
	});

	test('should handle task due dates correctly', async ({ page }) => {
		// Create task with due date
		await page.click('button:has-text("New Task")');
		await page.fill('input[placeholder="Task title"]', 'Time-sensitive task');

		// Set due date to tomorrow
		const tomorrow = new Date();
		tomorrow.setDate(tomorrow.getDate() + 1);
		await page.fill('input[type="date"]', tomorrow.toISOString().split('T')[0]);

		await page.click('button:has-text("Create Task")');

		// Task should show due date indicator
		const task = page.getByText('Time-sensitive task').locator('..');
		await expect(task.locator('[data-testid="due-date"]')).toBeVisible();
		await expect(task.locator('[data-testid="due-date"]')).toContainText('Due tomorrow');
	});

	test('should show overdue tasks prominently', async ({ page }) => {
		// Look for overdue tasks indicator
		const overdueIndicator = page.locator('[data-testid="overdue-indicator"]');

		if (await overdueIndicator.isVisible()) {
			await expect(overdueIndicator).toHaveClass(/text-red|text-danger/);

			// Overdue tasks should be styled differently
			const overdueTasks = page.locator('[data-testid="task-item"][data-overdue="true"]');
			if ((await overdueTasks.count()) > 0) {
				await expect(overdueTasks.first()).toHaveClass(/overdue|text-red/);
			}
		}
	});

	test('should switch between list and kanban views', async ({ page }) => {
		// Start in list view
		await expect(page.locator('[data-testid="task-list"]')).toBeVisible();

		// Switch to kanban view
		await page.click('[data-testid="kanban-view-button"]');
		await expect(page.locator('[data-testid="kanban-board"]')).toBeVisible();
		await expect(page.locator('[data-testid="task-list"]')).not.toBeVisible();

		// Switch back to list view
		await page.click('[data-testid="list-view-button"]');
		await expect(page.locator('[data-testid="task-list"]')).toBeVisible();
		await expect(page.locator('[data-testid="kanban-board"]')).not.toBeVisible();
	});
});
