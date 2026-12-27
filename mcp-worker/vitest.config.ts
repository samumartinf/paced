import { defineConfig } from 'vitest/config';

// The worker is not a workspace package; it borrows the root's vitest and
// resolves its own dependencies from mcp-worker/node_modules.
export default defineConfig({
	root: import.meta.dirname,
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node',
		globals: true
	}
});
