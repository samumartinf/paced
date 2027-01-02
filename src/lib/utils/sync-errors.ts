/**
 * Turns a PocketBase sync failure into something the UI can explain.
 *
 * The PocketBase JS SDK puts its generic sentence ("Failed to create record.")
 * in `message`; the useful bit is the per-field error map. Where it lives is a
 * trap: `ClientResponseError.data` returns the WHOLE response body
 * (`{ data: { field: { code, message } }, message, status }` — measured on the
 * SDK in this repo), while raw API responses and test doubles hand the field
 * map around directly. The map is EMPTY when the collection's create/update
 * rule rejected the record (a create whose `userId` does not match the
 * authenticated user answers 400 with `data: {}` on PB 0.40). Without this
 * mapping every rejection looked the same in the "changes that need attention"
 * sheet.
 */

export type SyncFailureKind =
	'missing_relation' | 'not_allowed' | 'duplicate' | 'invalid' | 'unknown';

export interface SyncFailure {
	kind: SyncFailureKind;
	/** Field-level detail from PocketBase, e.g. "habitId: validation_missing_rel_records". */
	detail: string;
}

type FieldError = { code?: string; message?: string };

/**
 * Per-field errors from a PocketBase failure, whichever shape it arrives in —
 * the SDK's wrapped body (`error.data.data.<field>`) or a raw response / test
 * double (`error.data.<field>`). Use this instead of reading `error.data.x`
 * directly: `ClientResponseError.data` returns the whole response body.
 */
export function fieldErrors(error: unknown): Record<string, FieldError> {
	const e = (error ?? {}) as { data?: unknown };
	const body = e.data && typeof e.data === 'object' ? (e.data as Record<string, unknown>) : {};
	const fieldMap =
		body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : body;
	const out: Record<string, FieldError> = {};
	for (const [name, v] of Object.entries(fieldMap)) {
		if (v && typeof v === 'object' && ('code' in v || 'message' in v)) {
			out[name] = v as FieldError;
		}
	}
	return out;
}

/** True when the error carries `code` on the given field (SDK or raw shape). */
export function hasFieldError(error: unknown, field: string, code: string): boolean {
	return fieldErrors(error)[field]?.code === code;
}

export function classifySyncError(error: unknown): SyncFailure {
	const e = (error ?? {}) as { status?: number; message?: string; data?: unknown };
	const body = e.data && typeof e.data === 'object' ? (e.data as Record<string, unknown>) : {};

	const fields = Object.entries(fieldErrors(error));

	const detail = fields.length
		? fields.map(([name, v]) => `${name}: ${v.code ?? v.message ?? 'invalid'}`).join(', ')
		: typeof e.message === 'string' && e.message
			? e.message
			: String(error ?? 'Unknown error');

	const status = Number(e.status ?? body.status ?? 0);
	const codes = fields.map(([, v]) => String(v.code ?? ''));

	if (codes.includes('validation_not_unique')) return { kind: 'duplicate', detail };
	if (codes.includes('validation_missing_rel_records')) return { kind: 'missing_relation', detail };
	// Rule failure: 403, or 400 with no field errors at all.
	if (status === 403 || (status === 400 && fields.length === 0)) {
		return { kind: 'not_allowed', detail };
	}
	if (fields.length > 0) return { kind: 'invalid', detail };
	return { kind: 'unknown', detail };
}
