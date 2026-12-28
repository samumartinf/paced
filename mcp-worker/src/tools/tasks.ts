import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DEFAULT_PER_PAGE, escapeFilterValue, pagingMeta, type PbClient } from '../pb.js';

const Status = z.enum(['todo', 'in-progress', 'done', 'archived']);
const Priority = z.enum(['low', 'medium', 'high', 'urgent']);
const Size = z.enum(['XS', 'S', 'M', 'L', 'XL']);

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

// Task and project queries deliberately carry no `userId = ...` clause: the
// worker talks to PocketBase with the user's own auth token, so the collection
// rules decide what is visible — own records *and* projects shared with the
// caller. Filtering by userId here used to hide shared-project tasks.

export function registerTaskTools(server: McpServer, pb: PbClient, userId: string): void {
	server.tool(
		'list_tasks',
		"List the user's tasks. Optionally filter by status, project, or priority.",
		{
			status: Status.optional().describe('Filter by task status'),
			project_id: z.string().optional().describe('Filter by project ID'),
			priority: Priority.optional().describe('Filter by priority'),
			...PagingArgs
		},
		async ({ status, project_id, priority, limit, page }) => {
			const filters: string[] = [];
			if (status) filters.push(`status = "${escapeFilterValue(status)}"`);
			if (project_id) filters.push(`projectId = "${escapeFilterValue(project_id)}"`);
			if (priority) filters.push(`priority = "${escapeFilterValue(priority)}"`);

			const result = await pb.list(
				'tasks',
				filters.join(' && '),
				'-createdAt',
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
									description: t.description,
									status: t.status,
									priority: t.priority,
									size: t.size,
									projectId: t.projectId,
									userId: t.userId,
									dueDate: t.dueDate,
									createdAt: t.createdAt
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
		'create_task',
		'Create a new task.',
		{
			title: z.string().min(1).describe('Task title'),
			description: z
				.string()
				.optional()
				.describe(
					'Optional description in Tiptap HTML format. ' +
						'Task lists: <ul data-type="taskList"><li class="task-item" data-checked="false" data-type="taskItem">' +
						'<label><input type="checkbox"><span></span></label><div><p>item</p></div></li></ul>. ' +
						'Also supports: <h2>, <h3>, <p>, <strong>, <em>, <code>, <pre>, <blockquote>, <a href>, regular <ul>/<ol>'
				),
			priority: Priority.optional().describe('Task priority. Defaults to medium.'),
			size: Size.optional().describe('Effort estimate (XS/S/M/L/XL)'),
			project_id: z.string().optional().describe('Project ID to assign this task to'),
			due_date: z.string().optional().describe('Due date in YYYY-MM-DD format')
		},
		async ({ title, description, priority = 'medium', size, project_id, due_date }) => {
			const record = await pb.create('tasks', {
				title,
				description,
				priority,
				...(size && { size }),
				...(project_id && { projectId: project_id }),
				...(due_date && { dueDate: due_date }),
				status: 'todo',
				userId
			});
			return {
				content: [{ type: 'text', text: JSON.stringify(record, null, 2) }]
			};
		}
	);

	server.tool(
		'update_task',
		"Update a task's status, priority, size, title, or description.",
		{
			task_id: z.string().describe('The task ID to update (from list_tasks)'),
			status: Status.optional().describe('New status'),
			priority: Priority.optional().describe('New priority'),
			size: Size.optional().describe('New size'),
			title: z.string().optional().describe('New title'),
			description: z
				.string()
				.optional()
				.describe(
					'New description (supports Tiptap HTML: headings, task lists, code blocks, quotes)'
				)
		},
		async ({ task_id, status, priority, size, title, description }) => {
			const data: Record<string, unknown> = {};
			if (status !== undefined) data.status = status;
			if (priority !== undefined) data.priority = priority;
			if (size !== undefined) data.size = size;
			if (title !== undefined) data.title = title;
			if (description !== undefined) data.description = description;

			const record = await pb.update('tasks', task_id, data);
			return {
				content: [{ type: 'text', text: JSON.stringify(record, null, 2) }]
			};
		}
	);

	server.tool(
		'search_tasks',
		'Search tasks by title (partial match, case-insensitive).',
		{
			query: z.string().min(1).describe('Search term to match against task titles'),
			status: Status.optional().describe('Optionally filter by status'),
			...PagingArgs
		},
		async ({ query, status, limit, page }) => {
			const filters = [`title ~ "${escapeFilterValue(query)}"`];
			if (status) filters.push(`status = "${escapeFilterValue(status)}"`);
			const result = await pb.list(
				'tasks',
				filters.join(' && '),
				'-createdAt',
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
									projectId: t.projectId,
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
		'get_overdue_tasks',
		'Get tasks that are past their due date (not done/archived).',
		{
			timezone_offset_minutes: z
				.number()
				.optional()
				.describe('Timezone offset in minutes from UTC. Defaults to 0.'),
			...PagingArgs
		},
		async ({ timezone_offset_minutes = 0, limit, page }) => {
			const now = new Date(Date.now() + timezone_offset_minutes * 60 * 1000);
			const nowISO = now.toISOString().replace('T', ' ').slice(0, 19);
			const filters = [
				`status != "done"`,
				`status != "archived"`,
				`dueDate != ""`,
				`dueDate < "${escapeFilterValue(nowISO)}"`
			];
			const result = await pb.list(
				'tasks',
				filters.join(' && '),
				'dueDate',
				limit ?? DEFAULT_PER_PAGE,
				page ?? 1
			);
			return {
				content: [
					{
						type: 'text',
						text: JSON.stringify(
							{
								now: now.toISOString(),
								paging: pagingMeta(result),
								count: result.items.length,
								tasks: result.items.map((t) => ({
									id: t.id,
									title: t.title,
									status: t.status,
									priority: t.priority,
									projectId: t.projectId,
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
}
