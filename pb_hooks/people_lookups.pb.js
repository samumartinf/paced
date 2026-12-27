// pb_hooks/people_lookups.pb.js
//
// POST /api/paced/people/lookup — resolve an exact email address to a display
// name so the Share sheet can show "Martina" instead of "martina@example.com".
//
// Anti-enumeration guardrails (see docs/design/sharing.md §4):
//   - authenticated app users only ($apis.requireAuth("users"))
//   - exact, fully-formed email only — single address, no substring search,
//     no list endpoint anywhere. Never loosen users.listRule.
//   - response is { found: true, name } or { found: false } — never an id,
//     avatar or any other field
//   - rate limited per user (20/hour) and per IP (60/hour) with an audit row
//     per lookup; rows are pruned after 30 days
//   - the client treats lookup as cosmetic: sharing never depends on it
//
// The `people_lookups` collection is created by
// pb_migrations/1757160009_people_lookups.js.

routerAdd(
	"POST",
	"/api/paced/people/lookup",
	(e) => {
		// NOTE: keep every value inside the handler — PocketBase's pooled JS
		// runtimes do not share file-scope bindings with hook callbacks.
		const USER_LIMIT = 20; // lookups per user per hour
		const IP_LIMIT = 60; // lookups per IP per hour
		const WINDOW_MS = 60 * 60 * 1000;
		const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

		const auth = e.auth;
		if (!auth) {
			return e.json(401, { error: "unauthorized" });
		}

		const info = e.requestInfo();
		const body = info.body || {};
		const email = String(body.email || "")
			.trim()
			.toLowerCase();

		if (!EMAIL_RE.test(email)) {
			return e.json(400, { error: "invalid_email" });
		}

		const userId = String(auth.id);

		// Client IP for the per-IP rate limit. A client can send ANY
		// X-Forwarded-For value, and a reverse proxy (Traefik) APPENDS the
		// address it saw to the end of the chain — so the trusted hop is the
		// LAST entry, never the first. Fall back to the socket address.
		let ip = "";
		try {
			const xff = String(e.request.header.get("X-Forwarded-For") || "");
			if (xff) {
				const hops = xff.split(",");
				ip = hops[hops.length - 1].trim();
			}
		} catch (err) {
			// headers not readable — fall through to the socket address
		}
		if (!ip) ip = String(info.ip || e.request.remoteAddr || "");
		ip = ip.replace(/:\d+$/, "").replace(/"/g, "");
		const cutoff = new Date(Date.now() - WINDOW_MS)
			.toISOString()
			.replace("T", " ");

		let userCount = 0;
		let ipCount = 0;
		try {
			userCount = $app.findRecordsByFilter(
				"people_lookups",
				'userId = "' + userId + '" && createdAt > "' + cutoff + '"',
				"-createdAt",
				USER_LIMIT,
				0
			).length;
			if (ip) {
				ipCount = $app.findRecordsByFilter(
					"people_lookups",
					'ip = "' + ip + '" && createdAt > "' + cutoff + '"',
					"-createdAt",
					IP_LIMIT,
					0
				).length;
			}
		} catch (err) {
			// Fail closed: if the rate limit cannot be checked, refuse the lookup
			// instead of running unlimited lookups against the email index.
			console.error("people_lookup: rate limit query failed:", err);
			return e.json(503, { error: "rate_limit_unavailable" });
		}

		if (userCount >= USER_LIMIT || (ip && ipCount >= IP_LIMIT)) {
			return e.json(429, { error: "rate_limited", retryAfter: 3600 });
		}

		// Audit row: who asked, from where, about which (hashed) email.
		try {
			const col = $app.findCollectionByNameOrId("people_lookups");
			const row = new Record(col);
			row.set("userId", userId);
			row.set("ip", ip);
			row.set("emailHash", String($security.sha256(email)).substring(0, 32));
			$app.save(row);
		} catch (err) {
			console.error("people_lookup: audit write failed:", err);
		}

		try {
			const user = $app.findFirstRecordByFilter(
				"users",
				'email = "' + email + '"'
			);
			if (user) {
				return e.json(200, { found: true, name: String(user.get("name") || "") });
			}
		} catch (err) {
			// not found (or lookup failed) — same answer either way
		}

		return e.json(200, { found: false });
	},
	$apis.requireAuth("users")
);

// Prune the audit collection after 30 days.
cronAdd("people_lookups_prune", "0 3 * * *", () => {
	try {
		const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
			.toISOString()
			.replace("T", " ");
		const old = $app.findRecordsByFilter(
			"people_lookups",
			'createdAt < "' + cutoff + '"',
			"",
			500,
			0
		);
		for (let i = 0; i < old.length; i++) {
			$app.delete(old[i]);
		}
		if (old.length > 0) {
			console.log("people_lookups_prune: deleted " + old.length + " rows");
		}
	} catch (err) {
		console.error("people_lookups_prune failed:", err);
	}
});
