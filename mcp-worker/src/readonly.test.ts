import { describe, expect, it } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { PbClient } from './pb.js';
import { WRITE_TOOLS, readOnlyTarget } from './server.js';
import { registerHabitTools } from './tools/habits.js';
import { registerTaskTools } from './tools/tasks.js';
import { registerProjectTools } from './tools/projects.js';

const READ_TOOLS = [
	'list_habits',
	'get_today_progress',
	'list_tasks',
	'search_tasks',
	'get_overdue_tasks',
	'list_projects',
	'get_project_tasks'
];

function registerAll(readOnly: boolean): string[] {
	const names: string[] = [];
	const server = {
		tool: (name: string) => {
			names.push(name);
		}
	};
	const target = readOnlyTarget(server as unknown as McpServer, readOnly);
	const pb = {
		list: async () => ({ page: 1, perPage: 200, totalItems: 0, items: [] })
	};
	registerHabitTools(target, pb as unknown as PbClient, 'user1');
	registerTaskTools(target, pb as unknown as PbClient, 'user1');
	registerProjectTools(target, pb as unknown as PbClient, 'user1');
	return names.sort();
}

describe('read-only MCP tokens', () => {
	it('registers only the read tools', () => {
		const names = registerAll(true);
		expect(names).toEqual([...READ_TOOLS].sort());
		for (const write of WRITE_TOOLS) {
			expect(names).not.toContain(write);
		}
	});

	it('registers read and write tools for a full token', () => {
		const names = registerAll(false);
		expect(names).toEqual([...READ_TOOLS, ...WRITE_TOOLS].sort());
		expect(names).toHaveLength(13);
	});
});
