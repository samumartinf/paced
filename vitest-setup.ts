import { vi } from 'vitest';
import '@testing-library/jest-dom';

// Mock PocketBase globally
vi.mock('$lib/pocketbase', () => ({
	pb: {
		collection: vi.fn().mockReturnValue({
			getList: vi.fn().mockResolvedValue({ items: [] }),
			create: vi.fn().mockResolvedValue({}),
			update: vi.fn().mockResolvedValue({}),
			delete: vi.fn().mockResolvedValue(undefined)
		}),
		send: vi.fn(),
		authStore: {
			record: { id: 'test-user' },
			isValid: true,
			onChange: vi.fn(),
			clear: vi.fn()
		}
	}
}));

// Mock toast notifications
vi.mock('svelte-sonner', () => ({
	toast: {
		success: vi.fn(),
		error: vi.fn(),
		info: vi.fn(),
		warning: vi.fn()
	}
}));

// Mock browser environment detection
vi.mock('$app/environment', () => ({
	browser: true,
	dev: true
}));

// Mock navigation
vi.mock('$app/navigation', () => ({
	goto: vi.fn(),
	beforeNavigate: vi.fn(),
	afterNavigate: vi.fn()
}));

// Mock stores
vi.mock('$app/stores', () => ({
	page: {
		subscribe: vi.fn()
	}
}));

// Mock paraglide messages
vi.mock('$lib/paraglide/messages', () => {
	const messages = new Proxy(
		{},
		{
			get: (target, prop) => {
				if (typeof prop === 'string') {
					return () => `Message: ${prop}`;
				}
				return () => 'Mock message';
			}
		}
	);
	return messages;
});

// Global test utilities
global.ResizeObserver = vi.fn().mockImplementation(() => ({
	observe: vi.fn(),
	unobserve: vi.fn(),
	disconnect: vi.fn()
}));

global.matchMedia = vi.fn().mockImplementation((query) => ({
	matches: false,
	media: query,
	onchange: null,
	addListener: vi.fn(),
	removeListener: vi.fn(),
	addEventListener: vi.fn(),
	removeEventListener: vi.fn(),
	dispatchEvent: vi.fn()
}));

// Mock IntersectionObserver
global.IntersectionObserver = vi.fn().mockImplementation(() => ({
	observe: vi.fn(),
	unobserve: vi.fn(),
	disconnect: vi.fn()
}));
