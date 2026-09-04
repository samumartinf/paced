import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createPbClient } from './pb.js';
import { registerHabitTools } from './tools/habits.js';
import { registerTaskTools } from './tools/tasks.js';
import { registerProjectTools } from './tools/projects.js';

export function buildMcpServer(pbUrl: string, authToken: string, userId: string): McpServer {
  const server = new McpServer({ name: 'paced', version: '1.0.0' });
  const pb = createPbClient(pbUrl, authToken);

  registerHabitTools(server, pb, userId);
  registerTaskTools(server, pb, userId);
  registerProjectTools(server, pb, userId);

  return server;
}
