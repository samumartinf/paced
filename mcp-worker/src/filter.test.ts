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

interface ListCall {
	collection: string;
	filter?: string;
	sort?: string;
	perPage?: number;
	page?: number;
}

function registerAndCapture(
	userId: string,
	listResult?: { totalItems: number; items: Record<string, unknown>[] }
) {
	const handlers: Record<string, (args: Record<string, unknown>) => Promise<unknown>> = {};
	const filters: string[] = [];
	const calls: ListCall[] = [];
	const server = {
		tool: (...args: unknown[]) => {
			handlers[args[0] as string] = args[args.length - 1] as (
				args: Record<string, unknown>
			) => Promise<unknown>;
		}
	};
	const pb = {
		list: async (
			collection: string,
			filter?: string,
			sort?: string,
			perPage?: number,
			page?: number
		) => {
			filters.push(filter ?? '');
			calls.push({ collection, filter, sort, perPage, page });
			const totalItems = listResult?.totalItems ?? 0;
			const pp = perPage ?? 200;
			return {
				page: page ?? 1,
				perPage: pp,
				totalItems,
				totalPages: Math.ceil(totalItems / pp),
				items: listResult?.items ?? []
			};
		}
	};
	registerTaskTools(server as unknown as McpServer, pb as unknown as PbClient, userId);
	return { handlers, filters, calls };
}

function parseResult(res: unknown): {
	paging: {
		page: number;
		perPage: number;
		totalItems: number;
		totalPages: number;
		hasMore: boolean;
	};
	tasks: Array<Record<string, unknown>>;
} {
	return JSON.parse((res as { content: Array<{ text: string }> }).content[0].text);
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
		expect(filter).toContain('status = "todo"');
		expect(filter).toContain('priority = "high"');
		expect(filter).toContain('projectId = "proj\\" || userId != \\"x"');
	});

	it('does not scope task queries to the caller, so shared projects stay visible', async () => {
		const { handlers, filters } = registerAndCapture('user-1');

		await handlers.list_tasks({});
		await handlers.search_tasks({ query: 'launch' });
		await handlers.get_overdue_tasks({});

		for (const filter of filters) {
			expect(filter).not.toContain('userId =');
		}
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

describe('paging', () => {
	it('reports paging metadata and defaults to page 1 of 200', async () => {
		const { handlers, calls } = registerAndCapture('user-1', {
			totalItems: 450,
			items: [{ id: 't1', title: 'A', status: 'todo', priority: 'high' }]
		});

		const res = parseResult(await handlers.list_tasks({}));

		expect(calls[0]).toMatchObject({ perPage: 200, page: 1 });
		expect(res.paging).toEqual({
			page: 1,
			perPage: 200,
			totalItems: 450,
			totalPages: 3,
			hasMore: true
		});
		expect(res.tasks).toHaveLength(1);
	});

	it('passes limit and page through and reports hasMore=false on the last page', async () => {
		const { handlers, calls } = registerAndCapture('user-1', { totalItems: 450, items: [] });

		const res = parseResult(await handlers.list_tasks({ limit: 50, page: 9 }));

		expect(calls[0]).toMatchObject({ perPage: 50, page: 9 });
		expect(res.paging).toMatchObject({
			page: 9,
			perPage: 50,
			totalItems: 450,
			totalPages: 9,
			hasMore: false
		});
	});

	it('get_overdue_tasks includes paging and forwards the window', async () => {
		const { handlers, calls } = registerAndCapture('user-1', { totalItems: 300, items: [] });

		const res = parseResult(await handlers.get_overdue_tasks({ limit: 100, page: 2 }));

		expect(calls[0]).toMatchObject({ perPage: 100, page: 2 });
		expect(res.paging).toMatchObject({ page: 2, perPage: 100, hasMore: true });
	});
});
