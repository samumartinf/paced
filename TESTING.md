# Testing Guide

This project has a comprehensive testing strategy covering unit tests, component tests, E2E tests, and visual documentation via Storybook.

## Test Types

### 1. Unit Tests (Vitest)

- **Location**: `*.test.ts` files alongside source code
- **Purpose**: Test utility functions, pure business logic, and store behavior
- **Run**: `pnpm run test:unit`

### 2. Component Tests (Vitest + @testing-library/svelte)

- **Location**: `*.test.ts` files in component directories
- **Purpose**: Test individual components in isolation
- **Run**: `pnpm run test:unit` (included with unit tests)

### 3. E2E Tests (Playwright)

- **Location**: `tests/e2e/*.spec.ts`
- **Purpose**: Test complete user workflows across the entire application
- **Run**: `pnpm run test:e2e`

### 4. Visual Documentation (Storybook)

- **Location**: `*.stories.ts` files
- **Purpose**: Component documentation and manual testing
- **Run**: `pnpm run storybook`

## Running Tests

```bash
# Run all tests
pnpm run test

# Run specific test types
pnpm run test:unit           # Unit & component tests
pnpm run test:e2e           # End-to-end tests
pnpm run test:watch         # Watch mode for development
pnpm run test:unit -- --coverage  # Generate coverage report

# Visual testing
pnpm run storybook          # Start Storybook server
pnpm run build-storybook    # Build static Storybook
```

## Test Structure

### Unit Tests Example

```typescript
// src/lib/utils/utils.test.ts
import { describe, it, expect } from 'vitest';
import { formatDueDate } from './utils';

describe('formatDueDate', () => {
	it('should format today correctly', () => {
		const today = new Date();
		const result = formatDueDate(today, mockTask);
		expect(result.text).toBe('Due today');
	});
});
```

### Component Tests Example

```typescript
// src/lib/components/HabitIcon.test.ts
import { render } from '@testing-library/svelte';
import HabitIcon from './HabitIcon.svelte';

describe('HabitIcon', () => {
	it('should render with correct size', () => {
		const { container } = render(HabitIcon, {
			props: { icon: 'heart', size: 'lg' }
		});
		expect(container.querySelector('svg')).toHaveClass('h-6 w-6');
	});
});
```

### E2E Tests Example

```typescript
// tests/e2e/habits.spec.ts
test('should create a new habit', async ({ page }) => {
	await page.click('button:has-text("New Habit")');
	await page.fill('input[placeholder="Habit name"]', 'Morning Meditation');
	await page.click('button:has-text("Create Habit")');
	await expect(page.getByText('Morning Meditation')).toBeVisible();
});
```

### Storybook Stories Example

```typescript
// src/lib/components/HabitIcon.stories.ts
export const Default: Story = {
	args: { icon: 'activity' }
};

export const AllSizes: Story = {
	render: () => ({
		template: `
      <HabitIcon icon="heart" size="sm" />
      <HabitIcon icon="heart" size="md" />
      <HabitIcon icon="heart" size="lg" />
    `
	})
};
```

## Test Coverage

We aim for:

- **Unit Tests**: 80%+ coverage for utilities and business logic
- **Component Tests**: Key components and complex interactions
- **E2E Tests**: All critical user paths and workflows

Current coverage areas:

- ✅ Utility functions (`src/lib/utils/utils.ts`)
- ✅ Store actions (`src/lib/stores/*.svelte.ts`)
- ✅ Core components (`HabitIcon`, `TaskFilters`)
- ✅ Authentication flow
- ✅ Habit management (create, complete, edit, delete)
- ✅ Task management (create, move, filter, search)
- ✅ Project management

## Mocking Strategy

### Global Mocks (in `vitest-setup.ts`):

- PocketBase client
- Toast notifications
- Navigation functions
- Browser APIs (ResizeObserver, IntersectionObserver)
- Paraglide i18n messages

### Test-Specific Mocks:

- External APIs
- Complex dependencies
- Time-dependent functions

## CI/CD Integration

Tests run automatically on:

- **Pull Requests**: Unit + Component tests
- **Main Branch**: Full test suite including E2E
- **Releases**: Complete test suite + coverage reports

## Best Practices

### Unit Tests

- Test one thing per test
- Use descriptive test names
- Mock external dependencies
- Test edge cases and error conditions

### Component Tests

- Focus on user interactions
- Test props and events
- Mock complex child components
- Verify accessibility

### E2E Tests

- Test happy paths first
- Include error scenarios
- Use page object pattern for complex flows
- Keep tests independent

### Storybook Stories

- Cover all component states
- Include interactive examples
- Document prop variations
- Show real-world usage

## Debugging Tests

```bash
# Debug specific test
pnpm run test:unit -- --reporter=verbose utils.test.ts

# Debug E2E with browser
pnpm run test:e2e -- --headed --debug

# Generate and view coverage
pnpm run test:unit -- --coverage
open coverage/index.html
```

## Adding New Tests

1. **For new utilities**: Add tests alongside source code
2. **For new components**: Add component tests and Storybook stories
3. **For new features**: Add E2E test covering the user journey
4. **For bug fixes**: Add regression test

## Performance Testing

Consider adding:

- Load testing for critical flows
- Performance budgets in CI
- Bundle size monitoring
- Lighthouse CI for key pages

This testing strategy ensures reliability as your app scales while maintaining development velocity.
