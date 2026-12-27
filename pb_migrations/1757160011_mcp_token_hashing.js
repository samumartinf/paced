/// <reference path="../pb_data/types.d.ts" />
//
// 1757160011_mcp_token_hashing.js
//
// SEC-2: mcp_tokens must not hold usable credentials.
//
// Before: `token` held the raw MCP token and `userAuthToken` held the user's
// 180-day PocketBase auth token; any signed-in user could create a row naming
// someone else (createRule was `@request.auth.id != ""`), and the worker
// PATCHed `last_used`, a field that did not exist.
//
// After: `tokenHash` (SHA-256 hex of the token, computed in the browser) +
// `tokenPrefix` (display only) + `last_used`. Legacy plaintext rows are
// revoked and scrubbed, then the plaintext columns are dropped so an old
// client cannot write a secret again. Safe to run twice.

migrate(
	(app) => {
		function load() {
			return app.findCollectionByNameOrId("mcp_tokens")
		}
		function hasField(collection, name) {
			// getByName returns null for a missing field on PB 0.40 — it does
			// not throw, so "no exception" is not evidence the field exists.
			return !!collection.fields.getByName(name)
		}

		// 1. Add the hashed-token columns.
		let collection = load()
		if (!hasField(collection, "tokenHash")) {
			collection.fields.add(new TextField({ name: "tokenHash", max: 64 }))
		}
		if (!hasField(collection, "tokenPrefix")) {
			collection.fields.add(new TextField({ name: "tokenPrefix", max: 32 }))
		}
		if (!hasField(collection, "last_used")) {
			collection.fields.add(new DateField({ name: "last_used" }))
		}

		// 2. Only the owner may create/update/delete a token row (was: any
		//    signed-in user could create one naming someone else).
		collection.createRule = "@request.auth.id = user.id"
		collection.updateRule = "@request.auth.id = user.id"
		collection.deleteRule = "@request.auth.id = user.id"
		app.save(collection)

		// 3. Unique hash index — a separate save, on a freshly loaded model (an
		//    index on a column introduced by the same update fails to create).
		collection = load()
		const indexName = "idx_mcp_tokens_tokenHash"
		let hasIndex = false
		for (const index of collection.indexes) {
			if (index.indexOf(indexName) !== -1) hasIndex = true
		}
		if (!hasIndex) {
			collection.indexes = collection.indexes.concat(
				"CREATE UNIQUE INDEX `" + indexName + "` ON `mcp_tokens` (`tokenHash`) WHERE `tokenHash` != ''"
			)
			app.save(collection)
		}

		// 4. Revoke + scrub every legacy plaintext row. A token cannot be turned
		//    into a hash without the plaintext, so users reconnect with a fresh one.
		try {
			const rows = app.findAllRecords("mcp_tokens")
			for (const record of rows) {
				let dirty = false
				try {
					if (record.get("token")) {
						record.set("token", "")
						dirty = true
					}
				} catch (e) {
					// column already gone
				}
				try {
					if (record.get("userAuthToken")) {
						record.set("userAuthToken", "")
						dirty = true
					}
				} catch (e) {
					// column already gone
				}
				if (!record.get("tokenHash")) {
					if (!record.get("revoked")) record.set("revoked", true)
					dirty = true
				}
				if (dirty) app.save(record)
			}
		} catch (e) {
			console.error("mcp_token_hashing: legacy revoke failed:", e)
		}

		// 5. Drop the plaintext columns so an old client cannot write a secret again.
		collection = load()
		for (const name of ["token", "userAuthToken"]) {
			try {
				collection.fields.removeByName(name)
			} catch (e) {
				// already gone
			}
		}
		app.save(collection)
		console.log("mcp_token_hashing: tokenHash/tokenPrefix/last_used in place, legacy tokens revoked")
	},
	(app) => {
		// Irreversible for data: the plaintext tokens are gone. Restore the columns
		// and the old create rule so an older worker/UI still has somewhere to write.
		const collection = app.findCollectionByNameOrId("mcp_tokens")
		function hasField(name) {
			return !!collection.fields.getByName(name)
		}
		if (!hasField("token")) collection.fields.add(new TextField({ name: "token" }))
		if (!hasField("userAuthToken")) collection.fields.add(new TextField({ name: "userAuthToken" }))
		collection.createRule = '@request.auth.id != ""'
		app.save(collection)
	}
)
