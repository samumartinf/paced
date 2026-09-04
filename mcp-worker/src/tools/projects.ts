import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { PbClient } from '../pb.js';

export function registerProjectTools(server: McpServer, pb: PbClient, userId: string): void {
  server.tool(
    'list_projects',
    "List the user's projects.",
    {},
    async () => {
      const result = await pb.list('projects', `userId = "${userId}"`, 'name');
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(result.items.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            color: p.color,
            status: p.status,
            shared: p.sharedWith != null,
            startDate: p.startDate,
            endDate: p.endDate,
          })), null, 2),
        }],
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
    },
    async ({ project_id, status }) => {
      const filters = [`userId = "${userId}"`, `projectId = "${project_id}"`];
      if (status) filters.push(`status = "${status}"`);

      const result = await pb.list('tasks', filters.join(' && '), 'status,priority');
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(result.items.map((t) => ({
            id: t.id,
            title: t.title,
            status: t.status,
            priority: t.priority,
            size: t.size,
            dueDate: t.dueDate,
          })), null, 2),
        }],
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
      status: z.string().optional().describe('Optional status (e.g. "active")'),
    },
    async ({ name, description, color, status }) => {
      const record = await pb.create('projects', {
        name,
        userId,
        ...(description && { description }),
        ...(color && { color }),
        ...(status && { status }),
      });
      return {
        content: [{ type: 'text', text: JSON.stringify({ success: true, project: { id: record.id, name: record.name } }, null, 2) }],
      };
    }
  );
}
