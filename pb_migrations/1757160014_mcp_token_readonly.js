/// <reference path="../pb_data/types.d.ts" />
//
// 1757160014_mcp_token_readonly.js
//
// FEAT-9: a token can be created read-only. The worker reads `readOnly` from the
// token row and only registers the read tools for it (list / search / overdue /
// today progress), so an agent given this token cannot create, update or
// complete anything. Existing tokens stay full-access (false).
//
// Idempotent: the field is only added when missing.

migrate(
	(app) => {
		const collection = app.findCollectionByNameOrId("mcp_tokens")
		if (!collection.fields.getByName("readOnly")) {
			collection.fields.add(new BoolField({ name: "readOnly" }))
			app.save(collection)
			console.log("mcp_tokens: readOnly field added")
		}
	},
	(app) => {
		const collection = app.findCollectionByNameOrId("mcp_tokens")
		if (collection.fields.getByName("readOnly")) {
			collection.fields.removeByName("readOnly")
			app.save(collection)
		}
	}
)
