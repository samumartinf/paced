export interface PbList<T = Record<string, unknown>> {
	page: number;
	perPage: number;
	totalItems: number;
	totalPages?: number;
	items: T[];
}

/** PocketBase's own cap; lists larger than this are paged. */
export const DEFAULT_PER_PAGE = 200;
export const MAX_PER_PAGE = 200;

export interface PagingMeta {
	page: number;
	perPage: number;
	totalItems: number;
	totalPages: number;
	hasMore: boolean;
}

/** Summary returned with every list tool so callers can page instead of guessing. */
export function pagingMeta(result: PbList): PagingMeta {
	const perPage = Math.max(1, result.perPage || DEFAULT_PER_PAGE);
	const totalPages = result.totalPages ?? Math.ceil((result.totalItems ?? 0) / perPage);
	const page = result.page ?? 1;
	return {
		page,
		perPage,
		totalItems: result.totalItems ?? 0,
		totalPages,
		hasMore: page < totalPages
	};
}

export function escapeFilterValue(value: string): string {
	return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Structured MCP error with JSON-RPC error codes.
 *
 * JSON-RPC error codes:
 *   -32700  Parse error
 *   -32600  Invalid Request
 *   -32601  Method not found
 *   -32602  Invalid params
 *   -32603  Internal error
 *   -32000 to -32099  Server error (reserved for implementation-defined errors)
 *
 * McpServer catches thrown errors and wraps them as JSON-RPC error responses.
 * Throwing an McpError with the right code produces a proper structured error.
 */
export class McpError extends Error {
	constructor(
		public readonly code: number,
		message: string,
		public readonly data?: unknown
	) {
		super(message);
		this.name = 'McpError';
	}
}

export interface PbClient {
	list<T = Record<string, unknown>>(
		collection: string,
		filter?: string,
		sort?: string,
		perPage?: number,
		page?: number
	): Promise<PbList<T>>;
	get<T = Record<string, unknown>>(collection: string, id: string): Promise<T>;
	create<T = Record<string, unknown>>(
		collection: string,
		data: Record<string, unknown>
	): Promise<T>;
	update<T = Record<string, unknown>>(
		collection: string,
		id: string,
		data: Record<string, unknown>
	): Promise<T>;
}

export function createPbClient(baseUrl: string, adminToken: string): PbClient {
	const headers: Record<string, string> = {
		Authorization: adminToken,
		'Content-Type': 'application/json'
	};

	async function request<T>(url: string, init?: RequestInit): Promise<T> {
		const res = await fetch(url, { ...init, headers: { ...headers, ...init?.headers } });

		// Handle 401 errors
		if (res.status === 401) {
			throw new McpError(
				-32603,
				'PocketBase auth token expired or invalid — re-create your MCP token'
			);
		}

		if (!res.ok) {
			const text = await res.text();
			const code =
				res.status >= 500
					? -32000 // server error
					: res.status === 404
						? -32601 // method not found
						: res.status === 400
							? -32602 // invalid params
							: -32603; // internal error
			throw new McpError(code, `PocketBase ${res.status}: ${text}`);
		}
		return res.json() as Promise<T>;
	}

	return {
		async list(collection, filter, sort, perPage = DEFAULT_PER_PAGE, page = 1) {
			const params = new URLSearchParams({
				perPage: String(Math.min(Math.max(1, perPage), MAX_PER_PAGE)),
				page: String(Math.max(1, page))
			});
			if (filter) params.set('filter', filter);
			if (sort) params.set('sort', sort);
			return request(`${baseUrl}/api/collections/${collection}/records?${params}`);
		},

		async get(collection, id) {
			return request(`${baseUrl}/api/collections/${collection}/records/${id}`);
		},

		async create(collection, data) {
			return request(`${baseUrl}/api/collections/${collection}/records`, {
				method: 'POST',
				body: JSON.stringify(data)
			});
		},

		async update(collection, id, data) {
			return request(`${baseUrl}/api/collections/${collection}/records/${id}`, {
				method: 'PATCH',
				body: JSON.stringify(data)
			});
		}
	};
}
