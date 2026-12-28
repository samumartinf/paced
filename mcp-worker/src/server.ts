import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createPbClient } from './pb.js';
import { registerHabitTools } from './tools/habits.js';
import { registerTaskTools } from './tools/tasks.js';
import { registerProjectTools } from './tools/projects.js';

/** Tools that change data. A read-only token is never offered these. */
export const WRITE_TOOLS = [
	'create_task',
	'update_task',
	'create_project',
	'create_habit',
	'complete_habit',
	'update_habit'
] as const;

export interface BuildOptions {
	readOnly?: boolean;
}

/**
 * A read-only token gets a view of the server that silently drops the write
 * tools, so they are neither advertised by tools/list nor reachable via
 * tools/call.
 */
export function readOnlyTarget(server: McpServer, readOnly: boolean): McpServer {
	if (!readOnly) return server;
	const blocked = new Set<string>(WRITE_TOOLS);
	const gate = {
		tool: (name: string, ...args: unknown[]) => {
			if (blocked.has(name)) return undefined;
			return (server.tool as (...a: unknown[]) => unknown)(name, ...args);
		}
	};
	return gate as unknown as McpServer;
}

export function buildMcpServer(
	pbUrl: string,
	authToken: string,
	userId: string,
	options: BuildOptions = {}
): McpServer {
	const server = new McpServer({ name: 'paced', version: '1.0.0' });
	const pb = createPbClient(pbUrl, authToken);

	const target = readOnlyTarget(server, options.readOnly === true);

	registerHabitTools(target, pb, userId);
	registerTaskTools(target, pb, userId);
	registerProjectTools(target, pb, userId);

	return server;
}
