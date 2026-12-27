// Client-generated record ids, in the exact format PocketBase accepts for its
// default `id` field: 15 characters, lowercase latin letters and digits
// (`validation_min/max_text_constraint` + pattern, verified against PB 0.40).
//
// Writing with a client id makes a create idempotent: if the response to the
// first attempt is lost (timeout, offline flake), the retry hits
// `validation_not_unique` for a record that is already ours instead of
// creating a duplicate.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const LENGTH = 15;
/** Largest multiple of the alphabet length that fits in a byte (36 * 7 = 252). */
const LIMIT = 252;

export function generateRecordId(): string {
	const cryptoObj = (globalThis as { crypto?: Crypto }).crypto;
	if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
		// Very old WebViews: Math.random is fine — uniqueness only has to hold
		// within a table.
		let out = '';
		for (let i = 0; i < LENGTH; i++) {
			out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
		}
		return out;
	}

	let out = '';
	const bytes = new Uint8Array(LENGTH * 2);
	while (out.length < LENGTH) {
		cryptoObj.getRandomValues(bytes);
		for (let i = 0; i < bytes.length && out.length < LENGTH; i++) {
			if (bytes[i] >= LIMIT) continue; // rejection sampling: uniform, no modulo bias
			out += ALPHABET[bytes[i] % ALPHABET.length];
		}
	}
	return out;
}

/** True when `id` is a valid PocketBase default record id. */
export function isValidRecordId(id: unknown): id is string {
	return typeof id === 'string' && /^[a-z0-9]{15}$/.test(id);
}
