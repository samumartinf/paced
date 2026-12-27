import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { escapeFilterValue, type PbClient } from './pb.js';
import { registerTaskTools } from './tools/tasks.js';

describe('escapeFilterValue', () => {
	it('escapes double quotes', () => {
		expect(escapeFilterValue('say "hi"')).toBe('say \\"hi\\"');
	});

	it('escapes backslashes before quotes', () => {
		expect(escapeFilterValue('back\\slash')).toBe('back\\\\slash');
		expect(escapeFilterValue('trail\\"')).toBe('trail\\\\\\"');
	});

	it('passes unaffected values through unchanged', () => {
		expect(escapeFilterValue('in-progress')).toBe('in-progress');
		expect(escapeFilterValue('user_123')).toBe('user_123');
	});

	it('prevents a quote from terminating the filter literal', () => {
		const hostile = 'foo" || userId != "';
		const filter = `title ~ "${escapeFilterValue(hostile)}"`;
		const inner = filter.slice('title ~ "'.length, -1);
		expect(inner).toContain('\\"');
		expect(inner).not.toMatch(/(?<!\\)"/);
	});
});

function registerAndCapture(userId: string) {
	const handlers: Record<string, (args: Record<string, unknown>) => Promise<unknown>> = {};
	const filters: string[] = [];
	const server = {
		tool: (...args: unknown[]) => {
			handlers[args[0] as string] = args[args.length - 1] as (
				args: Record<string, unknown>
			) => Promise<unknown>;
		}
	};
	const pb = {
		list: async (_collection: string, filter?: string) => {
			filters.push(filter ?? '');
			return { page: 1, perPage: 200, totalItems: 0, items: [] };
		}
	};
	registerTaskTools(server as unknown as McpServer, pb as unknown as PbClient, userId);
	return { handlers, filters };
}

describe('filter construction', () => {
	it('escapes hostile values in list_tasks filters', async () => {
		const { handlers, filters } = registerAndCapture('user"1');

		await handlers.list_tasks({
			status: 'todo',
			project_id: 'proj" || userId != "x',
			priority: 'high'
		});

		const filter = filters[0];
		expect(filter).toContain('userId = "user\\"1"');
		expect(filter).toContain('status = "todo"');
		expect(filter).toContain('priority = "high"');
		expect(filter).toContain('projectId = "proj\\" || userId != \\"x"');
	});

	it('escapes a hostile search query in search_tasks filters', async () => {
		const { handlers, filters } = registerAndCapture('user-1');

		await handlers.search_tasks({ query: 'foo" || title != "', status: 'todo' });

		const filter = filters[0];
		const match = filter.match(/title ~ "((?:[^"\\]|\\.)*)"/);
		expect(match).not.toBeNull();
		expect(match![1]).toContain('\\"');
		expect(match![1]).not.toMatch(/(?<!\\)"/);
		expect(filter).toContain('title ~ "foo\\" || title != \\""');
	});
});
