import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js';
import { McpError } from './pb.js';
import { validateMcpToken } from './auth.js';
import { buildMcpServer } from './server.js';
import { StatelessTransport } from './transport.js';

export interface Env {
  POCKETBASE_URL: string;
  POCKETBASE_ADMIN_TOKEN: string;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
};

/** JSON-RPC error codes */
const ERR_PARSE = -32700;
const ERR_INVALID_REQUEST = -32600;
const ERR_INVALID_PARAMS = -32602;

function jsonRpcErr(id: string | number | null, code: number, message: string): Response {
  return new Response(JSON.stringify({
    jsonrpc: '2.0',
    id,
    error: { code, message },
  }), {
    status: code === ERR_PARSE || code === ERR_INVALID_REQUEST || code === ERR_INVALID_PARAMS ? 400 : 500,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    // --- Auth ---
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return jsonRpcErr(null, ERR_INVALID_REQUEST, 'Missing Bearer token');
    }

    const mcpToken = authHeader.slice(7);
    
    // Get admin token directly from environment
    const adminToken = env.POCKETBASE_ADMIN_TOKEN;
    
    // Validate MCP token using admin credentials
    const auth = await validateMcpToken(mcpToken, env.POCKETBASE_URL, adminToken);
    if (!auth) {
      return jsonRpcErr(null, ERR_INVALID_REQUEST, 'Invalid or expired MCP token');
    }

    // --- Parse body ---
    let body: JSONRPCMessage;
    try {
      body = (await request.json()) as JSONRPCMessage;
    } catch {
      return jsonRpcErr(null, ERR_PARSE, 'Request body must be valid JSON');
    }

    // --- MCP dispatch ---
    const transport = new StatelessTransport();
    const server = buildMcpServer(env.POCKETBASE_URL, auth.userAuthToken, auth.userId);
    await server.connect(transport);

    // Transparently initialize the MCP session before non-initialize requests.
    // McpServer requires the initialize handshake before tool calls.
    if ('method' in body && (body as { method: string }).method !== 'initialize') {
      await transport.processMessage({
        jsonrpc: '2.0',
        id: '__auto_init__',
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'hermes', version: '1.0.0' },
        },
      } as JSONRPCMessage);
      // notifications/initialized has no id, no response
      await transport.processMessage({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      } as JSONRPCMessage);
    }

    let response: JSONRPCMessage | undefined;
    try {
      response = await transport.processMessage(body);
    } catch (e) {
      // McpError already has proper JSON-RPC codes; other errors are internal
      if (e instanceof McpError) {
        return jsonRpcErr(
          'id' in body ? (body as { id: string | number }).id ?? null : null,
          e.code, e.message
        );
      }
      return jsonRpcErr(
        'id' in body ? (body as { id: string | number }).id ?? null : null,
        -32603,
        e instanceof Error ? e.message : 'Internal MCP error'
      );
    }

    // For notifications, return empty 200
    if (response === undefined) {
      return new Response(null, { status: 200, headers: CORS_HEADERS });
    }

    return new Response(JSON.stringify(response), {
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  },
};
