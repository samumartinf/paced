/// <reference path="../pb_data/types.d.ts" />
//
// 1757160002_add_deletions.js
//
// Creates the `deletions` tombstone collection required by
// pb_hooks/deletions.pb.js and the offline-first sync engine:
// clients pull tombstones since their last sync token and delete the
// matching local rows.
//
// Access model:
//   - clients may only list/view their OWN tombstones (privacy: record
//     ids of other users' deleted records are never exposed)
//   - writes happen exclusively from the deletion hook, which runs with
//     elevated privileges and bypasses API rules

migrate((app) => {
	try {
		app.findCollectionByNameOrId("deletions")
		console.log("add_deletions: already present, skipping")
		return
	} catch (e) {
		// not present -- create it
	}

	const collection = new Collection({
		name: "deletions",
		type: "base",
		fields: [
			{
				name: "recordId",
				type: "text",
				required: true,
				autogeneratePattern: "",
				min: 0,
				max: 0,
				pattern: ""
			},
			{
				name: "table",
				type: "text",
				required: true,
				autogeneratePattern: "",
				min: 0,
				max: 0,
				pattern: ""
			},
			{
				name: "userId",
				type: "text",
				required: true,
				autogeneratePattern: "",
				min: 0,
				max: 0,
				pattern: ""
			}
		],
		indexes: [
			// Unique per (table, recordId) — a record is deleted at most once.
			// NOTE: the implicit `created` system column cannot be collection-indexed
			// on PB 0.23+; the table stays tiny and per-user scoped, so an unindexed
			// `created > token` pull filter is fine.
			"CREATE UNIQUE INDEX idx_deletions_table_record ON deletions (table, recordId)"
		],
		listRule: "userId = @request.auth.id",
		viewRule: "userId = @request.auth.id",
		createRule: null,
		updateRule: null,
		deleteRule: null
	})

	app.save(collection)
	console.log("add_deletions: collection created")
}, (app) => {
	try {
		const collection = app.findCollectionByNameOrId("deletions")
		app.delete(collection)
	} catch (e) {
		// already gone
	}
})
