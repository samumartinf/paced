import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js';

/**
 * Stateless request-response transport for Cloudflare Workers.
 *
 * The MCP SDK normally expects long-lived transports (stdio, SSE). Workers are
 * stateless — each request is independent. This transport bridges that gap by
 * mapping each incoming JSON-RPC message to a Promise that resolves when the
 * McpServer calls transport.send() with the response.
 */
export class StatelessTransport implements Transport {
  onmessage?: (msg: JSONRPCMessage) => void;
  onerror?: (err: Error) => void;
  onclose?: () => void;

  private pending = new Map<string | number, (msg: JSONRPCMessage) => void>();

  async start(): Promise<void> {}

  async close(): Promise<void> {
    this.onclose?.();
  }

  async send(message: JSONRPCMessage): Promise<void> {
    if ('id' in message && message.id != null) {
      const resolve = this.pending.get(message.id as string | number);
      if (resolve) {
        this.pending.delete(message.id as string | number);
        resolve(message);
      }
    }
  }

  /**
   * Inject a JSON-RPC message and await the server's response.
   * For notifications (no id), returns undefined immediately after delivery.
   */
  async processMessage(message: JSONRPCMessage): Promise<JSONRPCMessage | undefined> {
    if ('id' in message && message.id != null) {
      return new Promise<JSONRPCMessage>((resolve) => {
        this.pending.set(message.id as string | number, resolve);
        this.onmessage?.(message);
      });
    }
    this.onmessage?.(message);
    return undefined;
  }
}
