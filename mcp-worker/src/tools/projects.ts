import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DEFAULT_PER_PAGE, escapeFilterValue, pagingMeta, type PbClient } from '../pb.js';

const PagingArgs = {
	limit: z
		.number()
		.int()
		.min(1)
		.max(200)
		.optional()
		.describe('Items per page (1-200, default 200).'),
	page: z
		.number()
		.int()
		.min(1)
		.optional()
		.describe('1-based page number (default 1). Check paging.hasMore in the response.')
};

// No `userId = ...` filter: the user's own auth token means PocketBase rules
// decide visibility, which includes projects shared with the caller.

export function registerProjectTools(server: McpServer, pb: PbClient, userId: string): void {
	server.tool(
		'list_projects',
		'List the projects visible to the user, including projects shared with them.',
		{ ...PagingArgs },
		async ({ limit, page }) => {
			const result = await pb.list(
				'projects',
				undefined,
				'name',
				limit ?? DEFAULT_PER_PAGE,
				page ?? 1
			);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								paging: pagingMeta(result),
								projects: result.items.map((p) => ({
									id: p.id,
									name: p.name,
									description: p.description,
									color: p.color,
									status: p.status,
									owner: p.userId,
									mine: p.userId === userId,
									shared: Array.isArray(p.sharedWith) && p.sharedWith.length > 0,
									startDate: p.startDate,
									endDate: p.endDate
								}))
							},
							null,
							2
						)
					}
				]
			};
		}
	);

	server.tool(
		'get_project_tasks',
		'Get all tasks belonging to a specific project.',
		{
			project_id: z.string().describe('The project ID (from list_projects)'),
			status: z
				.enum(['todo', 'in-progress', 'done', 'archived'])
				.optional()
				.describe('Optionally filter by task status'),
			...PagingArgs
		},
		async ({ project_id, status, limit, page }) => {
			const filters = [`projectId = "${escapeFilterValue(project_id)}"`];
			if (status) filters.push(`status = "${escapeFilterValue(status)}"`);

			const result = await pb.list(
				'tasks',
				filters.join(' && '),
				'status,priority',
				limit ?? DEFAULT_PER_PAGE,
				page ?? 1
			);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								paging: pagingMeta(result),
								tasks: result.items.map((t) => ({
									id: t.id,
									title: t.title,
									status: t.status,
									priority: t.priority,
									size: t.size,
									userId: t.userId,
									dueDate: t.dueDate
								}))
							},
							null,
							2
						)
					}
				]
			};
		}
	);

	server.tool(
		'create_project',
		'Create a new project.',
		{
			name: z.string().min(1).describe('Project name'),
			description: z.string().optional().describe('Optional project description'),
			color: z.string().optional().describe('Optional color (e.g. "blue", "emerald")'),
			status: z.string().optional().describe('Optional status (e.g. "active")')
		},
		async ({ name, description, color, status }) => {
			const record = await pb.create('projects', {
				name,
				userId,
				...(description && { description }),
				...(color && { color }),
				...(status && { status })
			});
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{ success: true, project: { id: record.id, name: record.name } },
							null,
							2
						)
					}
				]
			};
		}
	);
}
